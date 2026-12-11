package com.avatun.mobile

import android.Manifest
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.SystemClock
import org.json.JSONObject
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicLong

internal object AdminOutageAlerts {
    private const val PREFS = "admin-outages.v1"
    private const val PANEL = "panel"
    private const val CURSOR = "cursor"
    const val WATCH = 7350
    const val ALERT = 7351
    private val openUntil = AtomicLong(0)
    @Volatile var running: String? = null
    private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun panel(c: Context): String? = prefs(c).getString(PANEL,null)
    fun cursor(c: Context, base: String): Long = if (panel(c) == base) prefs(c).getLong(CURSOR,-1) else -1
    fun checkpoint(c: Context, base: String, cursor: Long) {
        if (panel(c) == base) prefs(c).edit().putLong(CURSOR,cursor).apply()
    }
    fun allowed(c: Context): Boolean =
        (Build.VERSION.SDK_INT < 33 || c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) &&
        c.getSystemService(NotificationManager::class.java).areNotificationsEnabled()

    @Synchronized
    fun enable(c: Context, base: String) {
        check(allowed(c))
        val old = panel(c)
        if (old != base) check(prefs(c).edit().putString(PANEL,base).remove(CURSOR).commit())
        try { start(c) } catch (e: Exception) {
            if (old != base) stop(c,base)
            throw e
        }
    }

    @Synchronized
    fun stop(c: Context, base: String) {
        if (panel(c) != base) return
        prefs(c).edit().clear().commit()
        c.stopService(Intent(c,AdminOutageService::class.java))
        c.getSystemService(NotificationManager::class.java).cancel(ALERT)
    }

    fun start(c: Context) {
        if (!allowed(c) || panel(c) == null) return
        val intent = Intent(c,AdminOutageService::class.java)
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(intent) else c.startService(intent)
    }

    fun pending(c: Context): PendingIntent = PendingIntent.getActivity(c, ALERT,
        Intent(c,AdminOutageActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    fun open() { openUntil.set(SystemClock.elapsedRealtime() + 30_000) }
    fun take(): Boolean = openUntil.getAndSet(0) > SystemClock.elapsedRealtime()
}

class AdminOutageActivity : Activity() {
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        AdminOutageAlerts.open()
        startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP))
        finish()
    }
}

class AdminOutageBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) runCatching { AdminOutageAlerts.start(context) }
    }
}

class AdminOutageService : Service() {
    private val executor = Executors.newSingleThreadExecutor()
    @Volatile private var generation = 0
    private var runningPanel: String? = null
    private lateinit var manager: NotificationManager

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        manager = getSystemService(NotificationManager::class.java)
        val t = AvaAppLanguage.read(this)
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(NotificationChannel(WATCH_CHANNEL,t.outageWatch,NotificationManager.IMPORTANCE_LOW))
            manager.createNotificationChannel(NotificationChannel(ALERT_CHANNEL,t.outageTitle,NotificationManager.IMPORTANCE_HIGH))
        }
    }

    @Suppress("DEPRECATION")
    private fun builder(channel: String): Notification.Builder =
        (if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this,channel) else Notification.Builder(this))
            .setSmallIcon(R.drawable.ic_notice_outages)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(AdminOutageAlerts.pending(this))

    private fun watch(retrying: Boolean): Notification {
        val t = AvaAppLanguage.read(this)
        return builder(WATCH_CHANNEL).setContentTitle(t.outageWatch)
            .setContentText(if (retrying) t.outageRetry else t.outageWorking)
            .setOngoing(true).setOnlyAlertOnce(true).build()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val base = AdminOutageAlerts.panel(this)
        if (base == null || !AdminOutageAlerts.allowed(this)) { stopSelf(); return START_NOT_STICKY }
        val notice = watch(false)
        if (Build.VERSION.SDK_INT >= 34) startForeground(AdminOutageAlerts.WATCH,notice,ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        else startForeground(AdminOutageAlerts.WATCH,notice)
        if (runningPanel != base) {
            runningPanel = base
            AdminOutageAlerts.running = base
            val epoch = ++generation
            executor.execute { monitor(base,epoch) }
        }
        return START_STICKY
    }

    private fun monitor(base: String, epoch: Int) {
        val keys = AdminDeviceSession(this)
        var cookie: String? = null
        var delay = 30_000L
        fun active() = generation == epoch && AdminOutageAlerts.panel(this) == base
        while (active() && !Thread.currentThread().isInterrupted) {
            try {
                val auth = cookie ?: keys.resume(base)?.substringBefore(';').also { cookie = it }
                if (auth == null) {
                    if (active()) AdminOutageAlerts.stop(this,base)
                    return
                }
                val cursor = AdminOutageAlerts.cursor(this,base)
                val response = keys.fetchOutages(base,auth,cursor)
                if (response == null) {
                    if (cookie == null) error("Session unavailable")
                    cookie = null
                    // A recreated panel session might lose a web cookie; renew next iteration.
                    Thread.sleep(3_000)
                    continue
                }
                if (!active()) return
                val next = response.getLong("cursor")
                if (!response.getBoolean("ready") || next < cursor) error("Outage feed unavailable")
                val events = response.getJSONArray("items")
                if (cursor >= 0L && next > cursor && events.length() > 0) {
                    val last = events.getJSONObject(events.length()-1)
                    val target = last.getString("target")
                    val kind = last.getString("kind")
                    val state = last.getString("state")
                    if (target.matches(Regex("[a-z0-9][a-z0-9_-]{0,47}")) &&
                        kind in setOf("server","tunnel") && state in setOf("up","down")) {
                        val t = AvaAppLanguage.read(this)
                        val label = (if (kind == "server") t.outageServer else t.outageTunnel) + ": " + target
                        val title = if (state == "down") t.outageDown else t.outageUp
                        val more = if (events.length() > 1) " (+${events.length()-1})" else ""
                        if (active() && AdminOutageAlerts.allowed(this))
                            manager.notify(AdminOutageAlerts.ALERT,builder(ALERT_CHANNEL)
                                .setContentTitle(title).setContentText(label+more).setAutoCancel(true)
                                .setCategory(Notification.CATEGORY_STATUS).build())
                    }
                }
                if (active()) {
                    AdminOutageAlerts.checkpoint(this,base,next)
                    manager.notify(AdminOutageAlerts.WATCH,watch(false))
                }
                delay = if (cursor >= 0 && response.optBoolean("has_more") && next > cursor) 1_000 else 30_000
            } catch (_: InterruptedException) {
                Thread.currentThread().interrupt()
                return
            } catch (_: Exception) {
                if (active()) manager.notify(AdminOutageAlerts.WATCH,watch(true))
                delay = (delay * 2).coerceIn(15_000,120_000)
            }
            try { Thread.sleep(delay) } catch (_: InterruptedException) { return }
        }
    }

    override fun onDestroy() {
        ++generation
        executor.shutdownNow()
        if (AdminOutageAlerts.running == runningPanel) AdminOutageAlerts.running = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }

    private companion object {
        const val WATCH_CHANNEL = "admin-outage-watch"
        const val ALERT_CHANNEL = "admin-outage-alerts"
    }
}

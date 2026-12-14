package com.avatun.mobile

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.VpnService
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Message
import android.os.Messenger
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import libXray.LibXray
import libXray.SshTunSession
import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

internal object SshVpnIpc {
    const val ACTION = "com.avatun.mobile.SSH_CONTROL"
    const val START = 1
    const val STOP = 2
    const val STATUS = 3
    const val CONSENT = 6748
}

class SshVpnService : VpnService() {
    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private val generation = AtomicInteger()
    @Volatile private var revoked = false
    @Volatile private var state = "disconnected"
    @Volatile private var openingSocket: Socket? = null
    @Volatile private var session: SshTunSession? = null
    private var connectedSocket: Socket? = null // worker thread only
    private var connectedDescriptor: ParcelFileDescriptor? = null // worker thread only
    private var tun: ParcelFileDescriptor? = null // worker thread only
    private var failure: String? = null // main thread only
    private val knownErrors = setOf("E_SSH_PROFILE", "E_SSH_PRIVATE_KEY", "E_SSH_SOCKET", "E_SSH_HOST_KEY",
        "E_SSH_TIMEOUT", "E_SSH_HANDSHAKE", "E_SSH_TUN_REFUSED", "E_SSH_TUN_START")
    private val watch = object : Runnable {
        override fun run() {
            if (state != "connected") return
            val stillRunning = try { session?.running() == true } catch (_: Exception) { false }
            catch (_: LinkageError) { false }
            if (stillRunning) main.postDelayed(this, 1500L) else {
                failure = "E_SSH_TUN_CLOSED"
                stopTunnel(null, failed = true)
            }
        }
    }

    private val operations = Messenger(Handler(Looper.getMainLooper()) { message ->
        if (message.sendingUid != applicationInfo.uid) return@Handler true
        val reply = message.replyTo
        when (message.what) {
            SshVpnIpc.STATUS -> send(reply, state)
            SshVpnIpc.START -> {
                if (state == "connecting" || state == "connected" || state == "disconnecting") {
                    send(reply, state, "E_SSH_BUSY")
                } else {
                    val config = message.data.getString("config").orEmpty()
                    val token = generation.incrementAndGet()
                    failure = null
                    state = "connecting"
                    worker.execute {
                        val error = try { open(config, token) } catch (_: Exception) { "E_SSH_RUNTIME" }
                        catch (_: LinkageError) { "E_SSH_UNSUPPORTED" }
                        if (error != null) clearTunnel()
                        main.post {
                            if (generation.get() != token || revoked) send(reply, "disconnected", "E_SSH_CANCELLED")
                            else if (error == null) {
                                state = "connected" // The SSH TUN channel opened; routes/Internet depend on the remote setup.
                                main.postDelayed(watch, 1500L)
                                send(reply, state)
                            } else {
                                state = "failed"
                                failure = error
                                send(reply, state, error)
                                stopSelf()
                            }
                        }
                    }
                }
            }
            SshVpnIpc.STOP -> stopTunnel(reply)
        }
        true
    })

    private fun send(recipient: Messenger?, value: String, error: String? = null) {
        runCatching {
            recipient?.send(Message.obtain().apply {
                data = Bundle().apply {
                    putString("state", value)
                    if (error != null) putString("error", error)
                }
            })
        }
    }

    override fun onBind(intent: Intent?): IBinder? =
        if (intent?.action == SshVpnIpc.ACTION) operations.binder else super.onBind(intent)

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action != SshVpnIpc.ACTION) {
            stopSelf(startId)
            return START_NOT_STICKY
        }
        val channel = "ava_ssh_vpn"
        val nm = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26)
            nm.createNotificationChannel(NotificationChannel(channel, "avaTUN SSH VPN", NotificationManager.IMPORTANCE_LOW))
        val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, channel) else Notification.Builder(this)
        val pending = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        startForeground(28178, builder.setSmallIcon(R.drawable.ic_notice_ssh)
            .setContentTitle("avaclient · SSH VPN").setContentText(AvaAppLanguage.read(this).ssh)
            .setOngoing(true).setOnlyAlertOnce(true).setContentIntent(pending).build())
        main.postDelayed({ if (state == "disconnected") stopSelf(startId) }, 8000L)
        return START_NOT_STICKY
    }

    private fun valid(token: Int) = !revoked && generation.get() == token

    private fun open(input: String, token: Int): String? {
        val p = try { SshVpnProfile.parse(input) } catch (_: Exception) { return "E_SSH_PROFILE" }
        if (!valid(token) || prepare(this) != null) return "E_SSH_CONSENT"
        val manager = getSystemService(ConnectivityManager::class.java)
        fun usable(n: Network): Boolean =
            manager.getNetworkCapabilities(n)?.let {
                it.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_VPN) &&
                    it.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            } == true
        val network = manager.activeNetwork?.takeIf(::usable) ?: manager.allNetworks.firstOrNull(::usable)
            ?: return "E_SSH_NETWORK"
        val addresses = try { network.getAllByName(p.host).take(4) } catch (_: Exception) { return "E_SSH_NETWORK" }
        val deadline = SystemClock.elapsedRealtime() + 8000L
        var opened: SshTunSession? = null
        for (addr in addresses) {
            if (!valid(token)) return "E_SSH_CANCELLED"
            val remaining = deadline - SystemClock.elapsedRealtime()
            if (remaining <= 0L) break
            val socket = Socket()
            openingSocket = socket
            try {
                // Android's Socket() creates the fd lazily. Set the options
                // first to initialize it, without connecting before protect().
                socket.keepAlive = true
                socket.tcpNoDelay = true
                if (!protect(socket)) return "E_SSH_SOCKET"
                network.bindSocket(socket)
                try { socket.connect(InetSocketAddress(addr, p.port), remaining.toInt().coerceAtMost(4000)) }
                catch (_: Exception) { continue }
                if (!valid(token)) return "E_SSH_CANCELLED"
                // The native bridge duplicates the already protected fd and
                // owns its duplicate. Keep the platform socket and wrapper until cleanup.
                val descriptor = ParcelFileDescriptor.fromSocket(socket)
                connectedDescriptor = descriptor
                opened = LibXray.openSshTun(descriptor.fd.toLong(), p.host, p.username, p.hostKey,
                    p.password, p.privateKey, p.passphrase, p.remoteTun.toLong())
                connectedSocket = socket
                break
            } catch (e: Exception) {
                val code = e.message.orEmpty()
                return if (code in knownErrors) code else "E_SSH_RUNTIME"
            } catch (_: LinkageError) {
                return "E_SSH_UNSUPPORTED"
            } finally {
                openingSocket = null
                if (connectedSocket !== socket) runCatching { socket.close() }
            }
        }
        session = opened ?: return "E_SSH_NETWORK"
        if (!valid(token)) return "E_SSH_CANCELLED"
        return try {
            val builder = Builder().setSession("avaTUN SSH").setMtu(p.mtu).setBlocking(false)
                .setUnderlyingNetworks(arrayOf(network))
            builder.addAddress(p.local.address, p.local.prefix).addRoute("0.0.0.0", 0)
            p.local6?.let { builder.addAddress(it.address, it.prefix).addRoute("::", 0) }
            p.dns.forEach { builder.addDnsServer(it) }
            AppTrafficPolicy.apply(this, builder)
            val device = builder.establish() ?: return "E_SSH_CONSENT"
            tun = device
            session?.start(device.fd.toLong())
            if (!valid(token) || session?.running() != true) "E_SSH_CANCELLED" else null
        } catch (_: Exception) { "E_SSH_TUN_START" }
        catch (_: LinkageError) { "E_SSH_UNSUPPORTED" }
    }

    private fun clearTunnel() {
        session?.let { runCatching { it.close() } }
        session = null
        connectedDescriptor?.let { runCatching { it.close() } }
        connectedDescriptor = null
        connectedSocket?.let { runCatching { it.close() } }
        connectedSocket = null
        tun?.let { runCatching { it.close() } }
        tun = null
    }

    private fun stopTunnel(reply: Messenger?, failed: Boolean = false) {
        main.removeCallbacks(watch)
        val token = generation.incrementAndGet()
        state = "disconnecting"
        openingSocket?.let { runCatching { it.close() } }
        worker.execute {
            clearTunnel()
            main.post {
                if (generation.get() == token) {
                    state = if (failed) "failed" else "disconnected"
                    send(reply, state, if (failed) failure else null)
                    stopSelf()
                } else send(reply, "disconnected")
            }
        }
    }

    override fun onRevoke() {
        revoked = true
        main.post { if (!worker.isShutdown) stopTunnel(null) }
    }

    override fun onDestroy() {
        revoked = true
        generation.incrementAndGet()
        main.removeCallbacks(watch)
        openingSocket?.let { runCatching { it.close() } }
        worker.execute { clearTunnel() }
        worker.shutdown()
        super.onDestroy()
    }
}

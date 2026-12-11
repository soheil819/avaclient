package com.avatun.mobile

import android.app.Service
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.Message
import android.os.Messenger
import android.os.ParcelFileDescriptor
import java.util.concurrent.CompletableFuture
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/** Separate Go runtime: never load this library in the Xray or React Native processes. */
class MmdSshTransportService : Service() {
    private val worker = Executors.newSingleThreadExecutor()
    private var session: MmdSshNative.Session? = null // worker only
    private val allowedCodes = setOf("E_MMD_SSH_PROFILE", "E_MMD_SSH_NETWORK", "E_MMD_SSH_HOST_KEY",
        "E_MMD_SSH_AUTH", "E_MMD_SSH_HANDSHAKE")
    private val control = Messenger(Handler(Looper.getMainLooper()) { message ->
        if (message.sendingUid != applicationInfo.uid) return@Handler true
        val reply = message.replyTo
        val action = message.what
        val args = message.data
        @Suppress("DEPRECATION")
        val socket = args.getParcelable<ParcelFileDescriptor>("socket")
        worker.execute {
            val result = Bundle()
            try {
                when(action) {
                    MmdSshTransport.OPEN -> {
                        if (session?.running() == true) error("E_MMD_SSH_BUSY")
                        session?.close()
                        session = socket?.use {
                            MmdSshNative.open(it.fd, args.getString("host").orEmpty(),
                                args.getString("user").orEmpty(), args.getString("secret").orEmpty(),
                                args.getString("pin").orEmpty(), args.getString("token").orEmpty())
                        } ?: error("E_MMD_SSH_NETWORK")
                        result.putInt("port", session?.port() ?: -1)
                    }
                    MmdSshTransport.DISCOVER -> result.putString("pin", socket?.use {
                        MmdSshNative.discover(it.fd, args.getString("host").orEmpty())
                    } ?: error("E_MMD_SSH_NETWORK"))
                    MmdSshTransport.RUNNING -> result.putBoolean("running", session?.running() == true)
                    MmdSshTransport.CAPABILITY -> result.putBoolean("supported", MmdSshNative.version() == "mmd-ssh/1")
                    MmdSshTransport.STOP -> { session?.close(); session = null }
                    else -> error("E_MMD_SSH_RUNTIME")
                }
            } catch (e: Exception) {
                val code = e.message.orEmpty()
                result.putString("error", if (code in allowedCodes || code == "E_MMD_SSH_BUSY") code else "E_MMD_SSH_RUNTIME")
            } catch (_: LinkageError) {
                result.putString("error", "E_MMD_SSH_UNSUPPORTED")
            } finally {
                runCatching { socket?.close() }
            }
            runCatching { reply?.send(Message.obtain().apply { data = result }) }
        }
        true
    })

    override fun onBind(intent: Intent?): IBinder? =
        if (intent?.action == MmdSshTransport.ACTION) control.binder else null

    override fun onDestroy() {
        worker.execute { session?.close(); session = null }
        worker.shutdown()
        super.onDestroy()
    }
}

/** An in-memory same-UID Binder connection. Only call blocking operations from a worker. */
internal class MmdSshTransport(private val context: Context) : AutoCloseable {
    companion object {
        const val ACTION = "com.avatun.mobile.MMD_SSH_TRANSPORT"
        const val OPEN = 1
        const val DISCOVER = 2
        const val RUNNING = 3
        const val STOP = 4
        const val CAPABILITY = 5
    }
    private val client = CompletableFuture<Messenger>()
    private val connection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName, binder: IBinder) {
            client.complete(Messenger(binder))
        }
        override fun onServiceDisconnected(name: ComponentName) {
            client.completeExceptionally(IllegalStateException("E_MMD_SSH_RUNTIME"))
        }
        override fun onNullBinding(name: ComponentName) = onServiceDisconnected(name)
        override fun onBindingDied(name: ComponentName) = onServiceDisconnected(name)
    }
    init {
        check(context.bindService(Intent(context, MmdSshTransportService::class.java).setAction(ACTION),
            connection, Context.BIND_AUTO_CREATE)) { "E_MMD_SSH_RUNTIME" }
    }
    fun request(action: Int, args: Bundle? = null, seconds: Long = 12L): Bundle {
        val result = CompletableFuture<Bundle>()
        val receiver = Messenger(Handler(Looper.getMainLooper()) { reply ->
            if (reply.sendingUid == context.applicationInfo.uid) result.complete(reply.data)
            true
        })
        client.get(4, TimeUnit.SECONDS).send(Message.obtain(null, action).apply {
            replyTo = receiver
            if (args != null) data = args
        })
        return result.get(seconds, TimeUnit.SECONDS).also { b -> b.getString("error")?.let { error(it) } }
    }
    override fun close() { runCatching { context.unbindService(connection) } }
}

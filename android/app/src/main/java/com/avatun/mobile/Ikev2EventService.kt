package com.avatun.mobile

import android.app.Service
import android.content.Intent
import android.net.VpnManager
import android.os.Build
import android.os.IBinder

// Only short, allowlisted diagnostics are retained in memory. All updates run
// on the app main thread; never save the platform session key or Intent extras.
internal object Ikev2Diagnostics {
    var session: String? = null
    var failure: String? = null
    var terminal: Boolean = false
    fun clearFailure() { failure = null; terminal = false }
    fun reset() { session = null; clearFailure() }
}

class Ikev2EventService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            intent?.action == VpnManager.ACTION_VPN_MANAGER_EVENT &&
            Ikev2Diagnostics.session?.let { it == intent.getStringExtra(VpnManager.EXTRA_SESSION_KEY) } == true
        ) {
            val code = intent.getIntExtra(VpnManager.EXTRA_ERROR_CODE, -1)
            if (intent.getIntExtra(VpnManager.EXTRA_ERROR_CLASS, -1) == VpnManager.ERROR_CLASS_NOT_RECOVERABLE)
                Ikev2Diagnostics.terminal = true
            Ikev2Diagnostics.failure = when {
                intent.hasCategory(VpnManager.CATEGORY_EVENT_NETWORK_ERROR) -> "network"
                intent.hasCategory(VpnManager.CATEGORY_EVENT_IKE_ERROR) && code == 24 -> "authentication" // AUTHENTICATION_FAILED
                intent.hasCategory(VpnManager.CATEGORY_EVENT_IKE_ERROR) && code == 14 -> "proposal" // NO_PROPOSAL_CHOSEN
                else -> Ikev2Diagnostics.failure
            }
        }
        stopSelf(startId)
        return START_NOT_STICKY
    }
}

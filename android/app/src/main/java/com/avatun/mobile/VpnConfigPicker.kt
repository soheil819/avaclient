package com.avatun.mobile

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import java.nio.ByteBuffer
import java.nio.charset.CodingErrorAction
import java.util.concurrent.Executors

class VpnConfigPickerPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> = listOf(VpnConfigPicker(reactContext))
    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

/** Ephemeral read of a document explicitly selected by the user. Never persists the grant or contents. */
class VpnConfigPicker(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private companion object {
        const val PICK = 6850
        const val MAX_BYTES = 262144
    }

    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private var pending: Promise? = null // Main thread only.
    private val listener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != PICK) return
            main.post {
                val result = pending ?: return@post
                pending = null
                if (resultCode != Activity.RESULT_OK) { result.resolve(null); return@post }
                val uri = data?.data
                if (uri?.scheme != "content") { reject(result); return@post }
                try {
                    worker.execute {
                        try { result.resolve(readConfig(uri)) }
                        catch (_: Exception) { reject(result) }
                    }
                } catch (_: Exception) { reject(result) }
            }
        }
    }

    init { context.addActivityEventListener(listener) }

    override fun getName() = "AvaVpnFilePicker"

    @ReactMethod
    fun pickConfig(promise: Promise) {
        main.post {
            val activity = context.currentActivity
            if (pending != null || activity == null || activity.isFinishing || activity.isDestroyed) {
                reject(promise)
                return@post
            }
            pending = promise
            try {
                activity.startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), PICK)
            } catch (_: Exception) {
                pending = null
                reject(promise)
            }
        }
    }

    private fun readConfig(uri: Uri): String {
        val bytes = ByteArray(MAX_BYTES + 1)
        try {
            val count = context.contentResolver.openInputStream(uri)?.use { stream ->
                var offset = 0
                while (offset < bytes.size) {
                    val n = stream.read(bytes, offset, bytes.size - offset)
                    if (n <= 0) break
                    offset += n
                }
                offset
            } ?: error("No stream")
            require(count in 1..MAX_BYTES)
            val text = Charsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(bytes, 0, count)).toString().removePrefix("\uFEFF").trim()
            require(text.isNotEmpty() && text.none { it == '\u0000' })
            return text
        } finally { bytes.fill(0) }
    }

    private fun reject(promise: Promise) = promise.reject("E_VPN_CONFIG_FILE", "Unable to read VPN configuration.")

    override fun invalidate() {
        context.removeActivityEventListener(listener)
        main.post { pending?.let(::reject); pending = null }
        worker.shutdown()
        super.invalidate()
    }
}

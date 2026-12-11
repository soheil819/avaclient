package com.avatun.mobile

import android.app.Activity
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.core.content.FileProvider
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import com.google.zxing.client.android.Intents
import java.io.File
import java.util.concurrent.Executors

class AndroidQrPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> = listOf(AndroidQr(reactContext))
    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

class AvaQrFileProvider : FileProvider()

class AndroidQr(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    companion object {
        private const val CAMERA_REQUEST = 6747
        private const val IMAGE_REQUEST = 6748
        private const val CACHE_DIR = "ava_qr_exports"
        private const val CACHE_MAX_AGE_MS = 15 * 60 * 1000L
        private const val MAX_CACHE_FILES = 32
        private const val MAX_DECODE_SIDE = 1440
        private const val MAX_IMAGE_HEADER_SIDE = 32000
    }

    private val main = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    private data class Pending(val requestCode: Int, val promise: Promise)
    private var pending: Pending? = null // main-thread only
    private val activityListener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != CAMERA_REQUEST && requestCode != IMAGE_REQUEST) return
            main.post {
                val request = pending?.takeIf { it.requestCode == requestCode } ?: return@post
                pending = null
                if (data?.getBooleanExtra(Intents.Scan.MISSING_CAMERA_PERMISSION, false) == true && requestCode == CAMERA_REQUEST) {
                    reject(request.promise, "E_QR_CAMERA_PERMISSION")
                } else if (resultCode != Activity.RESULT_OK) {
                    request.promise.resolve(null)
                } else if (requestCode == CAMERA_REQUEST) {
                    try {
                        require(data?.getStringExtra(Intents.Scan.RESULT_FORMAT) == "QR_CODE")
                        request.promise.resolve(AndroidQrCodec.validate(data.getStringExtra(Intents.Scan.RESULT).orEmpty()))
                    } catch (e: QrFailure) {
                        reject(request.promise, e.code)
                    } catch (_: Exception) {
                        reject(request.promise, "E_QR_NOT_FOUND")
                    }
                } else {
                    val uri = data?.data
                    if (uri == null || uri.scheme != "content") reject(request.promise, "E_QR_IMAGE")
                    else work(request.promise, "E_QR_IMAGE") { request.promise.resolve(decodeImage(uri)) }
                }
            }
        }
    }

    init {
        context.addActivityEventListener(activityListener)
        worker.execute { runCatching { cleanOldFiles(exportDir()) } }
    }

    override fun getName() = "AvaAndroidQr"

    @ReactMethod
    fun scan(promise: Promise) {
        open(CAMERA_REQUEST, promise) { activity ->
            if (!activity.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) {
                throw QrFailure("E_QR_NO_CAMERA")
            }
            Intent(activity, AndroidQrScanActivity::class.java).apply {
                action = Intents.Scan.ACTION
                putExtra(Intents.Scan.FORMATS, "QR_CODE")
                putExtra(Intents.Scan.PROMPT_MESSAGE, AvaAppLanguage.read(activity).qrAim)
                putExtra(Intents.Scan.BEEP_ENABLED, false)
                putExtra(Intents.Scan.BARCODE_IMAGE_ENABLED, false)
                putExtra(Intents.Scan.ORIENTATION_LOCKED, false)
                putExtra(Intents.Scan.TIMEOUT, 150_000L)
                // Report denial directly so the originating screen can offer photo import.
                putExtra(Intents.Scan.SHOW_MISSING_CAMERA_PERMISSION_DIALOG, false)
            }
        }
    }

    @ReactMethod
    fun scanImage(promise: Promise) {
        open(IMAGE_REQUEST, promise) {
            Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("image/*")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
    }

    private fun open(requestCode: Int, promise: Promise, intent: (Activity) -> Intent) {
        main.post {
            val activity = context.currentActivity
            if (activity == null || activity.isFinishing || activity.isDestroyed) {
                reject(promise, "E_QR_UNAVAILABLE")
                return@post
            }
            if (pending != null) {
                reject(promise, "E_QR_BUSY")
                return@post
            }
            try {
                pending = Pending(requestCode, promise)
                activity.startActivityForResult(intent(activity), requestCode)
            } catch (e: QrFailure) {
                pending = null
                reject(promise, e.code)
            } catch (_: Exception) {
                pending = null
                reject(promise, "E_QR_UNAVAILABLE")
            }
        }
    }

    @ReactMethod
    fun encode(text: String, promise: Promise) = work(promise, "E_QR_ENCODE") {
        val matrix = AndroidQrCodec.matrix(text)
        val data = buildString(matrix.width * matrix.height) {
            for (y in 0 until matrix.height) for (x in 0 until matrix.width) append(if (matrix[x, y]) '1' else '0')
        }
        promise.resolve(Arguments.createMap().apply {
            putInt("size", matrix.width)
            putString("bits", data)
        })
    }

    @ReactMethod
    fun share(text: String, promise: Promise) = work(promise, "E_QR_SHARE") {
        val matrix = AndroidQrCodec.matrix(text)
        val dir = exportDir()
        cleanOldFiles(dir)
        if (!dir.exists() && !dir.mkdirs() || !dir.isDirectory) throw QrFailure("E_QR_SHARE")
        if ((dir.listFiles()?.count { it.isFile } ?: MAX_CACHE_FILES) >= MAX_CACHE_FILES) throw QrFailure("E_QR_BUSY")
        val scale = (800 / matrix.width).coerceIn(3, 18)
        val size = matrix.width * scale
        val pixels = IntArray(size * size)
        for (y in 0 until size) for (x in 0 until size) {
            pixels[y * size + x] = if (matrix[x / scale, y / scale]) Color.BLACK else Color.WHITE
        }
        val bitmap = Bitmap.createBitmap(pixels, size, size, Bitmap.Config.ARGB_8888)
        val file = File.createTempFile("avatun-qr-", ".png", dir)
        try {
            val success = file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
            check(success)
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.qr-files", file)
            main.post {
                try {
                    val activity = context.currentActivity
                    if (activity == null || activity.isFinishing || activity.isDestroyed) throw QrFailure("E_QR_UNAVAILABLE")
                    val send = Intent(Intent.ACTION_SEND).apply {
                        type = "image/png"
                        clipData = ClipData.newUri(context.contentResolver, "avaTUN QR", uri)
                        putExtra(Intent.EXTRA_STREAM, uri)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    val chooser = Intent.createChooser(send, AvaAppLanguage.read(context).qrShare)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    activity.startActivity(chooser)
                    // This means the chooser opened, not that any recipient received the QR.
                    promise.resolve(true)
                    main.postDelayed({ file.delete() }, CACHE_MAX_AGE_MS)
                } catch (_: Exception) {
                    file.delete()
                    reject(promise, "E_QR_SHARE")
                }
            }
        } catch (e: Exception) {
            file.delete()
            throw e
        } finally {
            bitmap.recycle()
        }
    }

    private fun exportDir() = File(context.cacheDir, CACHE_DIR)

    private fun cleanOldFiles(dir: File) {
        val cutoff = System.currentTimeMillis() - CACHE_MAX_AGE_MS
        dir.listFiles()?.forEach { file ->
            if (file.isFile && file.name.startsWith("avatun-qr-") && file.name.endsWith(".png") && file.lastModified() <= cutoff) {
                file.delete()
            }
        }
    }

    private fun decodeImage(uri: Uri): String {
        val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) }
        val width = options.outWidth
        val height = options.outHeight
        if (width !in 1..MAX_IMAGE_HEADER_SIDE || height !in 1..MAX_IMAGE_HEADER_SIDE) throw QrFailure("E_QR_IMAGE")
        var sample = 1
        while ((maxOf(width, height) + sample - 1) / sample > MAX_DECODE_SIDE) sample *= 2
        val decoded = context.contentResolver.openInputStream(uri)?.use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply {
                inSampleSize = sample
                inPreferredConfig = Bitmap.Config.ARGB_8888
            })
        } ?: throw QrFailure("E_QR_IMAGE")
        return try {
            if (decoded.width !in 1..MAX_DECODE_SIDE || decoded.height !in 1..MAX_DECODE_SIDE) throw QrFailure("E_QR_IMAGE")
            val pixels = IntArray(decoded.width * decoded.height)
            decoded.getPixels(pixels, 0, decoded.width, 0, 0, decoded.width, decoded.height)
            AndroidQrCodec.decodePixels(decoded.width, decoded.height, pixels)
        } finally {
            decoded.recycle()
        }
    }

    private fun work(promise: Promise, defaultCode: String, block: () -> Unit) {
        try {
            worker.execute {
                try { block() }
                catch (error: QrFailure) { reject(promise, error.code) }
                catch (_: Exception) { reject(promise, defaultCode) }
            }
        } catch (_: Exception) { reject(promise, "E_QR_UNAVAILABLE") }
    }

    private fun reject(promise: Promise, code: String) = promise.reject(code, "QR operation failed.")

    override fun invalidate() {
        context.removeActivityEventListener(activityListener)
        main.post {
            pending?.promise?.resolve(null)
            pending = null
        }
        worker.shutdownNow()
        super.invalidate()
    }
}

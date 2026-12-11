package com.avatun.mobile

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import java.io.ByteArrayInputStream
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Base64
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.util.concurrent.Executors
import kotlin.math.max
import kotlin.math.roundToInt

/** Single consented image. No media permission, file copies, URI persistence or source metadata. */
class AvaReceiptPicker(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    companion object {
        private const val REQUEST = 6854
        private const val MAX_SOURCE_BYTES = 16 * 1024 * 1024
        private const val MAX_JPEG_BYTES = 2 * 1024 * 1024
        const val MAX_BASE64_BYTES = (MAX_JPEG_BYTES + 2) / 3 * 4
        private const val MAX_SOURCE_SIDE = 16000
        private const val MAX_SIDE = 2048
    }

    private val main = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    private var pending: Promise? = null
    private var reading = false
    private var closed = false

    override fun getName() = "AvaReceiptPicker"

    private val listener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != REQUEST) return
            main.post {
                val p = pending ?: return@post
                pending = null
                if (resultCode != Activity.RESULT_OK) {
                    p.resolve(null)
                    return@post
                }
                val uri = data?.data
                if (uri?.scheme != "content") {
                    p.reject("E_AVA_RECEIPT_IMAGE", "Invalid receipt image.")
                    return@post
                }
                reading = true
                worker.execute {
                    val result = runCatching { sanitize(uri) }
                    main.post {
                        reading = false
                        if (closed) p.reject("E_AVA_RECEIPT_IMAGE", "Photo picker closed.")
                        else result.fold({ p.resolve(it) }, { p.reject("E_AVA_RECEIPT_IMAGE", "Invalid receipt image.") })
                    }
                }
            }
        }
    }
    init { context.addActivityEventListener(listener) }

    @ReactMethod
    fun pick(promise: Promise) {
        main.post {
            val activity = context.currentActivity
            if (activity == null || activity.isFinishing || activity.isDestroyed || closed || pending != null || reading) {
                promise.reject("E_AVA_RECEIPT_IMAGE", "Photo picker unavailable.")
                return@post
            }
            pending = promise
            val legacy = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
            try {
                if (Build.VERSION.SDK_INT >= 33) {
                    try {
                        activity.startActivityForResult(Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*"), REQUEST)
                    } catch (_: android.content.ActivityNotFoundException) {
                        activity.startActivityForResult(legacy, REQUEST)
                    }
                } else activity.startActivityForResult(legacy, REQUEST)
            } catch (_: Exception) {
                pending = null
                promise.reject("E_AVA_RECEIPT_IMAGE", "Photo picker unavailable.")
            }
        }
    }

    private fun sanitize(uri: Uri): String {
        val raw = context.contentResolver.openInputStream(uri)?.use { input ->
            val bytes = ByteArrayOutputStream()
            val buffer = ByteArray(16384)
            while (true) {
                val n = input.read(buffer)
                if (n < 0) break
                require(bytes.size() + n <= MAX_SOURCE_BYTES)
                bytes.write(buffer, 0, n)
            }
            bytes.toByteArray()
        } ?: error("No image")
        val image = if (Build.VERSION.SDK_INT >= 28) decodeModern(raw) else decodeLegacy(raw)
        try {
            for (quality in intArrayOf(90, 80, 68, 55)) {
                val output = ByteArrayOutputStream()
                if (image.compress(Bitmap.CompressFormat.JPEG, quality, output) && output.size() in 1..MAX_JPEG_BYTES)
                    return Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
            }
            error("Receipt too large")
        } finally { image.recycle() }
    }

    @android.annotation.TargetApi(28)
    private fun decodeModern(raw: ByteArray): Bitmap =
        ImageDecoder.decodeBitmap(ImageDecoder.createSource(ByteBuffer.wrap(raw))) { decoder, info, _ ->
            val width = info.size.width
            val height = info.size.height
            validateSize(width, height)
            val scale = MAX_SIDE.toDouble() / max(width, height)
            if (scale < 1) decoder.setTargetSize(max(1, (width * scale).roundToInt()), max(1, (height * scale).roundToInt()))
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        }

    private fun decodeLegacy(raw: ByteArray): Bitmap {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(raw, 0, raw.size, bounds)
        validateSize(bounds.outWidth, bounds.outHeight)
        val opts = BitmapFactory.Options().apply {
            inSampleSize = 1
            while (max(bounds.outWidth, bounds.outHeight) / inSampleSize > MAX_SIDE) inSampleSize *= 2
        }
        val bitmap = BitmapFactory.decodeByteArray(raw, 0, raw.size, opts) ?: error("Cannot decode image")
        val tag = runCatching { ExifInterface(ByteArrayInputStream(raw)).getAttributeInt(
            ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL
        ) }.getOrDefault(ExifInterface.ORIENTATION_NORMAL)
        val transform = Matrix()
        when (tag) {
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> transform.setScale(-1f, 1f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> transform.setScale(1f, -1f)
            ExifInterface.ORIENTATION_ROTATE_180 -> transform.setRotate(180f)
            ExifInterface.ORIENTATION_ROTATE_90 -> transform.setRotate(90f)
            ExifInterface.ORIENTATION_ROTATE_270 -> transform.setRotate(270f)
            ExifInterface.ORIENTATION_TRANSPOSE -> { transform.setRotate(90f); transform.postScale(-1f, 1f) }
            ExifInterface.ORIENTATION_TRANSVERSE -> { transform.setRotate(-90f); transform.postScale(-1f, 1f) }
        }
        if (transform.isIdentity) return bitmap
        val upright = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, transform, true)
        if (upright !== bitmap) bitmap.recycle()
        return upright
    }

    private fun validateSize(width: Int, height: Int) {
        require(width in 1..MAX_SOURCE_SIDE && height in 1..MAX_SOURCE_SIDE && width.toLong() * height <= 80_000_000L)
    }

    override fun invalidate() {
        context.removeActivityEventListener(listener)
        main.post {
            closed = true
            pending?.resolve(null)
            pending = null
            worker.shutdownNow()
        }
        super.invalidate()
    }
}

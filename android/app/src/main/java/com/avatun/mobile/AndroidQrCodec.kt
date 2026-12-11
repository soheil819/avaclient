package com.avatun.mobile

import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.EncodeHintType
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.WriterException
import com.google.zxing.common.BitMatrix
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel

/** Pure offline codec. Caller decides whether a scanned string is importable. */
internal object AndroidQrCodec {
    const val MAX_QR_BYTES = 2953
    private val readerHints = mapOf(DecodeHintType.TRY_HARDER to true)

    fun validate(text: String): String {
        if (text.isBlank()) throw QrFailure("E_QR_EMPTY")
        if (text.length > MAX_QR_BYTES || text.toByteArray(Charsets.UTF_8).size > MAX_QR_BYTES) {
            throw QrFailure("E_QR_TOO_LARGE")
        }
        return text
    }

    fun matrix(text: String): BitMatrix {
        validate(text)
        val writer = QRCodeWriter()
        fun make(level: ErrorCorrectionLevel) = writer.encode(text, BarcodeFormat.QR_CODE, 0, 0, mapOf(
            EncodeHintType.CHARACTER_SET to "UTF-8",
            EncodeHintType.ERROR_CORRECTION to level,
            EncodeHintType.MARGIN to 4
        ))
        return try {
            make(ErrorCorrectionLevel.M)
        } catch (_: WriterException) {
            // Prefer a more resilient symbol; use the standard's larger capacity when necessary.
            try { make(ErrorCorrectionLevel.L) }
            catch (_: WriterException) { throw QrFailure("E_QR_TOO_LARGE") }
        }
    }

    fun decodePixels(width: Int, height: Int, argb: IntArray): String {
        val source = RGBLuminanceSource(width, height, argb)
        val reader = QRCodeReader()
        val decoded = try {
            reader.decode(BinaryBitmap(HybridBinarizer(source)), readerHints)
        } catch (_: com.google.zxing.ReaderException) {
            try { reader.decode(BinaryBitmap(HybridBinarizer(source.invert())), readerHints) }
            catch (_: com.google.zxing.ReaderException) { throw QrFailure("E_QR_NOT_FOUND") }
        }
        return validate(decoded.text.orEmpty())
    }
}

internal class QrFailure(val code: String) : Exception()

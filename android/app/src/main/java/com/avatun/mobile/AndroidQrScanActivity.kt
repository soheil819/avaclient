package com.avatun.mobile

import android.os.Bundle
import android.view.WindowManager
import android.widget.Button
import androidx.core.content.res.ResourcesCompat
import com.journeyapps.barcodescanner.CaptureActivity
import com.journeyapps.barcodescanner.DecoratedBarcodeView

/** The embedded CaptureActivity opens the camera only on resume after permission,
 * releases it in onPause/onDestroy, and stops decoding before returning a result. */
class AndroidQrScanActivity : CaptureActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        super.onCreate(savedInstanceState)
    }

    override fun initializeContent(): DecoratedBarcodeView {
        setContentView(R.layout.ava_qr_capture)
        val language = AvaAppLanguage.read(this)
        findViewById<Button>(R.id.ava_qr_cancel).apply {
            text = language.qrCancel
            if (language.kurdish) typeface = ResourcesCompat.getFont(context, R.font.avatun_noto_sans_arabic)
        }.setOnClickListener {
            setResult(RESULT_CANCELED)
            finish()
        }
        return findViewById(R.id.ava_qr_barcode_scanner)
    }
}

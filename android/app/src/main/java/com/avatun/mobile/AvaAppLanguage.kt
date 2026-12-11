package com.avatun.mobile

import android.content.Context
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import java.io.File

/**
 * Small preference shared with VPN services in other app processes. Publish by atomic rename so
 * readers see the old preference or the whole new preference, even if a process stops mid-write.
 */
internal object AvaAppLanguage {
    private val languages = listOf("fa", "en", "tr", "lrc", "ckb", "ru", "zh-Hans")
    private fun file(context: Context) = File(context.noBackupFilesDir, "ava-app-language.v1")

    fun set(context: Context, language: String) {
        if (language !in languages) return
        val destination = file(context)
        runCatching {
            if (destination.isFile && destination.readText() == language) return
            val pending = File.createTempFile("ava-lang-", ".tmp", destination.parentFile)
            try {
                pending.writeText(language)
                check(pending.renameTo(destination))
            } finally { pending.delete() }
        }
    }

    fun read(context: Context): AvaNativeText {
        val key = runCatching { file(context).readText() }.getOrNull()
        return AvaNativeText(key?.let(languages::indexOf)?.takeIf { it >= 0 } ?: languages.indexOf("en"))
    }
}

internal class AvaNativeText(private val index: Int) {
    val kurdish get() = index == 4
    val rtl get() = index == 0 || index == 3 || index == 4
    private fun pick(vararg lines: String) = lines[index]
    val outageWatch get() = pick("پایش قطعی‌ها", "Outage monitoring", "Kesinti izleme", "پایش قطعی‌یل", "چاودێریی پچڕان", "Мониторинг сбоев", "中断监控")
    val outageWorking get() = pick("بررسی سرورها و تونل‌های پنل مرکزی", "Checking the central panel’s servers and tunnels", "Merkezi panelde sunucular ve tüneller izleniyor", "سروریا و تونل‌یلِ پنل مرکزی بررسی موون", "سێرڤەر و تونێلەکانی پەنێڵ دەبینرێن", "Проверка серверов и туннелей центральной панели", "正在检查中央面板的服务器和隧道")
    val outageRetry get() = pick("پنل در دسترس نیست؛ دوباره تلاش می‌شود", "Panel unavailable; retrying", "Panele ulaşılamıyor; yeniden deneniyor", "پنل در دسترس نی؛ دوواره تلاش مووه", "پەنێڵ بەردەست نییە؛ هەوڵی دووبارە", "Панель недоступна; повторная попытка", "面板不可用，正在重试")
    val outageTitle get() = pick("هشدارهای قطعی", "Outage alerts", "Kesinti uyarıları", "هشدارِ قطعی‌یل", "ئاگادارییەکانی پچڕان", "Уведомления о сбоях", "中断告警")
    val outageDown get() = pick("قطعی تأیید شد", "Outage confirmed", "Kesinti doğrulandı", "قطعی تأیید وابی", "پچڕان پشتڕاست کرایەوە", "Сбой подтверждён", "已确认中断")
    val outageUp get() = pick("اتصال بازیابی شد", "Connection recovered", "Bağlantı geri geldi", "اتصال دوواره وصل وابی", "پەیوەندی گەڕایەوە", "Связь восстановлена", "连接已恢复")
    val outageServer get() = pick("سرور", "Server", "Sunucu", "سرور", "سێرڤەر", "Сервер", "服务器")
    val outageTunnel get() = pick("تونل", "Tunnel", "Tünel", "تونل", "تونێل", "Туннель", "隧道")
    val connecting get() = pick("در حال اتصال", "Connecting", "Bağlanıyor", "داره وصل مووه", "پەیوەندی دەبەسترێت", "Подключение", "正在连接")
    val quickSetup get() = pick("آواکلاینت را باز کن و یک بار دستی وصل شو", "Open avaclient and connect once", "avaclient’i aç ve bir kez bağlan", "آواکلاینتَه وا کو و یه بار وصل بو", "avaclient بکەرەوە و جارێک پەیوەست بە", "Откройте avaclient и подключитесь один раз", "请打开 avaclient 并手动连接一次")
    val quickOther get() = pick("یک VPN دیگر وصله", "Another VPN is active", "Başka bir VPN etkin", "یه VPN دیَه وصله", "VPNێکی تر چالاکە", "Активен другой VPN", "另一个 VPN 已连接")
    val quickFailed get() = pick("قطع یا وصل انجام نشد؛ اتصال رو داخل آواکلاینت بررسی کن", "Could not toggle VPN. Check the connection in avaclient.", "VPN değişmedi. Bağlantıyı avaclient’te kontrol et.", "وصل یا قطع نَوی؛ اتصالَه تو آواکلاینت بِبین", "VPN نەگۆڕدرا. پەیوەندی لە avaclient بپشکنە.", "Не удалось переключить VPN. Проверьте подключение в avaclient.", "无法切换 VPN。请在 avaclient 中检查连接。")
    val quickChoose get() = pick("انتخاب اتصال", "Choose connection", "Bağlantı seç", "جورِ وصلَه وَچین", "پەیوەندی هەڵبژێرە", "Выбрать подключение", "选择连接")
    val disconnect get() = pick("قطع اتصال", "Disconnect", "Bağlantıyı kes", "اتصال قطع کو", "پەیوەندی بپچڕە", "Отключить", "断开连接")
    val reconnecting get() = pick("در حال اتصال دوباره", "Reconnecting", "Yeniden bağlanıyor", "دوواره داره وصل مووه", "پەیوەندی دووبارە دەبەسترێت", "Повторное подключение", "正在重新连接")
    val active get() = pick("سرویس VPN فعال است", "VPN is active", "VPN etkin", "وی‌پی‌ان فعاله", "VPN چالاکە", "VPN активен", "VPN 已启用")
    val measuring get() = pick("در حال اندازه‌گیری سرعت…", "Measuring speed…", "Hız ölçülüyor…", "سرعت داره اندازه‌گیری مووه…", "خێرایی دەپێورێت…", "Измерение скорости…", "正在测速…")
    val unavailable get() = pick("سرعت در دسترس نیست", "Speed unavailable", "Hız bilgisi yok", "سرعت دیار نیه", "زانیاریی خێرایی بەردەست نییە", "Скорость недоступна", "无法获取速度")
    val download get() = pick("دانلود", "Download", "İndirme", "دانلود", "داگرتن", "Загрузка", "下载")
    val upload get() = pick("آپلود", "Upload", "Yükleme", "آپلود", "بارکردن", "Отдача", "上传")
    val ssh get() = pick("تونل نقطه‌به‌نقطهٔ OpenSSH", "OpenSSH point-to-point tunnel", "OpenSSH noktadan noktaya tüneli", "تونل نقطه‌به‌نقطهٔ OpenSSH", "تونێلی خاڵ بۆ خاڵی OpenSSH", "Туннель OpenSSH «точка-точка»", "OpenSSH 点对点隧道")
    val qrCancel get() = pick("انصراف", "Cancel", "İptal", "ولش کو", "پاشگەزبوونەوە", "Отмена", "取消")
    val qrAim get() = pick("QR را داخل کادر بگیرید", "Place the QR code inside the frame", "QR kodunu çerçevenin içine alın", "QR نه تو کادر بگیر", "کۆدی QR بخەرە ناو چوارچێوەکە", "Поместите QR-код в рамку", "将二维码放入扫描框内")
    val qrShare get() = pick("اشتراک‌گذاری QR", "Share QR code", "QR kodunu paylaş", "QR نه همرسانی کو", "هاوبەشکردنی کۆدی QR", "Поделиться QR-кодом", "分享二维码")
}

internal class AvaAppLanguagePackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(AvaAppLanguageModule(context))

    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}

internal class AvaAppLanguageModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    override fun getName() = "AvaAppLanguage"

    @ReactMethod
    fun setLanguage(language: String) { AvaAppLanguage.set(context, language) }
}

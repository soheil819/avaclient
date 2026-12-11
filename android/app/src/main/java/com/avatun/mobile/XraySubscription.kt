package com.avatun.mobile

import android.net.Uri
import android.util.Base64
import okhttp3.HttpUrl
import okhttp3.ConnectionPool
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.URI
import java.net.UnknownHostException
import java.nio.charset.CodingErrorAction
import java.nio.ByteBuffer
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLException

internal object XraySubscription {
    internal const val JSON_PREFIX = "ava-outbound:"
    private const val MAX_BODY = 2 * 1024 * 1024
    private const val MAX_ROWS = 1024
    private val controls = Regex("[\\p{Cc}\\p{Cf}]")
    private val scheme = Regex("^[A-Za-z][A-Za-z0-9+.-]{0,20}://")
    private val base64Chars = Regex("^[A-Za-z0-9+/=_-]+$")
    private val client = OkHttpClient.Builder()
        .followRedirects(false).followSslRedirects(false).retryOnConnectionFailure(false)
        .connectTimeout(7, TimeUnit.SECONDS).readTimeout(7, TimeUnit.SECONDS)
        .callTimeout(14, TimeUnit.SECONDS).build()

    // Ava's configuration endpoint can wait for two upstream reads. A fresh
    // connection also avoids carrying a TLS socket over from the status check.
    private val avaDownloadClient = client.newBuilder()
        .connectionPool(ConnectionPool(0, 1, TimeUnit.SECONDS))
        .readTimeout(16, TimeUnit.SECONDS).callTimeout(23, TimeUnit.SECONDS).build()
    // Billing runs over the same tunneled route as subscription download. Avoid
    // carrying a stale TLS socket between the status poll and a payment action.
    private val avaCustomerClient = avaDownloadClient.newBuilder().build()
    private val avaReceiptClient = avaCustomerClient.newBuilder()
        .readTimeout(20, TimeUnit.SECONDS).writeTimeout(35, TimeUnit.SECONDS)
        .callTimeout(50, TimeUnit.SECONDS).build()
    private val avaLinkPath = Regex("^/ava/sub/[A-Za-z0-9_-]{43}$")
    private val avaMmdLinkPath = Regex("^/ava/mmd/sub/[A-Za-z0-9_-]{43}$")


    data class Row(val name: String, val kind: String, val profile: String?, val nativeConfig: String? = null)
    class ImportError(val code: String) : Exception()

    private fun checkedUrl(value: String): HttpUrl {
        val raw = value.trim()
        if (raw.length !in 10..8192 || raw.any(Char::isWhitespace)) throw ImportError("E_SUB_URL")
        val parsed = try { URI(raw) } catch (_: Exception) { throw ImportError("E_SUB_URL") }
        val url = raw.toHttpUrlOrNull() ?: throw ImportError("E_SUB_URL")
        if (parsed.scheme != "https" || parsed.rawUserInfo != null || url.fragment != null ||
            url.username.isNotEmpty() || url.password.isNotEmpty()) throw ImportError("E_SUB_URL")
        return url
    }

    private data class Downloaded(val body: String, val usage: String?)
    data class Subscription(val rows: List<Row>, val usage: String?)

    // Return only bounded numeric fields; do not retain arbitrary header content.
    fun sanitizedUsage(raw: String?): String? {
        if (raw.isNullOrBlank() || raw.length > 1024) return null
        val allowed = setOf("upload", "download", "total", "expire")
        val fields = linkedMapOf<String, Long>()
        val seen = hashSetOf<String>()
        for (pair in raw.split(';')) {
            val name = pair.substringBefore('=').trim().lowercase(java.util.Locale.ROOT)
            if (name !in allowed) continue
            if (!seen.add(name)) return null
            val value = pair.substringAfter('=', "").trim()
            if (!value.matches(Regex("[0-9]{1,16}"))) continue
            val number = value.toLongOrNull() ?: continue
            if (number <= if (name == "expire") 253402300799L else 9007199254740991L) fields[name] = number
        }
        return fields.entries.joinToString(";") { (k, v) -> "$k=$v" }.ifEmpty { null }
    }

    private fun download(value: String): Downloaded {
        val original = checkedUrl(value)
        var url = original
        try {
            repeat(3) { hop ->
                val request = Request.Builder().url(url)
                    .header("User-Agent", "avaTUN/1.4.2 (Android subscription client)")
                    .header("Accept", "text/plain, application/json")
                    .header("Cache-Control", "no-store")
                    .build()
                val next = client.newCall(request).execute().use { response ->
                    if (response.code in setOf(301, 302, 303, 307, 308) && hop < 2) {
                        val target = response.header("Location")?.let(url::resolve)
                        if (target == null || !target.isHttps || target.host != original.host ||
                            target.port != original.port || target.username.isNotEmpty() ||
                            target.password.isNotEmpty() || target.fragment != null) throw ImportError("E_SUB_REDIRECT")
                        target
                    } else {
                        if (!response.isSuccessful) throw ImportError("E_SUB_HTTP")
                        val body = response.body ?: throw ImportError("E_SUB_FORMAT")
                        if (body.contentLength() > MAX_BODY) throw ImportError("E_SUB_SIZE")
                        val buffer = ByteArray(8192)
                        val bytes = ByteArrayOutputStream()
                        body.byteStream().use { stream ->
                            while (true) {
                                val n = stream.read(buffer)
                                if (n < 0) break
                                if (bytes.size() + n > MAX_BODY) throw ImportError("E_SUB_SIZE")
                                bytes.write(buffer, 0, n)
                            }
                        }
                        return Downloaded(strictText(bytes.toByteArray()), sanitizedUsage(response.header("subscription-userinfo")))
                    }
                }
                url = next
            }
        } catch (e: ImportError) { throw e }
        catch (_: SSLException) { throw ImportError("E_SUB_TLS") }
        catch (_: UnknownHostException) { throw ImportError("E_SUB_NETWORK") }
        catch (_: Exception) { throw ImportError("E_SUB_NETWORK") }
        throw ImportError("E_SUB_REDIRECT")
    }

    fun avaService(value: String, payload: JSONObject? = null, historyBefore: String? = null): String {
        val link = checkedUrl(value)
        val mmd = avaMmdLinkPath.matches(link.encodedPath)
        if ((!mmd && !avaLinkPath.matches(link.encodedPath)) || link.query != null) throw ImportError("E_AVA_LINK")
        val token = link.pathSegments.last()
        if (historyBefore != null && (payload != null || !Regex("^[A-Za-z0-9._~-]{1,160}$").matches(historyBefore)))
            throw ImportError("E_AVA_INPUT")
        val customerPath = if (mmd) "/api/v1/ava-service/mmd/customer" else "/api/v1/ava-service/customer"
        val target = link.newBuilder().encodedPath(customerPath).query(null)
            .apply { if (historyBefore != null) addQueryParameter("history_before", historyBefore) }.build()
        val request = Request.Builder().url(target)
            .header("Authorization", "Bearer " + token)
            .header("Accept", "application/json")
            .header("Cache-Control", "no-store")
            .header("Connection", "close")
        if (payload != null) request.post(payload.toString().toRequestBody("application/json".toMediaType()))
        val transport = if (payload?.optString("action") == "receipt") avaReceiptClient else avaCustomerClient
        val built = request.build()
        val readOnly = payload == null
        repeat(if (readOnly) 2 else 1) { attempt ->
            val canRetry = readOnly && attempt == 0
            try {
                transport.newCall(built).execute().use { response ->
                    if (response.code == 503 && canRetry) return@use
                    if (response.code == 404) throw ImportError("E_AVA_LINK")
                    if (!response.isSuccessful) throw ImportError(when (response.code) {
                        400, 422 -> "E_AVA_INPUT"
                        409 -> "E_AVA_CONFLICT"
                        413 -> "E_AVA_RECEIPT_SIZE"
                        429 -> "E_AVA_BUSY"
                        503 -> if (readOnly) "E_AVA_BUSY" else "E_AVA_UNCERTAIN"
                        500, 502, 504 -> if (readOnly) "E_AVA_REQUEST" else "E_AVA_UNCERTAIN"
                        else -> "E_AVA_REQUEST"
                    })
                    val malformed = if (readOnly) "E_AVA_REQUEST" else "E_AVA_UNCERTAIN"
                    if (response.header("Content-Type")?.substringBefore(';')?.lowercase() != "application/json")
                        throw ImportError(malformed)
                    val body = response.peekBody(32769).bytes()
                    if (body.size > 32768) throw ImportError(malformed)
                    return try { strictText(body) } catch (_: java.nio.charset.CharacterCodingException) {
                        throw ImportError(malformed)
                    }
                }
            } catch (_: SSLException) {
                throw ImportError("E_AVA_REQUEST")
            } catch (_: IOException) {
                if (!canRetry) throw ImportError(if (readOnly) "E_AVA_REQUEST" else "E_AVA_UNCERTAIN")
            }
            if (canRetry) Thread.sleep(300)
        }
        throw ImportError("E_AVA_REQUEST")
    }

    private fun downloadAva(link: HttpUrl): String {
        val request = Request.Builder().url(link)
            .header("Accept", "text/plain, application/json")
            .header("Cache-Control", "no-store")
            .header("Connection", "close")
            .build()
        repeat(2) { attempt ->
            try {
                avaDownloadClient.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) throw ImportError(when (response.code) {
                        404, 410 -> "E_SUB_NOT_FOUND"
                        429, 500, 502, 503, 504 -> "E_SUB_UPSTREAM"
                        else -> "E_SUB_HTTP"
                    })
                    val data = response.peekBody((MAX_BODY + 1).toLong()).bytes()
                    if (data.size > MAX_BODY) throw ImportError("E_SUB_SIZE")
                    return strictText(data)
                }
            } catch (_: SSLException) {
                throw ImportError("E_SUB_TLS")
            } catch (e: IOException) {
                if (attempt == 1) {
                    val reason = when {
                        e is java.net.SocketTimeoutException -> "timeout"
                        e is UnknownHostException -> "dns"
                        e.message?.contains("unexpected end", ignoreCase = true) == true -> "end_of_stream"
                        e.message?.contains("newline", ignoreCase = true) == true -> "response_header"
                        else -> e.javaClass.simpleName
                    }
                    android.util.Log.i("AvaSubImport", "Ava download failed: " + reason)
                    throw ImportError("E_SUB_NETWORK")
                }
            }
        }
        throw ImportError("E_SUB_NETWORK")
    }

    private fun readMmd(url:HttpUrl,accept:String,limit:Int,timeoutMillis:Long):String?{
        val request=Request.Builder().url(url).header("Accept",accept)
            .header("User-Agent","Mozilla/5.0 (Android) AvaClient")
            .header("Cache-Control","no-store").header("Connection","close").build()
        return try{
            avaDownloadClient.newCall(request).apply{timeout().timeout(timeoutMillis,TimeUnit.MILLISECONDS)}
                .execute().use{response->
                    if(!response.isSuccessful)return null
                    val body=response.peekBody((limit+1).toLong()).bytes()
                    if(body.size>limit)return null
                    strictText(body)
                }
        }catch(_:Exception){null}
    }
    private fun mmdLines(body:String):List<String>{
        val trimmed=body.trim().trimStart('\uFEFF')
        val text=if(trimmed.contains("://"))trimmed else {
            val encoded=trimmed.filterNot(Char::isWhitespace)
            if(encoded.isEmpty()||!base64Chars.matches(encoded))return emptyList()
            runCatching{strictText(Base64.decode(encoded,Base64.DEFAULT))}.getOrElse{
                runCatching{strictText(Base64.decode(encoded,Base64.URL_SAFE))}.getOrElse{return emptyList()}
            }
        }
        return text.lineSequence().map(String::trim).filter{scheme.containsMatchIn(it)}.take(MAX_ROWS+1).toList()
    }
    private fun nativeRow(entry:MmdSubscription.Profile)=Row(entry.title,entry.kind,null,
        entry.args?.let{JSONArray(it).toString()})

    private fun mmdImport(link:HttpUrl,raw:String):List<Row>?{
        val lines=mmdLines(raw)
        if(lines.size>MAX_ROWS)throw ImportError("E_SUB_SIZE")
        val parsedCards=lines.mapNotNull(MmdSubscription::card)
        val hasCarrier=lines.any { MmdSubscription.carrierLabel(it)!=null }
        val maybeHtml=raw.trimStart().startsWith("<")
        if(!hasCarrier&&lines.none{it.startsWith("wireguard://")||it.startsWith("ssh://")}&&
            !(lines.isEmpty()&&(maybeHtml||link.encodedPath.substringBeforeLast('/').endsWith("/sub"))))return null
        val htmlLink=link.newBuilder().removeAllQueryParameters("html").removeAllQueryParameters("view").build()
        val html=if(maybeHtml)raw else readMmd(htmlLink,"text/html",MAX_BODY,5000L)
        val page=html?.let { MmdSubscription.page(link,it) }
        if(page==null&&!hasCarrier)return null
        if(page==null&&hasCarrier)throw ImportError("E_MMD_DOWNLOAD")
        if(page!=null&&page.downloads.size>12)throw ImportError("E_SUB_SIZE")
        val stop=System.nanoTime()+TimeUnit.SECONDS.toNanos(16)
        val seen=HashSet<String>()
        val downloaded=page?.downloads.orEmpty().mapNotNull{download->
            val remain=TimeUnit.NANOSECONDS.toMillis(stop-System.nanoTime())
            if(remain<100)return@mapNotNull null
            val config=readMmd(download.url,"application/octet-stream, text/plain",262144,remain.coerceAtMost(4000L))
                ?:return@mapNotNull null
            val profile=MmdSubscription.downloaded(download,config,parsedCards)?:return@mapNotNull null
            profile
        }
        val replacedCarriers=downloaded.mapNotNull{it.carrier}.toSet()
        val ordinary=lines.mapIndexedNotNull{index,line->
            val card=MmdSubscription.card(line) ?: if(page!=null)MmdSubscription.legacySsh(line) else null
            if(card!=null){
                if(card in replacedCarriers)return@mapIndexedNotNull null
                val id=card.kind+"|"+card.host.lowercase()+"|"+card.port+"|"+card.user
                return@mapIndexedNotNull if(seen.add(id))nativeRow(MmdSubscription.local(card))else null
            }
            if(page!=null&&line.startsWith("wireguard://"))return@mapIndexedNotNull null
            MmdSubscription.carrierLabel(line)?.let{ label->
                return@mapIndexedNotNull nativeRow(MmdSubscription.Profile(label,label,null))
            }
            linkRow(line,index+1)
        }
        val profiles=(ordinary+downloaded.map(::nativeRow)).take(MAX_ROWS)
        // If a verified re-fetch loses a config, treat it as incomplete; never
        // silently replace the last complete encrypted profile set with partial data.
        if(page!=null&&downloaded.size!=page.downloads.size)throw ImportError("E_MMD_DOWNLOAD")
        return profiles.ifEmpty{null}
    }

    fun fetch(value: String): Subscription {
        val link = checkedUrl(value)
        val downloaded = if (link.query == null &&
            (avaLinkPath.matches(link.encodedPath)||avaMmdLinkPath.matches(link.encodedPath))) Downloaded(downloadAva(link), null) else download(value)
        return Subscription(mmdImport(link, downloaded.body) ?: parse(downloaded.body), downloaded.usage)
    }


    private fun strictText(bytes: ByteArray): String = Charsets.UTF_8.newDecoder()
        .onMalformedInput(CodingErrorAction.REPORT)
        .onUnmappableCharacter(CodingErrorAction.REPORT)
        .decode(ByteBuffer.wrap(bytes)).toString()

    private fun clean(value: String): String = value.replace(controls, "").trim().take(100)

    fun parse(body: String): List<Row> {
        val text = body.trim().trimStart('\uFEFF').trim()
        if (text.isEmpty()) throw ImportError("E_SUB_EMPTY")
        if (text.length > MAX_BODY) throw ImportError("E_SUB_SIZE")
        val decoded = if (!text.startsWith("[") && !text.startsWith("{") && !text.contains("://")) {
            val encoded = text.filterNot(Char::isWhitespace)
            if (!base64Chars.matches(encoded)) throw ImportError("E_SUB_FORMAT")
            try { strictText(Base64.decode(encoded, Base64.DEFAULT)) }
            catch (_: Exception) {
                try { strictText(Base64.decode(encoded, Base64.URL_SAFE)) }
                catch (_: Exception) { throw ImportError("E_SUB_FORMAT") }
            }
        } else text
        val content = decoded.trim().trimStart('\uFEFF').trim()
        val rows = if (content.startsWith("[") || content.startsWith("{")) {
            try {
                when (val json = JSONTokener(content).nextValue()) {
                    is JSONArray -> {
                        if (json.length() > MAX_ROWS) throw ImportError("E_SUB_SIZE")
                        (0 until json.length()).mapNotNull { i -> when(val entry = json.opt(i)) {
                            is JSONObject -> jsonRow(entry, i + 1)
                            is String -> linkRow(entry.trim(), i + 1)
                            else -> Row("کانفیگ ${i + 1}", "JSON", null)
                        } }
                    }
                    is JSONObject -> listOf(jsonRow(json, 1))
                    else -> emptyList()
                }
            } catch (e: ImportError) { throw e }
            catch (_: Exception) { throw ImportError("E_SUB_FORMAT") }
        } else {
            if (content.startsWith("<")) throw ImportError("E_SUB_FORMAT")
            val candidates = content.lineSequence().map(String::trim)
                .filter { scheme.containsMatchIn(it) && !it.startsWith("http://") && !it.startsWith("https://") }
                .take(MAX_ROWS + 1).toList()
            if (candidates.size > MAX_ROWS) throw ImportError("E_SUB_SIZE")
            candidates.mapIndexedNotNull { i, link -> linkRow(link, i + 1) }
        }
        if (rows.isEmpty()) throw ImportError("E_SUB_EMPTY")
        return rows
    }

    private val shareKinds = setOf("vless", "vmess", "trojan", "ss", "socks", "socks5", "hy2", "hysteria2")
    private val protocols = setOf("vless", "vmess", "trojan", "shadowsocks", "socks", "hysteria")
    private val transportFields = setOf("xhttpSettings", "splithttpSettings", "rawSettings", "tcpSettings",
        "wsSettings", "grpcSettings", "httpupgradeSettings", "httpSettings", "kcpSettings", "hysteriaSettings")
    private val transports = setOf("xhttp", "splithttp", "raw", "tcp", "ws", "grpc", "httpupgrade", "http", "h2", "kcp", "hysteria")

    fun isShareLink(text: String): Boolean =
        scheme.find(text)?.value?.removeSuffix("://") in shareKinds &&
            text.length in 10..XrayIpc.MAX_CONFIG && !text.any(Char::isWhitespace)

    // Some subscription generators wrap quota/expiry banners in dummy share
    // links. Recognize the explicit banner, not countries, IPs or arbitrary labels.
    private val quotaBanner = Regex("""(?:^|\s)مانده[ٔ‌ی]?[\s\u200c]+حجم[\s\u200c]+و[\s\u200c]+تاریخ(?:$|[\s:：|·])""")
    private val quotaValue = Regex("""∞|\b(?:day|days|gb|tb|mb)\b|نامحدود|منقضی""", RegexOption.IGNORE_CASE)

    private fun isQuotaBanner(name: String): Boolean {
        val normalized = name.replace('ي', 'ی').replace('ك', 'ک')
        return quotaBanner.containsMatchIn(normalized) && quotaValue.containsMatchIn(normalized)
    }

    private fun linkRow(link: String, number: Int): Row? {
        val kind = scheme.find(link)?.value?.removeSuffix("://")?.uppercase() ?: return null
        val uri = Uri.parse(link)
        val name = clean(uri.fragment.orEmpty()).ifEmpty { "$kind $number" }
        if (isQuotaBanner(name)) return Row(name, "INFO", null)
        val allowed = isShareLink(link) && runCatching {
            listOf("allowInsecure", "insecure", "skip-cert-verify").none {
                uri.getQueryParameter(it)?.lowercase() in setOf("1", "true", "yes")
            }
        }.getOrDefault(false)
        return Row(name, kind, if (allowed) link else null)
    }

    private fun jsonRow(profile: JSONObject, number: Int): Row {
        val outbounds = profile.optJSONArray("outbounds")
        val primary = outbounds?.optJSONObject(0) ?: profile
        val knownHelper = setOf("freedom", "blackhole", "dns")
        val independent = outbounds == null || (1 until outbounds.length()).all {
            outbounds.optJSONObject(it)?.optString("protocol") in knownHelper
        }
        val protocol = clean(primary.optString("protocol", "JSON")).uppercase().ifEmpty { "JSON" }
        val name = clean(profile.optString("remarks", "")).ifEmpty { "$protocol $number" }
        if (isQuotaBanner(name)) return Row(name, "INFO", null)
        val encoded = try {
            if (!independent) null else (JSON_PREFIX + checkedOutbound(primary).toString())
                .takeIf { it.length <= XrayIpc.MAX_CONFIG }
        } catch (_: Exception) { null }
        return Row(name, protocol, encoded)
    }

    // Imported configuration is treated as data. Never forward root listeners,
    // observatories, DNS overrides or environment options from a subscription.
    fun checkedOutbound(primary: JSONObject): JSONObject {
        val protocol = primary.optString("protocol")
        require(protocol in protocols && !primary.has("proxySettings") && !primary.has("sendThrough"))
        val settings = primary.optJSONObject("settings") ?: error("missing outbound settings")
        val src = primary.optJSONObject("streamSettings")
        val safe = JSONObject().put("protocol", protocol).put("settings", settings)
        val security = src?.optString("security", "none") ?: "none"
        require(security != "none" || protocol in setOf("vmess", "shadowsocks", "socks"))
        require(!settings.has("reverse") && !settings.has("proxySettings") && !settings.has("dialerProxy"))
        if (src != null) safe.put("streamSettings", checkedStream(src, false))
        primary.optJSONObject("mux")?.let { mux ->
            require(mux.keys().asSequence().all { it in setOf("enabled", "concurrency", "xudpConcurrency", "xudpProxyUDP443") })
            safe.put("mux", mux)
        }
        return safe
    }

    private fun checkedStream(stream: JSONObject, isDownload: Boolean): JSONObject {
        val network = stream.optString("network", if (isDownload) "xhttp" else "raw")
        val security = stream.optString("security", "none")
        require(network in transports && security in setOf("tls", "reality", "none"))
        // Xray's split dialer expects a SplitHTTP transport for the download leg.
        require(!isDownload || network in setOf("xhttp", "splithttp"))
        val keys = transportFields + setOf("network", "security", "realitySettings", "tlsSettings")
        require(stream.keys().asSequence().all { it in keys || (isDownload && it in setOf("address", "port")) })
        val safe = JSONObject().put("network", network).put("security", security)
        if (isDownload) {
            require(security in setOf("tls", "reality"))
            val host = stream.optString("address")
            require(host.length in 1..253 && !host.any { it.isWhitespace() || it in "/@?#" })
            val port = stream.optInt("port")
            require(port in 1..65535)
            safe.put("address", host).put("port", port)
        }
        if (security == "tls") {
            val tls = JSONObject(stream.optJSONObject("tlsSettings")?.toString() ?: "{}")
            require(!tls.optBoolean("allowInsecure"))
            require(tls.keys().asSequence().all { it in setOf("serverName", "alpn", "fingerprint", "minVersion",
                "maxVersion", "allowInsecure", "echConfigList", "pinnedPeerCertificateChainSha256",
                "pinnedPeerCertSha256", "verifyPeerCertInNames") })
            safe.put("tlsSettings", tls.put("allowInsecure", false))
        } else if (security == "reality") {
            val reality = JSONObject(stream.getJSONObject("realitySettings").toString())
            require(reality.keys().asSequence().all { it in setOf("fingerprint", "serverName", "password",
                "publicKey", "shortId", "spiderX", "mldsa65Verify", "show") })
            safe.put("realitySettings", reality.put("show", false))
        }
        for (field in transportFields) {
            if (!stream.has(field)) continue
            val options = JSONObject(stream.getJSONObject(field).toString())
            val extra = options.optJSONObject("extra")
            val outerDownload = options.has("downloadSettings")
            if (outerDownload || extra?.has("downloadSettings") == true) {
                require(!isDownload && field in setOf("xhttpSettings", "splithttpSettings"))
                require(!(outerDownload && extra?.has("downloadSettings") == true))
                if (options.has("extra") && options.isNull("extra")) options.remove("extra")
                require(!options.has("extra") || extra != null)
                val owner = if (outerDownload) options else requireNotNull(extra)
                val checked = checkedStream(owner.getJSONObject("downloadSettings"), true)
                // When extra exists, the pinned core reads settings from extra and
                // keeps only host/path/mode from the outer object. Preserve the
                // validated download leg instead of silently turning into one route.
                if (outerDownload && extra != null) {
                    options.remove("downloadSettings")
                    extra.put("downloadSettings", checked)
                } else owner.put("downloadSettings", checked)
            }
            safe.put(field, options)
        }
        return safe
    }
}

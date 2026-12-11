package com.avatun.mobile

import android.system.Os
import android.system.OsConstants
import org.json.JSONArray
import org.json.JSONObject
import java.net.IDN
import java.util.Locale

internal data class XrayRouting private constructor(
    private val domainStrategy: String,
    private val rules: List<Rule>,
) {
    internal data class Rule(val tag: String, val domains: List<String>, val ips: List<String>)
    val enabled: Boolean get() = rules.any { it.domains.isNotEmpty() || it.ips.isNotEmpty() }

    fun sniffing(): JSONObject =
        JSONObject().put("enabled", true).put("routeOnly", true)
            .put("destOverride", JSONArray(listOf("http", "tls", "quic")))

    fun apply(core: JSONObject, outbounds: JSONArray) {
        if (!enabled) return
        val entries = JSONArray()
        rules.forEach { rule ->
            // Build distinct conditions; a combined object would incorrectly require both.
            if (rule.domains.isNotEmpty()) entries.put(JSONObject().put("type", "field")
                .put("domain", JSONArray(rule.domains)).put("outboundTag", rule.tag))
            if (rule.ips.isNotEmpty()) entries.put(JSONObject().put("type", "field")
                .put("ip", JSONArray(rule.ips)).put("outboundTag", rule.tag))
        }
        if (rules.any { it.tag == "direct" && (it.domains.isNotEmpty() || it.ips.isNotEmpty()) })
            outbounds.put(JSONObject().put("protocol", "freedom").put("tag", "direct"))
        if (rules.any { it.tag == "blocked" && (it.domains.isNotEmpty() || it.ips.isNotEmpty()) })
            outbounds.put(JSONObject().put("protocol", "blackhole").put("tag", "blocked"))
        // The first outbound is the explicit proxy; the default cannot bypass it.
        core.put("routing", JSONObject().put("domainStrategy", domainStrategy).put("rules", entries))
    }

    companion object {
        fun parse(source: JSONObject): XrayRouting {
            val strategy = source.optString("domainStrategy", "AsIs")
            require(strategy in setOf("AsIs", "IPIfNonMatch", "IPOnDemand"))
            val order = when (source.optString("routeOrder", "block-first")) {
                "block-first" -> listOf("blocked", "direct", "proxy")
                "proxy-first" -> listOf("proxy", "blocked", "direct")
                else -> error("invalid routing order")
            }
            return XrayRouting(strategy, order.map { tag ->
                val raw = source.optString("route_$tag")
                require(raw.length <= 2048)
                val entries = raw.split(Regex("[,\\s]+")).filter(String::isNotBlank).distinct()
                require(entries.size <= 64)
                val ips = mutableListOf<String>()
                val domains = mutableListOf<String>()
                entries.forEach { entry ->
                    val ip = normalizedIp(entry)
                    if (ip != null) ips.add(ip)
                    else {
                        require(entry.length in 1..253 && !entry.any { it in ":/?#@%^=" } &&
                            entry.count { it == '.' } >= 1 && !entry.all { it.isDigit() || it == '.' })
                        val ascii = IDN.toASCII(entry.removePrefix("*.").trimEnd('.'), IDN.USE_STD3_ASCII_RULES)
                        require(ascii.isNotBlank())
                        domains.add("domain:" + ascii.lowercase(Locale.ROOT))
                    }
                }
                Rule(tag, domains, ips)
            })
        }

        private fun normalizedIp(entry: String): String? {
            val pieces = entry.split('/', limit = 3)
            if (pieces.size > 2 || pieces[0].isBlank() || '%' in pieces[0]) return null
            val addr = pieces[0]
            val v4 = runCatching { Os.inet_pton(OsConstants.AF_INET, addr) }.getOrNull()
            val v6 = if (v4 == null && ':' in addr) runCatching { Os.inet_pton(OsConstants.AF_INET6, addr) }.getOrNull() else null
            val address = v4 ?: v6 ?: return null
            val max = if (v4 != null) 32 else 128
            val prefix = if (pieces.size == 2) pieces[1].toIntOrNull() ?: error("invalid prefix") else max
            require(prefix in 0..max)
            return "${address.hostAddress}/$prefix"
        }
    }
}

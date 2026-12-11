package com.avatun.mobile

import android.net.VpnService
import android.system.Os
import android.system.OsConstants
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import org.json.JSONArray
import org.json.JSONObject

internal data class XrayClientOptions(
    val mtu: Int,
    val dns: List<String>,
    val ipv6: Boolean,
    val appMode: String,
    val packages: List<String>,
    val probeUrl: String,
    val probeTimeout: Int,
    val probeMethod: String,
    val probeMode: String,
    val routing: XrayRouting,
    val localProxy: XrayLocalProxy?,
) {
    companion object {
        const val MAX_LENGTH = 16000
        private val packageName = Regex("^[A-Za-z0-9_]+(?:\\.[A-Za-z0-9_]+)+$")
        fun parse(source: String?): XrayClientOptions {
            require(source == null || source.length <= MAX_LENGTH)
            val json = if (source.isNullOrEmpty()) JSONObject() else JSONObject(source)
            val mtu = json.optInt("mtu", 1400)
            require(mtu in 1280..1500)
            val ipv6 = json.optBoolean("ipv6", true)
            val servers = json.optString("dns", "1.1.1.1").split(Regex("[,\\s]+"))
                .map(String::trim).filter(String::isNotEmpty).distinct()
            require(servers.size in 1..4)
            require(servers.all { numericAddress(it, ipv6) })
            val appMode = json.optString("appMode", "all")
            require(appMode in setOf("all", "include", "exclude"))
            val apps = json.optJSONArray("packages") ?: JSONArray()
            require(apps.length() <= 120)
            val packages = (0 until apps.length()).map(apps::getString).distinct()
            require(packages.all { it.length <= 160 && packageName.matches(it) })
            require(appMode != "include" || packages.isNotEmpty())
            val url = json.optString("probeUrl", "https://www.gstatic.com/generate_204").trim()
            val timeout = json.optInt("probeTimeout", 7)
            require(timeout in 5..15)
            val method = json.optString("probeMethod", "GET")
            val mode = json.optString("probeMode", "keepalive")
            require(method in setOf("GET", "HEAD") && mode in setOf("keepalive", "double", "single"))
            require(url.length in 10..1024 && url.none(Char::isWhitespace))
            val http = requireNotNull(url.toHttpUrlOrNull())
            require(http.username.isEmpty() && http.password.isEmpty() && http.fragment == null)
            return XrayClientOptions(mtu, servers, ipv6, appMode, packages, http.toString(), timeout, method, mode, XrayRouting.parse(json), XrayLocalProxy.parse(json))
        }

        private fun numericAddress(value: String, ipv6: Boolean): Boolean {
            if (value.length > 45 || '%' in value) return false
            return runCatching { Os.inet_pton(OsConstants.AF_INET, value) != null }.getOrDefault(false) ||
                (ipv6 && runCatching { Os.inet_pton(OsConstants.AF_INET6, value) != null }.getOrDefault(false))
        }
    }

    fun apply(builder: VpnService.Builder): VpnService.Builder {
        builder.setMtu(mtu).addAddress("172.29.244.2", 30).addRoute("0.0.0.0", 0)
        if (ipv6) builder.addAddress("fd6f:6176:6174:756e::2", 64).addRoute("::", 0)
        dns.forEach { builder.addDnsServer(it) }
        when (appMode) {
            "include" -> packages.forEach { builder.addAllowedApplication(it) }
            "exclude" -> packages.forEach { builder.addDisallowedApplication(it) }
        }
        return builder
    }
}

package com.avatun.mobile

import org.json.JSONArray
import org.json.JSONObject
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket

internal data class XrayLocalProxy private constructor(val socks: Int, val http: Int) {
    // Loopback only. No wildcard, interface selection, UDP or settings from a subscription.
    fun appendTo(inbounds: JSONArray) {
        inbounds.put(inbound("socks", socks, JSONObject().put("auth", "noauth").put("udp", false)))
        inbounds.put(inbound("http", http, JSONObject()))
    }

    private fun inbound(protocol: String, port: Int, settings: JSONObject) = JSONObject()
        .put("listen", HOST).put("port", port).put("protocol", protocol)
        .put("tag", "ava-local-$protocol").put("settings", settings)

    fun checkPorts() {
        val loopback = InetAddress.getByAddress(byteArrayOf(127, 0, 0, 1))
        ServerSocket().use { first ->
            first.reuseAddress = true
            first.bind(InetSocketAddress(loopback, socks))
            ServerSocket().use { second ->
                second.reuseAddress = true
                second.bind(InetSocketAddress(loopback, http))
            }
        }
    }

    companion object {
        const val HOST = "127.0.0.1"
        fun parse(source: JSONObject): XrayLocalProxy? {
            if (!source.has("localProxy") || source.isNull("localProxy")) return null
            val obj = source.getJSONObject("localProxy")
            require(obj.length() == 2)
            fun port(key: String): Int {
                val n = obj.get(key) as? Number ?: error("Invalid port")
                val value = n.toInt()
                require(value in 1024..65535 && value.toDouble() == n.toDouble())
                return value
            }
            val socks = port("socks")
            val http = port("http")
            require(socks != http)
            return XrayLocalProxy(socks, http)
        }
    }
}

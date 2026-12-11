package com.avatun.mobile

import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import java.net.IDN
import java.net.Inet6Address
import java.net.InetAddress

internal class SshVpnProfile private constructor(
    val host: String, val port: Int, val username: String, val hostKey: String,
    val password: String, val privateKey: String, val passphrase: String, val local: Address,
    val local6: Address?, val dns: List<String>, val mtu: Int, val remoteTun: Int
) {
    class Address(val address: String, val prefix: Int)
    companion object {
        const val MAX_CONFIG = 32768
        private val keys = setOf("host", "port", "username", "hostKey", "password", "privateKey",
            "passphrase", "localCidr", "localIpv6Cidr", "dns", "mtu", "remoteTun")
        private val hostKeyRe = Regex("SHA256:[A-Za-z0-9+/]{43}")
        private val usernameRe = Regex("[A-Za-z0-9._@+-]{1,128}")
        private val v4 = Regex("(0|[1-9][0-9]{0,2})(\\.(0|[1-9][0-9]{0,2})){3}")
        private val v6 = Regex("[0-9a-fA-F:.]{2,45}")
        private fun ip(s: String): String? {
            if (v4.matches(s)) return s.takeIf { it.split('.').all { unit -> unit.toInt() <= 255 } }
            if (!s.contains(':') || !v6.matches(s)) return null
            return runCatching { InetAddress.getByName(s) as? Inet6Address }.getOrNull()?.hostAddress
        }
        private fun cidr(s: String, ipv6: Boolean): Address {
            val parts = s.split('/')
            require(parts.size == 2 && parts[1].matches(Regex("[0-9]{1,3}")))
            val address = ip(parts[0]) ?: error("invalid address")
            require(address.contains(':') == ipv6)
            val prefix = parts[1].toInt()
            require(prefix in 1..(if (ipv6) 128 else 32))
            return Address(address, prefix)
        }
        fun parse(source: String): SshVpnProfile {
            require(source.length in 2..MAX_CONFIG)
            val tokener = JSONTokener(source)
            val obj = tokener.nextValue() as JSONObject
            require(tokener.nextClean() == '\u0000' && obj.keys().asSequence().all { it in keys })
            fun string(name: String): String = if (!obj.has(name)) "" else obj.get(name) as String
            fun integer(name: String, default: Int): Int = if (!obj.has(name)) default else obj.get(name) as Int
            val rawHost = string("host").trim()
            require(rawHost.length in 1..253 && rawHost.none { it.isWhitespace() || it.isISOControl() })
            val host = ip(rawHost) ?: IDN.toASCII(rawHost, IDN.USE_STD3_ASCII_RULES).also {
                require(it.length in 1..253 && it.trimEnd('.').split('.').all { part -> part.length in 1..63 })
            }
            val port = integer("port", 22).also { require(it in 1..65535) }
            val user = string("username").also { require(usernameRe.matches(it) && !it.startsWith('-')) }
            val hostKey = string("hostKey").trim().also { require(hostKeyRe.matches(it)) }
            val password = string("password").also { require(it.toByteArray(Charsets.UTF_8).size <= 1024 && '\u0000' !in it) }
            val privateKey = string("privateKey").also {
                require(it.length <= 24576 && it.all { c -> c == '\n' || c == '\r' || c in ' '..'~' })
            }
            val passphrase = string("passphrase").also {
                require(it.toByteArray(Charsets.UTF_8).size <= 1024 && '\u0000' !in it)
            }
            require((password.isEmpty()) != (privateKey.isEmpty()) && (passphrase.isEmpty() || privateKey.isNotEmpty()))
            val local = cidr(string("localCidr").trim(), false)
            val local6 = string("localIpv6Cidr").trim().ifEmpty { null }?.let { cidr(it, true) }
            val arr = (obj.get("dns") as JSONArray).also { require(it.length() in 1..4) }
            val dns = List(arr.length()) { index ->
                val address = ip((arr[index] as String).trim()) ?: error("invalid DNS server")
                require(!address.contains(':') || local6 != null)
                address
            }.distinct()
            val mtu = integer("mtu", 1400).also { require(it in (if (local6 == null) 576 else 1280)..1500) }
            val remoteTun = integer("remoteTun", -1).also { require(it in -1..255) }
            return SshVpnProfile(host, port, user, hostKey, password, privateKey, passphrase, local, local6, dns, mtu, remoteTun)
        }
    }
}

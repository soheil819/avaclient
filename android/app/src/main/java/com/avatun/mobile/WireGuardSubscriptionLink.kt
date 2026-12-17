package com.avatun.mobile

import com.wireguard.config.Config
import java.net.URI
import java.net.URLDecoder
import java.util.Locale

/** Converts a standard WireGuard share link into a validated wg-quick profile. */
internal object WireGuardSubscriptionLink {
    data class Profile(val name: String, val config: String)

    private val controls = Regex("[\\p{Cc}\\p{Cf}]")
    private val known = setOf("publickey", "presharedkey", "address", "allowedips", "dns", "mtu", "keepalive", "reserved",
        "name", "remarks", "remark", "title", "ps")
    private val nameKeys = listOf("remarks", "remark", "ps", "name", "title")

    private fun decode(value: String): String = URLDecoder.decode(value.replace("+", "%2B"), "UTF-8")

    fun parse(link: String, number: Int): Profile? = runCatching {
        require(link.length in 20..8192 && !controls.containsMatchIn(link))
        val uri = URI(link)
        require(uri.scheme.equals("wireguard", true) && uri.rawUserInfo != null)
        require(uri.rawPath.orEmpty() in setOf("", "/") && uri.port in 1..65535)
        val host = requireNotNull(uri.host).removeSurrounding("[", "]")
        require(host.length in 1..253 && !controls.containsMatchIn(host) && !host.any(Char::isWhitespace))
        val privateKey = decode(uri.rawUserInfo)
        require(privateKey.length in 43..44 && !controls.containsMatchIn(privateKey))

        val query = requireNotNull(uri.rawQuery)
        val params = linkedMapOf<String, String>()
        query.split('&').forEach { pair ->
            val parts = pair.split('=', limit = 2)
            require(parts.size == 2)
            val key = decode(parts[0]).lowercase(Locale.ROOT)
            val value = decode(parts[1])
            require(key in known && key !in params && value.length <= 2048 && !controls.containsMatchIn(value))
            params[key] = value
        }
        params["reserved"]?.let { reserved ->
            val bytes = reserved.split(',').map { it.trim().toIntOrNull() }
            require(bytes.size == 3 && bytes.all { it == 0 })
        }
        val publicKey = requireNotNull(params["publickey"])
        val address = requireNotNull(params["address"])
        val allowedIps = requireNotNull(params["allowedips"])
        val endpoint = if (':' in host) "[$host]:${uri.port}" else "$host:${uri.port}"
        val config = buildString {
            appendLine("[Interface]")
            appendLine("PrivateKey = $privateKey")
            appendLine("Address = $address")
            params["dns"]?.let { appendLine("DNS = $it") }
            params["mtu"]?.let { appendLine("MTU = $it") }
            appendLine("[Peer]")
            appendLine("PublicKey = $publicKey")
            params["presharedkey"]?.let { appendLine("PresharedKey = $it") }
            appendLine("Endpoint = $endpoint")
            appendLine("AllowedIPs = $allowedIps")
            params["keepalive"]?.let { appendLine("PersistentKeepalive = $it") }
        }
        Config.parse(config.reader().buffered()).also { require(it.peers.isNotEmpty()) }
        val fragmentName = uri.rawFragment?.let(::decode)?.replace(controls, "")?.trim().orEmpty()
            .takeUnless { it.equals("Subscription profile", true) || it.matches(Regex("(?i)^WireGuard\\s+\\d+$")) }.orEmpty()
        val name = fragmentName
            .ifEmpty { nameKeys.asSequence().mapNotNull { params[it]?.replace(controls, "")?.trim() }
                .firstOrNull { it.isNotBlank() && !it.equals("Subscription profile", true) }.orEmpty() }
            .ifEmpty { "WireGuard $number" }.take(100)
        Profile(name, config)
    }.getOrNull()
}

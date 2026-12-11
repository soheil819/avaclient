package com.avatun.mobile

import java.util.Locale

// Transport remains the upstream engine. This gate intentionally rejects unsafe, file-backed,
// platform-specific, or ambiguous directives instead of executing or silently changing them.
internal fun validateOpenVpnProfile(input: String): String? {
    if (input.length !in 1..131_072 || input.any { it.code < 32 && it !in "\r\n\t" || it.code == 127 }) return null
    val normalized = input.trimStart('\uFEFF').replace("\r\n", "\n")
    if ('\r' in normalized) return null
    val insideAllowed = setOf("ca", "cert", "key", "tls-auth", "tls-crypt", "tls-crypt-v2", "extra-certs")
    val engineValues = setOf(
        "proto", "port", "remote", "remote-random", "remote-random-hostname", "nobind",
        "resolv-retry", "connect-retry", "connect-retry-max", "persist-key", "persist-tun",
        "ping", "ping-restart", "ping-exit", "keepalive", "explicit-exit-notify", "auth",
        "cipher", "data-ciphers", "data-ciphers-fallback", "auth-nocache", "auth-retry",
        "tls-cipher", "tls-ciphersuites", "tls-version-min", "tls-version-max",
        "verify-x509-name", "peer-fingerprint", "key-direction", "reneg-sec", "reneg-bytes",
        "tun-mtu", "mssfix", "sndbuf", "rcvbuf", "verb", "mute", "pull", "route",
        "route-ipv6", "route-nopull", "route-delay", "route-metric", "redirect-gateway",
        "redirect-private", "ifconfig", "ifconfig-ipv6", "topology", "dhcp-option",
        "block-ipv6", "allow-compression", "tls-cert-profile", "setenv",
    )
    val opening = Regex("^<([a-z0-9-]+)>$")
    val closing = Regex("^</([a-z0-9-]+)>$")
    val sep = Regex("[ \t]+")
    var inline: String? = null
    val seen = mutableSetOf<String>()
    var dev = false
    var remote = false
    var remoteCert = false
    var fingerprint = false
    for (raw in normalized.lineSequence()) {
        val line = raw.trim()
        if (line.length > 8192) return null
        if (inline != null) {
            if (closing.matchEntire(line)?.groupValues?.get(1) == inline) inline = null
            else if ('<' in line || '>' in line) return null
            continue
        }
        if (line.isEmpty() || line.startsWith("#") || line.startsWith(";")) continue
        val tag = opening.matchEntire(line)?.groupValues?.get(1)
        if (tag != null) {
            if (tag !in insideAllowed || !seen.add(tag)) return null
            inline = tag
            continue
        }
        if ('<' in line || '>' in line || '\\' in line) return null
        // Reject quoted directives, comments after arguments, and --option aliases to eliminate ambiguity.
        val keyword = line.substringBefore(' ').substringBefore('\t')
        val args = line.removePrefix(keyword).trim()
        val words = if (args.isEmpty()) emptyList() else args.split(sep)
        if (keyword != keyword.lowercase(Locale.ROOT) || keyword.startsWith("-") || ('#' in args) || (';' in args)) return null
        when (keyword) {
            "client", "pull", "tls-client", "auth-user-pass" -> if (words.isNotEmpty()) return null
            "dev" -> { if (words != listOf("tun") || dev) return null; dev = true }
            "dev-type" -> if (words != listOf("tun")) return null
            "remote" -> {
                if (words.size !in 1..3 || !words[0].matches(Regex("[A-Za-z0-9_.:\\[\\]-]{1,253}")) ||
                    (words.size >= 2 && words[1].toIntOrNull() !in 1..65535) ||
                    (words.size == 3 && !validOpenVpnProto(words[2]))) return null
                remote = true
            }
            "proto" -> if (!validOpenVpnProto(words.singleOrNull())) return null
            "remote-cert-tls" -> { if (words != listOf("server") || remoteCert) return null; remoteCert = true }
            "peer-fingerprint" -> {
                if (words.size != 1 || !words[0].matches(Regex("(?i)([a-f0-9]{2}:){31}[a-f0-9]{2}"))) return null
                fingerprint = true
            }
            "allow-compression" -> if (words != listOf("no")) return null
            "tls-cert-profile" -> if (words != listOf("preferred") && words != listOf("suiteb")) return null
            "tls-version-min", "tls-version-max" -> if (words.singleOrNull() !in setOf("1.2", "1.3")) return null
            "setenv" -> {
                // Some OpenVPN 2 exporters mark the negotiation hint optional for
                // OpenVPN 3. Accept exactly this hint, not arbitrary optional options.
                if (words != listOf("CLIENT_CERT", "0") &&
                    !(words.size == 3 && words.take(2) == listOf("opt", "data-ciphers") &&
                      words[2].length <= 127 && words[2].matches(Regex("[A-Za-z0-9-]+(?::[A-Za-z0-9-]+)*")))) return null
            }
            else -> if (keyword !in engineValues) return null
        }
    }
    if (inline != null || !dev || !remote || !remoteCert || ("ca" !in seen && !fingerprint)) return null
    return normalized
}

private fun validOpenVpnProto(value: String?): Boolean = value in setOf("udp", "udp4", "udp6", "tcp", "tcp-client", "tcp4", "tcp6", "tcp4-client", "tcp6-client")

// Called only with a validated, self-contained profile.
internal fun openVpnRequiresCredentials(profile: String): Boolean {
    var inline = false
    for (raw in profile.lineSequence()) {
        val line = raw.trim()
        if (line.startsWith("<")) inline = !line.startsWith("</")
        else if (!inline && line == "auth-user-pass") return true
    }
    return false
}

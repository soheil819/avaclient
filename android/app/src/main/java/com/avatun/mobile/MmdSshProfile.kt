package com.avatun.mobile

import android.os.Bundle
import android.util.Base64

// Not a data class: the password must never appear in auto-generated toString.
internal class MmdSshProfile private constructor(
    val host: String, val port: Int, val username: String, val password: String, val fingerprint: String,
) {
    fun bundle() = Bundle().apply {
        putString("host", host)
        putInt("port", port)
        putString("username", username)
        putString("password", password)
        putString("fingerprint", fingerprint)
    }

    companion object {
        private val hostShape = Regex("[A-Za-z0-9._:-]{1,253}")
        private val keyShape = Regex("SHA256:[A-Za-z0-9+/]{43}")

        fun validEndpoint(host: String, port: Int): Boolean =
            port in 1..65535 && hostShape.matches(host) && !host.startsWith("-") &&
                !host.startsWith(".") && !host.endsWith(".") &&
                (!host.contains(":") || (host.contains("::") || host.count { it == ':' } >= 3))

        fun create(host: String, port: Int, username: String, password: String, fingerprint: String): MmdSshProfile? {
            if (!validEndpoint(host, port) ||
                username.isEmpty() || username.toByteArray().size > 255 || username.any { it.isISOControl() } ||
                password.isEmpty() || password.toByteArray().size > 512 || password.any { it == '\u0000' } ||
                !keyShape.matches(fingerprint)) return null
            val flags = Base64.NO_WRAP or Base64.NO_PADDING
            val b = runCatching { Base64.decode(fingerprint.removePrefix("SHA256:"), flags) }.getOrNull()
                ?: return null
            if (b.size != 32 || "SHA256:" + Base64.encodeToString(b, flags) != fingerprint) return null
            return MmdSshProfile(host, port, username, password, fingerprint)
        }

        fun read(bundle: Bundle) = create(bundle.getString("host").orEmpty(), bundle.getInt("port"),
            bundle.getString("username").orEmpty(), bundle.getString("password").orEmpty(),
            bundle.getString("fingerprint").orEmpty())
    }
}

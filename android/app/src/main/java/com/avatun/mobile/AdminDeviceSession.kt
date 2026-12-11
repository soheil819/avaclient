package com.avatun.mobile

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import org.json.JSONObject
import java.io.File
import java.net.URI
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.net.ssl.HttpsURLConnection

/** Not a panel password or session cookie; this revocable credential restores one admin login. */
internal class AdminDeviceSession(context: Context) {
    private val lock = sharedLock
    private companion object { val sharedLock = Any() }

    private val storage = AtomicFile(File(context.noBackupFilesDir, "admin-device-session.v1"))
    private val alias = "avaclient.admin.device.v1"
    private val format = "AES/GCM/NoPadding"
    private val tokenPattern = Regex("[A-Za-z0-9_-]{43}")
    private val cookiePattern = Regex("tunnelmgr_session=[A-Za-z0-9_-]{43}(;.*)?", RegexOption.IGNORE_CASE)

    private fun store() = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    private fun panel(input: String): URI {
        val uri = URI(input)
        require(uri.scheme.equals("https", true) && uri.host != null && uri.userInfo == null &&
            uri.rawQuery == null && uri.rawFragment == null && uri.rawPath.matches(Regex("(/[A-Za-z0-9_-]+)*/?")) &&
            (uri.port == -1 || uri.port in 1..65535))
        return uri
    }

    fun save(base: String, token: String): Unit = synchronized(lock) {
        panel(base)
        require(tokenPattern.matches(token))
        val current = store().getKey(alias, null) as? SecretKey ?: KeyGenerator
            .getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
                init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setRandomizedEncryptionRequired(true).build())
            }.generateKey()
        val cipher = Cipher.getInstance(format).apply { init(Cipher.ENCRYPT_MODE, current) }
        check(cipher.iv.size == 12)
        val plain = JSONObject().put("panel", base).put("key", token).toString().toByteArray()
        try {
            val stream = storage.startWrite()
            try { stream.write(cipher.iv); stream.write(cipher.doFinal(plain)); storage.finishWrite(stream) }
            catch (e: Exception) { storage.failWrite(stream); throw e }
        } finally { plain.fill(0) }
    }

    private fun read(): Pair<String, String>? = synchronized(lock) {
        val stream = try { storage.openRead() } catch (e: java.io.FileNotFoundException) {
            if (storage.baseFile.exists()) throw e
            return null
        }
        val encrypted = stream.use {
            val bytes = ByteArray(2049)
            var count = 0
            while (count < bytes.size) {
                val n = it.read(bytes, count, bytes.size - count)
                if (n < 0) break
                count += n
            }
            check(count in 29..2048)
            bytes.copyOf(count)
        }
        val key = store().getKey(alias, null) as? SecretKey ?: error("No device key")
        val cipher = Cipher.getInstance(format).apply {
            init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, encrypted, 0, 12))
        }
        val plain = cipher.doFinal(encrypted, 12, encrypted.size - 12)
        return try {
            val decoded = JSONObject(plain.toString(Charsets.UTF_8))
            val savedPanel = decoded.getString("panel")
            val token = decoded.getString("key")
            panel(savedPanel)
            check(tokenPattern.matches(token))
            savedPanel to token
        } finally { plain.fill(0) }
    }

    private fun erase() = synchronized(lock) {
        store().apply { if (containsAlias(alias)) deleteEntry(alias) }
        storage.delete()
    }

    private fun post(base: String, action: String, secret: String): Pair<Int, String?> {
        panel(base)
        val connection = URI("$base/api/v1/auth/device/$action").toURL().openConnection() as HttpsURLConnection
        try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 5_000
            connection.readTimeout = 5_000
            connection.requestMethod = "POST"
            connection.doOutput = true
            connection.setRequestProperty("Content-Type","application/json")
            val body = JSONObject().put("device_key",secret).toString().toByteArray()
            try { connection.setFixedLengthStreamingMode(body.size); connection.outputStream.use { it.write(body) } }
            finally { body.fill(0) }
            val status = connection.responseCode
            val cookie = if (action == "resume" && status == 200) connection.headerFields
                .filterKeys { it?.equals("Set-Cookie", true) == true }.values.flatten()
                .firstOrNull { it.length <= 512 && cookiePattern.matches(it) } else null
            return status to cookie
        } finally { connection.disconnect() }
    }

    // Only the short-lived HttpOnly session cookie leaves native code; the device key never does.
    fun resume(base: String): String? {
        val (savedPanel, token) = read() ?: return null
        if (savedPanel != base) return null
        val (status,cookie) = post(base,"resume",token)
        if (status == 401) { synchronized(lock) { if (read() == (savedPanel to token)) erase() }; return null }
        if (status == 404) return null // Unupdated or rolled-back panel: keep the key.
        check(status == 200 && cookie != null)
        return cookie
    }

    fun fetchOutages(base: String, cookie: String, cursor: Long): JSONObject? {
        panel(base)
        require(cookiePattern.matches(cookie) && ';' !in cookie)
        val path = if (cursor < 0) "latest=1" else "after=$cursor"
        val connection = URI("$base/api/v1/mobile/outages?$path").toURL().openConnection() as HttpsURLConnection
        try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 5_000
            connection.readTimeout = 5_000
            connection.setRequestProperty("Cookie",cookie)
            connection.setRequestProperty("Accept","application/json")
            val status = connection.responseCode
            if (status == 401) return null
            check(status == 200)
            val bytes = ByteArray(65_537)
            val size = connection.inputStream.use {
                var count = 0
                while (count < bytes.size) {
                    val n = it.read(bytes,count,bytes.size-count)
                    if (n < 0) break
                    count += n
                }
                count
            }
            check(size in 1..65_536)
            return JSONObject(String(bytes,0,size,Charsets.UTF_8))
        } finally { connection.disconnect() }
    }

    fun available(base: String): Boolean = read()?.first == base

    fun forget(base: String): Boolean {
        val restored = synchronized(lock) {
            val value = runCatching { read() }
            if (value.getOrNull()?.first?.let { it != base } == true) return true
            erase()
            value
        }
        if (restored.isFailure) return false
        val record = restored.getOrNull()
        return record == null || runCatching { post(base,"revoke",record.second).first == 200 }.getOrDefault(false)
    }
}

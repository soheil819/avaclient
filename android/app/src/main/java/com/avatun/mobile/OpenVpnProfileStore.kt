package com.avatun.mobile

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.io.FileNotFoundException
import java.nio.ByteBuffer
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** One opt-in OpenVPN profile and its optional credentials, encrypted in app-private storage. */
internal class OpenVpnProfileStore(context: Context) {
    private val file = AtomicFile(File(context.applicationContext.noBackupFilesDir, "openvpn-profile.v1"))

    class Saved(val profile: String, val username: String, val password: String)
    class CredentialsRequired : Exception()

    fun save(profile: String, username: String, password: String): Saved = synchronized(lock) {
        val normalized = validateOpenVpnProfile(profile) ?: throw InvalidProfile()
        val selected = if (username.isNotEmpty() && password.isEmpty()) {
            val previous = restore()
            if (previous == null || previous.profile != normalized || previous.username != username)
                throw CredentialsRequired()
            previous
        } else Saved(normalized, username, password)
        if (!isValid(selected) || openVpnRequiresCredentials(normalized) && selected.password.isEmpty()) throw CredentialsRequired()
        val plaintext = encode(selected)
        try {
            require(plaintext.size in 1..MAX_RECORD_BYTES)
            val key = keyStore().getKey(KEY_ALIAS, null) as? SecretKey ?: newKey()
            val cipher = Cipher.getInstance(ALGORITHM)
            cipher.init(Cipher.ENCRYPT_MODE, key)
            check(cipher.iv.size == NONCE_BYTES)
            cipher.updateAAD(MAGIC)
            val ciphertext = cipher.doFinal(plaintext)
            try {
                val stream = file.startWrite()
                try {
                    stream.write(MAGIC)
                    stream.write(cipher.iv)
                    stream.write(ciphertext)
                    file.finishWrite(stream)
                } catch (e: Exception) {
                    file.failWrite(stream)
                    throw e
                }
            } finally { ciphertext.fill(0) }
        } finally { plaintext.fill(0) }
        selected
    }

    fun restore(): Saved? = synchronized(lock) {
        val headerBytes = MAGIC.size + NONCE_BYTES
        val maxBytes = headerBytes + TAG_BYTES + MAX_RECORD_BYTES
        val storage = ByteArray(maxBytes + 1)
        try {
            val length = try {
                file.openRead().use {
                    var offset = 0
                    while (offset < storage.size) {
                        val count = it.read(storage, offset, storage.size - offset)
                        if (count < 0) break
                        offset += count
                    }
                    offset
                }
            } catch (e: FileNotFoundException) {
                if (file.baseFile.exists()) throw e
                return@synchronized null
            }
            check(length in (headerBytes + TAG_BYTES + 1)..maxBytes && MAGIC.indices.all { MAGIC[it] == storage[it] })
            val key = keyStore().getKey(KEY_ALIAS, null) as? SecretKey ?: error("No OpenVPN profile key")
            val cipher = Cipher.getInstance(ALGORITHM)
            cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BYTES * 8, storage, MAGIC.size, NONCE_BYTES))
            cipher.updateAAD(MAGIC)
            val plaintext = cipher.doFinal(storage, headerBytes, length - headerBytes)
            try {
                decode(plaintext)
            } finally { plaintext.fill(0) }
        } finally { storage.fill(0) }
    }

    fun credentialsFor(profile: String, username: String): String? = synchronized(lock) {
        val normalized = validateOpenVpnProfile(profile) ?: return@synchronized null
        restore()?.let { if (it.profile == normalized && it.username == username && it.password.isNotEmpty()) it.password else null }
    }

    private fun isValid(value: Saved): Boolean =
        value.username.isEmpty() == value.password.isEmpty() &&
            validOpenVpnSecret(value.username, 256) && validOpenVpnSecret(value.password, 1024)

    private fun encode(value: Saved): ByteArray {
        val profile = value.profile.toByteArray(Charsets.UTF_8)
        val username = value.username.toByteArray(Charsets.UTF_8)
        val password = value.password.toByteArray(Charsets.UTF_8)
        try {
            require(profile.size in 1..MAX_PROFILE_BYTES && username.size <= 256 && password.size <= 1024)
            return ByteBuffer.allocate(12+profile.size+username.size+password.size)
                .putInt(profile.size).put(profile).putInt(username.size).put(username)
                .putInt(password.size).put(password).array()
        } finally {
            profile.fill(0); username.fill(0); password.fill(0)
        }
    }

    private fun decode(bytes: ByteArray): Saved {
        val buffer = ByteBuffer.wrap(bytes)
        fun field(limit: Int): String {
            val length = buffer.int
            check(length in 0..limit && length <= buffer.remaining())
            val value = ByteArray(length)
            try {
                buffer.get(value)
                return value.toString(Charsets.UTF_8)
            } finally { value.fill(0) }
        }
        val value = Saved(field(MAX_PROFILE_BYTES), field(256), field(1024))
        check(!buffer.hasRemaining() && validateOpenVpnProfile(value.profile) == value.profile && isValid(value))
        return value
    }

    fun forget() = synchronized(lock) {
        // Destroy the key before deleting the file; all retired copies become unreadable.
        keyStore().apply { if (containsAlias(KEY_ALIAS)) deleteEntry(KEY_ALIAS) }
        file.delete()
        check(!file.baseFile.exists())
    }

    class InvalidProfile : Exception()
    private fun keyStore() = KeyStore.getInstance(ANDROID_KEY_STORE).apply { load(null) }

    private fun newKey(): SecretKey = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEY_STORE).apply {
        init(KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .build())
    }.generateKey()

    private companion object {
        val lock = Any()
        const val ANDROID_KEY_STORE = "AndroidKeyStore"
        const val KEY_ALIAS = "com.avatun.mobile.openvpn.profile.v1"
        const val ALGORITHM = "AES/GCM/NoPadding"
        val MAGIC = "avaclient-openvpn-profile-v1\u0000".toByteArray(Charsets.US_ASCII)
        const val NONCE_BYTES = 12
        const val TAG_BYTES = 16
        const val MAX_PROFILE_BYTES = 131_072 * 4
        const val MAX_RECORD_BYTES = 12 + MAX_PROFILE_BYTES + 256 + 1024
    }
}

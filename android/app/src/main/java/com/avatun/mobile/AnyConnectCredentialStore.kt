package com.avatun.mobile

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.FileNotFoundException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** One opt-in profile, encrypted with a non-exportable AndroidKeyStore key, excluded from backup. */
internal class AnyConnectCredentialStore(context: Context) {
    data class Metadata(val server: String, val username: String)
    private class Record(val metadata: Metadata, val password: String)
    private val file = AtomicFile(File(context.applicationContext.noBackupFilesDir, "anyconnect-remembered.v1"))

    fun metadata(): Metadata? = synchronized(lock) { read()?.metadata }

    /** Comparison includes port and group path and is exact after input normalization. */
    fun passwordFor(server: String, username: String): String? = synchronized(lock) {
        read()?.let { if (it.metadata == Metadata(server, username)) it.password else null }
    }

    class EditRejected(val code: String) : Exception()

    /** Edits the current record atomically; an old secret never follows a changed destination or user. */
    fun edit(original: Metadata, replacement: Metadata, password: String?): Metadata = synchronized(lock) {
        val existing = read()?.metadata
        val replacePassword = checkAnyConnectEdit(existing, original, replacement, password)
        if (replacePassword) save(replacement.server, replacement.username, requireNotNull(password))
        replacement
    }

    fun save(server: String, username: String, password: String) = synchronized(lock) {
        require(parseServer(server) == server && validOcUser(username) && validOcPassword(password))
        val buffer = object : ByteArrayOutputStream() {
            fun clear() { buf.fill(0); reset() }
        }
        try {
            DataOutputStream(buffer).use {
                it.writeUTF(server)
                it.writeUTF(username)
                it.writeUTF(password)
            }
            val plaintext = buffer.toByteArray()
            try {
                val store = keyStore()
                val key = store.getKey(KEY_ALIAS, null)?.let { it as SecretKey } ?: newKey()
                val cipher = Cipher.getInstance(ALGORITHM)
                cipher.init(Cipher.ENCRYPT_MODE, key)
                check(cipher.iv.size == NONCE_BYTES)
                cipher.updateAAD(MAGIC)
                val ciphertext = cipher.doFinal(plaintext)
                try {
                    val output = file.startWrite()
                    try {
                        output.write(MAGIC)
                        output.write(cipher.iv)
                        output.write(ciphertext)
                        file.finishWrite(output)
                    } catch (e: Exception) {
                        file.failWrite(output)
                        throw e
                    }
                } finally { ciphertext.fill(0) }
            } finally { plaintext.fill(0) }
        } finally { buffer.clear() }
    }

    fun forget() = synchronized(lock) {
        // Delete the key first so even residual filesystem copies are unreadable.
        keyStore().apply { if (containsAlias(KEY_ALIAS)) deleteEntry(KEY_ALIAS) }
        file.delete()
        check(!file.baseFile.exists())
    }

    private fun read(): Record? {
        val storage = ByteArray(MAX_FILE_BYTES + 1)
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
                return null
            }
            val offset = MAGIC.size + NONCE_BYTES
            check(length in (offset + TAG_BYTES)..MAX_FILE_BYTES && MAGIC.indices.all { MAGIC[it] == storage[it] })
            val cipher = Cipher.getInstance(ALGORITHM)
            val key = keyStore().getKey(KEY_ALIAS, null) as? SecretKey ?: error("No credential key")
            cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BYTES * 8, storage, MAGIC.size, NONCE_BYTES))
            cipher.updateAAD(MAGIC)
            val plaintext = cipher.doFinal(storage, offset, length - offset)
            try {
                return DataInputStream(ByteArrayInputStream(plaintext)).use {
                    val server = it.readUTF()
                    val username = it.readUTF()
                    val password = it.readUTF()
                    check(it.read() == -1 && parseServer(server) == server && validOcUser(username) && validOcPassword(password))
                    Record(Metadata(server, username), password)
                }
            } finally { plaintext.fill(0) }
        } finally { storage.fill(0) }
    }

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
        const val KEY_ALIAS = "com.avatun.mobile.anyconnect.remembered.v1"
        const val ALGORITHM = "AES/GCM/NoPadding"
        val MAGIC = "avaTUN-oc-memory-v1\u0000".toByteArray(Charsets.US_ASCII)
        const val NONCE_BYTES = 12
        const val TAG_BYTES = 16
        const val MAX_FILE_BYTES = 8192
    }
}


internal fun checkAnyConnectEdit(
    existing: AnyConnectCredentialStore.Metadata?,
    original: AnyConnectCredentialStore.Metadata,
    replacement: AnyConnectCredentialStore.Metadata,
    password: String?,
): Boolean {
    if (existing != original) throw AnyConnectCredentialStore.EditRejected("E_OC_SAVED_MISMATCH")
    if (password == null) {
        if (replacement != original) throw AnyConnectCredentialStore.EditRejected("E_OC_SAVED_PASSWORD")
        return false
    }
    require(validOcPassword(password))
    return true
}

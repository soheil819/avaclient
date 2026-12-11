package com.avatun.mobile

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.util.AtomicFile
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileNotFoundException
import java.util.UUID

/** Stores a display name and authorized external URI only. Call on WireGuard's serial executor. */
internal class WireGuardDocumentLinks(private val context: Context) {
    companion object { const val MAX_LINKS = 100 }
    data class Ref(val id: String, val label: String, val uri: Uri, val ownGrant: Boolean)
    private val file = AtomicFile(File(context.noBackupFilesDir, "wireguard-document-links-v1.json"))
    private val resolver get() = context.contentResolver
    private val mask = Intent.FLAG_GRANT_READ_URI_PERMISSION
    private fun hasGrant(uri: Uri) = resolver.persistedUriPermissions.any { it.uri == uri && it.isReadPermission }

    fun list(): List<Ref> {
        val raw = try { file.openRead().use { input ->
            val bytes = ByteArray(262144)
            var cursor = 0
            while (cursor < bytes.size) {
                val n = input.read(bytes, cursor, bytes.size - cursor)
                if (n <= 0) break
                cursor += n
            }
            require(cursor < bytes.size)
            String(bytes, 0, cursor, Charsets.UTF_8)
        } } catch (_: FileNotFoundException) { return emptyList() }
        val array = JSONArray(raw)
        require(array.length() <= MAX_LINKS)
        return (0 until array.length()).map { i ->
            val row = array.getJSONObject(i)
            val uri = Uri.parse(row.getString("uri"))
            require(uri.scheme == "content")
            Ref(row.getString("id"), row.getString("label"), uri, row.getBoolean("ownGrant"))
        }
    }

    private fun write(rows: List<Ref>) {
        val json = JSONArray()
        rows.forEach { json.put(JSONObject().put("id",it.id).put("label",it.label).put("uri",it.uri.toString()).put("ownGrant",it.ownGrant)) }
        val bytes = json.toString().toByteArray(Charsets.UTF_8)
        require(bytes.size < 262144)
        val out = file.startWrite()
        try {
            out.write(bytes)
            file.finishWrite(out)
        } catch (e: Exception) {
            file.failWrite(out)
            throw e
        }
    }

    private fun labelOrThrow(label: String): String = label.trim().also {
        require(it.isNotBlank() && it.length <= 70 && it.none { c -> c.isISOControl() })
    }

    fun link(uri: Uri, flags: Int, label: String): Ref? {
        val cleanLabel = labelOrThrow(label)
        if (uri.scheme != "content" || uri.toString().length > 1600 ||
            !DocumentsContract.isDocumentUri(context, uri) ||
            flags and mask == 0 || flags and Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION == 0) return null
        val rows = list()
        val existing = rows.find { it.uri == uri }
        require(existing != null || rows.size < MAX_LINKS)
        val alreadyGranted = hasGrant(uri)
        if (!alreadyGranted) {
            try { resolver.takePersistableUriPermission(uri, mask) }
            catch (_: SecurityException) { return null }
        }
        val next = Ref(existing?.id ?: UUID.randomUUID().toString(),cleanLabel,uri,existing?.ownGrant == true || !alreadyGranted)
        try { write(rows.filterNot { it.id == next.id } + next) }
        catch (e: Exception) {
            if (!alreadyGranted) runCatching { resolver.releasePersistableUriPermission(uri, mask) }
            throw e
        }
        return next
    }

    fun uri(id: String): Uri {
        val ref = list().find { it.id == id } ?: error("No document reference")
        require(hasGrant(ref.uri))
        return ref.uri
    }

    fun rename(id: String, label: String): Ref {
        val cleanLabel = labelOrThrow(label)
        val rows = list()
        val updated = (rows.find { it.id == id } ?: error("No document reference")).copy(label=cleanLabel)
        write(rows.map { if(it.id == id) updated else it })
        return updated
    }

    fun delete(id: String): Boolean {
        val rows = list()
        val target = rows.find { it.id == id } ?: return false
        val keep = rows.filterNot { it.id == id }
        if (target.ownGrant && keep.none { it.uri == target.uri } && hasGrant(target.uri)) {
            resolver.releasePersistableUriPermission(target.uri, mask)
        }
        write(keep)
        return true
    }
}

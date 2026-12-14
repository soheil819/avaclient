package com.avatun.mobile

import android.content.Context
import android.net.VpnService
import android.util.AtomicFile
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/** Shared app-level VPN filtering for the native VPN builders. */
internal object AppTrafficPolicy {
    private const val FILE_NAME = "ava_app_traffic_policy.json"
    private val packageName = Regex("^[A-Za-z0-9_]+(?:\\.[A-Za-z0-9_]+)+$")

    data class Snapshot(val mode: String, val packages: List<String>)

    @JvmStatic
    fun save(context: Context, mode: String, packages: List<String>) {
        require(mode in setOf("all", "include", "exclude"))
        require(packages.size <= 120 && packages.all { it.length <= 160 && packageName.matches(it) })
        val unique = packages.distinct()
        val json = JSONObject().put("mode", mode).put("packages", JSONArray(unique)).toString().toByteArray(Charsets.UTF_8)
        val file = AtomicFile(File(context.filesDir, FILE_NAME))
        val stream = file.startWrite()
        try {
            stream.write(json)
            file.finishWrite(stream)
        } catch (error: Exception) {
            file.failWrite(stream)
            throw error
        }
    }

    @JvmStatic
    fun snapshot(context: Context): Snapshot {
        val baseFile = File(context.filesDir, FILE_NAME)
        if (!baseFile.exists()) return Snapshot("all", emptyList())
        val file = AtomicFile(baseFile)
        val json = file.openRead().bufferedReader(Charsets.UTF_8).use { JSONObject(it.readText()) }
        val mode = json.getString("mode")
        val values = json.getJSONArray("packages")
        require(mode in setOf("all", "include", "exclude") && values.length() <= 120)
        val packages = (0 until values.length()).map { values.getString(it) }.distinct()
        require(packages.all { it.length <= 160 && packageName.matches(it) })
        return Snapshot(mode, packages)
    }

    @JvmStatic
    fun apply(context: Context, builder: VpnService.Builder, snapshot: Snapshot = snapshot(context)): VpnService.Builder {
        require(snapshot.mode != "include" || snapshot.packages.isNotEmpty())
        when (snapshot.mode) {
            "include" -> snapshot.packages.forEach(builder::addAllowedApplication)
            "exclude" -> snapshot.packages.forEach(builder::addDisallowedApplication)
        }
        return builder
    }
}

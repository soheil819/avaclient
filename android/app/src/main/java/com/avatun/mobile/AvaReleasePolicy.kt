package com.avatun.mobile

import java.net.URI
import org.json.JSONObject

/** Only a stable, strictly newer release of the fixed public Avaclient repository. */
internal object AvaReleasePolicy {
    const val REPO = "soheil819/avaclient"
    const val RELEASES = "https://github.com/$REPO/releases"
    const val LATEST = "https://api.github.com/repos/$REPO/releases/latest"
    const val MAX_APK = 512L * 1024 * 1024
    private val stable = Regex("""(?:v)?(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})""")
    private val sha = Regex("sha256:([a-fA-F0-9]{64})")
    private val cdn = setOf("release-assets.githubusercontent.com", "objects.githubusercontent.com", "github-releases.githubusercontent.com")
    private val filenameForAbi = mapOf(
        "arm64-v8a" to "Avaclient-ARM64.apk",
        "armeabi-v7a" to "Avaclient-ARM.apk",
        "x86_64" to "Avaclient-X86_64.apk",
        "x86" to "Avaclient-X86.apk"
    )

    data class Version(val major: Int, val minor: Int, val patch: Int) : Comparable<Version> {
        override fun compareTo(other: Version): Int =
            compareValuesBy(this, other, Version::major, Version::minor, Version::patch)
        override fun toString() = "$major.$minor.$patch"
    }

    data class Asset(val name: String, val url: URI, val size: Long, val sha256: String, val abi: String?)
    data class Release(val version: Version, val tag: String, val asset: Asset?)

    fun version(s: String): Version? {
        val (major, minor, patch) = stable.matchEntire(s)?.destructured ?: return null
        return Version(major.toInt(), minor.toInt(), patch.toInt())
    }

    fun parse(body: String, currentName: String, abis: List<String>): Release? {
        val current = version(currentName) ?: return null
        val root = JSONObject(body)
        if (root.opt("draft") != false || root.opt("prerelease") != false) return null
        val tag = root.opt("tag_name") as? String ?: return null
        val next = version(tag)?.takeIf { it > current } ?: return null
        val rows = root.optJSONArray("assets")
        val preferred = abis.distinct().mapNotNull { abi -> filenameForAbi[abi]?.let { it to abi } } +
            listOf<Pair<String, String?>>("Avaclient-Universal.apk" to null)
        val asset = preferred.firstNotNullOfOrNull { (name, abi) ->
            val candidates = (0 until (rows?.length() ?: 0))
                .mapNotNull { rows?.optJSONObject(it) }
                .filter { it.opt("name") == name }
            val row = candidates.singleOrNull() ?: return@firstNotNullOfOrNull null
            val url = URI("$RELEASES/download/$tag/$name")
            val digest = (row.opt("digest") as? String)?.let { sha.matchEntire(it)?.groupValues?.get(1) }
            val bytes = when (val size = row.opt("size")) {
                is Int -> size.toLong()
                is Long -> size
                else -> 0L
            }
            if (row.opt("state") != "uploaded" || row.opt("browser_download_url") != url.toString() ||
                bytes !in 1..MAX_APK || digest == null) null
            else Asset(name, url, bytes, digest.lowercase(), abi)
        }
        return Release(next, tag, asset)
    }

    fun isPlainHttps(uri: URI): Boolean = uri.scheme == "https" && uri.host != null &&
        uri.userInfo == null && (uri.port == -1 || uri.port == 443) && uri.fragment == null

    /** Initial asset URL is constructed by us. Follow redirects only to direct GitHub release CDNs. */
    fun allowedAssetRedirect(uri: URI): Boolean =
        isPlainHttps(uri) && uri.host.lowercase() in cdn && uri.rawPath?.startsWith('/') == true
}

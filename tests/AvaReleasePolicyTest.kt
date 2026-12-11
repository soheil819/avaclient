package com.avatun.mobile

import java.net.URI
import org.json.JSONArray
import org.json.JSONObject

fun main() {
    val policy = AvaReleasePolicy
    val tag = "v1.4.10"
    val hash = "02".repeat(32)
    fun item(name: String, uri: String = "${policy.RELEASES}/download/$tag/$name",
        size: Any = 26, digest: String = "sha256:$hash") = JSONObject()
        .put("name", name).put("state", "uploaded").put("browser_download_url", uri)
        .put("size", size).put("digest", digest)
    fun release(rows: List<JSONObject> = emptyList(), value: String = tag,
        draft: Any = false, preview: Any = false) = JSONObject()
        .put("tag_name", value).put("draft", draft).put("prerelease", preview)
        .put("assets", JSONArray(rows))
    fun get(r: JSONObject, abis: List<String> = listOf("arm64-v8a", "armeabi-v7a")) =
        policy.parse(r.toString(), "1.4.2", abis)
    val arm = item("Avaclient-ARM.apk")
    val arm64 = item("Avaclient-ARM64.apk")
    val universal = item("Avaclient-Universal.apk")
    check(get(release(listOf(universal, arm, arm64)))?.asset?.abi == "arm64-v8a")
    check(get(release(listOf(universal,arm64,arm)), listOf("armeabi-v7a"))?.asset?.abi == "armeabi-v7a")
    check(get(release(listOf(universal,arm64)), listOf("x86_64"))?.asset?.name == "Avaclient-Universal.apk")
    check(get(release(listOf(arm64, arm64, universal)))?.asset?.name == "Avaclient-Universal.apk")
    check(get(release(listOf(arm64)))?.asset?.sha256 == hash)
    check(get(release(listOf(arm64)))?.version.toString() == "1.4.10")
    for (version in listOf("v1.4.2","v1.4.1","v1.5.0-rc.2","v01.5.0","v1.4.02","Version 1.4.9","v1.5.0+build","foo/1.5.0","v1.4.9999999999"))
        check(get(release(value=version)) == null)
    check(get(release(draft=true)) == null)
    check(get(release(preview=true)) == null)
    check(get(release(preview="false")) == null)
    check(get(release().apply { remove("draft") }) == null)
    for (uri in listOf("http://github.com/x", "https://github.com.evil.example/x", "https://github.com/else/repo/x",
        "https://github.com@evil.example/x", "${policy.RELEASES}/download/$tag/Avaclient-ARM64.apk?token=x"))
        check(get(release(listOf(item("Avaclient-ARM64.apk", uri))))?.asset == null)
    for (size in listOf(0, -1, policy.MAX_APK + 1, 0.1, "26"))
        check(get(release(listOf(item("Avaclient-ARM64.apk", size=size))))?.asset == null)
    check(get(release(listOf(item("Avaclient-ARM64.apk", digest=""))))?.asset == null)
    for (url in listOf("http://release-assets.githubusercontent.com/file",
        "https://release-assets.githubusercontent.com.evil.example/file", "https://evil.example/file",
        "https://release-assets.githubusercontent.com@evil.example/file", "https://foo@release-assets.githubusercontent.com/file",
        "https://release-assets.githubusercontent.com:9443/file", "https://release-assets.githubusercontent.com/file#frag",
        "//release-assets.githubusercontent.com/file")) check(!policy.allowedAssetRedirect(URI(url)))
    check(policy.allowedAssetRedirect(URI("https://release-assets.githubusercontent.com/file?signature=fixture")))
    println("AvaReleasePolicy stable/version, ABI ranking, metadata digest, and HTTPS host cases passed.")
}

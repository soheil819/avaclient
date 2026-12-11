#!/bin/bash
# Optional pre-auth SSTP integration check. Never transmits account credentials.
set -euo pipefail
cd "$(dirname "$0")/.."
j=${JAVA_HOME:?}/bin
gradle=${GRADLE_USER_HOME:-"$HOME/.gradle"}/caches/modules-2/files-2.1
arr=()
for f in kotlin-stdlib-2.1.20.jar kotlin-compiler-embeddable-2.1.20.jar kotlin-daemon-embeddable-2.1.20.jar kotlin-reflect-2.1.20.jar kotlinx-coroutines-core-jvm-1.8.0.jar annotations-13.0.jar trove4j-1.0.20200330.jar; do
  jar=$(find "$gradle" -name "$f" -print -quit); test -n "$jar"; arr+=("$jar")
done
cp="$(IFS=:;echo "${arr[*]}")"
d=$(mktemp -d)
trap 'rm -rf -- "$d"' EXIT
cat >"$d/Probe.kt" <<'KOTLIN'
package kittoku.osc.terminal

import java.io.File
import java.net.InetSocketAddress
import java.net.Socket
import javax.net.ssl.SSLHandshakeException
import javax.net.ssl.SNIHostName
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory

fun main(args: Array<String>) {
    val host = args[0]
    val port = args[1].toInt()
    val assetRoot = File(args[2])
    fun open(factory: SSLSocketFactory, name: String): SSLSocket {
        val raw = Socket()
        try {
            raw.connect(InetSocketAddress(host, port), 6000)
            val conn = factory.createSocket(raw, name, port, true) as SSLSocket
            conn.soTimeout = 6000
            conn.sslParameters = conn.sslParameters.apply {
                endpointIdentificationAlgorithm = "HTTPS"
                serverNames = listOf(SNIHostName(name))
            }
            conn.startHandshake()
            return conn
        } catch (e: Exception) {
            raw.close()
            throw e
        }
    }
    val factory = SstpChainCompletion.factory { File(assetRoot, it).inputStream() }
    // Ensure the real server reaches SSTP on a hostname-verified connection.
    open(factory, host).use { conn ->
        val request = "SSTP_DUPLEX_POST /sra_{BA195980-CD49-458b-9E23-C84EE0ADCD75}/ HTTP/1.1\r\n" +
            "Host: $host:$port\r\nContent-Length: 18446744073709551615\r\n" +
            "SSTPCORRELATIONID: {040E264C-6351-4B4B-A6D5-02A14D59867D}\r\n\r\n"
        conn.outputStream.write(request.toByteArray(Charsets.US_ASCII))
        conn.outputStream.flush()
        val line = conn.inputStream.bufferedReader(Charsets.US_ASCII).readLine() ?: ""
        check(Regex("^HTTP/1\\.[01] 200(?: .*)?$").matches(line)) { "Endpoint rejected the SSTP HTTP handshake" }
    }
    try {
        open(factory, "incorrect-host.invalid").use { error("Hostname mismatch unexpectedly trusted") }
    } catch (_: SSLHandshakeException) {
        println("SSTP TLS completion and pre-auth HTTP acceptance passed; wrong hostname was rejected.")
    }
}
KOTLIN
"$j/java" -cp "$cp" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect -classpath "${arr[0]}" -d "$d/compiled" \
 android/app/src/main/java/kittoku/osc/terminal/SstpChainCompletion.kt "$d/Probe.kt"
"$j/java" -cp "$d/compiled:${arr[0]}" kittoku.osc.terminal.ProbeKt "${1:?Server hostname required}" "${2:?Server port required}" android/app/src/main/assets

package com.avatun.mobile

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URI
import java.nio.charset.StandardCharsets
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.Semaphore
import java.util.concurrent.TimeUnit
import java.util.concurrent.ConcurrentHashMap

internal data class LocalProxyPrefs(val enabled: Boolean, val socks: Int, val http: Int)

internal object LocalProxySettingsStore {
    private const val FILE = "ava_local_proxy"
    private const val ENABLED = "enabled"
    private const val SOCKS = "socks"
    private const val HTTP = "http"

    fun save(context: Context, prefs: LocalProxyPrefs): Boolean =
        context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit()
            .putBoolean(ENABLED, prefs.enabled).putInt(SOCKS, prefs.socks).putInt(HTTP, prefs.http).commit()

    fun read(context: Context): LocalProxyPrefs {
        val p = context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        return LocalProxyPrefs(p.getBoolean(ENABLED, false), p.getInt(SOCKS, 10808), p.getInt(HTTP, 10809))
    }
}

/** Loopback SOCKS5 and HTTP CONNECT listener for non-Xray VPN engines. */
internal object LocalProxyRuntime {
    private const val MAX_HEADER = 32 * 1024
    private const val CONNECT_TIMEOUT_MS = 12_000
    private const val MAX_CLIENTS = 64
    private val lock = Any()
    private val clients = Semaphore(MAX_CLIENTS)
    private val activeSockets = ConcurrentHashMap.newKeySet<Socket>()
    private var socksServer: ServerSocket? = null
    private var httpServer: ServerSocket? = null
    private var workers: ExecutorService? = null
    private var connectivity: ConnectivityManager? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private var vpnNetwork: Network? = null

    fun start(context: Context, socksPort: Int, httpPort: Int) {
        require(socksPort in 1024..65535 && httpPort in 1024..65535 && socksPort != httpPort)
        synchronized(lock) {
            if (socksServer?.isClosed == false && httpServer?.isClosed == false &&
                socksServer?.localPort == socksPort && httpServer?.localPort == httpPort) return
            stopLocked()
            val loopback = InetAddress.getByAddress(byteArrayOf(127, 0, 0, 1))
            val socks = ServerSocket().apply { reuseAddress = true; bind(InetSocketAddress(loopback, socksPort), MAX_CLIENTS) }
            val http = try {
                ServerSocket().apply { reuseAddress = true; bind(InetSocketAddress(loopback, httpPort), MAX_CLIENTS) }
            } catch (e: Exception) {
                runCatching { socks.close() }
                throw e
            }
            val pool = Executors.newCachedThreadPool { task -> Thread(task, "ava-local-proxy").apply { isDaemon = true } }
            socksServer = socks; httpServer = http; workers = pool
            pool.execute { acceptLoop(socks, pool, ::serveSocks) }
            pool.execute { acceptLoop(http, pool, ::serveHttp) }
            watchVpn(context.applicationContext)
        }
    }

    fun stop() = synchronized(lock) { stopLocked() }

    private fun stopLocked() {
        runCatching { networkCallback?.let { connectivity?.unregisterNetworkCallback(it) } }
        networkCallback = null; connectivity = null; vpnNetwork = null
        runCatching { socksServer?.close() }; runCatching { httpServer?.close() }
        socksServer = null; httpServer = null
        activeSockets.toList().forEach { runCatching { it.close() } }
        activeSockets.clear()
        workers?.shutdownNow(); workers = null
    }

    private fun watchVpn(context: Context) {
        val manager = context.getSystemService(ConnectivityManager::class.java) ?: return
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) {
                val isVpn = caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)
                synchronized(lock) {
                    if (networkCallback !== this) return
                    if (isVpn) vpnNetwork = network
                    else if (network == manager.activeNetwork) stopLocked()
                }
            }
            override fun onLost(network: Network) {
                synchronized(lock) {
                    if (networkCallback === this && vpnNetwork == network) stopLocked()
                }
            }
        }
        try {
            connectivity = manager; networkCallback = callback
            manager.registerDefaultNetworkCallback(callback)
        } catch (_: Exception) {
            connectivity = null; networkCallback = null
        }
    }

    private fun acceptLoop(server: ServerSocket, pool: ExecutorService, handler: (Socket) -> Unit) {
        while (!server.isClosed) {
            val socket = try { server.accept() } catch (_: Exception) { break }
            if (!clients.tryAcquire()) { runCatching { socket.close() }; continue }
            activeSockets.add(socket)
            runCatching {
                pool.execute {
                    try { socket.soTimeout = 30_000; handler(socket) }
                    catch (_: Exception) { runCatching { socket.close() } }
                    finally { activeSockets.remove(socket); clients.release(); runCatching { socket.close() } }
                }
            }.onFailure { clients.release(); runCatching { socket.close() } }
        }
    }

    private fun connect(host: String, port: Int): Socket {
        val socket=Socket().apply { soTimeout=0;connect(InetSocketAddress(host,port),CONNECT_TIMEOUT_MS) }
        synchronized(lock) {
            if(socksServer?.isClosed!=false||httpServer?.isClosed!=false){runCatching { socket.close() };throw IllegalStateException("Local proxy is stopped")}
            activeSockets.add(socket)
        }
        return socket
    }

    private fun serveSocks(client: Socket) {
        val input = DataInputStream(BufferedInputStream(client.getInputStream()))
        val output = BufferedOutputStream(client.getOutputStream())
        if (input.readUnsignedByte() != 5) return
        val methods = input.readUnsignedByte()
        if (methods !in 1..32) return
        val offered = ByteArray(methods); input.readFully(offered)
        if (offered.none { it.toInt() == 0 }) { output.write(byteArrayOf(5, -1)); output.flush(); return }
        output.write(byteArrayOf(5, 0)); output.flush()
        if (input.readUnsignedByte() != 5) return
        val command = input.readUnsignedByte(); input.readUnsignedByte()
        val type = input.readUnsignedByte()
        val host = when (type) {
            1 -> InetAddress.getByAddress(ByteArray(4).also(input::readFully)).hostAddress
            3 -> ByteArray(input.readUnsignedByte()).also(input::readFully).toString(StandardCharsets.US_ASCII)
            4 -> InetAddress.getByAddress(ByteArray(16).also(input::readFully)).hostAddress
            else -> { socksReply(output, 8); return }
        }
        val port = input.readUnsignedShort()
        if (command != 1 || port == 0 || host.isBlank()) { socksReply(output, 7); return }
        val upstream = try { connect(host, port) } catch (_: Exception) { socksReply(output, 5); return }
        try { upstream.use {
            socksReply(output, 0)
            relay(client, input, output, upstream)
        } } finally { activeSockets.remove(upstream) }
    }

    private fun socksReply(output: BufferedOutputStream, code: Int) {
        output.write(byteArrayOf(5, code.toByte(), 0, 1, 0, 0, 0, 0, 0, 0)); output.flush()
    }

    private fun serveHttp(client: Socket) {
        val input = BufferedInputStream(client.getInputStream())
        val output = BufferedOutputStream(client.getOutputStream())
        val headerBytes = readHeader(input) ?: return
        val header = String(headerBytes, StandardCharsets.ISO_8859_1)
        val lines = header.split("\r\n")
        val request = lines.firstOrNull()?.split(' ', limit = 3) ?: return httpError(output, 400, "Bad Request")
        if (request.size != 3) return httpError(output, 400, "Bad Request")
        val method = request[0].uppercase()
        val target = request[1]
        if (method == "CONNECT") {
            val authority = parseAuthority(target, 443) ?: return httpError(output, 400, "Bad Request")
            val upstream = try { connect(authority.first, authority.second) }
                catch (_: Exception) { return httpError(output, 502, "Bad Gateway") }
            try { upstream.use {
                output.write("HTTP/1.1 200 Connection Established\r\n\r\n".toByteArray(StandardCharsets.ISO_8859_1)); output.flush()
                relay(client, input, output, upstream)
            } } finally { activeSockets.remove(upstream) }
            return
        }
        val uri = runCatching { URI(target) }.getOrNull()
        val hostHeader = lines.drop(1).firstOrNull { it.substringBefore(':').equals("Host", true) }
            ?.substringAfter(':')?.trim()
        val host = uri?.host?.removePrefix("[")?.removeSuffix("]") ?: hostHeader?.let { parseAuthority(it, 80)?.first }
            ?: return httpError(output, 400, "Bad Request")
        val port = uri?.port?.takeIf { it > 0 } ?: hostHeader?.let { parseAuthority(it, 80)?.second } ?: 80
        if (port !in 1..65535 || (uri?.scheme != null && !uri.scheme.equals("http", true)))
            return httpError(output, 400, "Bad Request")
        val upstream = try { connect(host, port) }
            catch (_: Exception) { return httpError(output, 502, "Bad Gateway") }
        try { upstream.use {
            val out = BufferedOutputStream(upstream.getOutputStream())
            val path = if (uri?.isAbsolute == true) (uri.rawPath?.takeIf(String::isNotEmpty) ?: "/") +
                (uri.rawQuery?.let { "?$it" } ?: "") else target
            out.write("${request[0]} $path ${request[2]}\r\n".toByteArray(StandardCharsets.ISO_8859_1))
            val expect = lines.drop(1).any { it.substringBefore(':').equals("Expect", true) }
            for (line in lines.drop(1)) {
                if (line.isEmpty() || line.substringBefore(':').equals("Proxy-Connection", true) ||
                    line.substringBefore(':').equals("Proxy-Authorization", true) ||
                    line.substringBefore(':').equals("Connection", true) ||
                    line.substringBefore(':').equals("Expect", true)) continue
                out.write((line + "\r\n").toByteArray(StandardCharsets.ISO_8859_1))
            }
            out.write("Connection: close\r\n\r\n".toByteArray(StandardCharsets.ISO_8859_1)); out.flush()
            if (expect) { output.write("HTTP/1.1 100 Continue\r\n\r\n".toByteArray(StandardCharsets.ISO_8859_1)); output.flush() }
            val contentLength = lines.drop(1).firstOrNull { it.substringBefore(':').equals("Content-Length", true) }
                ?.substringAfter(':')?.trim()?.toLongOrNull()
            val chunked = lines.drop(1).any { it.substringBefore(':').equals("Transfer-Encoding", true) && it.contains("chunked", true) }
            when {
                chunked -> copyChunked(input, out)
                contentLength != null && contentLength > 0 -> copyExact(input, out, contentLength)
            }
            out.flush(); runCatching { upstream.shutdownOutput() }
            inputFrom(upstream).copyTo(output); output.flush()
        } } finally { activeSockets.remove(upstream) }
    }

    private fun relay(client: Socket, clientIn: java.io.InputStream, clientOut: java.io.OutputStream, upstream: Socket) {
        client.soTimeout = 0
        upstream.soTimeout = 0
        val upToClient = workers?.submit {
            runCatching { upstream.getInputStream().copyTo(clientOut); clientOut.flush() }
            runCatching { client.shutdownOutput() }
        }
        runCatching { clientIn.copyTo(upstream.getOutputStream()); upstream.shutdownOutput() }
        try { upToClient?.get(24, TimeUnit.HOURS) } catch (_: Exception) { upToClient?.cancel(true) }
    }

    private fun readHeader(input: java.io.InputStream): ByteArray? {
        val out = ByteArrayOutputStream()
        var state = 0
        while (out.size() < MAX_HEADER) {
            val b = input.read()
            if (b < 0) return null
            out.write(b)
            state = when {
                state == 0 && b == 13 -> 1
                state == 1 && b == 10 -> 2
                state == 2 && b == 13 -> 3
                state == 3 && b == 10 -> return out.toByteArray()
                b == 13 -> 1
                else -> 0
            }
        }
        throw IllegalArgumentException("HTTP header too large")
    }

    private fun copyExact(input: java.io.InputStream, output: java.io.OutputStream, bytes: Long) {
        var remaining = bytes
        val buffer = ByteArray(16 * 1024)
        while (remaining > 0) {
            val count = input.read(buffer, 0, minOf(buffer.size.toLong(), remaining).toInt())
            if (count < 0) throw IllegalArgumentException("Short request body")
            output.write(buffer, 0, count); remaining -= count
        }
    }

    private fun copyChunked(input: BufferedInputStream, output: java.io.OutputStream) {
        repeat(100_000) {
            val line = readCrlfLine(input, 4096) ?: throw IllegalArgumentException("Invalid chunk")
            output.write((line + "\r\n").toByteArray(StandardCharsets.ISO_8859_1))
            val length = line.substringBefore(';').trim().toLongOrNull(16) ?: throw IllegalArgumentException("Invalid chunk")
            if (length == 0L) {
                repeat(100) {
                    val trailer = readCrlfLine(input, 4096) ?: throw IllegalArgumentException("Invalid trailer")
                    output.write((trailer + "\r\n").toByteArray(StandardCharsets.ISO_8859_1))
                    if (trailer.isEmpty()) return
                }
                throw IllegalArgumentException("Too many trailers")
            }
            if (length > 64L * 1024 * 1024) throw IllegalArgumentException("Chunk too large")
            copyExact(input, output, length)
            val ending = ByteArray(2); DataInputStream(input).readFully(ending)
            if (ending[0] != 13.toByte() || ending[1] != 10.toByte()) throw IllegalArgumentException("Invalid chunk ending")
            output.write(ending)
        }
        throw IllegalArgumentException("Too many chunks")
    }

    private fun readCrlfLine(input: java.io.InputStream, limit: Int): String? {
        val out = ByteArrayOutputStream()
        var previous = -1
        while (out.size() < limit) {
            val value = input.read()
            if (value < 0) return null
            if (previous == 13 && value == 10) return out.toByteArray().toString(StandardCharsets.ISO_8859_1).dropLast(1)
            out.write(value); previous = value
        }
        return null
    }

    private fun inputFrom(socket: Socket) = BufferedInputStream(socket.getInputStream())

    private fun parseAuthority(value: String, defaultPort: Int): Pair<String, Int>? {
        val s = value.trim()
        if (s.startsWith("[")) {
            val end = s.indexOf(']'); if (end < 0) return null
            val host = s.substring(1, end)
            val port = if (s.length == end + 1) defaultPort else s.substring(end + 2).toIntOrNull() ?: return null
            return host to port
        }
        val colon = s.lastIndexOf(':')
        if (colon < 0) return s to defaultPort
        return s.substring(0, colon) to (s.substring(colon + 1).toIntOrNull() ?: return null)
    }

    private fun httpError(output: BufferedOutputStream, code: Int, phrase: String) {
        val body = "$code $phrase\n"
        output.write("HTTP/1.1 $code $phrase\r\nConnection: close\r\nContent-Type: text/plain\r\nContent-Length: ${body.toByteArray().size}\r\n\r\n$body".toByteArray(StandardCharsets.ISO_8859_1))
        output.flush()
    }
}

class AvaLocalProxyPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = listOf(AvaLocalProxyModule(context))
    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

class AvaLocalProxyModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "AvaLocalProxy"

    @ReactMethod
    fun savePrefs(enabled: Boolean, socks: Int, http: Int, promise: Promise) {
        if (socks !in 1024..65535 || http !in 1024..65535 || socks == http) {
            promise.reject("E_LOCAL_PROXY_PORT", "Invalid local proxy ports."); return
        }
        if (LocalProxySettingsStore.save(context, LocalProxyPrefs(enabled, socks, http))) promise.resolve(true)
        else promise.reject("E_LOCAL_PROXY_SAVE", "Could not save local proxy settings.")
    }

    @ReactMethod
    fun start(socks: Int, http: Int, promise: Promise) {
        try { LocalProxyRuntime.start(context, socks, http); promise.resolve(true) }
        catch (_: Exception) { promise.reject("E_LOCAL_PROXY_START", "Could not start the local proxy.") }
    }

    @ReactMethod
    fun stop(promise: Promise) {
        LocalProxyRuntime.stop(); promise.resolve(true)
    }
}

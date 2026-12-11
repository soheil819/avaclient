package kittoku.osc.terminal

import kittoku.osc.SharedBridge
import java.io.BufferedInputStream
import java.io.EOFException
import java.io.InputStream
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.net.SocketTimeoutException
import java.nio.ByteBuffer
import javax.net.ssl.SSLSocket

/** Only a system-trusted and hostname-verified TLS transport may carry PPP credentials. */
internal class SSLTerminal(private val bridge: SharedBridge) {
    @Volatile private var rawSocket: Socket? = null
    @Volatile private var tlsSocket: SSLSocket? = null
    @Volatile private var closed = false
    private lateinit var input: InputStream
    private lateinit var output: OutputStream
    private val writing = Any()

    internal fun initialize() {
        val endpoint = bridge.endpoint
        val raw = Socket().also { rawSocket = it }
        if (closed) { raw.close(); throw EOFException() }
        raw.tcpNoDelay = true // Allocate Android's lazy socket FD before VPN protection.
        check(bridge.service.protect(raw))
        raw.connect(InetSocketAddress(endpoint.host, endpoint.port), 8000)
        val socket = SstpChainCompletion.factory(bridge.service.assets::open)
            .createSocket(raw, endpoint.host, endpoint.port, true) as SSLSocket
        tlsSocket = socket
        socket.enabledProtocols = socket.supportedProtocols.filter { it == "TLSv1.2" || it == "TLSv1.3" }.toTypedArray()
        require(socket.enabledProtocols.isNotEmpty())
        socket.sslParameters = socket.sslParameters.apply { endpointIdentificationAlgorithm = "HTTPS" }
        socket.soTimeout = 8000
        socket.startHandshake()
        input = BufferedInputStream(socket.inputStream, 16384)
        output = socket.outputStream
        val request = ("SSTP_DUPLEX_POST /sra_{BA195980-CD49-458b-9E23-C84EE0ADCD75}/ HTTP/1.1\r\n" +
            "Host: ${endpoint.authority}\r\n" +
            "Content-Length: 18446744073709551615\r\n" +
            "SSTPCORRELATIONID: {${bridge.guid}}\r\n\r\n").toByteArray(Charsets.US_ASCII)
        output.write(request)
        output.flush()

        val response = ByteArray(16 * 1024)
        var seen = 0
        var position = 0
        while (position < response.size && seen != 4) {
            val value = input.read()
            if (value < 0) throw EOFException()
            response[position++] = value.toByte()
            seen = when {
                (seen == 0 || seen == 2) && value == 13 -> seen + 1
                (seen == 1 || seen == 3) && value == 10 -> seen + 1
                value == 13 -> 1
                else -> 0
            }
        }
        check(seen == 4)
        val status = String(response, 0, position, Charsets.US_ASCII).substringBefore("\r\n")
        check(Regex("^HTTP/1\\.[01] 200(?: .*)?$").matches(status))
        socket.soTimeout = 1000
    }

    internal fun getServerCertificate(): ByteArray =
        tlsSocket!!.session.peerCertificates[0].encoded

    internal fun getApplicationBufferSize(): Int = 16384

    internal fun receive(buffer: ByteBuffer) {
        buffer.compact()
        try {
            check(buffer.hasRemaining())
            val read = input.read(buffer.array(), buffer.arrayOffset() + buffer.position(), buffer.remaining())
            if (read < 0) throw EOFException()
            buffer.position(buffer.position() + read)
        } catch (_: SocketTimeoutException) {
            // Periodic wake-up lets the SSTP/PPP timers check an idle connection.
        } finally {
            buffer.flip()
        }
    }

    internal fun send(buffer: ByteBuffer) {
        synchronized(writing) {
            output.write(buffer.array(), buffer.arrayOffset() + buffer.position(), buffer.remaining())
            buffer.position(buffer.limit())
            output.flush()
        }
    }

    internal fun close() {
        closed = true
        // Closing the raw socket first interrupts any blocking handshake/read/write.
        runCatching { rawSocket?.close() }
        runCatching { tlsSocket?.close() }
    }
}

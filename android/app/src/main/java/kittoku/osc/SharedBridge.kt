package kittoku.osc

import com.avatun.mobile.SstpEndpoint
import com.avatun.mobile.SstpVpnService
import kittoku.osc.preference.AUTH_PROTOCOL_MSCHAPv2
import kittoku.osc.terminal.IPTerminal
import kittoku.osc.terminal.SSLTerminal
import kittoku.osc.terminal.SstpTrafficMeter
import kotlinx.coroutines.CoroutineExceptionHandler
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.util.UUID

internal enum class Where {
    CERT,
    CERT_PATH,
    SSL,
    PROXY,
    SSTP_DATA,
    SSTP_CONTROL,
    SSTP_REQUEST,
    SSTP_HASH,
    PPP,
    PAP,
    CHAP,
    MSCHAPV2,
    EAP,
    LCP,
    LCP_MRU,
    LCP_AUTH,
    IPCP,
    IPCP_IP,
    IPV6CP,
    IPV6CP_IDENTIFIER,
    IP,
    IPv4,
    IPv6,
    ROUTE,
    INCOMING,
    OUTGOING,
}

internal data class ControlMessage(
    val from: Where,
    val result: Result,
    val supplement: String? = null
)

internal enum class Result {
    PROCEEDED,

    // common errors
    ERR_TIMEOUT,
    ERR_COUNT_EXHAUSTED,
    ERR_UNKNOWN_TYPE, // the data cannot be parsed
    ERR_UNEXPECTED_MESSAGE, // the data can be parsed, but it's received in the wrong time
    ERR_PARSING_FAILED,
    ERR_VERIFICATION_FAILED,

    // for SSTP
    ERR_NEGATIVE_ACKNOWLEDGED,
    ERR_ABORT_REQUESTED,
    ERR_DISCONNECT_REQUESTED,

    // for PPP
    ERR_TERMINATE_REQUESTED,
    ERR_PROTOCOL_REJECTED,
    ERR_CODE_REJECTED,
    ERR_AUTHENTICATION_FAILED,
    ERR_ADDRESS_REJECTED,
    ERR_OPTION_REJECTED,

    // for IP
    ERR_INVALID_ADDRESS,

    // for INCOMING
    ERR_INVALID_PACKET_SIZE,
}

internal class SharedBridge(
    internal val service: SstpVpnService,
    internal val endpoint: SstpEndpoint,
    internal var HOME_USERNAME: String,
    internal var HOME_PASSWORD: String,
) {
    internal val builder = service.Builder()
    internal lateinit var handler: CoroutineExceptionHandler
    internal val controlMailbox = Channel<ControlMessage>(Channel.BUFFERED)
    @Volatile internal var sslTerminal: SSLTerminal? = null
    @Volatile internal var ipTerminal: IPTerminal? = null
    internal val PPP_MRU = DEFAULT_MRU
    internal val PPP_MTU = DEFAULT_MTU
    internal val PPP_IPv4_ENABLED = true
    internal val PPP_IPv6_ENABLED = false
    internal var hlak: ByteArray? = null
    internal val nonce = ByteArray(32)
    internal val guid = UUID.randomUUID().toString()
    internal val traffic = SstpTrafficMeter(guid)
    internal var hashProtocol: Byte = 0

    private val mutex = Mutex()
    private var frameID = -1
    internal var currentMRU = PPP_MRU
    internal var currentAuth = ""
    internal val currentIPv4 = ByteArray(4)
    internal val currentIPv6 = ByteArray(8)
    internal val currentProposedDNS = ByteArray(4)

    internal fun isEnabled(authProtocol: String) = authProtocol == AUTH_PROTOCOL_MSCHAPv2

    internal suspend fun allocateNewFrameID(): Byte = mutex.withLock {
        frameID += 1
        frameID.toByte()
    }
}

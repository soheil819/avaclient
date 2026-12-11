package kittoku.osc.terminal

import java.io.InputStream
import java.net.Socket
import java.security.KeyStore
import java.security.cert.CertificateException
import java.security.cert.CertificateFactory
import java.security.cert.X509Certificate
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLEngine
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.TrustManager
import javax.net.ssl.TrustManagerFactory
import javax.net.ssl.X509ExtendedTrustManager

/**
 * Some SSTP daemons send only the Let's Encrypt YR2 leaf. Supply the official
 * chain-building certificates, never a CA trust anchor. The original platform
 * trust manager still validates both the full path and the socket's peer name.
 * There is no network retrieval or added trust store.
 */
internal object SstpChainCompletion {
    fun factory(openAsset: (String) -> InputStream): SSLSocketFactory {
        val standard = SSLSocketFactory.getDefault() as SSLSocketFactory
        return runCatching {
            val trust = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm())
            trust.init(null as KeyStore?)
            val delegate = trust.trustManagers.singleOrNull() as? X509ExtendedTrustManager
                ?: return standard
            val factory = CertificateFactory.getInstance("X.509")
            val candidates = listOf("int-yr2", "root-yr-by-x1").map { file ->
                openAsset("sstp-notices/le-$file.pem").use { factory.generateCertificate(it) as X509Certificate }
            }
            SSLContext.getInstance("TLS").apply {
                init(null, arrayOf<TrustManager>(CompletingTrust(delegate, candidates)), null)
            }.socketFactory
        }.getOrElse { standard }
    }

    private class CompletingTrust(
        private val platform: X509ExtendedTrustManager,
        private val issuers: List<X509Certificate>
    ) : X509ExtendedTrustManager() {
        private fun check(chain: Array<X509Certificate>, verify: (Array<X509Certificate>) -> Unit) {
            try {
                verify(chain)
                return
            } catch (original: CertificateException) {
                val leaf = chain.firstOrNull() ?: throw original
                // Only complete the single-leaf, matching YR2 chain. Do not repair
                // arbitrary peer-provided chains or retry any unrelated errors.
                if (chain.size != 1 || leaf.issuerX500Principal != issuers.first().subjectX500Principal ||
                    runCatching { leaf.verify(issuers.first().publicKey) }.isFailure) throw original
                verify(chain + issuers)
            }
        }

        // Do not complete a chain without the TLS context; the SSTP socket
        // requires platform checks for hostname, algorithms and key usage.
        override fun checkServerTrusted(chain: Array<X509Certificate>, authType: String) =
            platform.checkServerTrusted(chain, authType)
        override fun checkServerTrusted(chain: Array<X509Certificate>, authType: String, socket: Socket) =
            check(chain) { platform.checkServerTrusted(it, authType, socket) }
        override fun checkServerTrusted(chain: Array<X509Certificate>, authType: String, engine: SSLEngine) =
            check(chain) { platform.checkServerTrusted(it, authType, engine) }
        override fun checkClientTrusted(chain: Array<X509Certificate>, authType: String) =
            platform.checkClientTrusted(chain, authType)
        override fun checkClientTrusted(chain: Array<X509Certificate>, authType: String, socket: Socket) =
            platform.checkClientTrusted(chain, authType, socket)
        override fun checkClientTrusted(chain: Array<X509Certificate>, authType: String, engine: SSLEngine) =
            platform.checkClientTrusted(chain, authType, engine)
        override fun getAcceptedIssuers(): Array<X509Certificate> = platform.acceptedIssuers
    }
}

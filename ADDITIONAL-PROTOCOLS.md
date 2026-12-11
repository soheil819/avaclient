# Additional Android VPN engines

The client only offers a protocol when its native capability check succeeds.
Only one Android VPN is started at a time. Configuration and login fields in
these additional engines are transient; this work does not change the separate
Xray or explicitly requested AnyConnect storage behavior.

| Client | Configuration and compatibility boundary |
|---|---|
| OpenVPN | OpenVPN 3 client core. Import or paste one self-contained TUN `.ovpn`. CA, certificate and key material should be inline, and server certificate verification remains enabled. TAP, external plugins/scripts, compression and external browser authentication are not enabled. |
| SSTP | SSTP over verified TLS (TLS 1.2/1.3), with the pinned upstream SSTP/PPP engine. Enter the endpoint and credentials. This is not plain PPP or an HTTP proxy. |
| AmneziaWG | Official pinned AmneziaWG Android and Go core, in its own application process. Insert a compatible AmneziaWG `.conf` with the parameters from the actual gateway. The regular WireGuard engine is unchanged. |
| SSH VPN | True OpenSSH point-to-point IP TUN, not dynamic TCP/SOCKS forwarding. The expected SSH host-key SHA-256 fingerprint is mandatory. The server must already allow the authenticated account to open a tunnel and must provision its tunnel address and forwarding. |
| L2TP/IPsec | Unavailable. Platform IKEv2 APIs and strongSwan's stock userspace tunnel-mode ESP do not provide the legacy IKEv1/ESP transport required by ordinary L2TP/IPsec. The app does not fall back to unencrypted L2TP. See `L2TP-IPSEC-NOTES.md`. |

Builds are local previews; no gateway is changed or deployed. A visible
Android VPN interface is not independent proof of a functioning remote gateway.

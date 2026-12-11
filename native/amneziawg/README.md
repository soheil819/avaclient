# avaTUN AmneziaWG provenance
Android bridge glue and Java configuration/backend subset from official amnezia-vpn/amneziawg-android revision ff15093bf3856fea0947923474870b86efb682f0:
https://github.com/amnezia-vpn/amneziawg-android/tree/ff15093bf3856fea0947923474870b86efb682f0/tunnel/tools/libwg-go
Go dependency pins AmneziaWG-Go v3.1.20260814. Local Java integration uses a unique SONAME, removes endpoint logging and unused automatic status thread, preserves Java 8 source compatibility. Go glue removes the filesystem IPC socket, signal-debug hook and logs, and serializes native handle access.
WireGuard's separate runtime is not loaded by :amnezia. No config is embedded. The tunnel is not considered connected until a peer handshake. Supported parameters follow the parsers in the pinned implementation, including Jc/Jmin/Jmax, S1–S4, H1–H4, I1–I5 and upstream additional parameters. Server-side core and configuration must agree.
Build using Go 1.27.4 and Android NDK 27.1.12297006 via rebuild.sh. The upstream Go clock patch is not applied; do not assume deep-sleep/reconnect behavior is verified.
Bundled license notices are in app assets.

# L2TP/IPsec (IKEv1): pending, not enabled
The requested protocol means L2TPv2/PPP over IPsec transport mode, not bare L2TP or IKEv2. Android 15's Android Open Source Project VPN implementation explicitly rejects legacy types. The supported platform VPN profile used by avaTUN is IKEv2 and cannot interoperate with an IKEv1-only gateway. The strongSwan Android app also advertises IKEv2, not a drop-in legacy client.

## Candidate paths
- **Rootless, existing client**: TunnelForge is a separate GPL-3.0-only project. Its Android client has a native IKEv1/ESP/L2TP/PPP path and full-device VPN mode, but also exposes bare L2TP and stores credentials with Flutter secure storage. Do not copy it or ship it inside avaTUN without license compatibility approval, a code audit, removal of credential persistence, and removal of bare-L2TP fallback. Do not open or install it automatically.
- **Rootless, embeddable after independent review**: Flo354 publishes an MIT Kotlin/JVM core, a separate Android adapter, and a Docker integration lab. The upstream author explicitly describes the stack as AI-written and claims results on one Livebox installation plus their lab; these are not avaTUN test results. Client assumes UDP-encapsulated ESP and has IPv4 transport assumptions. The upstream sample app persists credentials and the protocol configuration includes legacy authentication/crypto options. Neither copy the app nor present it as tested. A narrow, audited core-only integration using protected UDP and an app-owned VpnService is technically feasible if a pinned revision passes the acceptance gate.
- **When the server can change**: use the native IKEv2 client, preferably with certificate-based peer validation, or a separately tested WireGuard client. This is a migration, not L2TP interoperability. If the gateway is legacy-only, there is no verified built-in fallback on current Android.

## Acceptance gate before an Android release
1. Pin and review the upstream revision, dependency/license inventory, IKE/ESP integrity and replay handling, SA rekey and teardown, parser bounds, negotiated peer authentication and rejection paths.
2. Require encrypted authenticated IPsec before PPP traffic is accepted. Do not fall back to bare L2TP, allow unauthenticated peers, or silently relax crypto to get a connection. Keep secrets in memory only, never in intent extras, settings, crash diagnostics, backups, logs, or telemetry.
3. Validate a non-root Android 15/16 arm64 device with a controlled IKEv1/ESP transport + xl2tpd/pppd lab and at least one independent gateway. Check IP/DNS data plane (TCP/UDP), no IPv6/DNS escape if unsupported, malformed/replayed traffic, bad credentials, missed rekey, NAT changes and disconnect; protect transport sockets and release the TUN on revoke. Record server compatibility limits. App build, a consent dialog, or a visible TUN do not prove VPN connectivity.

Sources:
- Android 15 VPN implementation: https://android.googlesource.com/platform/frameworks/base/+/refs/heads/android15-release/services/core/java/com/android/server/connectivity/Vpn.java#2563
- Android VPN app model: https://developer.android.com/develop/connectivity/vpn
- strongSwan Android client: https://docs.strongswan.org/docs/6.1/os/androidVpnClient.html
- TunnelForge: https://github.com/evokelektrique/tunnel-forge/
- Experimental MIT core: https://github.com/Flo354/L2TP-IPSec-VPN-for-Android

## strongSwan core + PPP assessment
- strongSwan's stock user-space ESP backend cannot serve a conventional L2TP/IPsec peer. Current `src/libipsec/ipsec_sa.c` rejects any SA whose mode is not `MODE_TUNNEL`. Enabling IKEv1/NAT-T or adding a PPP engine does not change this. Upstream confirmed this exact failure on an L2TP deployment. Never relabel a tunnel-mode SA or patch out the mode check: transport payload formatting, address/selector policy and verification would still differ.
- The installed Android 36 SDK does expose a public transport-mode alternative: `IpSecManager` SPI allocation and UDP encapsulation sockets, `IpSecTransform.Builder.buildTransportModeTransform`, and application of directional transforms to owned datagram sockets. This suggests an architecture using a reviewed strongSwan IKEv1 build plus a new Android/JNI transport-mode backend, instead of `kernel-libipsec`. Missing pieces are compiling/pinning and licensing that core, mapping negotiated directional SAs and NAT-T socket ownership to the public APIs, preserving address/port selectors across negotiation/rekey, and a working L2TP control adapter over the protected transport socket. No code or packet capture has validated this composition.
- Open-SSTP-Client's MIT implementation is a potential PPP component donor, not a complete L2TP stack: extracting a transport-neutral PPP state machine, excluding SSTP TLS/framing/crypto binding and persistence, and validating the interface to L2TP AVPs/channel sequencing are independent work. The upstream L2TP core already has transport-agnostic PPP seams but should not be adopted together with an unreviewed IPsec crypto implementation.
- Wire-level gate: a controlled client and server must negotiate mutually supported vetted proposals, produce encrypted ESP-in-UDP/NAT-T after successful IKEv1, carry authenticated L2TP and PPP through it, and reject mismatched policy. With fixture credentials, correlate negotiated transforms/algorithm names and ESP counters with packet captures; verify no cleartext UDP/1701 or DNS/IPv6 escape. No on-wire validation completed this iteration.

Additional upstream sources:
- https://github.com/strongswan/strongswan/blob/master/src/libipsec/ipsec_sa.c
- https://github.com/strongswan/strongswan/discussions/2312
- https://docs.strongswan.org/docs/latest/plugins/kernel-libipsec.html
- https://developer.android.com/reference/android/net/IpSecManager
- https://developer.android.com/reference/android/net/IpSecTransform.Builder
- https://github.com/kittoku/Open-SSTP-Client

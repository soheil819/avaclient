# avaTUN Android · Xray / Happ parity checklist

Reference: Happ Android stable 4.13.0. This is a functional comparison, not
a copy of Happ source, branding, provider-specific service or paid features.

Sources:
- https://github.com/Happ-proxy/happ-android/releases/tag/4.13.0
- https://www.happ.su/main/faq/adding-configuration-subscription
- https://www.happ.su/main/dev-docs/app-management
- https://www.happ.su/main/faq/ping
- https://routing.happ.su/en

| Area | Implemented in this iteration | Still open |
|---|---|---|
| Appearance | Shared Atlas/Neon across mode chooser, VPN and admin; compact admin switch | No claim of identical visual layout |
| Profiles | HTTPS subscriptions & share links; manual selection, order/name/delay sort, refetch during session | QR and deep links; per-profile editing/tags/groups; persistent profiles only after a separate storage decision |
| Xray | Supported link families routed through pinned libXray (VLESS, VMess, Trojan, Shadowsocks, SOCKS, Hysteria2). Safe projection of a single independent outbound and nested XHTTP download options | Full raw JSON execution, protected/encrypted provider formats, verification matrix across transports and servers |
| Routing | Network-wide/allowlist/exclude list for launchable Android apps, virtual interface address families, MTU, numeric DNS, explicit domain/IP routing rules and rule precedence | Geo databases, current-route diagnostics, local/remote DNS strategies, FakeDNS |
| Tests | Explicit HTTP-through-selected-profile delay, test URL and timeout | Bulk and current-connection tests, traffic counters, download/upload diagnostics, redacted diagnostic export |
| Refresh | Manual reload retains URL in RAM only; no automatic reconnect | Launch/background timers, per-subscription policy, usage/expiry display |

No user profiles, credentials, subscription URLs, app choices or diagnostics are
written to disk by the VPN client. Only the application's theme is persisted.
Unsupported provider and Xray root JSON directives are not executed.

Release checkpoint: Atlas/Neon switching and the compact admin button were
visually verified on Android. The Atlas-only APK is installed on the test AVD
and saved separately. The broader Xray settings code compiles but has not passed
end-to-end testing; a connection attempt with the synthetic XHTTP profile was
rejected before the TUN started. The broader build is not installed on the
user's handset or released as the tested Atlas APK.

## Second Xray verification pass

The probe-only Android instrumentation runs the actual native core in a separate
lab package. It validated normal XHTTP, two-address XHTTP in stream-up mode,
the separate download relay, domain/IP routing order, and construction of the
routing-aware Xray config. Both HTTP probes completed successfully. The synthetic
packet-up split probe timed out, so that variant is not qualified. The existing
emulator VPN was not displaced. A new isolated virtual device could not start
because of the SDK's disk-space requirement, so the new version is still an
experimental build pending the full Android TUN/routing acceptance pass.

To build an isolated application ID for diagnostics, run
`./gradlew :app:assembleRelease -PavaLab=true`. Leave the property off for a
normal APK. Never install the lab artifact on the user's actual handset.

## Emulator acceptance after authorized VPN interruption

The signed routing preview was installed on the test emulator, not the physical
handset. In-app Xray established Android's TUN, carried a real HTTP fixture
request and disconnected cleanly. The Android lab probe separately verified
the two-address stream-up download path. On the normal app build, a user-
authorized real subscription imported 49 selectable entries. Its URL and
profile details are not part of this document or the APK. These results do
not establish full Happ parity or validate every protocol/endpoint.

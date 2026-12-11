# Cisco AnyConnect preview

The avaTUN client screen offers **AnyConnect** using OpenConnect 9.21 on ARM64
Android. Enter the VPN server's HTTPS address, username, and password. A
server group may be specified in the HTTPS URL. The preview negotiates
CSTP over TCP, validates the HTTPS certificate and endpoint against Android
system roots, then attaches the negotiated IPv4 interface. This is not a
Cisco SDK integration.

Supported scope: a single standard password submission, either with the username or after a separate username form, IPv4, a full
tunnel or split-include IPv4 routes, and server-provided IPv4 DNS. Split
excludes, split DNS, IPv6, DTLS, secondary authentication, client
certificates, posture checks, and external-browser/SSO login are not covered
by this preview. It fails instead of silently
upgrading a split tunnel to a full tunnel. Cross-origin redirects and
untrusted certificates are not accepted. App logs never include credentials
or session cookies. After an explicit successful
connection, the client remembers one AnyConnect address, username and
password locally in Android Keystore-backed AES-GCM storage, excluded from
backup. It never autofills a saved password for a different endpoint,
group path, or username, and the user may remove it. Only a user-started
connection sends credentials. The session ends on disconnect, system
revocation or service loss.

When a live CSTP transport drops, the foreground VPN can reconnect with its
existing in-memory session cookie, without reopening login or reading the
saved password. It tries immediately, then uses OpenConnect's 10-second
linear backoff with a 45-second per-drop cap from the first reconnect socket
attempt. A shorter announced session expiry takes priority. The running
interface and split routes remain installed during these attempts, so traffic
already routed into the VPN does not fall back while recovery is running.
The recovered transport must preserve the negotiated IPv4 interface, subnet,
MTU, routes, and DNS. A different configuration, invalid certificate, expired
or rejected session, manual disconnect, or VPN revocation aborts recovery.
This is session recovery, not a kill switch after the VPN has stopped. If it
cannot recover the session, tap Connect again to start a new one.

On an ARM64 Android 15 emulator, an isolated CSTP test fixture verified
successful combined and two-stage login, negotiated split routing, real UDP traffic in both
directions through the tunnel, and removal of the VPN interface on stop.
Wrong-password rejection, hostname mismatch and untrusted certificate
rejection before HTTP, refusal of a cross-origin redirect, and cancellation
during authentication also passed. Only the isolated fixture APK trusted the
temporary local CA. No live Cisco appliance or SSO flow was tested.

Android app setup prompts for notification permission where Android
requires it, and opens the app's Android settings to enable background usage
and choose Battery > Unrestricted. Android applies those user settings;
the app rechecks battery optimization and explicit background restrictions
on return. Vendor settings and labels can vary.

For source and redistribution information, see
`android/app/libs/notices/openconnect/SOURCES.md`. This is a local,
test-signed APK; no public release or phone installation is implied.

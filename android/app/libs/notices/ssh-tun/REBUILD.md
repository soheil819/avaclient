# avaTUN OpenSSH point-to-point client preview

Uses the shared ARM64 libXray gomobile AAR, avoiding duplicate go.Seq and
libgojni.so artifacts. The Android SSH service runs in its own :ssh process;
it does not load a separate Go runtime. The engine is an authenticated
OpenSSH tun@openssh.com channel, never a SOCKS proxy or shell session.

Reproduce from the libXray commit and pinned dependency versions documented
in the parent SOURCES.md. Apply the ping-modes and VPN-traffic patches in
that order. Copy avatun_ssh.go into libXray root and copy sshtun next to it.
Make a writable copy of golang.org/x/crypto v0.58.0 as ava-ssh-xcrypto in
that checkout, apply x-crypto-openssh-tun.patch from inside that copy, and
run from libXray root:

    go mod edit -replace=golang.org/x/crypto=./ava-ssh-xcrypto
    go test -count=1 -v ./sshtun
    gomobile bind -target android/arm64 -androidapi 24 -trimpath '-ldflags=-checklinkname=0 -s -w -buildid= -extldflags=-Wl,-z,max-page-size=16384' -o libxray-arm64.aar .

The x/crypto patch is scoped to tun@openssh.com and handles datagram
boundaries and byte offsets as used by OpenSSH channels.c. See
https://github.com/openssh/openssh-portable/blob/master/PROTOCOL#L225
and https://github.com/openssh/openssh-portable/blob/master/channels.c .
Do not receive, create or configure a remote tunnel on users' servers
as part of a build. A configured trusted server must allow point-to-point
tunnel opening and arrange endpoint addresses and forwarding/routes.
App callers must verify its trusted SHA256 host fingerprint and supply
credentials only from the active session. Android uses its protected
TCP socket and permission-gated VpnService packet descriptor.

Verified locally: host pin mismatch before authentication, actual SSH
exchange + IPv4/UDP payload round trip over localhost, rejection with no
SOCKS fallback, packaging ARM64 exports. A real OpenSSH server,
device-specific VPN permissions, IPv6 end-to-end, and reconnect behavior
require their own tests. Complete transitive notices and distribution
review are required before public release.

Current libxray-arm64.aar SHA-256:
54d5780218c81934d24b12f8ce57bba90a02e057ceb28b10e1575ca0da540e2d.

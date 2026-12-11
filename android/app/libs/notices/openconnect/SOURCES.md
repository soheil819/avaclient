# OpenConnect Android preview source

- OpenConnect 9.21 upstream tree: https://gitlab.com/openconnect/openconnect/-/tree/8b702bf2dbaf11302ed98629214b1df5d50a12aa
- Upstream source archive: https://www.infradead.org/openconnect/download/openconnect-9.21.tar.gz
  (local archive SHA-256 `5b32369467db6e5f317aa1ed12cfcbb81ed00bdbc765450b6bfcbdc300944a58`).
- OpenSSL 3.5.10 sources: https://github.com/openssl/openssl/releases/tag/openssl-3.5.10
  (SHA-256 `809c73022dfbda5dc7c6c6908cb838d59cbbace61c02f4e6b5cbf0b3c456ca03`).
- libxml2 2.15.4 sources: https://download.gnome.org/sources/libxml2/2.15/
  (SHA-256 `98087fd181d9070724f3fbc65c7377db03038eb92bd882374daff44940138821`).
- Apply `android-safety.patch` to the pristine OpenConnect source tree with `patch -p1`.
- Rebuild as a separate JNI library using Android NDK r27.1.12297006.
  `build-library.sh` expects the patched source in `openconnect-9.21/`, API 24
  ARM64 static OpenSSL/libxml2 in `cross/`, host pkgconf in `host/bin/`, and
  the NDK from `ANDROID_NDK_ROOT` or the SDK default. Android zlib and libc
  are shared system libraries. APK tooling may strip symbols from the library.
- The JNI entry points remain available for use with a compatible modified library.
  Do not publish this local debug-signed APK; review license and source/relink
  obligations before any public release.

#!/bin/bash
set -euo pipefail
d="$(cd "$(dirname "$0")" && pwd)"
ndk="${ANDROID_NDK_ROOT:-$HOME/Library/Android/sdk/ndk/27.1.12297006}"
tool="$ndk/toolchains/llvm/prebuilt/darwin-x86_64"
cross="$d/cross"
export CC="$tool/bin/aarch64-linux-android24-clang" CXX="$tool/bin/aarch64-linux-android24-clang++"
export AR="$tool/bin/llvm-ar" RANLIB="$tool/bin/llvm-ranlib" STRIP="$tool/bin/llvm-strip"
export CFLAGS="-O2 -fPIC" LDFLAGS="-Wl,-z,max-page-size=16384 -Wl,--exclude-libs,ALL"
export OPENSSL_CFLAGS="-I$cross/include" OPENSSL_LIBS="$cross/lib/libssl.a $cross/lib/libcrypto.a -ldl"
export LIBXML2_CFLAGS="-I$cross/include/libxml2" LIBXML2_LIBS="$cross/lib/libxml2.a"
export ZLIB_CFLAGS=" " ZLIB_LIBS="-lz"
export PKG_CONFIG="$d/host/bin/pkgconf" PKG_CONFIG_LIBDIR="$cross/lib/pkgconfig"
mkdir -p "$d/oc-build"
cd "$d/oc-build"
"$d/openconnect-9.21/configure" --host=aarch64-linux-android --disable-nls \
  --disable-symvers --disable-static --enable-shared --without-gnutls --without-lz4 \
  --without-stoken --without-libproxy --with-java="$tool/sysroot/usr/include" \
  --enable-jni-standalone --with-vpnc-script=/etc/vpnc/vpnc-script --disable-insecure-debugging --prefix="$cross"
# Do not install the OpenConnect CLI on the laptop: we only need the Android JNI library.
make -j3 libopenconnect.la
candidate="$(find .libs -name 'libopenconnect.so' -type f | head -1)"
test -n "$candidate"
"$tool/bin/llvm-readelf" -d "$candidate" | grep -E 'NEEDED|SONAME'

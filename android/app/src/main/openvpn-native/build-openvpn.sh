#!/usr/bin/env bash
# Build the ARM64 JNI library without copying any credentials or runtime configuration.
# Usage: build-openvpn.sh source-root output-file; source-root has core/, asio/, fmt/.
set -euo pipefail
dir="$(cd "$(dirname "$0")" && pwd)"
src="$(cd "${1:?source root required}" && pwd)"
output="${2:?output path required}"
ndk="${ANDROID_NDK_ROOT:-$HOME/Library/Android/sdk/ndk/27.1.12297006}"
ssl="${OPENSSL_ANDROID_PREFIX:?Set to the 3.5.10 matching-ABI Android static install prefix}"
host_os=$(uname -s | tr '[:upper:]' '[:lower:]')
tool="$ndk/toolchains/llvm/prebuilt/$host_os-x86_64/bin"
compiler="${OPENVPN_ANDROID_CLANG:-$tool/aarch64-linux-android24-clang++}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
[[ $(git -C "$src/core" rev-parse HEAD) == 285291ace90774c8fc9ba971b632a84666deee14 ]]
[[ $(git -C "$src/asio" rev-parse HEAD) == 231cb29bab30f82712fcd54faaea42424cc6e710 ]]
[[ $(git -C "$src/fmt" rev-parse HEAD) == 407c905e45ad75fc29bf0f9bb7c5c2fd3475976f ]]
common=(-std=c++20 -O1 -fPIC -fvisibility=hidden -DASIO_STANDALONE -DUSE_ASIO -DUSE_OPENSSL
        -DFMT_HEADER_ONLY -DOPENVPN_CORE_API_VISIBILITY_HIDDEN
        -I"$src/core" -I"$src/asio/asio/include" -I"$src/fmt/include" -I"$ssl/include")
"$compiler" "${common[@]}" -c "$dir/ava_openvpn.cpp" -o "$tmp/bridge.o"
"$compiler" "${common[@]}" -c "$src/core/client/ovpncli.cpp" -o "$tmp/core.o"
"$compiler" "${common[@]}" -c "$src/core/openvpn/crypto/data_epoch.cpp" -o "$tmp/data_epoch.o"
"$compiler" -shared -static-libstdc++ -Wl,-z,max-page-size=16384 -Wl,--exclude-libs,ALL -Wl,--no-undefined \
    "$tmp/bridge.o" "$tmp/core.o" "$tmp/data_epoch.o" "$ssl/lib/libssl.a" "$ssl/lib/libcrypto.a" -ldl -o "$output"
"$tool/llvm-strip" --strip-unneeded "$output"

#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_NDK_HOME:?Set ANDROID_NDK_HOME to the Android NDK directory}"
: "${AVA_AWG_OUT:?Set AVA_AWG_OUT to a disposable output directory}"
host="$(uname -s | tr '[:upper:]' '[:lower:]')"
ndk="$ANDROID_NDK_HOME/toolchains/llvm/prebuilt/$host-x86_64/bin"
export GOTOOLCHAIN=local CGO_ENABLED=1 GOOS=android
for pair in arm64-v8a:arm64:aarch64-linux-android armeabi-v7a:arm:armv7a-linux-androideabi x86:386:i686-linux-android x86_64:amd64:x86_64-linux-android; do
    abi="${pair%%:*}"; rest="${pair#*:}"; arch="${rest%%:*}"; target="${rest#*:}"
    mkdir -p "$AVA_AWG_OUT/$abi"
    CGO_LDFLAGS="-Wl,-soname=libava-awg-go.so -Wl,-z,max-page-size=16384 -Wl,-Bsymbolic" \
      CC="$ndk/${target}24-clang" GOARCH="$arch" go build -p 3 -trimpath -buildvcs=false -buildmode=c-shared \
      -ldflags="-s -w -buildid=" -o "$AVA_AWG_OUT/$abi/libava-awg-go.so" .
done

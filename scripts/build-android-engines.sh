#!/usr/bin/env bash
# First-party build recipe; no release signing credentials are read.
set -euo pipefail
export LC_ALL=C
root=$(cd "$(dirname "$0")/.." && pwd)
: "${ANDROID_HOME:?Point to Android SDK}"
: "${JAVA_HOME:?Point to JDK 17}"
export ANDROID_NDK_HOME="${ANDROID_NDK_HOME:-$ANDROID_HOME/ndk/27.1.12297006}"
export GOTOOLCHAIN=go1.27.4 GOMAXPROCS="${GOMAXPROCS:-2}"
go version | grep -q 'go1.27.4 '
w=$(mktemp -d "${TMPDIR:-/tmp}/avaclient-native.XXXXXX")
echo "Native build workspace: $w"
export AVACLIENT_NATIVE_WORK="$w"
export GOBIN="$w/bin"
export PATH="$GOBIN:$PATH"
mkdir -p "$w/bin"
n="$root/android/app/libs/notices"
cd "$w"
curl -fLsS --retry 2 --max-time 120 'https://github.com/pkgconf/pkgconf/releases/download/pkgconf-3.0.11/pkgconf-3.0.11.tar.gz' -o pkgconf-3.0.11.tar.gz
printf '%s\n' 'a3d4173954eeab43ccc9f48f2fff1dd73ea0303972587ca6d9201f0b4fa6f4ee  pkgconf-3.0.11.tar.gz' | shasum -a 256 -c -
tar xzf pkgconf-3.0.11.tar.gz
(cd pkgconf-3.0.11 && ./configure --prefix="$w/host" && make -j2 && make install)
git init -q xray
(
 cd xray
 git fetch -q --depth 1 https://github.com/XTLS/libXray.git 69def19be2028c4f7f2b638dc46c359808bae525
 git checkout -q FETCH_HEAD
 test "$(git rev-parse HEAD)" = 69def19be2028c4f7f2b638dc46c359808bae525
 git apply "$n/avatun-ping-modes.patch" "$n/avatun-vpn-traffic.patch"
 cp "$n/ssh-tun/avatun_ssh.go" .
 cp -R "$n/ssh-tun/sshtun" .
 go mod download golang.org/x/crypto@v0.58.0
 cp -R "$(go env GOMODCACHE)/golang.org/x/crypto@v0.58.0" ava-ssh-xcrypto
 chmod -R u+w ava-ssh-xcrypto
 (cd ava-ssh-xcrypto && patch -s -p1 < "$n/ssh-tun/x-crypto-openssh-tun.patch")
 go mod edit -replace=golang.org/x/crypto=./ava-ssh-xcrypto
 go install golang.org/x/mobile/cmd/gomobile golang.org/x/mobile/cmd/gobind
 go test -count=1 ./sshtun
 gomobile bind -target android/arm64,android/arm,android/amd64,android/386 -androidapi 24 -trimpath '-ldflags=-checklinkname=0 -s -w -buildid= -extldflags=-Wl,-z,max-page-size=16384' -o "$w/libxray-multi.aar" .
)
AVA_AWG_OUT="$w/awg" bash "$root/native/amneziawg/rebuild.sh"
for abi in arm64-v8a armeabi-v7a x86 x86_64; do bash "$root/scripts/build-native-abi.sh" "$abi"; done
for abi in arm64-v8a armeabi-v7a x86 x86_64; do
 dest="$root/android/app/src/main/jniLibs/$abi"
 mkdir -p "$dest"
 cp "$w/awg/$abi/libava-awg-go.so" "$w/native/$abi/"lib*.so "$dest/"
done
cp "$w/libxray-multi.aar" "$root/android/app/libs/"
echo "Native artifacts prepared. Keep the work directory until verification passes."

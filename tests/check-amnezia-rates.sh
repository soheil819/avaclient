#!/bin/bash
# Compile the actual standalone tunnel rate meter with the project's Kotlin toolchain.
set -euo pipefail
cd "$(dirname "$0")/.."
j=${JAVA_HOME:?}/bin/java
cache=${GRADLE_USER_HOME:-"$HOME/.gradle"}/caches/modules-2/files-2.1
lookup() { find "$cache/$1" -name "$2" -print -quit; }
v=2.1.20
std=$(lookup "org.jetbrains.kotlin/kotlin-stdlib/$v" "kotlin-stdlib-$v.jar")
compiler="$std"
for n in kotlin-compiler-embeddable kotlin-script-runtime kotlin-daemon-embeddable; do
  compiler="$compiler:$(lookup "org.jetbrains.kotlin/$n/$v" "$n-$v.jar")"
done
compiler="$compiler:$(lookup org.jetbrains.kotlinx/kotlinx-coroutines-core-jvm/1.8.0 kotlinx-coroutines-core-jvm-1.8.0.jar)"
compiler="$compiler:$(lookup org.jetbrains/annotations/13.0 annotations-13.0.jar)"
compiler="$compiler:$(lookup org.jetbrains.intellij.deps/trove4j trove4j-1.0.20200330.jar)"
out=$(mktemp -d)
trap 'rm -rf -- "$out"' EXIT
cat > "$out/Check.kt" <<'KT'
package com.avatun.mobile
fun main() {
    val meter = AmneziaTrafficMeter()
    check(meter.sample(1000L, 500L, 300L) == null)
    check(meter.sample(2500L, 650L, 600L) == AmneziaTrafficMeter.Rate(2500L, 100.0, 200.0))
    check(meter.sample(4000L, 650L, 600L) == AmneziaTrafficMeter.Rate(4000L, 0.0, 0.0))
    check(meter.sample(4000L, 652L, 600L) == null)
    check(meter.sample(5500L, 1L, 1L) == null)
    check(meter.sample(7000L, 151L, 301L) == AmneziaTrafficMeter.Rate(7000L, 100.0, 200.0))
    check(meter.sample(8000L, -1L, 500L) == null)
    check(meter.sample(9000L, 800L, 500L) == null)
    meter.reset()
    check(meter.sample(10000L, 1500L, 2100L) == null)
    println("AmneziaWG peer rate deltas, zero, time ordering, counter reset, and VPN session reset: PASS")
}
KT
"$j" -cp "$compiler" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect \
  -classpath "$std" -d "$out/classes" \
  android/app/src/main/java/com/avatun/mobile/AmneziaTrafficMeter.kt "$out/Check.kt"
"$j" -cp "$std:$out/classes" com.avatun.mobile.CheckKt

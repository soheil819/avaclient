#!/usr/bin/env bash
# Host-side parser test. Use an installed Kotlin compiler and the Maven org.json runtime.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${KOTLINC:=kotlinc}"
: "${JSON_JAR:?Set JSON_JAR to an org.json JVM JAR (e.g. org.json:json:20250107)}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
"$KOTLINC" -cp "$JSON_JAR" -include-runtime -d "$tmp/updates.jar" \
  android/app/src/main/java/com/avatun/mobile/AvaReleasePolicy.kt tests/AvaReleasePolicyTest.kt
java -cp "$tmp/updates.jar:$JSON_JAR" com.avatun.mobile.AvaReleasePolicyTestKt

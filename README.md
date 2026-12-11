# Avaclient for Android

Avaclient is an Android VPN client and an optional frontend for an independently
operated AvaMeshSystem panel. It does not bundle VPN accounts, subscriptions,
private credentials, or traffic relay servers. Import a profile from a provider
you trust. Protocol names identify interoperability and do not imply endorsement.

## Build from this checkout

Requirements: Node.js 24 and npm, JDK 17, Android SDK platform 36, Build
Tools 36.0.0, NDK 27.1.12297006 and CMake 3.22.1. Supported app ABIs are
armeabi-v7a, arm64-v8a, x86 and x86_64. The app requires Android API 24+.
The Gradle wrapper is pinned in the checkout.

1. Install JS dependencies with `npm ci`.
2. Run `python3 scripts/fetch-android-dependencies.py` to materialize the pinned
   Maven artifacts. The repository excludes downloaded/generated dependency binaries.
3. Follow [native builds](docs/NATIVE-BUILDS.md) to build the networking
   libraries, or materialize a verified dependency bundle built from those sources.
4. From `android/`, run `./gradlew -PreactNativeArchitectures=arm64-v8a :app:assembleDebug`
   for a device-local test. Use `./gradlew -PavaSplitAbis=true :app:assembleRelease`
   for per-ABI standalone packages and a universal APK. See
   `app/build/outputs/apk/release/output-metadata.json` for the outputs.

Release builds are unsigned unless the build operator supplies
`AVACLIENT_RELEASE_KEYSTORE`, `AVACLIENT_RELEASE_STORE_PASSWORD`,
`AVACLIENT_RELEASE_KEY_ALIAS` and `AVACLIENT_RELEASE_KEY_PASSWORD`. Never check
these values or key files in. The Android installer requires a matching app
signing identity to update an installed package in place. Switching from an old
test key to a new release key is a separate migration; don't uninstall until
the user's profiles have been safely accounted for.

## License and security

The proposed MIT license covers original Avaclient files only. Vendored source,
engines, fonts and data retain their terms. See [Third-party notices](THIRD_PARTY_NOTICES.md).
Do not file real configurations, tokens, private URLs or credentials in public
issues. This checkout is a release candidate, not an assurance of store approval
or a substitute for validating source correspondence before distributing APKs.

## GitHub updates

For APKs distributed directly through GitHub, opt in with
`-PavaDirectUpdates=true`. The app shows a newer stable release and can verify
and download a matching APK before opening the Android installer. Keep this
flag off for Play builds. See [the publishing contract](ANDROID-UPDATES.md)
for exact release asset names, versions, and signing checks.

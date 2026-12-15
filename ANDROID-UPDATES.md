# GitHub updates in AvaRoute for Android

This source supports a **direct-distribution release** installed from GitHub.
Since v1.5.4, AvaRoute uses the renamed GitHub repository and AvaRoute APK filenames. Versions through v1.5.3 have the old update URL built in: download v1.5.4 or newer once from GitHub Releases and install it over the old app. Keep the Android package and release signing identity unchanged.
Opt in with `cd android && ./gradlew :app:assembleRelease -PavaDirectUpdates=true`
(add architecture, reproducible native build and protected signing options for the
release you are preparing). The default build has no GitHub updater or APK installer
permission. **Do not distribute self-updating builds through Google Play**; use the
Play update channel and keep `avaDirectUpdates` off for those builds.

## Publish a release that the direct build can use

1. Increase Android `versionCode` and set `versionName` to a higher `X.Y.Z`.
2. Build the APKs with the same authorized signing identity as the previous direct build.
   An APK signed with the local test certificate cannot become an update for a public release
   signed with another key, or the reverse. Keep production credentials offline or in a secret store.
3. Publish the release in [soheil819/avaroute](https://github.com/soheil819/avaroute)
   as stable (not draft or prerelease), with a tag exactly `vX.Y.Z`.
4. Attach standalone APK assets using the exact names `AvaRoute-ARM64.apk`,
   `AvaRoute-ARM.apk`, and `AvaRoute-Universal.apk`. The app also accepts matching
   `AvaRoute-X86.apk` or `AvaRoute-X86_64.apk` when you offer those splits.
   Confirm that the published assets report a SHA-256 `digest` in GitHub's release API.
   Do not replace assets of an already-published release; create a new tag and version instead.

The foreground client quietly requests only the public latest-release metadata from GitHub;
it sends no credentials, config, device identifier, or account details. GitHub or its CDN
can see network connection information normally exposed by HTTPS requests. Automatic retries
are cached per app process. The in-app banner can be dismissed for a given version, and
Settings → Connection → App updates always has access to a manual check and GitHub page.

Downloading is opt-in. The app allows only the configured repository and its fixed HTTPS
asset CDNs, streams into its private cache with capped time/size, verifies the GitHub asset
digest, requires the current package name, matching release name and strictly higher Android
version code, and checks that APK signers match the installed app's current signers. GitHub's
digest checks asset integrity but is not a second signing identity. Android still controls
whether installation from this source is permitted and independently verifies and asks to
install. An update can stop any active AvaRoute VPN connection. Missing or invalid digest
disables automatic download; the official release page remains available.

Test the release parser locally with `tests/check-app-updates.sh` (see that script for
the two JVM prerequisites). A real staged release on the public repo plus a device using
the same signing identity is required for a live update and installer test.

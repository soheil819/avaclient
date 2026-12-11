# 1.4.3 review candidate

This is a source-only Android export, not a GitHub release or a Play build.
No signing key, APK, account configuration, local build output, font without
confirmed rights or third-party product logo is in this export. The source
audit is a guardrail, not a substitute for human review.

## Verified locally on macOS

- Clean `npm ci`, TypeScript checks, and an ARM64 Android release build.
- The direct-update ARM64 candidate built with a throwaway QA signer;
  its package was Avaclient 1.4.3, versionCode 9. Signer verification and
  16 KB APK ZIP alignment passed. Installer permission and the private
  FileProvider were present in that direct build and absent from the default
  Play-compatible manifest configuration.
- The pinned Maven lock was fetched into an empty directory and every hash
  matched. The test build reused previously compiled native libraries.
  The new build bootstrap was syntax-checked, not run end-to-end from this ZIP.
- The updater's host policy tests cover version ordering, stable release
  selection, ABI selection and rejection of untrusted download metadata.
  No public release was used and no QA APK was installed on the user's phone.

Four pre-existing UI fixture failures also reproduce on the original project:
`check-ava-mmd-settings.cjs`, `check-ava-renewal.cjs`, `check-glass-map.cjs`,
and `check-ui-review.cjs`. They are not represented as passing.

## Before the public binary release

Confirm the release signing identity and any migration from the earlier test
signer, finish the per-binary notice and source/relink inventory, and run a
staged-device install/update test using the intended production signing
identity. Do not upload a QA APK or sign releases with the QA key.

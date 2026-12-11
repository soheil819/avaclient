# avaTUN 1.4.2 UI patch (local build)
- The archived 1.4.2 source baseline and older APK remain untouched. This working copy is the input for the UI-patched APK.
- Changes: RTL tab centering, 2×2 traffic metrics and pending/empty distinctions, server-scoped forward inventory, contextual tunnel/forward controls, native dismissible creation dialogs, Atlas contrast / themed pickers, and clearer dashboard status.
- Run TypeScript checks with `node node_modules/typescript/bin/tsc --noEmit`.
- Build locally with `android/gradlew :app:assembleRelease` from the Android directory (invoke `./gradlew` there), JDK 17 and the installed SDK/NDK. Set `AVATUN_LOCAL_KEYSTORE` to the existing local Android test signing keystore path outside this source before building. The artifact is for local testing, not production distribution.

# ClipVault for Android

Native companion for a self-hosted ClipVault server. The server URL defaults to the reserved placeholder `https://clipvault.example.com`; replace it in app settings before use.

- WebView presentation of clipboard history, previews, and vault.
- `SyncService` foreground connection for live clipboard events.
- One-tap sending through the notification action, Quick Settings tile, or launcher shortcut (Android 10+ restricts background clipboard reads).
- Text, image, single-file, and multi-file share targets with chunked uploads for large files.
- Optional automatic file placement and biometric unlock.

## Prerequisites

JDK 17, Android SDK Platform 36, and a Gradle release compatible with the plugin versions in `build.gradle.kts`. No Gradle wrapper is included.

```bash
gradle :app:assembleDebug
```

The generic `com.example.clipvault` namespace and example URL must be changed for distribution. No signing key, CI release job, APK, or production endpoint is included. Configure release signing outside source control. Native compilation and on-device clipboard/background behavior have not been verified in this Linux portfolio environment.

# KyBook

## Web Development

```bash
npm install
npm run dev       # Start Vite dev server
npm run build     # Typecheck and build production bundle to dist/
```

## Mobile (Capacitor)

Whenever web code changes, build and sync assets to the native projects:

```bash
npm run cap:sync
```

---

## Android Setup & Builds

### Prerequisites

- **JDK 17+** (required by Gradle / Android Gradle Plugin)
- **Android Studio** with Android SDK & Platform-Tools (`adb`) installed
- An Android emulator or physical device with **USB Debugging** enabled

### Running an Android Dev Build

1. Build the web app and sync it to Android:

   ```bash
   npm run cap:sync
   ```

2. Run directly on a connected device or emulator:

   ```bash
   npx cap run android
   ```

   Or open the project in Android Studio and press **Run**:

   ```bash
   npm run cap:android
   ```

   > **Tip (Live Reload):** To develop against the Vite dev server on your device/emulator without rebuilding on every edit, run:
   > ```bash
   > npx cap run android -l --external
   > ```
   > (Ensure your device and computer are on the same network.)

---

### Android Release Setup

#### 1. Generate a Release Keystore

Run `keytool` once to create your signing keystore (keep this file and its passwords safe and **do not commit them to git**):

```bash
keytool -genkey -v \
  -keystore kybook-release.jks \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -alias kybook
```

Move `kybook-release.jks` to a secure location (for example `android/app/kybook-release.jks`, and add `*.jks` and `keystore.properties` to `.gitignore`).

#### 2. Configure Signing in Gradle

Create `android/keystore.properties`:

```properties
storeFile=kybook-release.jks
storePassword=YOUR_STORE_PASSWORD
keyAlias=kybook
keyPassword=YOUR_KEY_PASSWORD
```

In `android/app/build.gradle`, load `keystore.properties` and add a `signingConfigs.release` block inside `android { ... }`:

```groovy
def keystorePropertiesFile = rootProject.file("keystore.properties")
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}

android {
    ...
    signingConfigs {
        release {
            if (keystorePropertiesFile.exists()) {
                storeFile file(keystoreProperties['storeFile'])
                storePassword keystoreProperties['storePassword']
                keyAlias keystoreProperties['keyAlias']
                keyPassword keystoreProperties['keyPassword']
            }
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
}
```

#### 3. Bump Version & Build Release

1. Update `versionCode` and `versionName` in `android/app/build.gradle`.
2. Sync the latest web build:

   ```bash
   npm run cap:sync
   ```

3. Build the release **Android App Bundle (.aab)** for Google Play, or a release **APK**:

   ```bash
   cd android
   ./gradlew bundleRelease    # Output: android/app/build/outputs/bundle/release/app-release.aab
   ./gradlew assembleRelease  # Output: android/app/build/outputs/apk/release/app-release.apk
   ```

   Alternatively, open `android/` in Android Studio (`npm run cap:android`) and use **Build > Generate Signed Bundle / APK...**.

---

## iOS

```bash
npm run cap:sync
npm run cap:ios   # Opens ios/App in Xcode
```

---

## Desktop (Tauri) & Gumroad Bundle

### Prerequisites

- **Rust** (`rustup`):
  ```bash
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
  ```
- **Platform tools**:
  - **macOS (`.dmg`)**: Xcode Command Line Tools (`xcode-select --install`)
  - **Windows (`.exe`)**: Microsoft C++ Build Tools + WebView2
  - **Linux (`.deb`, `.AppImage`)**: `libwebkit2gtk-4.1-dev`, `libappindicator3-dev`, `librsvg2-dev`, `patchelf`

### Local Development & Build

```bash
npm run tauri:dev     # Launch desktop dev window with Vite HMR
npm run tauri:build   # Build native installer(s) for the current OS
```

Installer outputs are created under `src-tauri/target/release/bundle/`:
- macOS: `dmg/*.dmg`
- Windows: `nsis/*.exe`
- Linux: `deb/*.deb` and `appimage/*.AppImage`

### Packaging for Gumroad (`.zip`)

1. Build the desktop installers (for each OS, or via the GitHub Actions workflow in `.github/workflows/release-gumroad.yml`) and the Android release APK (`cd android && ./gradlew assembleRelease`).
2. Run the packaging script to collect all available installers into `release-gumroad/KyBook-v<version>-gumroad.zip`:

```bash
npm run gumroad:zip
```


# KyBook Release & Deploy Guide

This guide covers building release installers for **Android (`.apk`)**, **macOS (`.dmg`)**, **Windows (`.exe`)**, and **Linux (`.deb`, `.AppImage`)**, and deploying them to the KyDigit downloads directory (`/Users/praveen/Sites/KyDigit/storage/app/downloads/kybook`).

---

## 1. Deploy Android, macOS, and Windows (from macOS)

Run the deploy script from the project root:

```sh
npm run deploy:kydigit
```

This executes [scripts/deploy-kydigit.mjs](scripts/deploy-kydigit.mjs), which:
1. Builds the web bundle (`npm run build`) and syncs Capacitor (`npx cap sync android`).
2. Builds the Android release APK (`cd android && ./gradlew assembleRelease`), zipaligns and signs it, and verifies the signature.
3. Builds the macOS Apple Silicon `.dmg` (`npm run tauri build -- --bundles dmg`).
4. Cross-compiles the Windows `x64` NSIS `.exe` installer (`npm run tauri build -- --runner cargo-xwin --target x86_64-pc-windows-msvc --bundles nsis`).
5. Copies and replaces the files in `/Users/praveen/Sites/KyDigit/storage/app/downloads/kybook/`:
   - `KyBook_0.1.0_android.apk`
   - `KyBook_0.1.0_aarch64.dmg`
   - `KyBook_0.1.0_x64-setup.exe`

### Optional Flags & Environment Variables
- **Skip rebuilding** (copy/sign already-built artifacts):
  ```sh
  npm run deploy:kydigit -- --skip-build
  ```
- **Custom destination folder**:
  ```sh
  KYDIGIT_DOWNLOADS_DIR=/path/to/downloads npm run deploy:kydigit
  ```
- **Custom Android release keystore**:
  ```sh
  KYBOOK_KEYSTORE=/path/to/release.keystore \
  KYBOOK_KEYSTORE_PASS=pass:yourpass \
  KYBOOK_KEY_PASS=pass:yourpass \
  npm run deploy:kydigit
  ```

---

## 2. How to Release Linux (`.deb` and `.AppImage`)

Tauri Linux bundles cannot be built directly on macOS; use either **GitHub Actions** (recommended) or a **Linux machine**.

### Option A: GitHub Actions (Automated)
The workflow in [.github/workflows/release-gumroad.yml](.github/workflows/release-gumroad.yml) builds `.deb` and `.AppImage` on `ubuntu-22.04`.

1. **Trigger the workflow**:
   - Push a version tag:
     ```sh
     git tag v0.1.0
     git push origin v0.1.0
     ```
   - Or trigger **Build Linux Release Bundles** manually from GitHub **Actions → workflow_dispatch**.
2. **Download the artifact**:
   - Open the completed workflow run and download the `desktop-linux` artifact.
3. **Copy to KyDigit downloads**:
   - Extract and copy the `.deb` and `.AppImage` files into `/Users/praveen/Sites/KyDigit/storage/app/downloads/kybook/`:
     - `KyBook_0.1.0_amd64.deb`
     - `KyBook_0.1.0_amd64.AppImage`

### Option B: On a Linux Machine (`x86_64`)
1. Install system dependencies (Ubuntu/Debian):
   ```sh
   sudo apt-get update
   sudo apt-get install -y libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf
   ```
2. Install npm packages and build the Linux bundles:
   ```sh
   npm ci
   npm run tauri build -- --bundles deb,appimage
   ```
3. Collect the generated files from:
   - `src-tauri/target/release/bundle/deb/*.deb`
   - `src-tauri/target/release/bundle/appimage/*.AppImage`
4. Copy them into `/Users/praveen/Sites/KyDigit/storage/app/downloads/kybook/` on your Mac.

---

## 3. Packaging a Gumroad Bundle (Optional)

Once all target installers are present in their build output directories, package them into a single zip archive (`release-gumroad/KyBook-v0.1.0-gumroad.zip`) with:

```sh
npm run gumroad:zip
```

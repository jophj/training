# Releasing Training

How the Android APK is built, signed and published, how the signing key is kept, and how test data
is kept out of the real app. The PWA is deployed separately by GitHub Actions (see "PWA deploy").

## Prerequisites

- Node.js 24 and the repository dependencies (`npm ci`).
- JDK 21. Set `JAVA_HOME` to its home directory. On macOS the build script falls back to the JDK 21
  that `/usr/libexec/java_home -v 21` reports when `JAVA_HOME` is unset.
- The Android SDK with platform 37 (installed as `platforms/android-37` or `platforms/android-37.0`)
  and build-tools (for `apksigner` and `aapt2`). Set `ANDROID_HOME` to the SDK directory
  (`ANDROID_SDK_ROOT` is accepted too).
- The release keystore under `.ignored/.training-signing/`, never committed (see "Signing key").

Both scripts read `JAVA_HOME` and `ANDROID_HOME` and contain no install path. Export the two
variables in your shell before a build; do not write machine paths into the repository.

## Signing key

Layout, at the repository root, in the gitignored `.ignored/` directory:

```
.ignored/.training-signing/     directory, mode 700
  training-release.jks          the release keystore, mode 600
  keystore.properties           mode 600: storeFile, storePassword, keyAlias, keyPassword
```

- `android/app/build.gradle` loads `keystore.properties` from `TRAINING_KEYSTORE_PROPERTIES`, or from
  `.ignored/.training-signing/keystore.properties` at the repository root when the variable is unset.
- `storeFile` in `keystore.properties` is the absolute path of `training-release.jks`; update it if
  the repository moves.
- `git clean -x` and deleting the checkout remove these files, so keep the backups below. Other
  checkouts and worktrees do not have them: set `TRAINING_KEYSTORE_PROPERTIES` there.
- A release build without the file fails with "refusing to fall back to the debug key". There is no
  debug-key fallback: a debug-signed APK on the phone could only be replaced by uninstalling, which
  deletes the app's data.
- `release/CERT_SHA256.txt` holds the public SHA-256 fingerprint of the release certificate.
  `scripts/verify-apk.sh` compares every built APK against it before the APK leaves the build.
- `.gitignore` excludes `.ignored/`, `*.jks`, `*.keystore` and `keystore.properties`. Before every push, this must
  print nothing:

  ```
  git ls-files -- '.ignored' '*.jks' '*.keystore' '*keystore.properties'
  ```

## Version numbers

- `versionName` is the `package.json` version (`MAJOR.MINOR.PATCH`).
- `versionCode` is `MAJOR*10000 + MINOR*100 + PATCH`, for example 0.2.1 is 201.
- Every release must have a higher `versionCode` than the last tag. Android refuses to install an
  update with a lower code, and `scripts/build-android.sh` refuses to build when the code is not
  greater than the code of the newest `v*` tag.

## Release steps

1. Set the version without a tag: `npm version X.Y.Z --no-git-tag-version`.
2. Commit `package.json` and `package-lock.json` (for example `chore: release X.Y.Z`).
3. Build: `bash scripts/build-android.sh`. It checks the toolchain and the keystore file, runs
   `npm ci`, `npm run check`, the Android web build and `npx cap sync android`, builds the signed
   release with Gradle, runs `scripts/verify-apk.sh`, and writes
   `dist-release/training-X.Y.Z.apk` with `dist-release/training-X.Y.Z.apk.sha256`.
4. Check the output: `(cd dist-release && shasum -a 256 -c training-X.Y.Z.apk.sha256)`.
5. Tag the version commit and push the tag:
   `git tag vX.Y.Z <version commit>` then `git push origin vX.Y.Z`.
6. Publish with your own `gh` login:
   `gh release create vX.Y.Z dist-release/training-X.Y.Z.apk dist-release/training-X.Y.Z.apk.sha256 --title "Training X.Y.Z"`.

The APK is always built on this machine. No build or signing step runs in CI.

## Installing on the phone

1. Open the repository's Releases page in the phone browser and download `training-X.Y.Z.apk`.
2. The first time, allow installs from that browser (or the Files app) when Android asks.
3. Install over the existing app. Android keeps the data because the certificate matches.
4. Open Settings and check Version and Build.

Never uninstall the app to "fix" an install problem: uninstalling deletes all data on the phone.
Export first if in doubt.

## Key backup and the restore drill

The keystore cannot be replaced. Keep it as follows:

1. Create an encrypted disk image (AES-256, for example with Disk Utility or `hdiutil`) containing
   `training-release.jks`, `keystore.properties` and a copy of `release/CERT_SHA256.txt`.
2. Copy the image to two separate offline media (for example two USB drives kept in different
   places). Do not rely on a single synced cloud copy.
3. Write the image passphrase on paper and keep it apart from the media.
4. Restore drill, after creating the backup and then once a year: mount each copy and run
   `keytool -list -v -keystore <path to the copied training-release.jks>`. It must open and show the
   SHA-256 fingerprint from `release/CERT_SHA256.txt`.

## If the key is lost

Android only installs an update when it is signed by the same certificate. Without the key, future
APKs cannot install over the app on the phone. The only path then is:

1. Export the data from the old app (Settings, Export data), or take the newest rolling backup from
   the backup folder.
2. Uninstall the old app (this deletes its data).
3. Create a new key, update `release/CERT_SHA256.txt`, build and install the new-key APK.
4. Import the export or the newest backup.

## Test-data hygiene

Device checks use `fixtures/export-v1-sample.json`. After the checks, and before real use, import
`fixtures/export-v1-empty.json` on the phone to clear the sample data. Settings then shows 0
sessions, 0 sets and 0 custom exercises; the backup folder setting stays. The bundled exercise
catalogue is not counted there and is reseeded after an import. No sample data is bundled in the
app. If the phone held real data before the checks, import the export you took first right after the
empty fixture.

## Data silos

The installed PWA (browser storage) and the Android app (its own WebView storage) keep separate
data that never syncs. The Android app is the device of record. Move data between them with Export
data and Import data.

## Shared origin of the PWA

The PWA is a GitHub Pages project site under `/training/`. Every Pages project site of the same
GitHub owner is served from the same `<owner>.github.io` origin, so any page on that origin can read
this PWA's browser storage. Host nothing untrusted under the same account. Moving the PWA to a custom
domain later gives it a new, empty origin: export from the old address and import at the new one.

The demo shares that origin and uses `training-demo-X.Y.Z` as its IndexedDB database. Each version
bump gives returning visitors a fresh set of sample workouts, and each start moves the samples up to
the current week. Earlier demo data stays in its original database. The live PWA uses `training`.
The demo has its own service worker and manifest scope at `/training/demo/`. The live worker
excludes both `/training/demo` and `/training/demo/` from its navigation fallback.

Known limitation: when a live-app update activates in a browser, workbox's outdated-cache cleanup
also removes the demo's offline cache, because the demo's cache name contains the live scope. The
demo then loads from the network until its next deploy. The live app is not affected.

An export made in the demo is a normal backup file. Importing it into the live app replaces the
live data with sample data. The demo is marked by the 'Training Demo' title and a 'Demo' label in
every screen header.

## PWA deploy

`.github/workflows/pages.yml` runs on every push to `main` (and on manual dispatch): `npm ci`,
`npm run check`, `npm run build:pages` with `PWA_BASE=/training/` (the standard build, the demo
build and `scripts/check-pages-build.mjs`), then the GitHub Pages deploy of `dist` with `dist/demo`
inside. It uses no repository secrets and never builds or signs the APK. In the repository
settings, Pages must use "GitHub Actions" as its source.

The same workflow also builds the PR previews below. A Pages deploy replaces the whole site, so every
run publishes the live app, the demo and all previews together.

## PR previews

Each open pull request that is not a draft is published with sample data at `/training/pr-<number>/`.
Every push to it deploys again. The link is added to the top of the pull request description, and the
`QA preview` status on the commit turns green once that commit is live. The header of each screen
shows the PR number and commit.

- `.github/workflows/pr-preview.yml` reacts to the pull request and starts `pages.yml` on `main`.
  `pages.yml` builds the head commit of every ready pull request (`npm run build:pr`). If one fails to
  build, its status turns red, its preview is missing, and everything else is still deployed.
- A preview is removed when its pull request is merged, closed or turned back into a draft.
- Each preview has its own database (`training-pr-<number>`), service worker and app name. The database
  stays in the browser after the pull request closes.
- After a new commit, a browser that already opened the preview first shows the old version with the
  usual "Update available" line. Reload from there, and check the commit in the header.
- Pull requests from forks are never published: a preview shares the origin with the live app and
  could read its data (see above).
- A branch created before previews existed needs `main` merged or rebased into it first.
- A preview is not gated on lint, types or tests.

To try one locally: `PR_NUMBER=1 PR_COMMIT=local npm run build:pr` after `npm run build:pages`, then
`npm run preview` and open `/training/pr-1/`.

To test a change to `pages.yml`, run it by hand on a branch. It builds and assembles the site as the
`github-pages` artifact, but only deploys from `main`.

To try the live app and the demo locally: `npm run build:pages && npm run preview`, then open `/training/` and
`/training/demo/`.

## Replacing the placeholder icon

The icon is a placeholder and can be replaced without changing the app identity (`appId`, app name,
`androidScheme` and the database name stay as they are):

1. Edit `public/icon.svg` and copy it to `assets/logo.svg`.
2. `npx pwa-assets-generator` (reads `pwa-assets.config.ts`).
3. `npx @capacitor/assets generate --android --iconBackgroundColor '#0E0F11' --iconBackgroundColorDark '#0E0F11' --splashBackgroundColor '#0E0F11' --splashBackgroundColorDark '#0E0F11'`,
   then revert the whitespace-only change it makes to `android/app/src/main/AndroidManifest.xml`
   with `git checkout -- android/app/src/main/AndroidManifest.xml`.
4. Release as usual.

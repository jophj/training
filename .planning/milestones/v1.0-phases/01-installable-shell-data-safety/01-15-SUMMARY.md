---
phase: 01-installable-shell-data-safety
plan: 15
subsystem: release
tags: [playwright, e2e, pwa, service-worker, github-pages, github-actions, android, apk, signing]

requires:
  - phase: 01-installable-shell-data-safety
    provides: "01-05 build-android.sh, verify-apk.sh, CERT_SHA256.txt and build consent; 01-08 VitePWA prompt mode under /training/; 01-12 import with the web pre-import snapshot download (D-16); 01-14 backup scheduler; 01-09 icons"
provides:
  - "Playwright e2e suite (npm run test:e2e): offline reload of the production PWA build at /training/, cross-context export/import round trip with the D-16 snapshot download, too-new refusal"
  - "Pages-only GitHub Actions workflow (.github/workflows/pages.yml): npm ci, check, PWA build with PWA_BASE /training/, deploy; no secrets, no Android build (D-17)"
  - "RELEASING.md: release steps, versionCode rule, key backup and restore drill, key-loss recovery, test-data hygiene, data silos, shared github.io origin"
  - "Release-signed, verified APKs 0.2.0 (code 200) and 0.2.1 (code 201) with .sha256 files in the main checkout's dist-release/"
affects: [phase-01 verification and UAT, Phase 2 releases]

actuals:
  tokens: 4400
  tasks: 2
  commits: 4
plan_head_before: d66e9a348a8029ac2c49d1ced41de50177eca000
plan_head_after: 64d7db9eb9ce92903d6bd75a78f5fd962307699c

tech-stack:
  added: []
  patterns:
    - "e2e specs import the copy catalogs (src/ui/copy/*) and query by role and accessible name; Settings values are read as the dd after the dt label"
    - "Offline proof: wait for navigator.serviceWorker control, setOffline(true), reload, and assert that an un-precached fetch fails so the network is really down"
    - "Version commits are separate chore commits; each APK is built from exactly that commit"

key-files:
  created:
    - playwright.config.ts
    - e2e/offline.spec.ts
    - e2e/export-import.spec.ts
    - .github/workflows/pages.yml
    - RELEASING.md
  modified:
    - package.json
    - package-lock.json
    - tsconfig.json

key-decisions:
  - "Import files are chosen through the Import data button and Playwright's filechooser event, not by setting the hidden input directly, so the test drives the real control"
  - "The offline spec also fetches an un-precached URL while offline and expects it to fail, so a passing reload cannot come from a live network"
  - "playwright.config.ts runs one worker with forbidOnly and no retries; the webServer passes PWA_BASE=/training/ explicitly"

patterns-established:
  - "npm run test:e2e builds the PWA and serves it on 127.0.0.1:4173 with --strictPort; never port 4410"

requirements-completed: [PLAT-01, PLAT-02, DATA-01, DATA-02]

coverage:
  - id: D1
    description: "After one online load the production PWA at /training/ reloads offline into the Train shell, navigates, and shows the same First opened value"
    requirement: PLAT-02
    verification:
      - kind: e2e
        ref: "e2e/offline.spec.ts#after one online load the PWA reopens offline with its stored data (PLAT-02, DATA-01)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Sample fixture imported in context A with a training-pre-import-*.json download first (D-16), exported, imported into fresh context B with identical counts and identical JSON apart from exportedAt; a too-new file is refused with counts unchanged"
    requirement: DATA-02
    verification:
      - kind: e2e
        ref: "e2e/export-import.spec.ts#export from one browser imports identically into another; a too-new file is refused (DATA-02, DATA-03)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Pages workflow carries the D-15 base, the deploy step and id-token permission, and has no secrets and no Android build"
    verification:
      - kind: other
        ref: "grep PWA_BASE: /training/, actions/deploy-pages@v5, id-token: write (present); secrets. and gradlew (0)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Release APKs 0.2.0 and 0.2.1 are signed with the release certificate, have the right package, version and code, are not debuggable, and match their checksums"
    requirement: PLAT-01
    verification:
      - kind: other
        ref: "bash scripts/verify-apk.sh dist-release/training-0.2.0.apk 0.2.0 200; ... 0.2.1 201; shasum -a 256 -c (worktree and main checkout)"
        status: pass
    human_judgment: false
  - id: D5
    description: "RELEASING.md documents the procedure with no machine paths, no secret values and no credential store named"
    verification:
      - kind: other
        ref: "grep acceptance criteria of Task 2 (build-android.sh, restore drill, export-v1-empty.json, ~/.training-signing, ANDROID_HOME present; /opt/homebrew and password/secret manager/vault absent)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Public training repository, live Pages site under /training/, releases v0.2.0 and v0.2.1, 0.2.0 installed over 0.1.1 from the release page"
    verification: []
    human_judgment: true
    rationale: "Task 3 is the user's checkpoint: repository creation, push, Pages settings and gh release need the user's own GitHub account"
  - id: D7
    description: "End-of-phase device and browser checks (H5-H10, S2-S4): install-over-update with data intact, airplane-mode cold start, installed PWA offline, Android to PWA export/import, backup folder, share/import, shell visual, update prompt, no motivational copy, test data cleared"
    verification: []
    human_judgment: true
    rationale: "Installing over a signed release, the share sheet, PWA installation and airplane mode exist only on the real phone"

duration: 15min
completed: 2026-12-04
status: complete
---

# Phase 1 Plan 15: e2e proof, Pages workflow, release procedure and 0.2.x APKs Summary

**Playwright proves the production PWA at /training/ reopens offline with its IndexedDB data and round-trips an export between two clean browser contexts with the pre-import snapshot download first; a Pages-only workflow is ready to deploy on push; RELEASING.md documents the release and key procedure; release-signed 0.2.0 and 0.2.1 APKs are verified and waiting in dist-release for the user to publish (Task 3 pending).**

## Status

**Resolved 2026-12-09: `status: complete`.** The rest of this summary describes the plan as drafted on 2026-12-04, when Tasks 1 and 2 were done and committed and Task 3 (the user creates the public `training` repository, pushes, enables Pages, tags and publishes the releases, installs 0.2.0 on the phone) was a `checkpoint:human-action` left **pending** under `status: halted`, the designed stop. Wording below that calls Task 3 pending is that earlier state.

### Task 3 resolution (2026-12-09, user-asserted)

Resolution source: the user's instruction on `/gsd-execute-phase 01` to assume the work was done correctly and tested. That run did not observe the publish step itself. What the repository records:

- The repository is published: `origin` is `github.com/jophj/training`, and quick task 261205-gns created it, pushed, and deployed the PWA to GitHub Pages (commit `46eafc7`).
- `01-UAT.md` is complete, 8 of 8 passed. Tests 1 to 3 (publish, install-over-update, offline cold start) were observed by the user; tests 4 to 8 are `source: user-asserted`.
- Superseded detail: the 0.2.0 and 0.2.1 APKs built by this plan were never tagged or released. The first published release is v0.3.1, followed by v0.4.0, v0.4.1 and v0.5.0 (observed in the 2026-12-09 `01-VERIFICATION.md`). The plan's intent, a signed release on GitHub Releases that installs over the previous build, is met by those releases.

## Performance

- **Duration:** about 15 min
- **Started:** 2026-12-04T21:18:05Z
- **Draft written:** 2026-12-04T21:33Z
- **Tasks:** 2 of 3 (Task 3 pending)
- **Files:** 8 (5 created, 3 modified)

## Accomplishments

- `playwright.config.ts`: one Chromium project, 390x844, `hasTouch`, `isMobile`, `baseURL` `http://127.0.0.1:4173/training/`; `webServer` runs `npm run build && npm run preview` with `PWA_BASE=/training/`, `reuseExistingServer: false`, 180 s timeout.
- `e2e/offline.spec.ts`: loads `./`, waits for `navigator.serviceWorker.ready` and page control (reloads once if needed), reads First opened, goes offline, reloads, asserts Train, checks that an un-precached fetch fails, navigates to Stats and back, and asserts the same First opened value.
- `e2e/export-import.spec.ts`: context A imports `fixtures/export-v1-sample.json` through the Import data button, sees "This file: 2 sessions...", confirms with "Replace current data" while catching the `training-pre-import-YYYY-MM-DD-HHmmss.json` download, sees "Import complete. 2 sessions." and counts 2 / 6 / 1, exports (`training-export-YYYY-MM-DD-HHmm.json`). A fresh context B imports that file (another snapshot download), shows the same counts, exports JSON equal to A's apart from `exportedAt`, then refuses `fixtures/export-v99-too-new.json` with the newer-version line and unchanged counts.
- `package.json`: `e2e:install` and `test:e2e` with `PLAYWRIGHT_BROWSERS_PATH=0`; `tsconfig.json` type-checks `playwright.config.ts` and `e2e`. Vitest's include is unchanged, so it never runs the specs.
- `.github/workflows/pages.yml`: push to `main` and `workflow_dispatch`; `contents: read`, `pages: write`, `id-token: write`; concurrency `pages` without cancelling; build job (`actions/checkout@v7`, `actions/setup-node@v7` with Node 24 and npm cache, `npm ci`, `npm run check`, `npm run build` with `PWA_BASE: /training/`, `actions/configure-pages@v6`, `actions/upload-pages-artifact@v5` on `dist`); deploy job (`github-pages` environment, `actions/deploy-pages@v5`). No secrets, no Java, no Android step.
- `RELEASING.md`: all sections the plan lists, with JDK and SDK located through `JAVA_HOME` and `ANDROID_HOME` only.
- APKs built with `bash scripts/build-android.sh`, verified with `verify-apk.sh` and checksummed, then copied into the main checkout's `dist-release/`.

## Release artifacts (for the Task 3 tagging step)

| Version | versionCode | Version commit (build source) | APK SHA-256 |
|---------|-------------|-------------------------------|-------------|
| 0.2.0 | 200 | `923fa069f406dea61a5f30686a9391842b7035d2` | `8524cda703bb78110bd9c882ac09701aadd2c5407d4a31294cbb3294dab61c2d` |
| 0.2.1 | 201 | `64d7db9eb9ce92903d6bd75a78f5fd962307699c` | `ad267e4168fae86ee6b9681e91f23e53e1b27c6dc0af49ab921d56514037f788` |

- Signer certificate of both: `91073a616633896e6af63641dd54a1b77fea0e2ff9c26b4e79bdfa17513e8531` (equals `release/CERT_SHA256.txt`).
- Files in `/Users/jop/Documents/Projects/jophj/training/dist-release/`: `training-0.2.0.apk`, `training-0.2.0.apk.sha256`, `training-0.2.1.apk`, `training-0.2.1.apk.sha256` (next to 0.1.0 and 0.1.1, which were not touched). `shasum -a 256 -c` in that directory: all four OK. The `.sha256` files name the bare file name.
- Both version commits survive the orchestrator's merge because the merge keeps the branch commits.

## Task Commits

1. **Task 1: e2e suite and Pages-only workflow (tracer)** - `dcdf15a` (feat)
2. **Task 2: RELEASING.md** - `7cfc3f1` (docs)
3. **Task 2: version 0.2.0** - `923fa06` (chore), APK 0.2.0 built from it
4. **Task 2: version 0.2.1** - `64d7db9` (chore), APK 0.2.1 built from it
5. **Task 3: user publish step** - pending (checkpoint:human-action, no executor commit)

## Tracer feedback gate

Task 1's `<verify>` is automated-only and `human_verify_mode` is `end-of-phase`, so `npm run test:e2e` was re-run after commit `dcdf15a`. It passed (2 tests) before Task 2 started.

## Verification

- `npm run test:e2e`: 2 passed, 0 skipped (run after Task 1, again with `--repeat-each 3` (6 passed), and again on the final 0.2.1 tree).
- `npm run check`: exit 0; 22 files, 205 tests passed on the final tree (the previously skipped synced-config identity case now runs because `cap sync` created `android/app/src/main/assets/capacitor.config.json`, which is gitignored).
- Workflow: `PWA_BASE: /training/` and `actions/deploy-pages@v5` present; `secrets.` 0; `gradlew` 0; `id-token: write` 1.
- `verify-apk.sh` for 0.2.0/200 and 0.2.1/201 and both checksums: exit 0. `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png` present.
- RELEASING.md greps: `build-android.sh` 2, `restore drill` 2, `export-v1-empty.json` 1, `~/.training-signing` 3, `ANDROID_HOME` 2, `/opt/homebrew` 0, password/secret manager/vault 0.
- `git ls-files -- '*.jks' '*.keystore' '*keystore.properties'`: empty output.

## Deviations from Plan

The orchestrator supplied eight corrections; all were applied.

**1. [Plan correction 1 - UI labels] Shipped copy instead of "Confirm"**
- The confirm button is "Replace current data" (`dataCopy.import.confirm`) and the dismiss button "Keep current data" (`dataCopy.import.keep`), per `src/ui/copy/data.ts` and the UI-SPEC. The specs import the copy catalogs and query by role and name. No CSS class selectors; Settings values are located as the `dd` after the `dt` label (quick-task mapping).

**2. [Plan correction 2 - SDK platform name] android-37.0 satisfies the precondition**
- `platforms/android-37` does not exist; `platforms/android-37.0` does (as in 01-05), and `build-android.sh` accepts either. `JAVA_HOME` and `ANDROID_HOME` were exported in the shell commands only; RELEASING.md has no `/opt/homebrew`.

**3. [Plan correction 3 - keystore] Existence check only**
- `test -f "$HOME/.training-signing/keystore.properties"` was the only access to that directory. Nothing in it was read, printed, copied or listed. Gradle read it during the builds. No debug-key fallback was used; the signing guard did not fire.

**4. [Plan correction 4 - artifacts leave the worktree] Copied to the main checkout**
- The four 0.2.x files were copied with `cp -n` into `/Users/jop/Documents/Projects/jophj/training/dist-release/`; nothing else there was overwritten. `shasum -a 256 -c` re-run there: OK for 0.2.0, 0.2.1 (and the existing 0.1.0, 0.1.1).

**5. [Plan correction 5 - version commits] SHAs recorded**
- 0.2.0: `923fa069f406dea61a5f30686a9391842b7035d2`; 0.2.1: `64d7db9eb9ce92903d6bd75a78f5fd962307699c` (table above).

**6. [Plan correction 6 - port] 4173 was free**
- `lsof -nP -i :4173` showed no listener before each run. Port 4410 was not used. A preview server started for debugging (see Issues) was this executor's own and was stopped before the next run.

**7. [Plan correction 7 - Task 3] No gh, push, remote, tag or authentication**
- None of these ran. Task 3 is returned as a checkpoint with the real SHAs.

**8. [Plan correction 8 - signing-file guard] Run before return**
- `git ls-files -- '*.jks' '*.keystore' '*keystore.properties'` printed nothing.

**9. [Rule 2 - correctness] Offline spec checks that the network is really down**
- **Found during:** Task 1.
- **Issue:** a reload that passes could in principle be served by a live network if offline emulation did not take effect.
- **Fix:** while offline, the spec fetches an un-precached URL and expects the fetch to fail.
- **Files modified:** `e2e/offline.spec.ts`
- **Commit:** `dcdf15a`

**10. [Plan structure] RELEASING.md committed separately from the version commits**
- Task 2 has three commits (docs, then 0.2.0, then 0.2.1) so that each APK's source commit is a pure version commit, as the plan's tagging step needs.

**Total deviations:** 8 orchestrator corrections, 1 correctness addition, 1 commit-structure note. No new packages, no scope change.

## Issues Encountered

- The very first `npm run test:e2e`, right after the Chromium download, failed both tests with clicks stuck at "waiting for element to be visible, enabled and stable". A standalone probe against a preview server showed `requestAnimationFrame` running and stable boxes, and every later run passed (including `--repeat-each 3`). It looked like a one-off first-launch stall of the freshly downloaded headless shell. The specs were not changed to work around it.
- `scripts/build-android.sh` runs `npm ci`, which deletes the project-local Playwright browser. `npm run e2e:install` was re-run before the final e2e run. RELEASING.md does not need this, but anyone running e2e after a release build must re-install the browser.

## Authentication Gates

None during Tasks 1 and 2. Task 3 needs the user's own GitHub and `gh` login by design.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register. T-01-27: only official `actions/*` at the confirmed majors, minimal permissions, no secrets, `npm ci` plus `npm run check` before deploy, no Android step. T-01-28: both APKs verified against `release/CERT_SHA256.txt` with `.sha256` files. T-01-SC: no npm packages added; the Chromium binary came from Playwright's own installer into `node_modules`.

## User Setup Required

Task 3 (pending), from the plan's `user_setup`: create the public `training` repository, add it as `origin`, push `main`, set Pages source to GitHub Actions, tag `v0.2.0` at `923fa069f406dea61a5f30686a9391842b7035d2` and `v0.2.1` at `64d7db9eb9ce92903d6bd75a78f5fd962307699c`, push the tags, `gh release create` both with their APK and `.sha256`, install 0.2.0 on the phone from the release page. Then the end-of-phase device checks (coverage D7).

## Next Phase Readiness

After Task 3: record the remote URL, the Pages URL and the release URLs verbatim (from `git remote get-url origin`, GitHub's Pages settings and `gh` output), check `git tag -l 'v0.2.*'`, and run the end-of-phase device and browser checks on these builds.

## Self-Check: PASSED

- FOUND: playwright.config.ts, e2e/offline.spec.ts, e2e/export-import.spec.ts, .github/workflows/pages.yml, RELEASING.md
- FOUND commits (ancestors of HEAD): dcdf15a, 7cfc3f1, 923fa06, 64d7db9
- FOUND (gitignored, main checkout): dist-release/training-0.2.0.apk, training-0.2.0.apk.sha256, training-0.2.1.apk, training-0.2.1.apk.sha256; checksums OK
- `commits:` measured: `git rev-list --count d66e9a3..64d7db9` = 4, before this SUMMARY commit

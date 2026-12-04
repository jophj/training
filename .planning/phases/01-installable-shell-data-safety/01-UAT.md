---
status: testing
phase: 01-installable-shell-data-safety
source: [01-VERIFICATION.md]
started: 2026-12-04T22:28:16Z
updated: 2026-12-04T22:28:16Z
---

## Current Test

number: 1
name: Publish to GitHub (repository, Pages, v0.2.0 and v0.2.1 releases)
expected: |
  Pages site live under /training/, Releases v0.2.0 and v0.2.1 downloadable
awaiting: user response

## Tests

### 1. Publish: create the public repository, push main, set Pages source to GitHub Actions, tag v0.2.0 at 923fa069f406dea61a5f30686a9391842b7035d2 and v0.2.1 at 64d7db9eb9ce92903d6bd75a78f5fd962307699c, create both GitHub Releases with APK and .sha256 (plan 01-15 Task 3)
expected: Pages site live under /training/, Releases v0.2.0 and v0.2.1 downloadable
result: [pending]

### 2. Install-over-update from the release page: install 0.2.0, import fixtures/export-v1-sample.json, note counts and First opened, install 0.2.1 over it
expected: No INSTALL_FAILED_UPDATE_INCOMPATIBLE, counts and First opened unchanged, Settings shows 0.2.1 / 201
result: [pending]

### 3. Offline cold start (Android 0.2.x APK and installed PWA)
expected: Dark shell appears offline in both
result: [pending]

### 4. Android export through the share sheet and import of that file in the installed PWA (cross-silo)
expected: Same counts on the PWA as on the phone
result: [pending]

### 5. Rolling backup folder checks on the release APK (H8, spike S4)
expected: As listed in 01-VERIFICATION.md behavior_unverified_items (SAF picker, persisted grant across reboot, Files app)
result: [pending]

### 6. Plan 01-06 shell visual check: npm run dev at 390x844 next to specs/design/start-a-workout.html
expected: Dark Train screen matching the prototype header and bottom nav; Workouts and Stats each show header and one neutral line; gear opens Settings without the nav; tap targets thumb-sized
result: [pending]

### 7. Plan 01-08 two-build PWA update check in desktop Chrome (install, offline, waiting worker, Later, manual reload, Reload)
expected: Prompt shows the neutral update line, the page never reloads by itself, Reload applies the new version once
result: [pending]

### 8. Read every screen of the release build for motivational copy, then import fixtures/export-v1-empty.json on the phone to clear test data
expected: No praise, streak, badge wording, exclamation marks or emoji; all counts 0, backup folder setting still present
result: [pending]

## Summary

total: 8
passed: 0
issues: 0
pending: 8
skipped: 0
blocked: 0

## Gaps

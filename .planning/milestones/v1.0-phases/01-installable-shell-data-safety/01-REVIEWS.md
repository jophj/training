---
phase: "01"
reviewers: [codex]
reviewed_at: 2026-12-04T15:25:27Z
plans_reviewed: ["01-01-PLAN.md", "01-02-PLAN.md", "01-03-PLAN.md", "01-04-PLAN.md", "01-05-PLAN.md", "01-06-PLAN.md", "01-07-PLAN.md", "01-08-PLAN.md", "01-09-PLAN.md", "01-10-PLAN.md", "01-11-PLAN.md", "01-12-PLAN.md", "01-13-PLAN.md", "01-14-PLAN.md", "01-15-PLAN.md"]
models:
  codex: "unknown"
model_sources:
  codex: "unknown"
---

# Cross-AI Plan Review — Phase 1

<!-- gsd:plan-revision-conflicts:begin -->
## Plan-Revision Conflicts

<!-- gsd:plan-revision-conflicts:end -->

## Codex Review

Codex independently reviewed the 15 plans authored in Claude Code. Review scope included the roadmap, requirements, context, research, plan interfaces and verification steps, and the tracked prototype. The application, native bridge, and test suites are planned work at the reviewed revision, so findings on their behavior follow from the proposed implementations.

## 01-01

**Summary and risk (MEDIUM).** The scaffold establishes the Android identity and separate web and native asset bases before data exists. The approval gate leaves version selection partly open.

- **Strength.** The identity test pins the package, scheme, effective hostname, web directory, and absence of a remote server URL. `.planning/phases/01-installable-shell-data-safety/01-01-PLAN.md:175`, `.planning/phases/01-installable-shell-data-safety/01-01-PLAN.md:183`.
- **MEDIUM.** Some dependency versions are still floating at the approval step, including the fallback Android and CLI majors resolved through dist-tags and the type packages. The same plan permits a TypeScript version change after approval. Resolve exact versions and record the selected versions in the approval batch before installation, including the permitted fallback set. `.planning/phases/01-installable-shell-data-safety/01-01-PLAN.md:149`, `.planning/phases/01-installable-shell-data-safety/01-01-PLAN.md:155`, `.planning/phases/01-installable-shell-data-safety/01-01-PLAN.md:173`.

## 01-02

**Summary and risk (MEDIUM).** Schema identity, transactional first launch, and the Settings route make a coherent first slice. Database readiness needs an error path.

- **Strength.** The first-launch write runs inside a transaction, and tests pin the database name and table set. `.planning/phases/01-installable-shell-data-safety/01-02-PLAN.md:126`, `.planning/phases/01-installable-shell-data-safety/01-02-PLAN.md:127`, `.planning/phases/01-installable-shell-data-safety/01-02-PLAN.md:158`.
- **MEDIUM.** The entry point awaits database boot and defines the App and blocked-tab render branches. It does not specify what users see when opening IndexedDB rejects or how the blocked screen recovers after the other tab closes. Add a neutral storage error and retry path that preserves the database, and verify rejection and unblock with a browser-level test or an explicit injected open failure. `.planning/phases/01-installable-shell-data-safety/01-02-PLAN.md:127`, `.planning/phases/01-installable-shell-data-safety/01-02-PLAN.md:129`, `.planning/phases/01-installable-shell-data-safety/01-02-PLAN.md:158`.

## 01-03

**Summary and risk (MEDIUM).** Both documented production builds invoke the copy gate. Its matcher misses explicit categories in PLAT-04.

- **Strength.** A temporary violating module must fail the real build and name the module. `.planning/phases/01-installable-shell-data-safety/01-03-PLAN.md:88`, `.planning/phases/01-installable-shell-data-safety/01-03-PLAN.md:90`.
- **MEDIUM.** The proposed word boundaries leave plural terms such as “badges” and “streaks” unmatched, and `Extended_Pictographic` alone misses flag and keycap emoji. The specified checks returned false for all four examples in a local Node probe. Add explicit cases for plurals, flags, and keycap sequences while retaining legitimate numbers and neutral wording. `.planning/phases/01-installable-shell-data-safety/01-03-PLAN.md:87`, `.planning/phases/01-installable-shell-data-safety/01-03-PLAN.md:124`, `.planning/REQUIREMENTS.md:74`.

## 01-04

**Summary and risk (LOW).** The extraction method matches the checked-in prototype. Its assertions could prove more of the output contract at little cost.

- **Strength.** A read-only decode of the real manifest and page order yielded Start a workout, Live workout, Log a set, Swap exercise, and Stats as specified. `specs/app.html:219`, `specs/app.html:227`, `.planning/phases/01-installable-shell-data-safety/01-04-PLAN.md:65`.
- **LOW.** The extractor accepts five or more outputs and verification checks just one font hostname. A stale HTML file, skipped page, or unexpected external script reference can escape that check. Assert the exact five expected output names from a fresh extraction and check all five outputs for external script and font URLs. `.planning/phases/01-installable-shell-data-safety/01-04-PLAN.md:79`, `.planning/phases/01-installable-shell-data-safety/01-04-PLAN.md:82`, `.planning/phases/01-installable-shell-data-safety/01-04-PLAN.md:90`.

## 01-05

**Summary and risk (HIGH).** Signing and certificate verification are well specified. Android system backups conflict with the phase's local-data boundary.

- **Strength.** The APK checks cover the pinned certificate, package, version, and debuggability, with an explicit negative signing test and an early physical-phone in-place update. `.planning/phases/01-installable-shell-data-safety/01-05-PLAN.md:182`, `.planning/phases/01-installable-shell-data-safety/01-05-PLAN.md:186`, `.planning/phases/01-installable-shell-data-safety/01-05-PLAN.md:224`.
- **HIGH. Android Auto Backup can transfer app data off-device.** Plan 01-05 explicitly enables Android backup and adds a test requiring it. Android Auto Backup includes app data by default and supports cloud backup when enabled by the device owner. This conflicts with 01-01's explicit user-authorized export boundary and the app's local-first requirement. Specify release manifest and backup rules that exclude workout data and private snapshots from system cloud backup, explicitly decide device-transfer behavior, and guard the final merged manifest. `.planning/phases/01-installable-shell-data-safety/01-05-PLAN.md:181`, `.planning/phases/01-installable-shell-data-safety/01-05-PLAN.md:184`, `.planning/phases/01-installable-shell-data-safety/01-01-PLAN.md:74`, `.planning/PROJECT.md:54`. [Android Auto Backup](https://developer.android.com/identity/data/autobackup)
- **MEDIUM.** The fallback from a resolved Gradle task graph to raw invoked task names can miss aliases or indirect release packaging. Preserve the guard at the resolved release packaging/signing boundary and verify both a direct release task and an aggregate task without signing properties. Keep unsigned compile-only verification available. `.planning/phases/01-installable-shell-data-safety/01-05-PLAN.md:180`, `.planning/phases/01-installable-shell-data-safety/01-05-PLAN.md:186`.

## 01-06

**Summary and risk (LOW).** The plan keeps Settings full-screen and reuses the tracked prototype's navigation and header patterns.

- **Strength.** The expected state transitions include the new hashes, visible titles, neutral content, and absence of bottom navigation in Settings. `.planning/phases/01-installable-shell-data-safety/01-06-PLAN.md:103`, `.planning/phases/01-installable-shell-data-safety/01-06-PLAN.md:106`, `.planning/phases/01-installable-shell-data-safety/01-06-PLAN.md:107`, `specs/app.html:227`.
- **LOW.** The test plan covers tab clicks and opening Settings. Add one direct route or reload assertion and one Settings-to-Train return assertion so published hash URLs and the round trip through the gear have evidence. `.planning/phases/01-installable-shell-data-safety/01-06-PLAN.md:106`, `.planning/phases/01-installable-shell-data-safety/01-06-PLAN.md:107`, `.planning/phases/01-installable-shell-data-safety/01-02-PLAN.md:130`.

## 01-07

**Summary and risk (MEDIUM).** The consistent read transaction and shared versioned format give export, restore, and rolling backups a sensible common contract.

- **Strength.** Export reads the seven data tables together, excludes device-local metadata, and specifies stable collection ordering. `.planning/phases/01-installable-shell-data-safety/01-07-PLAN.md:71`, `.planning/phases/01-installable-shell-data-safety/01-07-PLAN.md:127`, `.planning/phases/01-installable-shell-data-safety/01-07-PLAN.md:129`.
- **MEDIUM.** The validator verifies that a set points to a session exercise in the same session, yet it never requires the set's duplicated `exerciseId` to equal the referenced row's. Both IDs can be individually valid and refer to different exercises. The Dexie schema indexes sets by the set row's own exercise ID, so importing that file can make history and the session disagree about which exercise was logged. Validate that equality and test a fixture with two valid exercise IDs in one session. Also make the allowed ID/reference rules explicit for template and base slots. `.planning/phases/01-installable-shell-data-safety/01-07-PLAN.md:126`, `.planning/phases/01-installable-shell-data-safety/01-07-PLAN.md:163`, `.planning/phases/01-installable-shell-data-safety/01-02-PLAN.md:126`.
- **MEDIUM.** The plan explicitly reuses one Android cache path for exports made in a minute. A later export can overwrite the URI while a share target is still consuming the earlier file. Preserve the intended display filename by giving each share its own cache subdirectory, with bounded cleanup after use. `.planning/phases/01-installable-shell-data-safety/01-07-PLAN.md:131`, `.planning/phases/01-installable-shell-data-safety/01-07-PLAN.md:168`.

## 01-08

**Summary and risk (MEDIUM).** The app has separate native and PWA registration paths, with a staged manual check. The release plan needs to collect that evidence.

- **Strength.** The app opts into prompt registration and separates the view from the service-worker hook, so the intended Reload and Later actions can be tested independently. `.planning/phases/01-installable-shell-data-safety/01-08-PLAN.md:102`, `.planning/phases/01-installable-shell-data-safety/01-08-PLAN.md:103`, `.planning/phases/01-installable-shell-data-safety/01-08-PLAN.md:132`.
- **MEDIUM.** The unit tests target the view and cannot demonstrate a real waiting worker. The existing deferred human check includes installation, offline launch, and a second deployment, while the actual 01-15 handoff never asks for those results. Have 01-15 run and record this existing check or supply a two-build browser test for waiting and Reload/Later plus a real install check. `.planning/phases/01-installable-shell-data-safety/01-08-PLAN.md:135`, `.planning/phases/01-installable-shell-data-safety/01-08-PLAN.md:145`, `.planning/phases/01-installable-shell-data-safety/01-15-PLAN.md:198`, `.planning/phases/01-installable-shell-data-safety/01-15-PLAN.md:209`.

## 01-09

**Summary and risk (LOW).** The placeholder keeps a single image source and protects the Android identity. The build verification primarily checks filenames.

- **Strength.** The plan checks byte identity between SVG copies and checks the plan's own commit range for changes to identity-bearing files. `.planning/phases/01-installable-shell-data-safety/01-09-PLAN.md:103`, `.planning/phases/01-installable-shell-data-safety/01-09-PLAN.md:141`, `.planning/phases/01-installable-shell-data-safety/01-09-PLAN.md:143`.
- **LOW.** PWA verification can pass with incorrect raster sizes or a missing touch-icon link in the built page. Check emitted dimensions against the merged manifest and resolve both icon links under the real `/training/` base during the existing install check. `.planning/phases/01-installable-shell-data-safety/01-09-PLAN.md:105`, `.planning/phases/01-installable-shell-data-safety/01-09-PLAN.md:109`, `.planning/phases/01-installable-shell-data-safety/01-08-PLAN.md:101`.

## 01-10

**Summary and risk (MEDIUM).** The parse/version/migration sequence is clear. The reader cap needs to be part of the shared format contract.

- **Strength.** The plan specifies version rejection before migration, a sequential migration fixture, and monotonic ID checks. `.planning/phases/01-installable-shell-data-safety/01-10-PLAN.md:107`, `.planning/phases/01-installable-shell-data-safety/01-10-PLAN.md:108`, `.planning/phases/01-installable-shell-data-safety/01-10-PLAN.md:140`, `.planning/phases/01-installable-shell-data-safety/01-10-PLAN.md:142`.
- **MEDIUM.** The 50 MiB cap rejects input before reading it, while manual export, automatic rolling backup, and the pre-import snapshot all serialize data without a matching limit. A backup this app successfully writes can become impossible to restore. Define a shared supported size contract across readers and writers, including what happens when an existing database exceeds it, and verify the largest supported export and snapshot round-trip. `.planning/phases/01-installable-shell-data-safety/01-10-PLAN.md:139`, `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:127`, `.planning/phases/01-installable-shell-data-safety/01-07-PLAN.md:130`, `.planning/phases/01-installable-shell-data-safety/01-13-PLAN.md:128`.

## 01-11

**Summary and risk (MEDIUM).** The debug spike is isolated from the real app. Its results can describe a different stack from the one shipped.

- **Strength.** A distinct application ID, separate lockfile, and test-only permissions keep the spike out of the signed app. `.planning/phases/01-installable-shell-data-safety/01-11-PLAN.md:97`, `.planning/phases/01-installable-shell-data-safety/01-11-PLAN.md:98`, `.planning/phases/01-installable-shell-data-safety/01-11-PLAN.md:100`.
- **MEDIUM.** The spike unconditionally pins Capacitor 9 even when 01-05 selects the approved Capacitor 8 fallback. In that case, Phase 3 would receive findings and a preferred implementation based on the version the app did not ship. Run the required device checks on the selected shipping major with approved compatible plugins. Record any secondary Capacitor 9 result with its separate scope. `.planning/phases/01-installable-shell-data-safety/01-11-PLAN.md:97`, `.planning/phases/01-installable-shell-data-safety/01-11-PLAN.md:149`, `.planning/phases/01-installable-shell-data-safety/01-05-PLAN.md:179`.

## 01-12

**Summary and risk (HIGH).** The destructive replacement itself has a sound transaction and rollback test. The snapshot and active-session guarantee span operations outside that transaction.

- **Strength.** Replacement clears and bulk-adds all seven tables in a single transaction, with tests for rollback and preservation of device-local metadata. `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:124`, `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:153`, `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:154`.
- **HIGH. Another context can write after the snapshot is taken.** The command checks for an active session, reads a snapshot and waits for external I/O, then opens a separate replacing transaction. During that gap, another PWA tab could also confirm an import, or a later phase could add a session or make an edit. The disabled Confirm button only covers this mounted component. Serialize database mutations across contexts or use a persisted data revision and compare it atomically at replacement, including an active-session recheck. Test two overlapping imports and a data write while a snapshot is delayed. `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:124`, `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:125`, `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:127`, `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:155`.
- **MEDIUM.** On web, an anchor click is the only success signal before destructive import. The existing browser test checks a download event but does not restore the downloaded pre-image. Exercise a nonempty pre-image and restore the actual downloaded file. Make browser-blocked downloads and the user's means of confirming receipt explicit in the flow. `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:126`, `.planning/phases/01-installable-shell-data-safety/01-07-PLAN.md:131`, `.planning/phases/01-installable-shell-data-safety/01-15-PLAN.md:130`, `.planning/phases/01-installable-shell-data-safety/01-CONTEXT.md:42`.

## 01-13

**Summary and risk (HIGH).** The native port and fake are narrowly defined. The overwrite and folder-switch sequences can invalidate existing backups or saved permissions.

- **Strength.** Native file operations constrain names, the retention test keeps unrelated files, and rolling output is checked through the shared parser. `.planning/phases/01-installable-shell-data-safety/01-13-PLAN.md:124`, `.planning/phases/01-installable-shell-data-safety/01-13-PLAN.md:130`.
- **HIGH. Same-day overwrite can destroy the last valid backup for that day.** Opening the existing file in truncation mode discards its contents before the new write is confirmed. A failed or interrupted write can leave only a partial file, and the byte-count check comes too late to preserve the old copy. Use staged replacement with a last-good fallback where the provider cannot guarantee an atomic swap. Test an interrupted same-day rewrite with existing valid data and verify the old copy remains restorable. `.planning/phases/01-installable-shell-data-safety/01-13-PLAN.md:124`, `.planning/phases/01-installable-shell-data-safety/01-13-PLAN.md:128`, `.planning/phases/01-installable-shell-data-safety/01-CONTEXT.md:22`.
- **MEDIUM.** Selecting the same folder can release its current grant, because the plan releases any previous URI after picking and before storing the new one. Changing to a different folder also gives up the old grant before the new choice is saved. Handle identical URIs explicitly, persist the URI/name together, then release the old grant after the new choice is accepted. Test same-folder selection and a failed switch. `.planning/phases/01-installable-shell-data-safety/01-13-PLAN.md:124`, `.planning/phases/01-installable-shell-data-safety/01-13-PLAN.md:129`, `.planning/phases/01-installable-shell-data-safety/01-14-PLAN.md:142`.

## 01-14

**Summary and risk (HIGH).** Debounce and restart reconciliation are useful once the dirty marker exists. The import-to-backup handoff leaves a crash window.

- **Strength.** The scheduler tests specify coalescing, a follow-up when a write arrives during a flush, and restart reconciliation from a persisted marker. `.planning/phases/01-installable-shell-data-safety/01-14-PLAN.md:106`, `.planning/phases/01-installable-shell-data-safety/01-14-PLAN.md:131`, `.planning/phases/01-installable-shell-data-safety/01-14-PLAN.md:134`.
- **HIGH. Process death can leave a committed import with no backup scheduled.** Plan 01-12 commits replacement first, then 01-14 calls a fire-and-forget request that writes the dirty marker separately. If the process dies between those steps, startup sees no pending backup and does nothing. Record the pending backup in the same transaction as the committed data change when a folder is configured, and clear it only for the data revision actually persisted. Test termination after commit and before the timer/callback runs. `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:125`, `.planning/phases/01-installable-shell-data-safety/01-14-PLAN.md:104`, `.planning/phases/01-installable-shell-data-safety/01-14-PLAN.md:105`, `.planning/phases/01-installable-shell-data-safety/01-14-PLAN.md:140`.
- **MEDIUM.** When the new snapshot lives in the picked folder, only `lastSnapshotAt` identifies success, while the existing Share action looks for the newest app-private snapshot. That can report none or silently surface an earlier file. Track the location and unique identity of the last successful snapshot or route the UI explicitly to its actual destination. Cover folder success after a previous private snapshot, followed by a folder change or revoked access. `.planning/phases/01-installable-shell-data-safety/01-14-PLAN.md:174`, `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:194`, `.planning/phases/01-installable-shell-data-safety/01-12-PLAN.md:195`.

## 01-15

**Summary and risk (HIGH).** The plan has meaningful browser round-trip coverage and keeps APK signing local. Its publish gate omits the physical-device evidence needed to close the roadmap's data-safety criteria.

- **Strength.** The browser test uses two independent storage contexts, checks a real download, and compares re-exported JSON beyond row counts. The Pages workflow builds only web assets. `.planning/phases/01-installable-shell-data-safety/01-15-PLAN.md:130`, `.planning/phases/01-installable-shell-data-safety/01-15-PLAN.md:131`.
- **HIGH. Signed update and native backup success can be reported without verification.** The early 0.1.x checkpoint uses First opened as a useful storage probe, before import exists. The final checkpoint ends after installing 0.2.0 over 0.1.1. It never imports into 0.2.0 or upgrades with populated data to the already-built 0.2.1. It also never exercises the signed build's Storage Access Framework picker, rolling file, or re-import. Add blocking device results for a fixture imported into 0.2.0, an in-place 0.2.1 update and airplane-mode cold launch, retained data and settings, a manual export restored into a separate context, and a rolling file created by a change and validated through import. Restore a real pre-import copy and record that the deployed PWA passes 01-08's install and offline check. `.planning/ROADMAP.md:29`, `.planning/ROADMAP.md:32`, `.planning/phases/01-installable-shell-data-safety/01-05-PLAN.md:224`, `.planning/phases/01-installable-shell-data-safety/01-15-PLAN.md:129`, `.planning/phases/01-installable-shell-data-safety/01-15-PLAN.md:201`, `.planning/phases/01-installable-shell-data-safety/01-15-PLAN.md:253`, `.planning/phases/01-installable-shell-data-safety/01-08-PLAN.md:145`.
- **MEDIUM.** The round-trip assertion's exact comparison drops only `exportedAt` and uses two contexts on the same host. Add an explicit second timezone for the receiving context, compare portable data separately from the export envelope, and verify the session's frozen local date and timezone are preserved. `.planning/phases/01-installable-shell-data-safety/01-15-PLAN.md:130`, `.planning/phases/01-installable-shell-data-safety/01-07-PLAN.md:130`, `.planning/phases/01-installable-shell-data-safety/01-02-PLAN.md:126`.

## Consensus Summary

One independent reviewer completed this pass. The plan strengths and concerns above are individual Codex findings.

### Priority for replanning

1. Reconcile Android system backup behavior with the explicit local-data policy.
2. Protect the pre-import snapshot and replacement against concurrent writes, and persist the rolling-backup marker with the import commit.
3. Preserve the last valid backup across a failed same-day write.
4. Require the signed Android release and deployed PWA to demonstrate the roadmap's device-level success criteria before closing Phase 1.

### Cross-plan execution dependency

- **MEDIUM.** The roadmap provides full-wave barriers, but two required dependencies are implicit and one same-wave interface needs joint verification. 01-05 calls the copy-guarded build from 01-03, 01-09 uses output names from the 01-08 manifest, and 01-15 documents the 01-09 icon procedures while shipping a manifest that references those files. Encode the 01-03 → 01-05 and 01-09 → 01-15 dependencies. Keep 01-08 and 01-09 parallel by documenting their shared filename contract and executing their combined installability check after both finish. `.planning/ROADMAP.md:45`, `.planning/ROADMAP.md:50`, `.planning/phases/01-installable-shell-data-safety/01-05-PLAN.md:6`, `.planning/phases/01-installable-shell-data-safety/01-05-PLAN.md:113`, `.planning/phases/01-installable-shell-data-safety/01-09-PLAN.md:19`, `.planning/phases/01-installable-shell-data-safety/01-15-PLAN.md:6`, `.planning/phases/01-installable-shell-data-safety/01-15-PLAN.md:159`.

### Verification coverage

- All 15 plan IDs are covered. Plan findings trace across the affected task actions, requirements, and existing tests or acceptance criteria specified in the plans.
- Direct checks at reviewed HEAD `617974c` included decoding all five tracked prototype pages and probing the proposed copy regex in Node. No application, Android, or browser tests were run because this revision contains the planning documents and prototype, ahead of the implementation tasks.

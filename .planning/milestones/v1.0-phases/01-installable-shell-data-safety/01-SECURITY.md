---
phase: "01"
slug: "installable-shell-data-safety"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-09"
---

# Phase 01 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Verified against the code as of 2026-12-09 (after Phases 2–6 and the quick tasks), not as of Phase 1.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| App identity (appId, androidScheme, DB name) | Changing any of them orphans the user's data | none (configuration) |
| Signing keystore → release build | Keystore lives outside the repo; builds refuse the debug key | signing secrets (never read by tooling) |
| Imported backup file → database | Untrusted JSON replaces all data | user training data |
| Android backup folder (SAF) → app | Rolling backups and snapshots written to a user-chosen folder | user training data |
| Service worker → running app | PWA updates only on user action; no SW inside the APK | app code |
| npm / Gradle registries → build | Third-party packages and plugins | code |
| GitHub Pages / Releases → users | Published PWA and APK | app code |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation (evidence) | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-01-01 | Tampering | DB schema upgrade | medium | mitigate | versionchange close/reload `src/db/boot.ts:17-21`, blocked + Retry `src/ui/BootGate.tsx:39-49` | closed |
| T-01-02 | Spoofing | app identity | high | mitigate | `capacitor.config.ts:9,12`; guard `capacitor.config.test.ts:9-53` in `npm run check`; DB name `src/db/schema.ts:7` | closed |
| T-01-03 | Information disclosure | signing files in git | high | mitigate | `.gitignore:10-12` since first commit; 0 tracked signing files in history | closed |
| T-01-04 | Information disclosure | external requests | low | mitigate | self-hosted fonts `src/ui/theme/global.css:7,16`; no analytics, no network calls in src | closed |
| T-01-05 | Tampering | SW auto-update | medium | mitigate | prompt mode `vite.config.ts:43-54`; update on tap `UpdatePrompt.tsx:51-67` | closed |
| T-01-06 | Tampering | SW inside APK | medium | mitigate | `vite.config.ts:47,61`, `src/ui/App.tsx:22-25`; android build has no sw.js (checked 2026-12-09; not asserted by a script) | closed |
| T-01-07 | Information disclosure | design specs | low | accept | not served by the app; no CDN or remote script | closed |
| T-01-08 | Information disclosure | keystore on disk | high | mitigate | `~/.training-signing` 700/600; `scripts/build-android.sh:41-50` tests existence and mode only | closed |
| T-01-09 | Spoofing | debug-signed release | high | mitigate | no debug fallback `android/app/build.gradle:47-56,79-88`; cert pin `scripts/verify-apk.sh:226-250` | closed |
| T-01-10 | Denial of service | lost keystore | high | mitigate | offline backup procedure `RELEASING.md:77-99`, attested `01-05-SUMMARY.md:182` | closed |
| T-01-11 | Tampering | version code regression | medium | mitigate | `build-android.sh:53-72`; `verify-apk.sh:251-258` | closed |
| T-01-12 | Information disclosure | WebView debugging | medium | mitigate | no debuggable flags; `capacitor.config.test.ts:34-36`; `verify-apk.sh:259-262` | closed |
| T-01-13 | Tampering | import parsing | medium | mitigate | 50 MiB cap `src/domain/backup/parse.ts:4-11` before read; strict Zod; prototype-pollution test | closed |
| T-01-14 | Tampering | import replace | high | mitigate | validate before confirm `ImportFlow.tsx:67-97`; single rw transaction `backupRepo.ts:31-42`; rollback tests | closed |
| T-01-15 | Denial of service | accidental replace | medium | mitigate | summary + explicit Replace/Keep; pre-import snapshot or abort `importBackup.ts:35-48` | closed |
| T-01-16 | Tampering | meta table in import | medium | mitigate | `DATA_TABLE_NAMES` excludes meta `schema.ts:135-142` | closed |
| T-01-17 | Information disclosure | export contents | low | accept | meta excluded; output only via share/download | closed |
| T-01-18 | Tampering | backup folder writes | high | mitigate | name allowlist and scoped grant `BackupFolderPlugin.java:35-41,89,140,161,200-224` | closed |
| T-01-19 | Information disclosure | backup folder choice | low | accept | copy recommends a dedicated folder; no network code | closed |
| T-01-20 | Denial of service | revoked folder grant | medium | mitigate | persisted permission `BackupFolderPlugin.java:65`; checks `BackupSection.tsx:46-61`, `main.tsx:34`, `scheduler.ts:163-166` | closed |
| T-01-21 | Tampering | partial backup writes | medium | mitigate | `"wt"` mode and length check `BackupFolderPlugin.java:109,117-120` | closed |
| T-01-22 | Denial of service | R8 stripping plugin | medium | mitigate | keep rules `proguard-rules.pro:26-31` | closed |
| T-01-23 | Spoofing | device spike app | high | mitigate | separate appId `spikes/device-spike/capacitor.config.json:2`, debug only, uninstalled | closed |
| T-01-24 | Elevation of privilege | spike plugins/permissions leaking into the app | medium | mitigate | Superseded: Plan 03-11 intentionally added the plugins and notification/alarm permissions. Replacement control T-03-19: permission allowlist `scripts/verify-apk.sh:13-31,264-270`, manifest guard `capacitor.config.test.ts:68-83` | open — below high threshold (non-blocking) |
| T-01-25 | Information disclosure | Pages origin | medium | accept | `RELEASING.md:116-121` | closed |
| T-01-26 | Information disclosure | secrets pushed | low | accept | 0 tracked signing files; pre-push check `RELEASING.md:36-41` | closed |
| T-01-27 | Tampering | Pages workflow | medium | mitigate | actions/* only, explicit permissions, no secrets `.github/workflows/pages.yml` | closed |
| T-01-28 | Spoofing | tampered APK download | medium | mitigate | verify then `.sha256` `build-android.sh:79-87`; `RELEASING.md:51-63` | closed |
| T-01-29 | Denial of service | lost pending backup | medium | mitigate | dirty flag + reconcile `scheduler.ts:118-171`; `main.tsx:34-37` | closed |
| T-01-30 | Tampering | backup/snapshot pruning | medium | mitigate | separate patterns `names.ts:3-35`; keep 14 / keep 3 | closed |
| T-01-31 | Tampering | copy guard bypass | low | accept | guard runs in build, release and Pages | closed |
| T-01-32 | Spoofing | asset generator changing identity | medium | mitigate | image input only `pwa-assets.config.ts:23`; identity guard passes | closed |
| T-01-33 | Information disclosure | Android Auto Backup | low | accept | `allowBackup` kept `AndroidManifest.xml:6`, guard `capacitor.config.test.ts:55-59`. The acceptance cited a RELEASING.md data note that was never written. | open — below high threshold (non-blocking) |
| T-01-34 | Denial of service | failed DB open wiping data | medium | mitigate | no delete/clear in boot path; `BootGate.test.tsx:46-68` | closed |
| T-01-39 | Tampering | concurrent write during import | medium | accept | Acceptance assumed import was the only writer ("revisit in Phase 2+"). Later phases add writers; a write from a second tab can land between snapshot read (`importBackup.ts:38`) and replace (`:51`). Needs re-acceptance or a fix. | open — below high threshold (non-blocking) |
| T-01-40 | Tampering | backup referential integrity | medium | mitigate | `src/domain/backup/format.ts:146-213`; test `backup.test.ts:435` | closed |
| T-01-SC | Tampering | npm/Gradle supply chain (01-01, 01-05, 01-11, 01-13, 01-15) | high (01-01) / medium / low | mitigate | exact pins, tracked lockfiles with integrity, google()+mavenCentral() only, `documentfile:1.1.0` pinned, Playwright exact | closed |
| T-01-SC | Tampering | no new packages (01-02, 03, 04, 06, 07, 08, 09, 10, 12, 14) | low | accept | no dependency change in those plans | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-01-01 | T-01-07 | Design specs are not served by the app | Phase 01 plan threat model (01-04) | 2026-12-04 |
| AR-01-02 | T-01-17 | Export is the user's own data, written only where the user sends it | Phase 01 plan threat model | 2026-12-04 |
| AR-01-03 | T-01-19 | Folder is the user's choice; dedicated folder recommended | Phase 01 plan threat model (01-13) | 2026-12-04 |
| AR-01-04 | T-01-25 | Pages origin hosts nothing untrusted | Phase 01 plan threat model (01-15) | 2026-12-04 |
| AR-01-05 | T-01-26 | Signing files are ignored; pre-push check documented | Phase 01 plan threat model (01-15) | 2026-12-04 |
| AR-01-06 | T-01-31 | Copy guard runs in every build path | Phase 01 plan threat model (01-02) | 2026-12-04 |
| AR-01-07 | T-01-SC (no-package plans) | No dependency change | Phase 01 plan threat models | 2026-12-04 |

T-01-33 and T-01-39 are not re-accepted here: their original acceptance conditions no longer hold, and re-accepting them is the user's decision.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-09 | 51 | 48 | 3 (all below high; threats_open 0) | gsd-security-auditor (ASVS L1, against current code) |

Audit notes:
- The T-01-06 check (no service worker in the Android bundle) is not asserted by any script; a regression would not be caught automatically.
- The device checks for T-01-20/21 were assumed in 01-UAT test 5, not individually observed; code mitigations are present.
- `src/app/commands/workoutFile.ts` (quick task 261207-ec7) takes untrusted input and is outside this register; not audited here.
- Optional hardening: scope `pages: write` / `id-token: write` to the deploy job in `.github/workflows/pages.yml`.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-09 (3 non-blocking open rows: T-01-24, T-01-33, T-01-39)

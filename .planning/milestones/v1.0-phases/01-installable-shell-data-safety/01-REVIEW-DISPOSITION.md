---
phase: 01
review: 01-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: open
    title: "Same-day rolling backup is truncated in place before the new bytes are written"
  - id: WR-02
    severity: warning
    disposition: open
    title: "Pages workflow jobs have no `timeout-minutes`"
  - id: WR-03
    severity: warning
    disposition: open
    title: "Pages `build` job runs dependency install scripts with `pages: write` and `id-token: write`"
  - id: WR-04
    severity: warning
    disposition: open
    title: "Import schema does not enforce the single-active-session invariant or status/field consistency"
  - id: IN-01
    severity: info
    disposition: open
    title: "Frozen migrations depend on mutable live code"
  - id: IN-02
    severity: info
    disposition: open
    title: "Folder grant is released before the new folder is persisted"
  - id: IN-03
    severity: info
    disposition: open
    title: "Web pre-import snapshot is an unverifiable download"
  - id: IN-04
    severity: info
    disposition: open
    title: "Setting-up copy and constants duplicate each other"
  - id: IN-05
    severity: info
    disposition: open
    title: "`verify-apk.sh` grep gates run under `pipefail` through `printf | grep -q`"
  - id: IN-06
    severity: info
    disposition: open
    title: "`versionCode` formula has no range check"
  - id: IN-07
    severity: info
    disposition: open
    title: "Icon links carry the accessible name twice"
  - id: IN-08
    severity: info
    disposition: open
    title: "`getAppInfo()` rejection is unhandled"
  - id: IN-09
    severity: info
    disposition: open
    title: "Duplicate ProGuard keep rule for the BackupFolder plugin"
open: 13
total: 13
recorded: 2026-12-09T18:11:23.515Z
---

# Phase 01: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | open | - |
| WR-02 | warning | open | - |
| WR-03 | warning | open | - |
| WR-04 | warning | open | - |
| IN-01 | info | open | - |
| IN-02 | info | open | - |
| IN-03 | info | open | - |
| IN-04 | info | open | - |
| IN-05 | info | open | - |
| IN-06 | info | open | - |
| IN-07 | info | open | - |
| IN-08 | info | open | - |
| IN-09 | info | open | - |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.

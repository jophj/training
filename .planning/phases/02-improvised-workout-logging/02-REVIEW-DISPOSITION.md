---
phase: 02
review: 02-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: open
    title: "Catalogue refresh is skipped after an import of a backup from another catalogue version"
  - id: IN-01
    severity: info
    disposition: open
    title: "Impossible-state guard in the Log button handler"
  - id: IN-02
    severity: info
    disposition: open
    title: "Duplicated helpers, type lists and limits"
  - id: IN-03
    severity: info
    disposition: open
    title: "Unused copy keys"
  - id: IN-04
    severity: info
    disposition: open
    title: "\"Newest finished session\" is defined two different ways"
  - id: IN-05
    severity: info
    disposition: open
    title: "Build script does not validate override value types"
  - id: IN-06
    severity: info
    disposition: open
    title: "Log failure message hides terminal outcomes"
  - id: IN-07
    severity: info
    disposition: open
    title: "Dead parameters on `startSession`"
  - id: IN-08
    severity: info
    disposition: open
    title: "Unused `extraAction` option on `ConfirmDialog`"
  - id: IN-09
    severity: info
    disposition: open
    title: "Stale comment about the haptics plugin"
  - id: IN-10
    severity: info
    disposition: open
    title: "Quick-remove error line is never cleared except by another quick remove"
  - id: IN-11
    severity: info
    disposition: open
    title: "Unhandled rejections when reading app info and storage status"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "Catalogue refresh skipped unless `DATASET_VERSION` is bumped by hand"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "Removing an empty exercise card fails silently"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "Import file selection can reject unhandled"
open: 12
total: 15
recorded: 2026-12-09T18:21:44.787Z
---

# Phase 02: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | open | - |
| IN-01 | info | open | - |
| IN-02 | info | open | - |
| IN-03 | info | open | - |
| IN-04 | info | open | - |
| IN-05 | info | open | - |
| IN-06 | info | open | - |
| IN-07 | info | open | - |
| IN-08 | info | open | - |
| IN-09 | info | open | - |
| IN-10 | info | open | - |
| IN-11 | info | open | - |
| WR-02 | warning | fixed | 02-REVIEW-FIX.md (not in the current review) |
| WR-03 | warning | fixed | 02-REVIEW-FIX.md (not in the current review) |
| WR-04 | warning | fixed | 02-REVIEW-FIX.md (not in the current review) |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.

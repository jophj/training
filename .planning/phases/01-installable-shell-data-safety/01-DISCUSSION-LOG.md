# Phase 1: Installable Shell & Data Safety - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-04
**Phase:** 01-installable-shell-data-safety
**Areas discussed:** Rolling backup, Shell & Settings, Export / import flow

---

## Rolling backup

**Where should the rolling backup file be written?**

| Option | Description | Selected |
|--------|-------------|----------|
| Documents/Training | Visible public folder that survives uninstall | |
| Folder I choose once | Folder picked once via native picker, app keeps writing there | ✓ |
| App-private storage | Simplest, deleted with the app | |

**When should it be written?**

| Option | Description | Selected |
|--------|-------------|----------|
| Finish + data edits | On session Finish and after edits outside a live session | ✓ |
| After every change | Including every logged set, debounced | |
| Once a day | First open per day if data changed | |

**How many files to keep?**

| Option | Description | Selected |
|--------|-------------|----------|
| Last N, one per day | One file per day, keep last 14 | ✓ |
| Single file, overwritten | Always current, one copy | |
| Keep everything | Never pruned | |

**Before a folder is chosen / if access is revoked?**

| Option | Description | Selected |
|--------|-------------|----------|
| Private fallback + status | App-private writes plus neutral Settings status | |
| Ask on first launch | One-time setup step | |
| Off until chosen | No rolling backup until a folder is chosen | ✓ |

---

## Shell & Settings

**Where should Settings live?**

| Option | Description | Selected |
|--------|-------------|----------|
| Gear icon in header | Gear in Train header, full-screen Settings, 3-tab nav kept | ✓ |
| 4th bottom tab | Settings tab in bottom nav | |
| Gear on every tab | Gear in all three headers | |

**What do the tabs show before features exist?**

| Option | Description | Selected |
|--------|-------------|----------|
| Neutral empty states | Real header/layout plus one plain line | ✓ |
| Static prototype screens | Prototype mockups with sample data | |
| Bare tab titles | Tab name only | |

**Phase 1 Settings contents (multi-select)?**

| Option | Description | Selected |
|--------|-------------|----------|
| Version + build | Confirm install-over-update | ✓ |
| Storage status | persisted() and usage estimate | ✓ |
| Last backup time | Absolute timestamp | ✓ |
| Data counts | Sessions, sets, exercises | ✓ |

**App name and appId?**

| Option | Description | Selected |
|--------|-------------|----------|
| "Training" / dev.jophj.training | Matches repo path | |
| "Training" / com.jophj.training | com. reverse domain | ✓ |
| Different name | User-chosen | |

---

## Export / import flow

**Safety net before import replaces data?**

| Option | Description | Selected |
|--------|-------------|----------|
| Auto snapshot + confirm | Summary, confirm, automatic snapshot of current data | ✓ |
| Confirm only | Summary and confirm, no snapshot | |
| Type to confirm | Type REPLACE plus snapshot | |

**How does manual Export hand off the file on Android?**

| Option | Description | Selected |
|--------|-------------|----------|
| Share sheet | Write JSON, open share sheet; download on PWA | ✓ |
| Save to backup folder | Write straight to chosen folder | |
| Both buttons | Share and Save as separate actions | |

**Export contents and name?**

| Option | Description | Selected |
|--------|-------------|----------|
| Everything, dated name | Data + settings, training-export-YYYY-MM-DD-HHmm.json | ✓ |
| Data only, no settings | Settings untouched on import | |

**Import during an active session?**

| Option | Description | Selected |
|--------|-------------|----------|
| Block until finished | Disabled with neutral note | ✓ |
| Allow, warn in summary | Active session discarded, snapshot keeps it | |

---

## Claude's Discretion

- Releases & PWA hosting (area not selected): public repo, local build script, semver + injected versionCode, GitHub Pages.
- PWA handling of the Android-only backup-folder controls.
- Exact UI copy within PLAT-04; copy-check implementation.

## Deferred Ideas

None.

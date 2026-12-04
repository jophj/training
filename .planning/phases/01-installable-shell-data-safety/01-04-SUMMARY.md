---
phase: 01-installable-shell-data-safety
plan: 04
subsystem: ui
tags: [design, tooling, node-esm, specs]

requires:
  - phase: 01-installable-shell-data-safety
    provides: "plan 01-01: Biome config that lints scripts/ and ignores specs/"
provides:
  - "scripts/extract-design.mjs: deterministic decoder for the specs/app.html bundler manifest"
  - "five plain-HTML prototype screens under specs/design/ (no CDN fonts, no remote scripts)"
  - "specs/design/README.md: screen index, design token table, regeneration command"
affects: [01-06 shell, later UI phases]

actuals:
  tokens: 12000
  tasks: 2
  commits: 2
plan_head_before: 761e6cb51249c338688c9e05ab36f8848a4c4f40
plan_head_after: 3ea4903d042e0344d3538fc0a4514290f5d89fc3

tech-stack:
  added: []
  patterns:
    - "Generated reference files are committed and byte-reproducible; the generator fails loudly on drift (wrong slug set or order, leftover font/script references)"

key-files:
  created:
    - scripts/extract-design.mjs
    - specs/design/start-a-workout.html
    - specs/design/live-workout.html
    - specs/design/log-a-set.html
    - specs/design/swap-exercise.html
    - specs/design/stats.html
    - specs/design/README.md
  modified: []

key-decisions:
  - "Script resolves repo root with import.meta.dirname (Node 24) so it runs from any cwd and needs only node:fs, node:path, node:zlib"
  - "Inline x-dc data-dc-script blocks (preview size props) are kept; only src scripts and @font-face rules are stripped, as planned"

requirements-completed: [PLAT-02]

coverage:
  - id: D1
    description: "One command decodes specs/app.html into exactly five plain HTML screens without CDN font rules or remote scripts"
    requirement: PLAT-02
    verification:
      - kind: other
        ref: "node scripts/extract-design.mjs (fresh extraction, exact file-name set, forbidden-pattern grep over specs/design)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Extractor passes Biome and reruns without a diff"
    requirement: PLAT-02
    verification:
      - kind: other
        ref: "npx biome check scripts/extract-design.mjs; node scripts/extract-design.mjs then git status --porcelain specs/design is empty"
        status: pass
    human_judgment: false
  - id: D3
    description: "README indexes every screen, the token table, the no-Workouts/Settings note and the regeneration command"
    requirement: PLAT-02
    verification: []
    human_judgment: true
    rationale: "Content accuracy of the index prose is a reading judgment; only presence of strings is grep-checked"

duration: 12min
completed: 2026-12-04
status: complete
---

# Phase 1 Plan 04: Design Extraction Summary

**Node ESM decoder that turns the 1.1 MB `specs/app.html` bundler manifest into five small, CDN-free, byte-reproducible screen files plus a token and screen index README.**

## Performance

- **Duration:** 12 min
- **Tasks:** 2
- **Files modified:** 7 (all created)

## Accomplishments
- `scripts/extract-design.mjs` parses the `__bundler/manifest` and `__bundler/page_order`, gunzips each page, takes the last `__bundler/template` JSON string, strips `@font-face` blocks and `<script src>` tags, and writes `specs/design/<slug>.html` with a fixed trailing newline.
- The script exits non-zero unless the slugs, in page order, are exactly start-a-workout, live-workout, log-a-set, swap-exercise, stats, and re-reads all five outputs for external scripts, `@font-face`, font CDN hosts and font-file `url()`.
- `specs/design/README.md` lists each screen with title and h1, the token table from PATTERNS.md, the note that the prototype has no Workouts or Settings screen (D-10, D-11), the illustration-only note on sample data, and the regeneration command.

## Task Commits

1. **Task 1: Decoder and five screen outputs (tracer)** - `1a7ca2c` (feat)
2. **Task 2: Design index README and deterministic-rerun check** - `3ea4903` (docs)

Tracer gate: the Task 1 `<verify>` commands (fresh extraction with exact name set, forbidden-pattern grep, Biome check) were re-run end to end before Task 2 and passed.

## Files Created/Modified
- `scripts/extract-design.mjs` - decoder and self-check
- `specs/design/{start-a-workout,live-workout,log-a-set,swap-exercise,stats}.html` - decoded screens (about 4 to 14 KB each, down from about 229 KB per decoded page)
- `specs/design/README.md` - index, tokens, regeneration command

## Decisions Made
- Used `import.meta.dirname` for repo-root resolution instead of `node:url`, keeping to the plan's Node built-in set (fs, path, zlib).
- Kept the inline `text/x-dc` preview-props script in each screen; it has no `src` and holds no external references.

## Deviations from Plan

None - plan executed exactly as written.

Note on ordering: the README was committed before the Task 2 rerun check, because `git status --porcelain specs/design` is only empty once the README is tracked. The rerun produced no diff.

## Issues Encountered
- The plan's interface note said decoded pages are about 28 KB; they are about 229 KB, mostly the `@font-face` blocks. Stripped screens are 4 to 14 KB. No effect on the result.
- Worktree had no `node_modules`; `npm ci` was run from the lockfile (no new packages).

## Known Stubs
None.

## Threat Flags
None. No new network, auth or file-access surface; the script only reads `specs/app.html` and writes under `specs/design/`.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Plan 01-06 (shell) and later UI plans can read `specs/design/*.html` and the token table directly.

## Self-Check: PASSED
- scripts/extract-design.mjs, five specs/design/*.html files and specs/design/README.md exist
- commits 1a7ca2c and 3ea4903 are on this branch

---
*Phase: 01-installable-shell-data-safety*
*Completed: 2026-12-04*

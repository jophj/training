---
phase: 01-installable-shell-data-safety
plan: 03
subsystem: testing
tags: [vitest, copy-guard, plat-04, biome, vite]

requires:
  - phase: 01-installable-shell-data-safety
    provides: copy catalog convention (src/ui/copy/shell.ts), index.html, build scripts (plan 01-01)
provides:
  - findCopyViolations and BANNED_TERMS rule module (src/ui/copy/rules.ts)
  - findAttributeLiterals scanner for string-literal aria-label, title, alt, placeholder, label in TSX
  - auto-discovering catalog walk plus index.html, PWA manifest, strings.xml and TSX attribute checks
  - build and build:android gated by the copy guard, new check:copy script
affects: [01-02 settings copy, 01-05 android strings.xml, 01-07 dataCopy, 01-08 pwa manifest, 01-13 backupCopy]

actuals:
  tokens: 3400
  tasks: 2
  commits: 3
plan_head_before: 761e6cb51249c338688c9e05ab36f8848a4c4f40
plan_head_after: afe09e0c02d254176956233be7ce073bd759c782

tech-stack:
  added: []
  patterns:
    - "Copy guard: import.meta.glob over src/ui/copy/*.ts, rules.ts and *.test.ts excluded, new modules covered with no edits"
    - "Optional-file checks (src/pwa/manifest.ts, android strings.xml) pass vacuously until the owning plan adds the file"

key-files:
  created:
    - src/ui/copy/rules.ts
    - src/ui/copy/copy.test.ts
  modified:
    - package.json

key-decisions:
  - "Banned-term matching is word-bounded with optional s/es/ed/ing suffix; congrat and unlock are prefix terms, so 'greater' passes and 'streaks', 'badges', 'crushed' fail"
  - "Emoji = Extended_Pictographic, Regional_Indicator (flags) and U+20E3 (keycaps); plain digits never match"
  - "TSX attribute scan lives in rules.ts as findAttributeLiterals so the scanner is unit-testable on in-memory samples; *.test.tsx files are skipped"

patterns-established:
  - "New copy modules go in src/ui/copy/<area>.ts as an as-const object; the guard picks them up automatically"

requirements-completed: [PLAT-04]

coverage:
  - id: D1
    description: "npm run build and build:android fail before bundling when any catalog module contains an exclamation mark, emoji or praise/streak/badge wording"
    requirement: PLAT-04
    verification:
      - kind: unit
        ref: "src/ui/copy/copy.test.ts#copy catalog"
        status: pass
      - kind: other
        ref: "temporary src/ui/copy/zz-temp.ts with a praise line made npm run build and npm run build:android exit 1 (removed afterwards)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Rule unit tests: plurals, inflections, flag and keycap emoji, word boundaries, digits"
    requirement: PLAT-04
    verification:
      - kind: unit
        ref: "src/ui/copy/copy.test.ts#findCopyViolations"
        status: pass
    human_judgment: false
  - id: D3
    description: "Coverage beyond the catalog: index.html, PWA manifest module, strings.xml, TSX attribute literals"
    requirement: PLAT-04
    verification:
      - kind: unit
        ref: "src/ui/copy/copy.test.ts#copy outside the catalog"
        status: pass
    human_judgment: false
  - id: D4
    description: "Whether BANNED_TERMS covers all wording the user considers motivational (flagged assumption in the plan's edge-coverage table)"
    requirement: PLAT-04
    verification: []
    human_judgment: true
    rationale: "No test can decide which wording counts as motivational; the user extends BANNED_TERMS if more should be blocked"

duration: 8min
completed: 2026-12-04
status: complete
---

# Phase 1 Plan 03: Copy Guard Summary

**Vitest-based PLAT-04 guard (word-bounded banned terms with inflections, `!`, pictographic/flag/keycap emoji) wired in front of `npm run build` and `npm run build:android`, auto-discovering every `src/ui/copy` module and also covering index.html, the PWA manifest, Android strings.xml and TSX attribute literals.**

## Performance

- **Duration:** 8 min
- **Started:** 2026-12-04T17:57Z
- **Completed:** 2026-12-04T18:05Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- `src/ui/copy/rules.ts` exports `BANNED_TERMS` and `findCopyViolations`; plurals ("streaks", "badges", "achievements", "milestones", "crushed") fail, "greater than 3", "12", "Sets 6" pass.
- `src/ui/copy/copy.test.ts` walks `import.meta.glob('./*.ts')`, recursing into objects and calling function leaves with 0, 1, 2 and `'x'`; it fails if the walk finds no modules.
- `package.json`: `build` and `build:android` run `vitest run src/ui/copy` first; `check:copy` added.
- Tracer proof: a temporary `zz-temp.ts` with `'Great job, keep it up!'` made both `npm run build` and `npm run build:android` exit 1 with the module and key path in the output; the file was deleted and `npm run build` then exited 0.
- Beyond the catalog: `index.html` title, meta description and visible text; `src/pwa/manifest.ts` (`name`, `short_name`, `description`) and `android/app/src/main/res/values/strings.xml` checks that pass vacuously until plans 01-08 and 01-05 add those files; TSX scan for literal `aria-label`, `title`, `alt`, `placeholder`, `label` over `src/**/*.tsx`.

## Task Commits

1. **Task 1: rule module, catalog walk, build wiring (tracer)** - `0e7e85c` (feat)
2. **Task 2 RED: failing rule and scanner tests** - `f83c8bb` (test)
3. **Task 2 GREEN: findAttributeLiterals plus out-of-catalog checks** - `afe09e0` (feat)

## TDD Notes (Task 2)

- **RED:** `src/ui/copy/copy.test.ts` with the behavior-block cases and `findAttributeLiterals` scanner tests. `gsd_run check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`): 8 failing, 22 passing. Semantic assessment: the 8 failures are the `findAttributeLiterals` tests failing with `TypeError: findAttributeLiterals is not a function`, the intended reason (symbol not yet implemented). The rule unit tests already passed at RED because the plan has Task 1 deliver `rules.ts` complete (plurals, flag and keycap included); they act as regression tests rather than fail-first proof. The tracer mutation in Task 1 is the fail-first proof for the rule gate itself.
- **GREEN:** `findAttributeLiterals` added, all 37 copy tests pass. No REFACTOR commit.

## Files Created/Modified

- `src/ui/copy/rules.ts` - BANNED_TERMS, findCopyViolations, findAttributeLiterals
- `src/ui/copy/copy.test.ts` - rule unit tests, catalog walk, HTML/manifest/strings.xml/TSX checks
- `package.json` - guarded build scripts, check:copy

## Decisions Made

- Matching uses `\p{L}\p{N}` lookarounds instead of `\b`, so word boundaries are Unicode-aware.
- Test keycap and flag fixtures are built with `String.fromCodePoint` (Biome had rewritten the escaped keycap into a literal emoji, which is harder to read in source).
- HTML check covers title, meta description, accessibility attributes and tag-stripped body text, not only the title.

## Deviations from Plan

None - plan executed exactly as written. (Task 2 RED could not fail on the rule cases because Task 1, per the plan, already ships the full rule module; see TDD Notes.)

## Issues Encountered

None. `npm run check` (Biome, tsc, 44 tests) and `npm run build:android` exit 0.

## Known Stubs

None.

## Threat Flags

None. No new network, auth, file-access or schema surface.

## Next Phase Readiness

Later plans (01-02 settings copy, 01-05 strings.xml, 01-07 dataCopy, 01-08 manifest, 01-13 backupCopy) are covered without editing the guard. The manifest check expects the module at `src/pwa/manifest.ts` with `name`, `short_name`, `description` leaves; strings.xml is read from `android/app/src/main/res/values/strings.xml`.

## Self-Check: PASSED

- FOUND: src/ui/copy/rules.ts, src/ui/copy/copy.test.ts
- FOUND commits: 0e7e85c, f83c8bb, afe09e0
- `src/ui/copy/zz-temp.ts` absent

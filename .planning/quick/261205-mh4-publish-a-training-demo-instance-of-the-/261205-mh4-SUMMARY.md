---
phase: quick-261205-mh4
plan: 01
subsystem: pwa-build
tags: [demo, pages, vite-mode, service-worker, indexeddb, e2e]
requires: []
provides:
  - "vite --mode demo build (dist/demo, base <PWA_BASE>demo/) seeded with src/db/devSeed.ts"
  - "scripts/check-pages-build.mjs post-build gate"
  - "e2e/demo.spec.ts shared-origin isolation proof"
affects: [.github/workflows/pages.yml, README.md, RELEASING.md]
tech-stack:
  added: []
  patterns: ["build-time __DEMO__ define", "workbox navigateFallbackDenylist for a sibling app on the same origin"]
key-files:
  created: [scripts/check-pages-build.mjs, e2e/demo.spec.ts]
  modified: [vite.config.ts, src/vite-env.d.ts, src/main.tsx, src/db/schema.ts, package.json, src/pwa/manifest.ts, src/ui/components/ScreenHeader.tsx, src/ui/copy/shell.ts, playwright.config.ts, .github/workflows/pages.yml, src/db/devSeed.ts, README.md, RELEASING.md]
key-decisions:
  - "Demo uses its own IndexedDB database 'training-demo'; DB_NAME 'training' unchanged"
  - "Live worker gets navigateFallbackDenylist for <base>demo/; demo precache cleanup by live worker accepted and documented (T-mh4-03)"
  - "__SAMPLE_SEED__ fallback was NOT needed: import.meta.env.DEV || __DEMO__ folds in the standard build"
status: complete
commits: 3
plan_head_before: 9767035d1bef366decc5b7002c0d37b80ab95c2a
plan_head_after: 01f95dbeb5d709bbbd02bf4878fa02e4f5440705
actuals:
  tokens: 9000
  tasks: 3
  commits: 3
---

# Phase quick-261205-mh4 Plan 01: Training demo instance Summary

A second instance of the app builds into `dist/demo` (served at `/training/demo/`), seeds the existing sample data into its own `training-demo` IndexedDB database, and is proven in a browser not to touch the live app's database or service-worker navigation.

## Tasks

| Task | Commit | Result |
|------|--------|--------|
| 1 (tracer) Demo build, own database, seed gate | 0969fdd | `build:demo`, `build:pages`, `__DEMO__`, `DEMO_DB_NAME`, `check-pages-build.mjs` |
| 2 Isolation and demo identity | ddbe8aa | live worker denylist, demo manifest/title, `Demo` header label, `e2e/demo.spec.ts`, e2e web server runs `build:pages` |
| 3 Workflow and docs | 01f95db | `pages.yml` runs `build:pages`; README, RELEASING.md, devSeed.ts doc comment |

## Verification (real results)

- `npm run check`: Biome clean, tsc clean, 120 test files / 1678 tests passed.
- `npm run build:pages` output line: `check-pages-build: ok (23 standard files, 24 demo files)`. `dist/demo/index.html` references `/training/demo/assets/`; the demo has a `devSeed-*.js` chunk, the standard dist has none.
- `E2E_PORT=4197 npm run test:e2e -- e2e/demo.spec.ts e2e/offline.spec.ts`: 3 passed.
- Full `E2E_PORT=4197 npm run test:e2e`: 30 passed (2.3 min).
- Mutation check: with `navigateFallbackDenylist` removed, the demo e2e test fails (title 'Training' instead of 'Training Demo'), so the spec does prove the T-mh4-02 mitigation. The denylist was restored before the commit.
- `__SAMPLE_SEED__` fallback (Task 1 step 7): not needed.
- Screenshots (`docs/screenshots/*.png`) intentionally NOT regenerated: the label renders only in demo builds, the standard header markup is unchanged, and `npm run screenshots` runs against the dev server (`__DEMO__` false).

## Deviations from Plan

### Auto-fixed / environment

**1. [Rule 3 - Blocking] Branch re-home before committing**
- **Found during:** Task 1 commit
- **Issue:** HEAD was `main`, which the pre-commit guard treats as protected (`git.base-branch --is-protected main` returned `true`; `git.allow_default_branch_commits` is not set in `.planning/config.json`). I did not change that config.
- **Fix:** created and switched to branch `gsd/quick-261205-mh4-demo` from `main` (9767035) and made all three task commits there. `main` itself is untouched. The orchestrator must merge or fast-forward this branch (or cherry-pick) into `main`, and its docs commit will land on whichever branch is checked out.

**2. [Rule 3 - Blocking] Playwright browser missing**
- **Found during:** Task 2 e2e run
- **Issue:** Chromium for the pinned Playwright 1.65.2 was not downloaded. Fix: ran `npm run e2e:install` as the plan allows (downloads a browser binary into `node_modules`, no package installed).

**3. Minor:** the plan's `npm run lint` flagged formatting after the `vite.config.ts` callback became a block body; ran `biome check --write` (formatting only).

Otherwise the plan was executed as written.

## Stale convention (needs the user's decision)

`.claude/CLAUDE.md`, section Conventions: "The dev seed is dev-only (`import.meta.env.DEV`); never reference it from production code paths." This is now stale: the demo build (`__DEMO__`) deliberately includes the seed, and `src/main.tsx` references it behind `import.meta.env.DEV || __DEMO__`. The standard PWA and Android builds still exclude it (enforced by `scripts/check-pages-build.mjs`). I did not edit CLAUDE.md.

## Known limitation (accepted, T-mh4-03)

When a live-app service-worker update activates, workbox's `cleanupOutdatedCaches` also deletes the demo's precache (its name contains the live scope). The demo then loads from the network until its next deploy. Documented in RELEASING.md.

## Threat Flags

None beyond the plan's threat model. T-mh4-01, -02, -04 are mitigated and tested or gated; -03 and -05 are accepted and documented.

## Known Stubs

None.

## Self-Check: PASSED

- Files: scripts/check-pages-build.mjs, e2e/demo.spec.ts present; all modified files committed.
- Commits 0969fdd, ddbe8aa, 01f95db are ancestors of HEAD on `gsd/quick-261205-mh4-demo`; `git rev-list --count 9767035..HEAD` = 3.
- Nothing pushed, tagged, deployed or published.

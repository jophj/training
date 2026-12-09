---
phase: 03-volume-to-beat-rest-timer
plan: 02
subsystem: platform
tags: [keep-awake, wake-lock, capacitor, settings, dexie, chakra, react]

requires:
  - phase: 02-improvised-workout-logging
    provides: sessions table and getActiveSession, ResumeGate mount pattern, session menu, requestBackup scheduler, backup export/import
provides:
  - settingsRepo with validated keepAwake and restSeconds reads (rest duration source for 03-03)
  - keepAwake port (native plugin by name, Screen Wake Lock fallback)
  - SessionRuntime mounted app-wide (03-07 adds rest-alert effects to it)
  - Settings Session section and session-menu Keep screen on item
affects: [03-03 rest timer, 03-07 rest alerts, 03-09 settings strings, 03-11 keep-awake plugin install]

plan_head_before: 7e48a8df0d9c6a234425cf8919707dcf38cbd387
plan_head_after: 14cdc24f3c9c758d75c71e75a604665bdac249ea

actuals:
  tokens: 70000
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Port + createX(deps) factory with fake deps in tests (keepAwake)"
    - "Settings read through validators on every read; imported JSON is untrusted"
    - "App-wide effect component (render null) mounted beside ResumeGate"

key-files:
  created:
    - src/db/settingsRepo.ts
    - src/db/settingsRepo.test.ts
    - src/platform/keepAwake.ts
    - src/platform/keepAwake.test.ts
    - src/ui/session/SessionRuntime.tsx
    - src/ui/session/SessionRuntime.test.tsx
    - src/ui/settings/SessionSettingsSection.tsx
    - src/ui/settings/SessionSettingsSection.test.tsx
  modified:
    - src/ui/App.tsx
    - src/ui/screens/Settings.tsx
    - src/ui/session/SessionHeader.tsx
    - src/ui/copy/settings.ts

key-decisions:
  - "Nothing is held until the keepAwake setting has been read (live query undefined while loading), so a user who turned it off never gets a brief lock"
  - "The web port keeps an epoch counter bumped by release, so a wake lock request still in flight when release runs is dropped when it is granted"
  - "Settings rows for the switch and the select are separate DataList roots so the unsupported helper sits directly under the switch"
  - "Menu toggle closes the menu on select (Chakra default); easy to flip with closeOnSelect={false} if preferred"

patterns-established:
  - "settingsRepo.saveSetting returns 'saved' | 'failed'; callers request the settings-change backup on 'saved'"

requirements-completed: [SESS-11, LOG-05]

coverage:
  - id: D1
    description: "Screen is kept on while a session is active, on any screen; released on finish, background, setting off"
    requirement: SESS-11
    verification:
      - kind: unit
        ref: "src/ui/session/SessionRuntime.test.tsx#acquires while a session is active / releases when the session is finished / releases when the page is hidden and acquires again / releases when the setting is turned off"
        status: pass
      - kind: unit
        ref: "src/platform/keepAwake.test.ts"
        status: pass
    human_judgment: true
    rationale: "The real Android WebView and the native plugin cannot be exercised by fakes; the plugin is installed in 03-11 and needs a device check (03-MANUAL-TESTS.md)"
  - id: D2
    description: "Settings Session section (switch default on, Rest time 19 options default 2:00) and session-menu Keep screen on item write the same settings and request the backup"
    requirement: SESS-11
    verification:
      - kind: unit
        ref: "src/ui/settings/SessionSettingsSection.test.tsx"
        status: pass
    human_judgment: true
    rationale: "Visual fit of the switch, select and menu item at 48px on a phone is a judgment call"
  - id: D3
    description: "restSeconds and keepAwake validated and clamped on every read; round-trip through export and import at formatVersion 1"
    requirement: LOG-05
    verification:
      - kind: unit
        ref: "src/db/settingsRepo.test.ts#export and import round trip / validates junk rows on every read"
        status: pass
    human_judgment: false

duration: 8min
completed: 2026-12-05
status: complete
---

# Phase 3 Plan 02: Keep screen on and Session settings Summary

**Screen stays awake during an active session through a native-plugin-by-name / Wake Lock port driven app-wide by SessionRuntime, with a validated settings store, a Settings "Session" card (keep-awake switch, 2:00-default rest time) and a session-menu "Keep screen on" checkbox.**

## Performance

- **Duration:** about 8 min
- **Started:** 2026-12-05T01:41:00Z
- **Completed:** 2026-12-05T01:49:00Z
- **Tasks:** 3
- **Files modified:** 12 (8 created, 4 modified)

## Accomplishments
- `keepAwake` port: native `KeepAwake` plugin reached only through `registerPlugin('KeepAwake')` gated by `Capacitor.isPluginAvailable('KeepAwake')` (no npm import), falling through to `navigator.wakeLock` when absent or rejecting; every failure swallowed with the error name logged once; one sentinel at a time; late grants after release are dropped.
- `SessionRuntime` (mounted in `App` beside `ResumeGate`): holds while an active session exists and the setting is on, releases on finish/discard, background (`visibilitychange` and Capacitor `appStateChange`), setting off and unmount; re-acquires on return.
- `settingsRepo`: `readKeepAwake` / `readRestSeconds` (round to 15 s, clamp 30..300, default 120), `loadSessionSettings`, `saveSetting`, `REST_SECONDS_OPTIONS` (19 values). No Dexie version block, formatVersion stays 1.
- Settings "Session" card first (above About) and the session menu's `Menu.CheckboxItem` above a separator and Discard; both write the same setting and call `requestBackup('settings-change')`.

## Task Commits

1. **Task 1: tracer, an active session keeps the screen on** - `ced5195` (feat)
2. **Task 2: port and settings tests** - `7247b02` (test)
3. **Task 3: Session section and menu item** - RED `ea6f775` (test), GREEN `14cdc24` (feat)

**Plan metadata:** committed with this SUMMARY (docs).

## TDD Gate Compliance

- **Task 3 (RED/GREEN):** RED `ea6f775` ran 10 tests, all failing on the planned assertions (`Unable to find role="checkbox"/"combobox"/"menuitemcheckbox"`, missing helper text). The section was a render-nothing stub plus the copy keys so the failures are assertion failures, not import errors. Evidence was assessed by running the target file and reading the failures (the evidence classifier `gsd_run check tdd-red-evidence` was not run; the vitest default reporter was used, not a TAP report). GREEN `14cdc24` passes all 10.
- **Task 2 (tdd="true"):** no genuine RED. The plan's order puts the implementation in the Task 1 tracer, so the Task 2 tests were written against already-working code and passed on first run (37 tests). As a substitute check, the in-flight-release test was mutation-checked: disabling the epoch guard made exactly that test fail, then the guard was restored. This is a plan-ordering gap, not a missed step.
- The visibility and setting-off `SessionRuntime` rows were removed from the Task 1 commit and added in Task 2 as the plan describes.

## Files Created/Modified
- `src/db/settingsRepo.ts` - validated session settings read/write
- `src/platform/keepAwake.ts` - keep-awake port, `createKeepAwake(deps)`, `keepAwake` instance
- `src/ui/session/SessionRuntime.tsx` - app-wide session effects (keep-awake today)
- `src/ui/settings/SessionSettingsSection.tsx` - Settings Session card
- `src/ui/App.tsx`, `src/ui/screens/Settings.tsx`, `src/ui/session/SessionHeader.tsx`, `src/ui/copy/settings.ts` - mounts, menu item, `settingsCopy.session`
- `src/db/settingsRepo.test.ts`, `src/platform/keepAwake.test.ts`, `src/ui/session/SessionRuntime.test.tsx`, `src/ui/settings/SessionSettingsSection.test.tsx` - 10 + 21 + 6 + 10 tests

## Decisions Made
See `key-decisions` above. The plan was followed as specified; the loading-state and epoch-guard choices are hardening beyond the plan text.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Drop a wake lock granted after release**
- **Found during:** Task 1 (port design)
- **Issue:** `navigator.wakeLock.request` is async; if the session ended (release) while a request was in flight, the lock would be granted afterwards and held with no session.
- **Fix:** epoch counter bumped by `release`; a stale grant is released immediately. Covered by a test that fails without the guard.
- **Files modified:** src/platform/keepAwake.ts, src/platform/keepAwake.test.ts
- **Committed in:** ced5195, 7247b02

**2. [Rule 2 - Missing critical] Do not hold while the setting is still loading**
- **Found during:** Task 1 (SessionRuntime)
- **Issue:** defaulting the loading state to "on" would take a lock for a user who turned the setting off.
- **Fix:** `hold` requires the live settings query to have resolved with `keepAwake === true`. Covered by a test with the stored setting off.
- **Files modified:** src/ui/session/SessionRuntime.tsx
- **Committed in:** ced5195

---

**Total deviations:** 2 auto-fixed (both Rule 2). **Impact:** small hardening, no scope creep; no files outside the plan's `files_modified`.

## Issues Encountered
- Task 2 and Task 3 TDD notes above (no genuine RED for Task 2).
- Biome import ordering and a typed-mock TS error in the first draft of `keepAwake.test.ts` were fixed before the commits.

## Known Stubs
None. (A render-nothing `SessionSettingsSection` stub existed only in the RED commit `ea6f775` and was replaced in `14cdc24`.)

## Threat Flags
None. The plan's T-03-03 (imported settings validated on every read) and T-03-04 (plugin/wake-lock rejections caught, name logged once) are mitigated and tested.

## Verification
- `npm run check`: biome, tsc, vitest, 53 files, 612 passed, 1 skipped (pre-existing)
- `npm run build`: passes (copy check plus vite build)
- Playwright on port 4175 (`E2E_PORT=4175 npm run test:e2e`): 6 passed (export-import, offline, session, wheel-flick). The plan adds no e2e spec; these cover the touched Settings, session menu and App mount. The Playwright server stopped with the run; pid 42417 was not touched.
- Acceptance greps: `SessionRuntime` in App.tsx = 2, `registerPlugin<KeepAwakeNative>('KeepAwake')` = 1, `isPluginAvailable('KeepAwake')` = 1, `from '@capacitor-community` in src = 0, `readRestSeconds` export = 1, `replaceAllData` in settingsRepo.test.ts = 2, `SessionSettingsSection` in Settings.tsx = 2, `Menu.CheckboxItem` = 2, `requestBackup('settings-change')` in the section = 1, `keepAwakeUnsupported` in copy = 1.

## Phone-only checks (for 03-MANUAL-TESTS.md)
- Android APK with the keep-awake plugin (installed in 03-11): screen stays on across a full session, stops being held after Finish/Discard, after backgrounding and returning (re-acquired), and when the setting is off.
- PWA in Chrome on the phone: same behaviours through the Screen Wake Lock API; Android WebView support for the Wake Lock API is unproven (RESEARCH F11), so the native plugin is the primary path there.
- Switch, rest-time select and the menu checkbox item feel right one-handed (48px rows; the Switch uses size `lg`).
- Rest time select opens the native picker on the device and lists 0:30 to 5:00.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- 03-03 can read the rest duration with `loadSessionSettings(db).restSeconds` (always valid, default 120).
- 03-07 can add rest-alert effects inside `SessionRuntime`; 03-09 adds Rest alerts strings to `settingsCopy.session`.
- 03-11 installs the keep-awake plugin; until then the web path runs everywhere.

## Self-Check: PASSED

---
*Phase: 03-volume-to-beat-rest-timer*
*Completed: 2026-12-05*

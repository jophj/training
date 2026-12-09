# Phase 3 — UI Review

**Audited:** 2026-12-09
**Baseline:** 03-UI-SPEC.md (approved 2026-12-05), with 03-CONTEXT.md. Parts of the contract were superseded by later quick tasks (see "Contract drift" below); those parts are scored as drift, not excused.
**Screenshots:** not captured. No app dev server answered on 3000, 5173 or 8080 (8080 is an unrelated JSON API returning 404; the app's own dev script uses 5180). Code-only audit. The 360px and 1440px layout findings below are arithmetic and class-level estimates and need a browser check.
**Interaction captures:** off (`workflow.ui_interaction_capture` is false).

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 3/4 | Volume and empty-state copy match the contract; the card's bodyweight line is now a non-actionable sentence ("Enter it in Settings.") |
| 2. Visuals | 3/4 | The bottom bar puts a second Display-size number (session clock, 34px) beside the rest stopwatch, breaking the "only the volume number and rest countdown use Display" anchor |
| 3. Color | 3/4 | Accent fill is on the bars and listed controls, but also on Settings Export, Choose file, Import and the update prompt, which are not in the 10% reservation list |
| 4. Typography | 3/4 | Phase 3 surfaces use only 13/16/20/34 at 400/600; the 34px Display is used twice on the same bar, against the contract |
| 5. Spacing | 2/4 | The set grid's columnGap is 8px (contract: 4px), and the KG column computes to roughly 42px at 360px (contract: 74px); several off-scale values (12px, 20px, 16px gaps) |
| 6. Experience Design | 2/4 | The rest bar has no end signal and no controls; bodyweight for a bodyweight exercise can only be set by leaving the session for Settings |

**Overall: 16/24**

---

## Contract drift (read first)

The UI-SPEC was approved before several user-directed quick tasks changed Phase 3 behaviour. The code no longer matches large parts of the contract, and the Phase 3 SUMMARY files (03-03, 03-07, 03-09) describe features that are no longer in the tree. Each removed element below is scored as a gap against the contract.

| Contract element | Current code | Changed by |
|----------------------------------------------------------|--------------------------------------------------|-----------------------------|
| Rest bar counts down from `endsAt`, with −30s / +30s / Skip / Hide and past-rest state | Count-up stopwatch with no buttons (`src/ui/session/RestBar.tsx:49-82`) | eacb6f0 (count up), 3458d8f (session clock) |
| Rest-end vibration and native alert (LOG-05, LOG-06) | No end state or signal in RestBar; `RestOffer.tsx` removed | 59e0d0e, d6m series |
| `RestOffer` one-time permission offer, `useRestAlertStatus` | Files absent | 1b60625, 59e0d0e |
| Settings `Rest time` select and `Rest alerts` row | Removed from Settings (`SessionSettingsSection.tsx` keeps keep-awake only) | 1b60625 |
| Card bodyweight line with `Update` / `Enter` button opening `BodyweightSheet` | Text only: "Bodyweight not set. Enter it in Settings." (`src/ui/copy/bodyweight.ts:16`); `BodyweightSheet.tsx` absent | 9fe1ed2 |
| Bodyweight history with per-entry delete and "Recent entries" | Single bodyweight value edited in Settings | 9fe1ed2 |
| Session menu "Keep screen on" as a checkbox item | Present (`SessionHeader.tsx:195-209`) | Kept |

Recommendation: regenerate the Phase 3 UI-SPEC from the current behaviour (`/gsd-ui-phase`) before the next audit, or restore the contract elements the user still wants. Until then, this review measures the shipped code against the surviving contract elements and records the rest as drift.

---

## Top 3 Priority Fixes

1. **Set grid KG column collapses at 360px** — the KG value is the logged data the user reads between sets. `SET_ROW_COLUMNS` (`src/ui/session/SetRow.tsx:15`) is `28px 80px minmax(0,1.3fr) minmax(44px,1fr) minmax(36px,1fr) 24px` with `columnGap="2"` (SetRow.tsx:22, 160, 195). At a 294px card content width, the fixed tracks plus 8px gaps leave about 122px. The REPS and RIR minimums take 80px, so KG gets about 42px (contract: 74px; `BW+12.5` is about 67px). Fix: restore the contract constant `28px 80px minmax(0,1fr) 36px 32px 24px` with `columnGap="1"`, or give KG a `minmax(64px,1fr)` floor and recheck at 360px.

2. **Two Display-size numbers on the bottom bar** — the session clock (`RestBar.tsx:19-27`, 34px/600) sits beside the rest stopwatch (`RestBar.tsx:66-74`, 34px/600). The contract reserves Display for the session volume and the rest countdown only, so the clock competes with the volume figure for attention. Fix: set the session clock to Label 13px or Body 16px Space Grotesk (`fontFamily="heading"`, weight 600), keeping `role="timer"`.

3. **Bodyweight cannot be set from the exercise card** — the card line (`src/ui/copy/bodyweight.ts:16`) tells the user to leave the live session for Settings, and the sheet that the contract opened in place (`BodyweightSheet`) is gone. For a bodyweight exercise this is a mid-set detour that the one-handed logging goal avoids. Fix: restore a ghost `Update` / `Enter` button on the card that opens an in-place sheet (48px, `inputMode="decimal"`), reusing the existing `saveBodyweight` command in `src/app/commands/bodyweight.ts`.

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)

Passing:
- Volume copy matches the contract: `Volume vs last {label}`, `No earlier {label} session to compare.`, `Volume could not be calculated. Reopen the session to retry.`, `Bodyweight not set. Bodyweight sets count added load only.` (`src/ui/copy/volume.ts:49-64`).
- No exclamation marks, emoji or praise found in the Phase 3 copy modules (`volume.ts`, `rest.ts`, `bodyweight.ts`, `session.ts`, `logging.ts`).
- Rest copy is limited to `Rest` and `Session` labels (`src/ui/copy/rest.ts:4-12`), which is neutral.

Findings:
- WARNING: `src/ui/copy/bodyweight.ts:16` reads "Bodyweight not set. Enter it in Settings." This is an instruction to leave the screen, not an action. The contract specified an `Enter` button with the accessible name `Enter bodyweight`.
- WARNING: The contract's rest and alert strings (`Skip rest`, `Hide rest timer`, `Rest over`, `Turn on alerts`, `Rest alerts need notification permission.`, the notification title and body) no longer exist in the shipped copy. This is drift, recorded here so the copy guard coverage is not assumed to include them.
- Not a finding: `src/ui/copy/settings.ts` carries "Weekly session target" copy. That belongs to a later phase and the CONTEXT tone rules mention "targets"; flag for the Phase 5 review.

### Pillar 2: Visuals (3/4)

Passing:
- The primary focal point on /session is the volume card's Display number with the accent `Log set N` button (`src/ui/session/SessionVolumeCard.tsx:58`, `src/ui/session/ExerciseCard.tsx:280`).
- Icon-only buttons carry names: the exercise swap (`ExerciseCard.tsx`, `sessionCopy.card.swap`), the exercise menu (`sessionCopy.card.menu`) and the session header menu (`SessionHeader.tsx`, `sessionCopy.header.menu`).
- The volume bar's visual is `aria-hidden` with the numbers as the accessible content (`src/ui/session/VolumeBar.tsx:31`).

Findings:
- WARNING: `RestBar.tsx:22` and `RestBar.tsx:69` both use 34px. The session clock is in the same bar as the rest timer, so the screen has two competing hero numbers below the volume card. Contract anchor: "Nothing else on the screen uses Display size."
- WARNING: With the rest stopwatch always visible during a session, the bar has no hierarchy cue about whether a rest is running (`RestBar.tsx:47`: the stopwatch appears only after a logged set, the session clock is always present). The rest state is shown only by the presence of a left-hand block, with no label change beyond `Rest`.

### Pillar 3: Color (3/4)

Passing:
- Accent on the Phase 3 reserved items: the expanded card border (`ExerciseCard.tsx:160`, `accent.border`), the volume bar fill (`VolumeBar.tsx:44`, `accent.solid`, no colour change by total), the focus ring (`SetRow.tsx:174`), the logged check (`SetRow.tsx:185`), the `Log` button (`LogSetSheet.tsx:421`), the card `Log set N` button (`ExerciseCard.tsx:280`), the Settings keep-awake Switch (`SessionSettingsSection.tsx:39`) and the bodyweight Save (`BodyweightSection.tsx:83`).
- No hardcoded hex or rgb values in the Phase 3 components.
- The e1RM delta is `fg` weight 600 (`ExerciseComparison.tsx:83`), not coloured by sign, as the contract required.

Findings:
- WARNING: The accent list is exceeded on the Settings screen, which the contract makes a Phase 3 surface: `BackupSection.tsx:106` (Choose file), `DataSection.tsx:105` (Export), `ImportFlow.tsx:157` (Import), and `UpdatePrompt.tsx:37` (Reload). The contract says accent is used for the items listed and nothing else. These predate Phase 3 but the reservation rule is stated for Phase 3 surfaces.
- WARNING: `SessionHeader.tsx:261` uses `tone="accent"` for the Finish confirmation. This is on the list (item 4), so it passes; noted only so a reviewer does not count it as a violation.

### Pillar 4: Typography (3/4)

Passing:
- Phase 3 components use only 13px, 16px, 20px and 34px, with weights 400 and 600 (`SessionVolumeCard.tsx`, `ExerciseComparison.tsx`, `SetRow.tsx`, `ExerciseCard.tsx`, `RestBar.tsx`).
- Space Grotesk (`fontFamily="heading"`) is used for the measured values (`SessionVolumeCard.tsx:58,98`, `ExerciseComparison.tsx:32,56,76`), Inter for words.
- Tabular numerals are global on `body` per the contract.

Findings:
- WARNING: 34px Display is used twice on one bar (`RestBar.tsx:22`, `RestBar.tsx:69`). See Visuals.
- WARNING (shared, not Phase 3 originated): 14px appears in `ConfirmDialog`, `FinishSheet`, `StaleSessionDialog` and `ExerciseSearchSheet`, and 12px and 15px appear elsewhere. The delete-bodyweight confirmation uses `ConfirmDialog`, so it inherits the 14px body. The contract allowed four sizes.
- Weight note: `fontWeight="bold"` appears twice and `"normal"` four times across the UI, outside the Phase 3 files audited. Not counted against Phase 3.

### Pillar 5: Spacing (2/4)

Passing:
- The volume slot uses `px="4" pt="4" pb="2"` (`Session.tsx:204`), and the main scroller `pb="4"` (`Session.tsx:207`), both on the contract scale.
- The rest bar uses `px="4" pt="2"` with `h="56px"` for the main row (`RestBar.tsx:56-60`), matching the contract.
- Tap targets: the Log button uses the 48px-equivalent sizing from the Phase 2 contract.

Findings:
- BLOCKER candidate (pending a 360px capture): the set grid KG column is about 42px at 360px and about 61px at 390px by CSS grid arithmetic on `SET_ROW_COLUMNS` with an 8px gap (`SetRow.tsx:15,22`). The contract requires 74px at 360px and at least 104px at 390px so that `BW+12.5` fits. If the browser confirms clipping or unreadable wrapping of KG, this becomes a BLOCKER: the logged weight is what the user needs between sets. Until measured, it is a WARNING.
- WARNING: `columnGap="2"` (8px) on the set grid and header (`SetRow.tsx:22,160,195`) against the contract's 4px. This is the cause of the KG shortfall above.
- WARNING: off-scale values in Phase 3 files: `SessionSettingsSection.tsx:34` `gap="3"` (12px), `ExerciseCard.tsx:115` `gap="3"` (12px), `BodyweightSection.tsx:85` `px="5"` (20px), `LogSetSheet.tsx:399` `columnGap="4"` (16px, in a wheel row). The declared scale is 4, 8, 16, 24, 32, 48, 64.
- Not counted: `h="14"` and `px="6"` on the Log and Save buttons (`LogSetSheet.tsx:416`, `SessionLabelSheet.tsx:182`) are 56px and 24px, which are on contract.

### Pillar 6: Experience Design (2/4)

Passing:
- Loading: the volume card renders nothing until the first live-query result (`SessionVolumeCard.tsx`); the exercise comparison does the same. No spinner, so no flash of no-baseline copy.
- Error: the volume card shows its error line (`SessionVolumeCard.tsx:31`, `role="alert"`) and the card and log sheet show inline `role="alert"` text.
- Empty: no-baseline state, no-history state for an exercise, and the bodyweight-missing line all exist.
- Destructive actions confirm: Finish (`SessionHeader.tsx:261`), Discard, and delete via `ConfirmDialog`.
- Icon-only controls carry accessible names.

Findings:
- WARNING: The rest bar has no end state. It counts up forever until the next logged set, with no vibration, no native alert and no way to hide it (`RestBar.tsx:47-82`). The contract's Hide, Skip and past-rest state are gone. Recorded as drift; for a user who rests between sets with the phone locked, rest end is no longer signalled.
- WARNING: A bodyweight exercise can only get its bodyweight by leaving the live session for Settings (`bodyweight.ts:16`). This is a detour mid-workout and the main gap in the bodyweight flow.
- WARNING: The volume card's bodyweight-missing line still says bodyweight sets count added load only, so the figure is not silent (good), but the user has no in-place way to fix it, so the line only states a problem.
- Not a finding: the session clock is a read-only display with no action, so it has no state coverage requirement.

---

## Files Audited

- `.planning/phases/03-volume-to-beat-rest-timer/03-UI-SPEC.md`, `03-CONTEXT.md`, `03-01..11-SUMMARY.md` (for claimed behaviour; several claims are no longer true, see Contract drift)
- `src/ui/session/RestBar.tsx`, `SessionVolumeCard.tsx`, `VolumeBar.tsx`, `ExerciseCard.tsx`, `ExerciseComparison.tsx`, `SetRow.tsx`, `LogSetSheet.tsx`, `SessionHeader.tsx`
- `src/ui/screens/Session.tsx`
- `src/ui/settings/SessionSettingsSection.tsx`, `BodyweightSection.tsx`, `src/ui/settings/BackupSection.tsx`, `DataSection.tsx`, `ImportFlow.tsx`
- `src/ui/components/UpdatePrompt.tsx`, `ConfirmDialog.tsx`, `icons.tsx`
- `src/ui/copy/volume.ts`, `rest.ts`, `bodyweight.ts`, `session.ts`, `logging.ts`, `settings.ts`
- `src/app/commands/bodyweight.ts`
- Git history: commits 9fe1ed2, 1b60625, eacb6f0, 59e0d0e, 3458d8f, 59949be (quick tasks that changed the Phase 3 surface)

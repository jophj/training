---
phase: "01"
audited: 2026-12-09
baseline: 01-UI-SPEC.md
overall_score: 17
max_score: 24
blockers: 0
screenshots: .planning/ui-reviews/01-20261209-190747/ (git-ignored; desktop 1440x900, mobile 390x844)
interaction_capture: false
---

# Phase 01 — UI Review

Audited by gsd-ui-auditor on 2026-12-09 against the current app (which also carries later-phase features; those surfaces were not scored). The UI-SPEC's own A2, A6 and A7 reconciliation items were never applied and are scored as open drift, not regressions. Empty-state lines (D-11) were checked in code only, because the dev seed populates every screen.

## Pillar Scores

| Pillar | Score | Key Finding |
|---|---|---|
| 1. Copywriting | 3/4 | Neutral tone; import summary prints "1 sessions" (A6 unapplied) |
| 2. Visuals | 3/4 | Shell hierarchy matches; Settings focal rule broken (accent buttons above Export) |
| 3. Color | 3/4 | Tokens centralized in `system.ts`; accent used outside the reserved list on Settings (Save, session switch) |
| 4. Typography | 2/4 | Contract is 4 sizes / 2 weights; code uses 12, 13, 14, 15, 16, 20, 34px and `bold` on two h1s (A2 pending) |
| 5. Spacing | 3/4 | Scale tokens only; bottom nav is `calc(64px + inset)` instead of 84px, leaving a 40px gap under the update prompt (`bottom: 104px`) |
| 6. Experience Design | 3/4 | Full state coverage and single-flight guards; Settings counts show `0` before the query resolves (A7 unapplied) |

**Overall: 17/24.** No blockers; all findings are warnings.

## Top 3 Priority Fixes

1. **Settings counts show a false `0` while loading** — `src/ui/screens/Settings.tsx` uses `useLiveQuery(...) ?? 0`; on an install-over-update check a `0` can read as data loss. Render `''` while `undefined`, like About and Storage (A7).
2. **Typography drift from the four-size scale** — `SectionCard.tsx` heading 15px → 14px, `BottomNav.tsx` labels 12px → 13px, `ScreenHeader.tsx` / `Settings.tsx` h1 `bold` → `semibold` (A2). Decide whether 20px (about 28 uses) joins the scale.
3. **Settings focal point and accent list** — `BodyweightSection.tsx:83` (Save) and `SessionSettingsSection.tsx:39` (session switch) are accent and sit above Export. Use a non-accent variant or amend the contract.

## Further Recommendations

- Pluralise `dataCopy.import.fileSummary` and `done` in `src/ui/copy/data.ts` (A6).
- Bottom nav height: restore 84px or record the change (ties to PLAT-03); the update prompt offset assumes 84px.
- Settings card order now has Session, Bodyweight and Stats above About (later phases); record in the contract.
- Train "No sessions yet." and Workouts empty copy were superseded by later phases, not drift.
- Out of Phase 1 scope: the Stats weekly volume delta renders "-37%vs 12w avg" with no space; `Wheel.tsx:324` uses `#000` in a gradient mask.

## Detailed Findings

**Copywriting (3/4).** `shell.ts`, `data.ts`, `backup.ts` match the contract strings; `rules.ts` banned-term and exclamation checks cover them. Defect: pluralisation (A6).

**Visuals (3/4).** 34px h1 focal points on Train, Workouts, Stats; Settings back control 48x48 with `aria-label`; Train gear link labelled. Settings focal point broken by Save and the session switch.

**Color (3/4).** Dark-only tokens in `system.ts`. Accent on Export, Replace, Reload, Retry, Choose and the active tab is in the reserved list; Save and the session switch are not. No contrast failure.

**Typography (2/4).** fontSize occurrences in `src/ui`: 13px (150), 16px (108), 20px (28), 14px (16), 34px (10), 15px (1), 12px (1). Weights: semibold (111), 600 (5), bold (2), normal (4), 400 (1).

**Spacing (3/4).** Scale tokens throughout (`px="5"`, `gap="3"`, `minH="12"` for 48px targets); no arbitrary values. Bottom nav deviates from 84px.

**Experience Design (3/4).** Boot gate (blocked/error with Retry), export (busy, status, cancel), import (rejected, confirm with snapshot note, outcome, active-session guard), backup (Off/Choose, Change, failure caption, `ready` gating), update prompt (`role="status"`, Later), Stats error branch; `disabled` + `aria-busy` on destructive and long actions. Defect: Settings counts (A7).

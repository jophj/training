# Roadmap: Training

## Milestones

- ✅ **v1.0 MVP** — Phases 1-6 (shipped 2026-12-09). Archive: `.planning/milestones/v1.0-ROADMAP.md`

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1-6) — SHIPPED 2026-12-09</summary>

- [x] Phase 1: Installable Shell & Data Safety (15/15 plans) — completed 2026-12-09
- [x] Phase 2: Improvised Workout Logging (12/12 plans) — completed 2026-12-09
- [x] Phase 3: Volume to Beat & Rest Timer — completed 2026-12-09
- [x] Phase 4: Saved Workouts & History (11/11 plans) — completed 2026-12-09
- [x] Phase 5: Stats & Attendance (10/10 plans) — completed 2026-12-09
- [x] Phase 6: Workout Recap (9/9 plans) — completed 2026-12-09

Full phase details: `.planning/milestones/v1.0-ROADMAP.md`

</details>

## Backlog

Ideas we may build eventually. Not scheduled, not numbered, and not part of the current milestone.

- **Set prescriptions in saved workouts** (parked 2026-12-07): a saved workout prescribes, per exercise, the number of sets and reps per set, plus a load per set: either a static weight (e.g. Squat 3x10 @ 100 kg) or a percentage of the exercise's 1RM (e.g. 70% / 80% / 90%). The 1RM comes from the tracked e1RM, or from a manually entered value when there is no history. Starting from such a workout prefills the wheels with the prescribed reps and resolved weight. Open questions when picked up: which e1RM counts as the 1RM, where a manual 1RM lives, rounding of %-based weights, editor UX, prefill precedence, Finish-update and workouts-file (v2) support. Note: PROJECT.md lists programmed target sets as out of scope for v1, so this needs that decision revisited.

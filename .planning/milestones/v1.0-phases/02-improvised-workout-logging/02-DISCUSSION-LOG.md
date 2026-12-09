# Phase 2: Improvised Workout Logging - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-04
**Phase:** 02-improvised-workout-logging
**Areas discussed:** Logging a set

Areas offered but not selected: Start flow & labels, Exercise search & custom, Session lifecycle & back.

---

## Logging a set

### Where do the kg / reps / RIR wheels live?

| Option | Description | Selected |
|--------|-------------|----------|
| Bottom sheet | Tap "Log set N" on the card; a sheet with the three wheels, set type and Log opens, as in the prototype | ✓ |
| Inline in the card | The active card always shows the wheels and Log | |
| Full-screen page | A separate page per set | |

**User's choice:** Bottom sheet

### How is the set type (normal / warm-up / drop) picked?

| Option | Description | Selected |
|--------|-------------|----------|
| Segmented control, sticky | Three segments; the next set of the same exercise keeps the last type; new exercise starts at Normal | ✓ |
| Segmented control, resets | Always resets to Normal | |
| Prefill from last time | Type follows the same set number last time | |

**User's choice:** Segmented control, sticky

### Wheel defaults for a never-done exercise with no previous set

| Option | Description | Selected |
|--------|-------------|----------|
| By equipment | Barbell 20, dumbbell/kettlebell 10, cable/machine 20, bodyweight 0 added; reps 8, RIR 2 | ✓ |
| One fixed default | 20 kg × 8 · RIR 2 for everything | |
| You decide | Claude picks during planning | |

**User's choice:** By equipment

### Exercise card layout on the live screen (Phase 2)

| Option | Description | Selected |
|--------|-------------|----------|
| Accordion | One expanded card with sets and "Log set N"; others collapsed to name + set count | ✓ |
| All expanded | Every card shows its sets and Log | |
| List + detail | Compact list; tap opens a per-exercise screen | |

**User's choice:** Accordion

---

## Claude's Discretion

- Start flow and label suggestions, session row created on first exercise pick
- Dataset subset, name normalisation and alias file, autocomplete layout and caps, custom exercise form
- Finish confirmation, empty-session discard, Discard action, stale-session guard (~6 h), back-button behaviour at the live root
- Post-Log behaviour, wheel ranges, haptics, accessibility, dumbbell weight convention (to be stated in the plan)

## Deferred Ideas

None.

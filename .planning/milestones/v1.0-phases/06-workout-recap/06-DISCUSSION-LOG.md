# Phase 6: Workout Recap - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-09
**Phase:** 6-Workout Recap
**Areas discussed:** Recap contents, Comparison baseline, History detail vs editing, After Finish flow

---

## Recap contents

| Option | Description | Selected |
|--------|-------------|----------|
| Stats + vs last | Three figures plus a comparison line against the last same-label session | |
| Stats + vs last + RIR & muscles | The above plus average RIR and hard sets per muscle group | ✓ |
| Stats only | The existing three figures only | |

| Option | Description | Selected |
|--------|-------------|----------|
| Sets + deltas | Sets plus volume and top-set e1RM with changes against last time | ✓ |
| Deltas only | One compact line per exercise | |
| Sets only | As today's History cards | |

| Option | Description | Selected |
|--------|-------------|----------|
| Neutral tag | Muted "Best e1RM" / "Heaviest set" tag, no PR or colour | ✓ |
| No bests | Deltas only | |
| Count in header | "2 exercise bests" in the header | |

| Option | Description | Selected |
|--------|-------------|----------|
| Compact list | Trained groups as text | |
| Bars like Stats | Stats muscle-card bars, trained groups only | ✓ |
| With vs last | List plus change against the last same-label session | |

---

## Comparison baseline

| Option | Description | Selected |
|--------|-------------|----------|
| As of that session | Previous same-label session before it; exercise baseline before it | ✓ |
| Latest session | Always the most recent | |

| Option | Description | Selected |
|--------|-------------|----------|
| Up to that session | Records as of when they were logged | ✓ |
| All-time only | Only the current all-time best is tagged | |

| Option | Description | Selected |
|--------|-------------|----------|
| Neutral line | "First {label} session" / "First time", no tags on first-ever exercise | ✓ |
| Dash only | '—' deltas only | |

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, any label | Exercise baseline under any label, as Phase 3's lastTimeFor | ✓ |
| Same label only | Exercise deltas only within the label | |

---

## History detail vs editing

| Option | Description | Selected |
|--------|-------------|----------|
| Recap default + Edit | Read-only recap; "Edit session" switches to the Phase 4 editor | ✓ |
| Recap merged into cards | One screen mixing recap and editable cards | |
| Separate routes | #/history/:id and #/history/:id/edit | |

| Option | Description | Selected |
|--------|-------------|----------|
| Keep in recap menu | Edit, Rename, Save as workout, Delete in the recap menu; rows open Exercise history | ✓ |
| All inside edit mode | Recap has only Edit | |

---

## After Finish flow

| Option | Description | Selected |
|--------|-------------|----------|
| #/history/:id | Finish replaces /session with the History detail | ✓ |
| Own #/recap/:id route | Dedicated route rendering the same component | |

| Option | Description | Selected |
|--------|-------------|----------|
| Done button + Back | Bottom Done, back arrow and Android Back go to Train | ✓ |
| Back only | No extra button | |

| Option | Description | Selected |
|--------|-------------|----------|
| Back arrow only | Done only in the just-finished case | ✓ |
| Same in both | Done everywhere | |

| Option | Description | Selected |
|--------|-------------|----------|
| No recap | Discard goes straight to Train as today | ✓ |
| Short notice | One-line notice on Train | |

---

## Claude's Discretion

- How the just-finished variant is marked (query parameter or navigation state)
- Edit mode as component state; Back in edit mode returns to the recap
- Exercise order, zero-set cards hidden in the recap, warm-up display
- Comparison line wording, the baseline average RIR, an optional session-volume record tag
- Loader and domain-module layout, copy file, test plan

## Deferred Ideas

None.

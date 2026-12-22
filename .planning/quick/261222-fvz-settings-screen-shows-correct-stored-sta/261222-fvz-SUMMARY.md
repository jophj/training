---
quick_id: 261222-fvz
status: complete
commit: 888bac7
---

# Settings screen shows correct stored state on first paint

- One live store (`src/ui/settings/settingsData.ts`), kept subscribed by `App`, holds every value the Settings screen shows. The sections render only from loaded values.
- A cold open of `#/settings` shows the header until the first read answers, never a default.
- Storage usage is measured on data changes and when leaving Settings, so it does not change just after opening.
- The bodyweight field keeps the saved text until the stored value arrives.
- Verified: frame-by-frame recording in Chrome on the production demo build (switch stored on and off, CPU at 1x and 6x slowdown), lint, typecheck, 1938 unit tests, 38 e2e tests.
- Not changed: the Android-only Backup card, which waits for its folder permission check.
- Planned and executed inline, without planner or executor subagents.

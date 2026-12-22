---
quick_id: 261222-ib6
status: complete
commit: 35e8bb1
---

# Preload screen data so each screen renders complete at once

- `src/ui/data/liveData.ts`: a small cache of live reads. Shown answers stay live; a preloaded answer nobody shows is dropped synchronously with the write that changed it.
- `src/ui/data/queries.ts`: the reads behind each screen, shared by the screen and the preloader.
- `src/ui/data/ScreenPreloader.tsx`: the current screen first, then Train, Workouts, History, Settings and Stats when idle; past sessions and exercise pages on pointer down.
- Train and Workouts appear in one go. Settings moved from its own store onto the cache.
- Logging a set drops only the active session and Settings reads, checked with the seeded data.
- Verified: lint, typecheck, 1969 unit tests, 39 e2e tests, per-screen timing before and after in Chrome.
- Not changed: the live session screen, the workout editor and the exercise search.
- Planned and executed inline, without planner or executor subagents.

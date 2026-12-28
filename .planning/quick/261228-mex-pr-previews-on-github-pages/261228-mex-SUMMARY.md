---
phase: quick-261228-mex
plan: 01
status: complete
completed: 2026-12-28
---

# PR previews on GitHub Pages

Every ready, same-repository PR is published with sample data at `/training/pr-<n>/` on each commit.

- `pr-preview.yml` dispatches `pages.yml` on main; `pages.yml` builds and deploys the live app, the demo
  and all previews together, then sets a `QA preview` status with the link on each PR commit.
- `pr-preview.yml` also puts the preview link at the top of each PR description, and restores it after edits.
- `npm run build:pr` builds a preview with its own path, database (`training-pr-<n>`), service worker
  and name. The header shows the PR number and commit.
- Sample sessions move forward by whole weeks on later starts, so old databases stay current. Tester
  data and edits are kept. Databases seeded before this change have no marker and are not moved.

## Verification

- biome, tsc, 1981 unit tests, actionlint: pass. Two live builds are byte-identical, so redeploying for
  a PR does not cause an update prompt in the live app.
- e2e: 40 of 41 pass with 4 parallel workers. `demo.spec.ts` fails intermittently in parallel, on main
  too (4 of 8 runs); with the configured single worker it passed 3 of 3.
- pull_request_target runs only from main, so the full flow can first be seen after merging.

## Deviations

Planned and executed inline, without the gsd-planner and gsd-executor subagents.

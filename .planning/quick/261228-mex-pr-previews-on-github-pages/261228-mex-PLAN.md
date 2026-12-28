---
phase: quick-261228-mex
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - .github/workflows/pages.yml
  - .github/workflows/pr-preview.yml
  - vite.config.ts
  - package.json
  - playwright.config.ts
  - src/vite-env.d.ts
  - src/db/schema.ts
  - src/db/devSeed.ts
  - src/db/devSeed.test.ts
  - src/pwa/manifest.ts
  - src/ui/copy/shell.ts
  - src/ui/components/ScreenHeader.tsx
  - e2e/pr-preview.spec.ts
  - README.md
  - RELEASING.md
  - .claude/CLAUDE.md
autonomous: true
must_haves:
  truths:
    - "Every open, non-draft, same-repository PR is served at /training/pr-<n>/, rebuilt on each commit, and disappears once closed or converted to draft."
    - "A PR build can never replace, or stop the deploy of, the live app or the demo."
    - "Each PR uses its own IndexedDB database, training-pr-<n>."
    - "Sample workouts stay current: reopening an old sample database moves its samples up to today and leaves the tester's own data unchanged."
    - "The live app's service worker does not answer for /training/pr-<n>/."
---

<objective>
QA preview deployments for ready PRs on GitHub Pages, with separate and always-current sample data.
</objective>

<decisions>
- Pages replaces the whole site on each deploy, and the github-pages environment only accepts main.
  So pages.yml stays the only deployer, runs on main, and always builds main plus every ready PR.
  Nothing is stored between runs, so closed PRs need no cleanup.
- pr-preview.yml (pull_request_target) only dispatches pages.yml and sets a pending status. It never
  checks out PR code. Filtering events there keeps irrelevant events out of the `pages` concurrency
  group, where they could replace a queued deploy.
- Fork PRs are excluded: a preview shares the origin, and so the browser storage, of the live app.
- The PR head commit is built, not the merge result. Branches without build:pr need main merged in.
- Results are reported as a "QA preview" commit status that links to the preview.
- Samples are shifted by whole weeks rather than reseeded, so tester changes survive.
</decisions>

<tasks>
<task type="auto">
  <name>Task 1: Keep sample data current</name>
  <files>src/db/devSeed.ts, src/db/devSeed.test.ts, src/db/schema.ts</files>
  <action>Record the seeded session ids in meta; on later boots move those sessions forward.</action>
  <verify><automated>npx vitest run src/db/devSeed.test.ts</automated></verify>
  <done>An old sample database looks as recent as a fresh one; tester rows are unchanged.</done>
</task>
<task type="auto">
  <name>Task 2: PR build mode</name>
  <files>vite.config.ts, package.json, playwright.config.ts, src/vite-env.d.ts, src/db/schema.ts, src/pwa/manifest.ts, src/ui/copy/shell.ts, src/ui/components/ScreenHeader.tsx, e2e/pr-preview.spec.ts</files>
  <action>Add `vite build --mode pr` (PR_NUMBER, PR_COMMIT) with its own path, database, title and header label.</action>
  <verify><automated>npm run test:e2e -- e2e/pr-preview.spec.ts e2e/demo.spec.ts</automated></verify>
  <done>Live app, demo and preview stay apart on one origin.</done>
</task>
<task type="auto">
  <name>Task 3: Workflows and docs</name>
  <files>.github/workflows/pages.yml, .github/workflows/pr-preview.yml, README.md, RELEASING.md, .claude/CLAUDE.md</files>
  <action>Build, assemble, deploy and report as in the decisions; document it.</action>
  <verify><automated>npm run check</automated></verify>
  <done>Workflows lint clean and a non-main dispatch assembles the site without deploying.</done>
</task>
</tasks>

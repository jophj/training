# Training

A personal weight-training log for use mid-workout in the gym. It shows what you did last time
and the volume to beat, logs sets with one-handed rotating wheels (kg / reps / reps in reserve),
and has a technical stats section. Local-first: all data stays on the device, with export and
import. One web codebase, shipped as an installable PWA and wrapped as an Android app.

Live app: https://jophj.github.io/training/

Demo: https://jophj.github.io/training/demo/ is the same app with sample data. It keeps its data
in its own browser database, separate from the live app.

<p>
  <img src="docs/screenshots/train.png" alt="Train tab with saved workouts and the last session" width="260">
  <img src="docs/screenshots/workouts.png" alt="Workouts tab with saved workouts and history" width="260">
  <img src="docs/screenshots/stats.png" alt="Stats tab with weekly volume and estimated 1RM" width="260">
</p>

## Workout files and the AI skill

Saved workouts can be shared as a small JSON file. This is separate from the full data backup in
Settings, which it never touches.

- Export: on the Workouts tab, Saved view, Export workouts saves every saved workout. In the editor
  of one saved workout, the menu item Export workout saves only that workout. On Android the file
  goes to the share sheet, on the web it downloads.
- Import: Import workouts adds one saved workout per entry in the file. It only adds: existing
  workouts, sessions and exercises are never changed or deleted. Exercise names are matched exactly
  (ignoring case and spacing) or by a bundled alias. Any other name becomes a custom exercise, and
  the status line lists the new exercises. An import is all-or-nothing: a rejected file adds
  nothing, and the status line says why.
- File keys: the top level has `format` (`training-workouts`), `version` (`1`) and `workouts`. Each
  workout has `name`, optional `label` and `exercises`; each exercise has `name`, `muscle` and
  optional `equipment`.

To have an AI assistant write the file, for example to copy a plan from another app, use the AI
skill:

1. On the Workouts tab, tap Download AI skill. It saves `SKILL.md`.
2. In Claude Code, save it as `~/.claude/skills/training-workouts/SKILL.md`. For other agents that
   support Agent Skills, put it in their skills folder under `training-workouts/`. In chat apps
   (Claude, ChatGPT), attach `SKILL.md` to the chat or add it to a project's instructions.
3. Ask for the workout, then import the JSON file it writes with Import workouts.

## Development

Node 24 or newer.

```sh
npm install
npm run dev        # http://127.0.0.1:5180/training/
npm run check      # biome, tsc and the unit tests
npm run test:e2e   # Playwright against a production build (run npm run e2e:install once)
```

### Seed data

The dev server, the demo and the PR previews seed sample data into an empty database on first load: eight
weeks of a push / pull / legs split, three saved workouts and a bodyweight setting
(`src/db/devSeed.ts`). The standard production and Android builds never contain it, and
`npm run build:pages` checks that. Each demo release and each PR preview has its own database.

The sample workouts are always recent: they are dated relative to the day you first open the app, and
each later start moves them forward by the weeks that have passed. Workouts you log yourself, and
your changes to the samples, are kept. Add `?noseed` to skip this.

### Screenshots

The screenshots above are generated from the seed data on the dev server and must stay current. After any visible UI
change, regenerate them and commit the result:

```sh
npm run screenshots   # writes docs/screenshots/*.png
```

The shots are defined in `screenshots/readme.spec.ts`.

## Build and deploy

- `npm run build` builds the PWA for the `/training/` base path (GitHub Pages project site, hash routing).
- `npm run build:demo` builds the demo into `dist/demo` for the `/training/demo/` base path.
- `npm run build:pages` runs both builds and then checks that the standard build has no sample
  seed and the demo build has it. The Pages workflow runs this.
- Pushing to `main` deploys both through `.github/workflows/pages.yml`.
- `npm run build:android` builds the bundle served inside the Capacitor Android app.

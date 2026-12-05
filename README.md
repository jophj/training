# Training

A personal weight-training log for use mid-workout in the gym. It shows what you did last time
and the volume to beat, logs sets with one-handed rotating wheels (kg / reps / reps in reserve),
and has a technical stats section. Local-first: all data stays on the device, with export and
import. One web codebase, shipped as an installable PWA and wrapped as an Android app.

Live app: https://jophj.github.io/training/

<p>
  <img src="docs/screenshots/train.png" alt="Train tab with saved workouts and the last session" width="260">
  <img src="docs/screenshots/workouts.png" alt="Workouts tab with saved workouts and history" width="260">
  <img src="docs/screenshots/stats.png" alt="Stats tab with weekly volume and estimated 1RM" width="260">
</p>

## Development

Node 24 or newer.

```sh
npm install
npm run dev        # http://127.0.0.1:5180/training/
npm run check      # biome, tsc and the unit tests
npm run test:e2e   # Playwright against a production build (run npm run e2e:install once)
```

### Seed data

The dev server seeds sample data into an empty database on first load: eight weeks of a
push / pull / legs split, three saved workouts and a bodyweight series (`src/db/devSeed.ts`). It is
dev-only: production and Android builds never contain it, and it never writes into a database that
already has sessions, workouts or bodyweights. Add `?noseed` to the URL to skip it. To start over,
clear the site data for `127.0.0.1:5180` in the browser.

### Screenshots

The screenshots above are generated from the seed data and must stay current. After any visible UI
change, regenerate them and commit the result:

```sh
npm run screenshots   # writes docs/screenshots/*.png
```

The shots are defined in `screenshots/readme.spec.ts`.

## Build and deploy

- `npm run build` builds the PWA for the `/training/` base path (GitHub Pages project site, hash routing).
- Pushing to `main` deploys it to GitHub Pages through `.github/workflows/deploy.yml`.
- `npm run build:android` builds the bundle served inside the Capacitor Android app.

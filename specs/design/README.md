# Design reference (decoded from specs/app.html)

`specs/app.html` is a 1.1 MB bundler wrapper (a JSON manifest of base64 gzip pages). The five prototype screens are decoded here as small plain HTML files so screen plans can read them directly. Do not edit them by hand; regenerate with:

```
node scripts/extract-design.mjs
```

The script decodes the pages in prototype order, removes the `@font-face` rules and remote `<script src>` tags (the prototype loads fonts from a CDN; the app bundles `@fontsource-variable/inter` and `space-grotesk` instead), and fails unless it writes exactly the five files below. Output is deterministic: rerunning on an unchanged `specs/app.html` produces no diff.

## Screens

| File | `<title>` | h1 |
|------|-----------|----|
| `start-a-workout.html` | Start a workout | Train |
| `live-workout.html` | Live workout | Push |
| `log-a-set.html` | Log a set | Bench press · Set 3 |
| `swap-exercise.html` | Swap exercise | Swap exercise |
| `stats.html` | Stats | Stats |

## Not in the prototype

The prototype has no Workouts screen and no Settings screen. Both reuse the Train header pattern and the card and button tokens below (D-10, D-11). Settings opens from a gear icon in the Train header (D-10); the bottom nav stays Train / Workouts / Stats.

Sample data in the screens (Push/Pull/Legs, kg figures, dates) is design illustration only and never enters the app. Train, Workouts and Stats ship with a neutral empty state and no mock data (D-11).

## Design tokens

| Token | Value |
|-------|-------|
| bg | `#0E0F11` |
| surface | `#17191C` |
| border / hairline | `#2A2D32` |
| text | `#F2F3F5` |
| text-muted | `#9BA1A9` |
| accent (lime) | `#C6F432`, hover `#E3FF8A` |
| accent-ink | `#0E0F11` |
| secondary button bg | `#2A2D32` |
| radius card / input | 16px; pill button 24px |
| fonts | headings/numbers `'Space Grotesk'` 600-700; body `Inter` 400/500/600; numbers `font-variant-numeric: tabular-nums` |
| frame | 390x844 reference, `padding: 56px 20px 20px`, vertical `gap: 24px` |

# Phase 1: Installable Shell & Data Safety - Pattern Map

**Mapped:** 2026-12-04
**Files analyzed:** 34 (all new; repo is greenfield)
**Analogs found:** 6 real analogs (all UI/design) / 34. There is no application code to copy from.

## Ground truth about the repo

- No `src/`, `package.json`, `android/`, or tests exist. Only `.planning/`, `.claude/` and `.codex/` (GSD tooling, ignored) and `specs/app.html`.
- The only copyable code is the design prototype `specs/app.html`. It is a 1.1 MB bundler wrapper: the screens are gzip+base64 entries in `<script type="__bundler/manifest">` (line 220), and the Start screen markup is in a nested template. Do NOT grep it directly (line 220 is about 1 MB and hangs `grep`). The extracted Start-screen source is quoted below with line-less inline excerpts, because the template is generated.
- Tracked-source gate: `specs/` is currently **untracked** in git (not gitignored). Planner should have a task to `git add specs/app.html` (or a trimmed token/markup extract) so the analog is a tracked file before executors rely on it.
- Everything else comes from RESEARCH.md code shapes (Patterns 1-9) and `.planning/research/ARCHITECTURE.md`. Those are the "analogs" for non-UI files. Prefer them verbatim.

## File Classification

| New File | Role | Data Flow | Closest Analog | Match |
|----------|------|-----------|----------------|-------|
| `package.json`, `tsconfig.json`, `biome.json`, `vite.config.ts`, `.gitignore` | config | n/a | RESEARCH Pattern 1/6 + Installation block | spec-only |
| `capacitor.config.ts` | config | n/a | RESEARCH Pattern 5 | spec-only (verbatim) |
| `src/main.tsx`, `src/db/boot.ts` | boot | request-response | RESEARCH Pattern 7 | spec-only |
| `src/db/schema.ts` (Dexie v1) | model | CRUD | RESEARCH Pattern 9 | spec-only |
| `src/domain/time.ts` | utility | transform | none | none |
| `src/domain/backup/{types,schema,migrations,serialize,prune}.ts` | utility (pure) | transform | RESEARCH Pattern 2 | spec-only |
| `src/app/commands/importBackup.ts` | service | CRUD (one rw tx) | RESEARCH Pattern 2 | spec-only |
| `src/app/backup/scheduler.ts` | service | event-driven | RESEARCH Pattern 3 "Scheduler" | spec-only |
| `src/platform/{ports,web,capacitor,index}.ts` | provider (ports/adapters) | file-I/O | RESEARCH Pattern 3 `BackupFolderPort` | spec-only |
| `android/.../BackupFolderPlugin.java`, `MainActivity.java`, `app/build.gradle` | native plugin / config | file-I/O | RESEARCH Pattern 3, Pattern 4 | spec-only |
| `scripts/build-android.sh`, `release/CERT_SHA256.txt` | script / config | batch | RESEARCH Pattern 4 | spec-only |
| `src/ui/theme/tokens.css` (+ global CSS) | config (design tokens) | n/a | `specs/app.html` Start screen inline styles | exact (values) |
| `src/ui/components/BottomNav.tsx` | component | request-response | `specs/app.html` `<nav>` | exact |
| `src/ui/components/ScreenHeader.tsx` | component | request-response | `specs/app.html` date eyebrow + `h1` | exact |
| `.card` / `.row` / `.btn-primary` / `.btn-secondary` / `.muted` / `.icon-button` global primitives in `src/ui/theme/global.css` (no separate Card component) | config (shared styles) | n/a | `specs/app.html` list-card divs and buttons | role-match |
| `src/ui/screens/{Train,Workouts,Stats}.tsx` | component | request-response | `specs/app.html` Start screen (Train); Stats/Workouts pages in manifest | role-match |
| `src/ui/screens/Settings.tsx` | component | CRUD (live queries) | `specs/app.html` card/row styles + RESEARCH Pattern 1 step 2 | partial |
| `src/ui/copy/<area>.ts` (one catalog module per area: `shell.ts`, `settings.ts`, `data.ts`, `backup.ts`; rule set in `rules.ts`) | utility (string catalog) | transform | RESEARCH Pattern 8 | spec-only |
| `src/ui/components/UpdatePrompt.tsx` | component | event-driven | RESEARCH Pattern 6 `useRegisterSW` | spec-only |
| Tests: `capacitor.config.test.ts`, `copy.test.ts`, backup/migration/import-rollback tests, `fixtures/export-v1-*.json` | test | n/a | RESEARCH Pattern 5, 8, Pitfall 4 | spec-only |

## Pattern Assignments

### Design tokens (`src/ui/theme/tokens.css`) and screens

**Analog:** `specs/app.html` Start screen (decoded). Values below are verbatim from the prototype; convert inline styles to CSS custom properties, shared global primitives in `src/ui/theme/global.css` (card, row, buttons, muted text, icon button) and a CSS Module only where a component has layout of its own, such as the shell (CLAUDE.md: plain CSS, no Tailwind or component libs).

Tokens observed:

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

The same `#0E0F11` matches `capacitor.config.ts android.backgroundColor` and PWA `theme_color` (RESEARCH Patterns 5, 6).

Note: the prototype loads fonts from `fonts.gstatic.com`. Do not copy those `@font-face` rules. Use `@fontsource-variable/inter` and `space-grotesk` latin woff2 files per RESEARCH Pattern 6.

**Header pattern** (Train screen):
```html
<div style="display:flex;flex-direction:column;gap:4px">
  <div style="font-size:13px;color:#9BA1A9;text-transform:uppercase;letter-spacing:.08em">Thursday 3 Dec</div>
  <h1 style="margin:0;font-family:'Space Grotesk',sans-serif;font-size:34px;font-weight:700;letter-spacing:-.02em">Train</h1>
</div>
```
Apply to all three tabs. Settings gear icon (D-10) goes in the Train header row, right-aligned, with a touch target of at least 48px (prototype pill buttons are `height:48px`). The gear is not in the prototype; draw it with the same 24px stroke icon style below.

**Bottom nav pattern** (exact, three tabs: Train / Workouts / Stats):
```html
<nav style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));height:84px;padding-bottom:20px;box-sizing:border-box;border-top:1px solid #2A2D32;background:#0E0F11">
  <a style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#C6F432;font-size:12px;font-weight:600;text-decoration:none">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/></svg>Train</a>
  <!-- Workouts icon: <path d="M5 6h14M5 12h14M5 18h9"/> -->
  <!-- Stats icon:    <path d="M5 20V11M12 20V5M19 20v-7"/> -->
  <!-- inactive color: #9BA1A9 -->
</nav>
```
Implement with wouter `Link` and `useHashLocation` (active = accent color). Add Android safe-area handling later (Capacitor 9 `insetsHandling: 'native'`, see STACK.md).

**Card/surface pattern:** `padding:16px;background:#17191C;border-radius:16px`; outlined variant `border:1px solid #2A2D32;border-radius:16px;padding:16px`. Section title `font-size:15px;font-weight:600`; eyebrow label `font-size:13px;uppercase;letter-spacing:.08em;color:#9BA1A9`. Use these for Settings sections.

**Button pattern:** primary pill `height:48px;padding:0 20px;border-radius:24px;background:#C6F432;color:#0E0F11;font-weight:700;font-size:15px`; secondary same shape with `background:#2A2D32;color:#F2F3F5`. Use for Export / Import / Choose / Change.

**Empty state:** the prototype has no empty-state markup (it shows sample data). Use muted text `font-size:13px;color:#9BA1A9` inside a card, one neutral line from the `src/ui/copy/` catalog (D-11). Do not copy any sample data (Push/Pull/Legs, kg volumes) into the app.

**Workouts and Stats headers:** the Stats and other screens are in the same manifest (entries `8dea2de2...` Stats, others). Planner: have the executor decode them with a one-off script (gunzip the base64 `data`, then read the nested `__bundler/template` last `<script>`). Phase 1 needs only each screen's title/header, so reuse the Train header pattern above if not decoded.

---

### `src/db/schema.ts` (model, CRUD)

**Analog:** RESEARCH.md Pattern 9 (lines 388-402) and Pattern 7 (lines 374-380). Copy these directly.

```ts
// stores (RESEARCH Pattern 9)
exercises 'id, nameKey, primaryMuscle, source, archivedAt'   // see correction: leave archivedAt unindexed
templates 'id, updatedAt'
sessions 'id, status, startedAt, localDate, [labelKey+startedAt], sourceTemplateId'
sessionExercises 'id, sessionId, exerciseId'
sets 'id, sessionId, sessionExerciseId, [exerciseId+loggedAt]'
bodyweights 'id, measuredAt'
settings 'key'
meta 'key'
```
```ts
// boot (Pattern 7)
db.on('versionchange', () => { db.close(); location.reload(); return false; });
db.on('blocked', () => setStatus('blocked'));
```
Rules: never edit a shipped `db.version(n)` block; `meta` rows (`backupFolderUri`, `lastBackupAt`, `backupDirtySince`, `firstLaunchAt`) are device-local and never exported or cleared by import. Boot order: open DB, write `meta.firstLaunchAt` if absent, `navigator.storage.persist()`, pick platform adapters, reconcile backup folder, render.

---

### `src/domain/backup/*` and `src/app/commands/importBackup.ts` (pure transform + one-tx CRUD)

**Analog:** RESEARCH Pattern 2 (lines 243-275). Pipeline excerpt to copy:

```ts
export type ImportRejection = 'too_large' | 'not_json' | 'wrong_app' | 'too_new' | 'invalid';
const MAX_BYTES = 50 * 1024 * 1024;
export function parseBackup(text: string): Result<BackupV1, ImportRejection> {
  const raw = safeJsonParse(text);                 // not_json
  if (raw?.app !== 'training') return err('wrong_app');
  if (!Number.isInteger(raw.formatVersion) || raw.formatVersion < 1) return err('invalid');
  if (raw.formatVersion > CURRENT_FORMAT_VERSION) return err('too_new');
  const migrated = migrateToCurrent(raw);          // chain, pure
  const parsed = BackupSchema.safeParse(migrated); // Zod 4 .strict()
  return parsed.success ? ok(parsed.data) : err('invalid');
}
await db.transaction('rw', [db.exercises, db.templates, db.sessions, db.sessionExercises, db.sets, db.bodyweights, db.settings], async () => {
  await Promise.all(tables.map(t => t.clear()));
  await db.exercises.bulkAdd(...); /* ... */
});  // no non-Dexie awaits inside the callback
```
Order inside the command: active-session guard (D-09) -> parse/validate (never touches DB on reject) -> neutral summary -> user confirm -> snapshot current data -> one rw transaction -> `requestBackup('import')`. Test: inject a failure inside the transaction and assert previous rows intact (Pitfall 4). Names: `training-export-YYYY-MM-DD-HHmm.json`, `training-backup-YYYY-MM-DD.json`, snapshot `training-pre-import-YYYY-MM-DD-HHmmss.json` (never matches prune regex `^training-backup-\d{4}-\d{2}-\d{2}\.json$`).

---

### `src/platform/*` and `src/app/backup/scheduler.ts` (ports, event-driven)

**Analog:** RESEARCH Pattern 3 (lines 280-288 for the port, line 317 for the scheduler). Copy the `BackupFolderPort` interface verbatim. Web adapter: `isSupported() => false`, export via `<a download>`, import via `<input type=file>`. Capacitor adapter: Filesystem(Cache) + Share for export (D-06), custom plugin for folder ops. Scheduler gets clock + port injected for fake-timer tests: dirty flag in `meta.backupDirtySince`, 3 s debounce, single-flight, flush on `visibilitychange === 'hidden'` and at boot if dirty, prune to 14.

---

### Android native and signing (`BackupFolderPlugin.java`, `MainActivity.java`, `app/build.gradle`, `build-android.sh`)

**Analog:** RESEARCH Pattern 3 Java skeleton (lines 291-314) and Pattern 4 Gradle (lines 331-340). Copy these. Key points: `takePersistableUriPermission` in the activity callback; `openOutputStream(uri, "wt")`; `registerPlugin(BackupFolderPlugin.class)` before `super.onCreate`; fail-hard release signing (no debug fallback, unlike Jellybeam); keystore at `~/.training-signing/` outside the repo; fingerprint check with `apksigner verify --print-certs` against `release/CERT_SHA256.txt`; `allowBackup="true"`. Test the plugin in the release-signed (R8) APK.

---

### `capacitor.config.ts` and guard test

**Analog:** RESEARCH Pattern 5 (lines 354-364), verbatim. Erasable-only TS (`import type`). No 1Password references anywhere (D-14).

---

### `src/ui/copy/<area>.ts` catalogs and copy guard

**Analog:** RESEARCH Pattern 8 (lines 382-386). All UI strings live in the per-area catalog modules under `src/ui/copy/`; Vitest (`src/ui/copy/copy.test.ts`) walks every exported catalog and fails on `!`, `/\p{Extended_Pictographic}/u`, and the banned-word list; Biome `style/noJsxLiterals` as `error` (not `noStrings`); also scan `index.html`, manifest and `strings.xml`. Hook into `npm run build`.

Note for planner: the prototype has copy ("Improvise — start with any exercise", "Saved workouts") that is acceptable, but Phase 1 empty-state/Settings text is new and must be neutral (D-11, D-12, absolute timestamps only).

---

### PWA (`vite.config.ts`, `src/ui/components/UpdatePrompt.tsx`)

**Analog:** RESEARCH Pattern 6 (lines 366-372). `registerType: 'prompt'`, `VitePWA({ disable: true })` in `--mode android`, dynamic import of `virtual:pwa-register/react` behind `__PWA_ENABLED__` plus `Capacitor.isNativePlatform()`, `useRegisterSW` shows neutral Reload prompt only. Verify the `wouter/use-hash-location` import path at install (A11).

---

## Shared Patterns

### No motivational copy (PLAT-04)
**Source:** the `src/ui/copy/` directory, one module per area (new, RESEARCH Pattern 8). **Apply to:** every screen and component. Components must not contain JSX text literals.

### Neutral error/status handling
**Source:** RESEARCH Pattern 3 scheduler and Pitfall 2/3. **Apply to:** scheduler, import command, Settings. Failures never throw into the UI; they set a neutral status and keep the dirty flag.

### One transaction per command; pure domain
**Source:** `.planning/research/ARCHITECTURE.md` (layers) + RESEARCH Architectural Responsibility Map. **Apply to:** `domain/*` (no DB or Capacitor imports), `app/commands/*` (explicit Dexie transactions), UI reads via `useLiveQuery`.

### Touch ergonomics
**Source:** prototype buttons are 48-60px high (`height:48px` pill, `height:60px` input row), bottom nav 84px. **Apply to:** all tappable controls in Settings (min 48px).

### Hash routing
**Source:** wouter `useHashLocation`. **Apply to:** shell routes `#/`, `#/workouts`, `#/stats`, `#/settings`.

## No Analog Found

Planner should use the RESEARCH.md excerpts named above (no codebase analog exists):

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| Every non-UI file (config, db, domain, app, platform, android, scripts, tests) | various | various | Greenfield repo, no source code |
| `src/domain/time.ts` | utility | transform | No analog and no RESEARCH excerpt; implement `localDay`/`localStamp` helpers (local-time `YYYY-MM-DD`, `YYYY-MM-DD-HHmm`) from the file-name rules in D-04/D-07 |
| Settings page rows (storage status, counts, version) | component | CRUD | Prototype has no settings screen; reuse card/button tokens above; data via `useLiveQuery` counts (RESEARCH Pattern 1 step 2) and `App.getInfo()` |
| Settings gear icon | component | n/a | Not in prototype; follow the 24px `stroke=currentColor stroke-width=2` icon style |

## Metadata

**Analog search scope:** repo root (excluding `.claude/`, `.codex/`), `specs/app.html` (decoded Start screen template), `.planning/phases/01-*/01-RESEARCH.md` lines 1-467 (Patterns 1-9 and pitfalls read; Open Questions/remaining sections not needed for patterns).
**Files scanned:** about 4 relevant (no source tree exists)
**Pattern extraction date:** 2026-12-04

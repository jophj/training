// Generates src/domain/exercises/bundled.generated.ts from the pinned free-exercise-db download.
// Usage: node scripts/build-exercise-dataset.mjs DIR
// DIR comes from scripts/fetch-exercise-dataset.sh (never downloaded implicitly here). The files in
// DIR are only read as text and JSON; nothing in DIR is executed or imported.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { EQUIPMENT_VALUES, MUSCLE_VALUES } from '../src/domain/exercises/types.ts';

const REPO = 'yuhonas/free-exercise-db';
const COMMIT = 'f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5';
const LICENSE_SHA = '6b0382b16279f26ff69014300541967a356a666eb0b91b422f6862f6b7dad17e';
const DATA_SHA = '5bb747e3fc658f095a60dcbf6d53c96627acdcc6ffb6fffde86f7e26995d40bf';
const LICENSE_START = 'This is free and unencumbered software released into the public domain.';
const DROPPED_CATEGORIES = new Set(['stretching', 'cardio']);

const root = resolve(import.meta.dirname, '..');
const outPath = join(root, 'src', 'domain', 'exercises', 'bundled.generated.ts');

function fail(message) {
  console.error(`build-exercise-dataset: ${message}`);
  process.exit(1);
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

const dir = process.argv[2];
if (!dir) fail('usage: node scripts/build-exercise-dataset.mjs DIR');

let licenseBytes;
let dataBytes;
try {
  licenseBytes = readFileSync(join(dir, 'LICENSE.md'));
  dataBytes = readFileSync(join(dir, 'exercises.json'));
} catch (error) {
  fail(`cannot read LICENSE.md and exercises.json in ${dir}: ${error.code ?? error.message}`);
}

if (sha256(licenseBytes) !== LICENSE_SHA)
  fail('LICENSE.md checksum does not match the pinned file');
if (sha256(dataBytes) !== DATA_SHA) fail('exercises.json checksum does not match the pinned file');
if (!licenseBytes.toString('utf8').startsWith(LICENSE_START)) {
  fail('LICENSE.md is not the Unlicense text the notice records');
}

const notice = readFileSync(join(root, 'THIRD_PARTY_NOTICES.md'), 'utf8');
if (!notice.includes(COMMIT) || !notice.includes(DATA_SHA)) {
  fail('THIRD_PARTY_NOTICES.md must name the pinned commit and the exercises.json SHA-256 first');
}

const upstream = JSON.parse(dataBytes.toString('utf8'));
if (!Array.isArray(upstream)) fail('exercises.json is not an array');

const equipmentValues = new Set(EQUIPMENT_VALUES);
const muscleValues = new Set(MUSCLE_VALUES);

const overrides = JSON.parse(
  readFileSync(join(root, 'scripts', 'exercise-overrides.json'), 'utf8'),
);
const OVERRIDE_KEYS = new Set(['name', 'aliases', 'boost']);
// First-word short forms: "Barbell Curl" is also found as "bb curl".
const SHORT_FORMS = [
  [/^barbell\b[\s-]*/i, 'bb'],
  [/^dumbbell\b[\s-]*/i, 'db'],
  [/^kettlebell\b[\s-]*/i, 'kb'],
  [/^e-?z\b[\s-]*/i, 'ez'],
];

function normalizeKey(value) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function cleanName(name) {
  return name.replace(/\s+-\s+Medium Grip$/, '').trim();
}

// Search aliases derived from a display name: hyphens read as a space and as a joined word
// ("Chin-Up" gives "chin up" and "chinup"), plus the bb/db/kb/ez short forms.
function derivedAliases(name) {
  const aliases = [];
  const dashed = name.replace(/\s+-\s+/g, ' ');
  if (dashed.includes('-')) {
    aliases.push(dashed.replace(/-/g, ' '), dashed.replace(/-/g, ''));
  } else if (dashed !== name) {
    aliases.push(dashed);
  }
  for (const [pattern, short] of SHORT_FORMS) {
    if (pattern.test(name)) {
      const rest = name
        .replace(pattern, '')
        .replace(/\s+-\s+/g, ' ')
        .replace(/-/g, ' ');
      if (rest.trim() !== '') aliases.push(`${short} ${rest}`);
      break;
    }
  }
  return aliases;
}

function finalAliases(name, aliases) {
  const own = normalizeKey(name);
  const seen = new Set();
  const result = [];
  for (const alias of aliases) {
    const key = normalizeKey(alias);
    if (key === '' || key === own || seen.has(key)) continue;
    seen.add(key);
    result.push(key);
  }
  return result;
}

const rows = [];
for (const record of upstream) {
  if (DROPPED_CATEGORIES.has(record.category)) continue;
  const equipment = record.equipment ?? null;
  const primaryMuscle = record.primaryMuscles?.[0];
  if (equipment !== null && !equipmentValues.has(equipment)) {
    fail(`${record.id}: equipment ${JSON.stringify(equipment)} is outside the vocabulary`);
  }
  if (!muscleValues.has(primaryMuscle)) {
    fail(`${record.id}: primary muscle ${JSON.stringify(primaryMuscle)} is outside the vocabulary`);
  }
  const override = Object.hasOwn(overrides, record.id) ? overrides[record.id] : {};
  const name = override.name ?? cleanName(record.name);
  rows.push({
    id: record.id,
    name,
    equipment,
    primaryMuscle,
    category: record.category,
    aliases: finalAliases(name, [...(override.aliases ?? []), ...derivedAliases(name)]),
    boost: override.boost ?? 1,
  });
}

if (rows.length === 0) fail('no rows left after filtering');

const rowIds = new Set(rows.map((row) => row.id));
for (const [id, override] of Object.entries(overrides)) {
  if (!rowIds.has(id)) fail(`override id ${id} is not in the generated rows`);
  for (const key of Object.keys(override)) {
    if (!OVERRIDE_KEYS.has(key)) fail(`override ${id}: unknown key ${JSON.stringify(key)}`);
  }
  if (override.boost !== undefined && !(override.boost >= 1 && override.boost <= 2)) {
    fail(`override ${id}: boost must be a number from 1 to 2`);
  }
}

const idByNameKey = new Map();
for (const row of rows) {
  const key = normalizeKey(row.name);
  const earlier = idByNameKey.get(key);
  if (earlier !== undefined) {
    fail(`display name collision on ${JSON.stringify(key)}: ${earlier} and ${row.id}`);
  }
  idByNameKey.set(key, row.id);
}

rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

const body = rows.map((row) => `  ${JSON.stringify(row)},`).join('\n');
// Derived from the emitted rows, so any change to the catalogue changes the version and reaches
// existing installs. Always an integer of at least 2 (the first hand-numbered version was 1).
const DATASET_VERSION = 2 + Number.parseInt(sha256(body).slice(0, 7), 16);
const output = `// Generated by scripts/build-exercise-dataset.mjs from ${REPO}@${COMMIT}. Do not edit by hand.
import type { BundledExercise } from './types';

export const BUNDLED_DATASET_VERSION = ${DATASET_VERSION};

export const BUNDLED_SOURCE = {
  repo: '${REPO}',
  commit: '${COMMIT}',
  sha256: '${DATA_SHA}',
} as const;

export const BUNDLED_EXERCISES: readonly BundledExercise[] = [
${body}
];
`;

writeFileSync(outPath, output);
console.log(`build-exercise-dataset: wrote ${rows.length} rows`);

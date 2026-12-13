// Post-build gate for the GitHub Pages artifact: dist/ (live app) and dist/demo/ (demo).
// Usage: node scripts/check-pages-build.mjs   (run after `npm run build && npm run build:demo`)
// Fails when the sample seed leaked into the standard build or is missing from the demo build.
// The files are only read as text; nothing in dist is executed or imported.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

// The console.error literal in src/db/devSeed.ts. It is the only unique marker of the seed code
// in a bundle and must stay in sync with that file.
const SEED_MARKER = 'dev seed failed';
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const DEMO_DB_MARKER = `training-demo-${version}`;

const root = resolve(import.meta.dirname, '..', 'dist');

function fail(message) {
  console.error(`check-pages-build: ${message}`);
  process.exit(1);
}

if (!existsSync(join(root, 'index.html'))) fail('dist/index.html is missing');
if (!existsSync(join(root, 'demo', 'index.html'))) fail('dist/demo/index.html is missing');

const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((path) =>
  statSync(join(root, path)).isFile(),
);
const isDemo = (path) => path.startsWith(`demo${sep}`);
const standard = files.filter((path) => !isDemo(path));
const demo = files.filter(isDemo);
const isText = (path) => path.endsWith('.js') || path.endsWith('.html');
const read = (path) => readFileSync(join(root, path), 'utf8');

const seedChunk = standard.find((path) => path.includes('devSeed'));
if (seedChunk) fail(`standard build contains a devSeed file: ${seedChunk}`);

const leaked = standard.find((path) => isText(path) && read(path).includes(SEED_MARKER));
if (leaked) fail(`standard build contains the sample seed (${SEED_MARKER}): ${leaked}`);

const demoJs = demo.filter((path) => path.endsWith('.js'));
if (!demoJs.some((path) => read(path).includes(SEED_MARKER))) {
  fail(`demo build has no sample seed (${SEED_MARKER} not found in dist/demo)`);
}
if (!demoJs.some((path) => read(path).includes(DEMO_DB_MARKER))) {
  fail(`demo build does not use the ${DEMO_DB_MARKER} database`);
}

console.log(`check-pages-build: ok (${standard.length} standard files, ${demo.length} demo files)`);

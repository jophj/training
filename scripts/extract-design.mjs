// Decodes the design prototype (specs/app.html) into one plain HTML file per screen
// under specs/design/. The prototype is a bundler wrapper: a JSON manifest of
// base64 (gzip) pages plus a page order. Run with: node scripts/extract-design.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const sourcePath = join(root, 'specs', 'app.html');
const outDir = join(root, 'specs', 'design');

// The screens the prototype is expected to hold, in page order.
const EXPECTED_SLUGS = ['start-a-workout', 'live-workout', 'log-a-set', 'swap-exercise', 'stats'];

// Anything the decoded screens must not carry: remote scripts, font rules, font hosts.
const FORBIDDEN = [
  ['external script tag', /<script[^>]*src=/],
  ['@font-face rule', /@font-face/],
  ['font CDN host', /fonts\.(googleapis|gstatic)\.com/],
  ['font file url()', /url\([^)]*\.(woff2?|ttf|otf)/],
];

function fail(message) {
  console.error(`extract-design: ${message}`);
  process.exit(1);
}

function scriptBody(html, type) {
  const match = new RegExp(`<script type="${type}"[^>]*>([\\s\\S]*?)</script>`).exec(html);
  if (!match) fail(`missing <script type="${type}"> in specs/app.html`);
  return match[1];
}

function decodePage(entry) {
  let bytes = Buffer.from(entry.data, 'base64');
  if (entry.compressed) bytes = gunzipSync(bytes);
  return bytes.toString('utf8');
}

function screenMarkup(page) {
  const open = '<script type="__bundler/template"';
  const start = page.lastIndexOf(open);
  if (start === -1) fail('decoded page has no __bundler/template script');
  const bodyStart = page.indexOf('>', start) + 1;
  const bodyEnd = page.indexOf('</script>', bodyStart);
  if (bodyEnd === -1) fail('unterminated __bundler/template script');
  return JSON.parse(page.slice(bodyStart, bodyEnd));
}

function clean(markup) {
  return markup
    .replace(/(?:\/\*[^*]*\*\/\s*)?@font-face\s*\{[^}]*\}\s*/g, '')
    .replace(/<script\b[^>]*\ssrc=[^>]*>\s*<\/script>\s*/g, '');
}

function slugOf(markup) {
  const title = /<title>([\s\S]*?)<\/title>/.exec(markup);
  if (!title) fail('a decoded screen has no <title>');
  return title[1]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const source = readFileSync(sourcePath, 'utf8');
const manifest = JSON.parse(scriptBody(source, '__bundler/manifest'));
const pageOrder = JSON.parse(scriptBody(source, '__bundler/page_order'));

const screens = pageOrder.map((id) => {
  const entry = manifest[id];
  if (!entry) fail(`page_order names ${id}, which is not in the manifest`);
  const markup = clean(screenMarkup(decodePage(entry)));
  return { slug: slugOf(markup), markup };
});

const slugs = screens.map((screen) => screen.slug);
if (slugs.join(',') !== EXPECTED_SLUGS.join(',')) {
  fail(`expected screens [${EXPECTED_SLUGS.join(', ')}] in order, found [${slugs.join(', ')}]`);
}

mkdirSync(outDir, { recursive: true });
for (const { slug, markup } of screens) {
  writeFileSync(join(outDir, `${slug}.html`), `${markup.trimEnd()}\n`);
}

for (const slug of EXPECTED_SLUGS) {
  const file = `${slug}.html`;
  const written = readFileSync(join(outDir, file), 'utf8');
  for (const [label, pattern] of FORBIDDEN) {
    if (pattern.test(written)) fail(`${file} still contains a ${label}`);
  }
}

console.log(`extract-design: wrote ${EXPECTED_SLUGS.length} screens to specs/design/`);

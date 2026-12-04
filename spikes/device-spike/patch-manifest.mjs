// Idempotently adds the spike's permissions to the generated Android manifest.
// The spike's android/ directory is regenerated and gitignored, so this runs on every build.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const manifestPath = join(here, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const wanted = ['android.permission.POST_NOTIFICATIONS', 'android.permission.SCHEDULE_EXACT_ALARM'];

let xml = readFileSync(manifestPath, 'utf8');
let changed = false;
for (const name of wanted) {
  if (xml.includes(`android:name="${name}"`)) continue;
  const line = `    <uses-permission android:name="${name}" />\n`;
  const idx = xml.lastIndexOf('</manifest>');
  if (idx === -1) throw new Error('no </manifest> in generated AndroidManifest.xml');
  xml = `${xml.slice(0, idx)}${line}${xml.slice(idx)}`;
  changed = true;
}
if (changed) writeFileSync(manifestPath, xml);
console.log(changed ? 'manifest patched' : 'manifest already patched');

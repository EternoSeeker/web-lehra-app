// Run after `vite build`: writes dist/sw.js with the list of files to keep offline.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const DIST = 'dist';
// Not needed offline: licence notes, the link preview, and fonts in the older
// format (every browser with a service worker reads woff2).
const SKIP = /(^sw\.js$|^og-image\.jpg$|\.txt$|\.woff$)/;

const names = readdirSync(DIST, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(DIST, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .filter((file) => !SKIP.test(file))
  .sort();

let bytes = 0;
const files = {};
for (const name of names) {
  const data = readFileSync(join(DIST, name));
  bytes += data.length;
  // The page is asked for by its folder, not by the name index.html.
  files[name === 'index.html' ? './' : name] = createHash('sha256').update(data).digest('hex').slice(0, 12);
}

const template = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8');
writeFileSync(join(DIST, 'sw.js'), template.replace('__FILES__;', `${JSON.stringify(files)};`));
console.log(`sw.js: ${names.length} files kept offline, ${(bytes / 1e6).toFixed(1)} MB`);

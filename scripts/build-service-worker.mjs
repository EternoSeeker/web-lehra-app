// Run after `vite build`: writes dist/sw.js with the list of files to keep offline.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const DIST = 'dist';
// Not needed offline: licence notes, the link preview, and fonts in the older
// format (every browser with a service worker reads woff2).
const SKIP = /(^sw\.js$|^og-image\.jpg$|\.txt$|\.woff$)/;

const files = readdirSync(DIST, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(DIST, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .filter((file) => !SKIP.test(file))
  .sort();

const template = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8');
// The version changes when any file or the worker itself does.
const hash = createHash('sha256').update(template);
let bytes = 0;
for (const file of files) {
  const data = readFileSync(join(DIST, file));
  bytes += data.length;
  hash.update(file).update(data);
}

// The page is asked for by its folder, not by the name index.html.
const urls = files.map((file) => (file === 'index.html' ? './' : file));
writeFileSync(
  join(DIST, 'sw.js'),
  template.replace("'__VERSION__'", `'${hash.digest('hex').slice(0, 12)}'`).replace('__FILES__;', `${JSON.stringify(urls)};`),
);
console.log(`sw.js: ${files.length} files kept offline, ${(bytes / 1e6).toFixed(1)} MB`);

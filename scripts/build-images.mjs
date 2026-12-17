// Builds the favicon fallbacks, the app icons and the link preview card into public/:
// favicon.ico, apple-touch-icon.png and icons/ from favicon.svg, and og-image.jpg.
// Headless Chrome does the drawing, so Devanagari is shaped as in the app;
// ffmpeg writes the JPEG. Set CHROME_PATH if Chrome is not found.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const chrome = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((path) => path && existsSync(path));
if (!chrome) throw new Error('Chrome not found; set CHROME_PATH');

const work = mkdtempSync(join(tmpdir(), 'lehra-images-'));
const read = (path) => readFileSync(join(root, path));
const dataUrl = (path, type) => `data:${type};base64,${read(path).toString('base64')}`;

function screenshot(name, width, height, body) {
  const page = join(work, `${name}.html`);
  const png = join(work, `${name}.png`);
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden}</style>${body}`);
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--default-background-color=00000000',
      '--virtual-time-budget=5000',
      `--user-data-dir=${join(work, 'profile')}`,
      `--window-size=${width},${height}`,
      `--screenshot=${png}`,
      pathToFileURL(page).href,
    ],
    { stdio: 'ignore' },
  );
  return png;
}

function scale(png, size) {
  const out = join(work, `icon-${size}-${Math.random().toString(36).slice(2)}.png`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', `scale=${size}:${size}:flags=lanczos`, '-pix_fmt', 'rgba', out]);
  return readFileSync(out);
}

/** An .ico file holding PNG images. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

const icon = dataUrl('public/favicon.svg', 'image/svg+xml');

const plain = screenshot('icon', 540, 540, `<img src="${icon}" width="540" height="540" style="display:block">`);
writeFileSync(join(root, 'public/favicon.ico'), ico([16, 32, 48].map((size) => ({ size, data: scale(plain, size) }))));

// iOS fills transparency with black and rounds the corners itself.
const touch = screenshot(
  'touch',
  540,
  540,
  `<div style="width:540px;height:540px;display:grid;place-items:center;background:#4a1428">
     <img src="${icon}" width="440" height="440">
   </div>`,
);
writeFileSync(join(root, 'public/apple-touch-icon.png'), scale(touch, 180));

// The installed app's icons (public/manifest.webmanifest). The maskable one is
// cut to a circle or a squircle by the phone, so its art keeps clear of the edge.
mkdirSync(join(root, 'public/icons'), { recursive: true });
for (const size of [192, 512]) writeFileSync(join(root, `public/icons/icon-${size}.png`), scale(plain, size));
const maskable = screenshot(
  'maskable',
  540,
  540,
  `<div style="width:540px;height:540px;display:grid;place-items:center;background:#4a1428">
     <img src="${icon}" width="400" height="400">
   </div>`,
);
writeFileSync(join(root, 'public/icons/icon-maskable-512.png'), scale(maskable, 512));

const font = (family, weight, subset) => {
  const slug = family.toLowerCase();
  const url = dataUrl(`node_modules/@fontsource/${slug}/files/${slug}-${subset}-${weight}-normal.woff2`, 'font/woff2');
  const range = subset === 'devanagari' ? 'U+0900-097F,U+200C-200D,U+25CC' : 'U+0000-00FF,U+2000-206F';
  return `@font-face{font-family:${family};font-weight:${weight};src:url(${url});unicode-range:${range}}`;
};
const fonts = [
  ...['latin', 'devanagari'].flatMap((subset) => [font('Eczar', 500, subset), font('Eczar', 600, subset), font('Mukta', 400, subset)]),
].join('');

/** The Teental chakra as the app draws it, with sam lit. */
function chakra() {
  const at = (i, r) => {
    const a = (i / 16) * 2 * Math.PI - Math.PI / 2;
    return [160 + r * Math.cos(a), 160 + r * Math.sin(a)];
  };
  const arcs = [0, 4, 8, 12].map((s) => {
    const [x1, y1] = at(s + 0.18, 122);
    const [x2, y2] = at(s + 3.82, 122);
    return `<path d="M${x1} ${y1}A122 122 0 0 1 ${x2} ${y2}" fill="none" stroke="#c9a15a" stroke-opacity=".4" stroke-width="3" stroke-linecap="round"/>`;
  });
  const beads = Array.from({ length: 16 }, (_, i) => {
    const [x, y] = at(i, 122);
    if (i === 0) return `<circle cx="${x}" cy="${y}" r="25" fill="url(#glow)"/><circle cx="${x}" cy="${y}" r="11" fill="#f28c28"/>`;
    const colour = i === 8 ? '#7fb6c9' : '#c9a15a';
    return `<circle cx="${x}" cy="${y}" r="${i % 4 === 0 ? 9 : 6.5}" fill="#2c142a" stroke="${colour}" stroke-width="2"/>`;
  });
  const marks = ['X', '2', '0', '3'].map((mark, v) => {
    const [x, y] = at(v * 4, 148);
    const colour = mark === 'X' ? '#d9434f' : mark === '0' ? '#7fb6c9' : '#e6c77f';
    return `<text x="${x}" y="${y}" fill="${colour}" font-size="18" text-anchor="middle" dominant-baseline="central">${mark}</text>`;
  });
  return `<svg viewBox="-12 -12 344 344" width="344" height="344" font-family="Eczar" font-weight="600">
    <defs><radialGradient id="glow"><stop stop-color="#f28c28" stop-opacity=".6"/><stop offset="1" stop-color="#f28c28" stop-opacity="0"/></radialGradient></defs>
    <circle cx="160" cy="160" r="96" fill="none" stroke="#c9a15a" stroke-opacity=".25"/>
    <circle cx="160" cy="160" r="90" fill="none" stroke="#c9a15a" stroke-opacity=".35" stroke-dasharray="2 5"/>
    ${arcs.join('')}${beads.join('')}${marks.join('')}
    <text x="160" y="157" fill="#ffb347" font-size="80" text-anchor="middle">16</text>
    <text x="160" y="198" fill="#f5ecd7" font-size="24" font-weight="500" text-anchor="middle">Teental</text>
  </svg>`;
}

const jali = read('src/styles/theme.css').toString().match(/body::before[\s\S]*?background-image: (url\("[^"]+"\))/)[1];

const card = screenshot(
  'card',
  1200,
  630,
  `<style>
    ${fonts}
    .card{position:relative;width:1200px;height:630px;color:#f5ecd7;font-family:Mukta;
      background:radial-gradient(ellipse 90% 60% at 50% -10%,rgba(242,140,40,.22),transparent 60%),
        radial-gradient(ellipse 70% 50% at 100% 100%,rgba(100,25,47,.7),transparent 70%),
        radial-gradient(ellipse 70% 50% at 0% 100%,rgba(40,30,90,.55),transparent 70%),#0e0614}
    .jali{position:absolute;inset:0;opacity:.07;background-image:${jali.replaceAll('"', "'")}}
    .frame{position:absolute;inset:22px;border:1.5px solid rgba(201,161,90,.35);border-radius:18px}
    .text{position:absolute;left:80px;top:84px;width:680px}
    h1{margin:0;font:600 96px/1.1 Eczar;white-space:nowrap}
    h1 span{display:block;font-size:.6em;font-weight:500;color:#f28c28}
    p{margin:18px 0 0;font-size:38px;line-height:1.35;color:#bba98d}
    .chakra{position:absolute;right:62px;top:42px}
    .tanpura{position:absolute;left:100px;bottom:42px;width:1000px;filter:drop-shadow(0 16px 22px rgba(0,0,0,.5))}
  </style>
  <div class="card">
    <div class="jali"></div><div class="frame"></div>
    <div class="text">
      <h1>Lehra Baithak<span lang="hi">लहरा बैठक</span></h1>
      <p>Nagma with tanpura and taal<br>for tabla &amp; kathak riyaz</p>
    </div>
    <div class="chakra">${chakra()}</div>
    <img class="tanpura" src="${dataUrl('src/assets/tanpura.webp', 'image/webp')}">
  </div>`,
);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', card, '-q:v', '3', '-pix_fmt', 'yuvj444p', join(root, 'public/og-image.jpg')]);

try {
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
} catch {
  console.warn(`Could not remove ${work}`);
}
console.log('Wrote public/favicon.ico, public/apple-touch-icon.png, public/icons/ and public/og-image.jpg');

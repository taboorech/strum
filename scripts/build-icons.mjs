// Generates the app icon, the Android adaptive icon layers, the splash image and the favicon in
// assets/: a glowing lightning bolt on the app's dark blue. Drawn as SVG and rendered by headless
// Chrome, then resized with ImageMagick.
// Run: node scripts/build-icons.mjs   (needs Google Chrome, or CHROME=<path>, and `magick`)

import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const work = mkdtempSync(join(tmpdir(), 'icons-'));

/** The lightning bolt, centred in a 1024 box, `scale` of its full size. */
function bolt(scale, { mono = false } = {}) {
  const t = (x, y) => `${512 + (x - 512) * scale},${512 + (y - 512) * scale}`;
  const path = `M${t(600, 140)} L${t(300, 580)} L${t(490, 580)} L${t(420, 890)} L${t(730, 430)} L${t(540, 430)} Z`;
  if (mono) return `<path d="${path}" fill="#000" stroke="#000" stroke-width="${30 * scale}" stroke-linejoin="round"/>`;
  return `
    <defs>
      <linearGradient id="bolt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#f5a623"/></linearGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="#ffd54a" stop-opacity="0.45"/><stop offset="1" stop-color="#ffd54a" stop-opacity="0"/></radialGradient>
    </defs>
    <circle cx="512" cy="512" r="${430 * scale}" fill="url(#glow)"/>
    <path d="${path}" fill="url(#bolt)" stroke="#fff3c4" stroke-width="${26 * scale}" stroke-linejoin="round"/>`;
}

const background = `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3152"/><stop offset="1" stop-color="#1c1f30"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#bg)"/>`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${body}</svg>`;

const images = {
  icon: svg(background + bolt(1)),
  // Android crops the adaptive icon to a circle of about 2/3: the bolt is smaller there.
  'android-icon-foreground': svg(bolt(0.62)),
  'android-icon-monochrome': svg(bolt(0.62, { mono: true })),
  'splash-icon': svg(bolt(1)),
};

for (const [name, content] of Object.entries(images)) {
  writeFileSync(join(work, `${name}.svg`), content);
  writeFileSync(join(work, `${name}.html`), `<html><body style="margin:0;background:transparent">${content}</body></html>`);
  execFileSync(CHROME, [
    '--headless',
    '--disable-gpu',
    '--hide-scrollbars',
    '--default-background-color=00000000',
    '--window-size=1024,1024',
    `--screenshot=${join(root, 'assets', `${name}.png`)}`,
    `file://${join(work, `${name}.html`)}`,
  ], { stdio: 'ignore' });
}
execFileSync('magick', [join(root, 'assets/icon.png'), '-resize', '48x48', join(root, 'assets/favicon.png')]);
console.log('assets: icon, android-icon-foreground, android-icon-monochrome, splash-icon, favicon');

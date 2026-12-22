// Renders Finken's Wing logo to SVG and PNG files: brand exports and the app's icons.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'D:/FINKEN';
const require = createRequire(join(ROOT, 'package.json'));
const { chromium } = require('playwright');

const BRAND = join(ROOT, 'marketing/brand');
const SVG_DIR = join(BRAND, 'svg');
const PNG_DIR = join(BRAND, 'png');
const ICONS = join(ROOT, 'apps/web/public/icons');
for (const d of [SVG_DIR, PNG_DIR]) mkdirSync(d, { recursive: true });

const PURPLE = '#6a4ae0';
const X = 'xmlns="http://www.w3.org/2000/svg"';
const bars = (a, b, c) =>
  `<g transform="rotate(-24 60 62)"><rect x="18" y="30" width="84" height="16" rx="8" fill="${a}"/><rect x="18" y="54" width="66" height="16" rx="8" fill="${b}"/><rect x="18" y="78" width="46" height="16" rx="8" fill="${c}"/></g>`;
const MARK_BOX = 'viewBox="6 12 90 100"';
const BRAND_BARS = bars('#47309f', PURPLE, '#ad9fec');
const WHITE_BARS = bars('#ffffff', '#ffffff" fill-opacity="0.72', '#ffffff" fill-opacity="0.45');
const iconSvg = (radius) =>
  `<svg ${X} viewBox="0 0 120 120"><rect width="120" height="120"${radius ? ` rx="${radius}"` : ''} fill="#ffffff"/><g transform="translate(60 60) scale(0.7) translate(-50 -62)">${BRAND_BARS}</g></svg>`;

// Browser tabs draw icons at 16 px: the same wing, but thicker, filling the tile, and with a stronger third feather.
const faviconSvg = `<svg ${X} viewBox="0 0 120 120"><rect width="120" height="120" rx="24" fill="#ffffff"/><g transform="translate(8 -3) rotate(-24 60 63)"><rect x="17" y="26" width="86" height="21" rx="10.5" fill="#47309f"/><rect x="17" y="53" width="68" height="21" rx="10.5" fill="${PURPLE}"/><rect x="17" y="80" width="50" height="21" rx="10.5" fill="#9580ea"/></g></svg>`;

const svgs = {
  'finken-mark.svg': `<svg ${X} ${MARK_BOX}>${BRAND_BARS}</svg>`,
  'finken-mark-white.svg': `<svg ${X} ${MARK_BOX}>${WHITE_BARS}</svg>`,
  'finken-mark-mono.svg': `<svg ${X} ${MARK_BOX}>${bars('#14121f', '#14121f', '#14121f')}</svg>`,
  'finken-app-icon.svg': iconSvg(27),
  'finken-app-icon-square.svg': iconSvg(0),
  'finken-favicon.svg': faviconSvg,
};
for (const [name, svg] of Object.entries(svgs)) writeFileSync(join(SVG_DIR, name), svg + '\n');

// The app's own SVG icons, titled: the rounded tile, and the bolder one for browser tabs.
const titled = (svg) => svg.replace('<svg ', '<svg role="img" aria-labelledby="t" ').replace('>', '><title id="t">Finken</title>') + '\n';
writeFileSync(join(ICONS, 'icon.svg'), titled(iconSvg(27)));
writeFileSync(join(ICONS, 'favicon.svg'), titled(faviconSvg));

const font = readFileSync(join(ROOT, 'node_modules/@fontsource/quicksand/files/quicksand-latin-600-normal.woff2')).toString('base64');
const page0 = (body) => `<!doctype html><html><head><style>
@font-face{font-family:Q;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:600}
html,body{margin:0;background:transparent}
#x{display:inline-flex;align-items:center;font-family:Q;font-weight:600;letter-spacing:-0.025em;line-height:1}
#x.stack{flex-direction:column;gap:0.22em}
#x svg{display:block}
</style></head><body>${body}</body></html>`;

const lockup = (mark, color, stacked, size) => {
  const markH = stacked ? size * 1.7 : size * 1.08;
  const svg = mark.replace('<svg ', `<svg height="${markH}" width="${markH * 0.9}" `);
  return `<div id="x" class="${stacked ? 'stack' : ''}" style="font-size:${size}px;color:${color};gap:${stacked ? 0.22 : 0.3}em;padding:${size * 0.3}px">${svg}<span style="padding-bottom:${stacked ? 0 : size * 0.08}px">finken</span></div>`;
};

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function shoot(html, file, { size, bg } = {}) {
  await page.setContent(page0(html));
  await page.evaluate(() => document.fonts.ready);
  if (size) await page.setViewportSize({ width: size, height: size });
  const el = await page.$(size ? 'svg' : '#x');
  await el.screenshot({ path: file, omitBackground: !bg });
}

// Brand exports.
const P = (n) => join(PNG_DIR, n);
await page.setViewportSize({ width: 2400, height: 1400 });
await shoot(lockup(svgs['finken-mark.svg'], '#47309f', false, 240), P('finken-logo.png'));
await shoot(lockup(svgs['finken-mark-white.svg'], '#ffffff', false, 240), P('finken-logo-white.png'));
await shoot(lockup(svgs['finken-mark-mono.svg'], '#14121f', false, 240), P('finken-logo-mono.png'));
await shoot(lockup(svgs['finken-mark.svg'], '#47309f', true, 200), P('finken-logo-stacked.png'));
await shoot(lockup(svgs['finken-mark-white.svg'], '#ffffff', true, 200), P('finken-logo-stacked-white.png'));

const sized = (svg, px) => svg.replace('<svg ', `<svg width="${px}" height="${px}" `);
const markSized = (svg, px) => svg.replace('<svg ', `<svg width="${Math.round(px * 0.9)}" height="${px}" `);
await page.setViewportSize({ width: 1100, height: 1100 });
for (const [name, file] of [['finken-mark.svg', 'finken-mark.png'], ['finken-mark-white.svg', 'finken-mark-white.png'], ['finken-mark-mono.svg', 'finken-mark-mono.png']]) {
  await page.setContent(page0(markSized(svgs[name], 1024)));
  await (await page.$('svg')).screenshot({ path: P(file), omitBackground: true });
}
for (const px of [1024, 512, 256]) {
  await page.setContent(page0(sized(svgs['finken-app-icon.svg'], px)));
  await (await page.$('svg')).screenshot({ path: P(`finken-app-icon-${px}.png`), omitBackground: true });
}
await page.setContent(page0(sized(svgs['finken-app-icon-square.svg'], 1024)));
await (await page.$('svg')).screenshot({ path: P('finken-app-icon-square-1024.png') });

// The app's icons.
const I = (n) => join(ICONS, n);
for (const [svg, px, file] of [
  [svgs['finken-app-icon.svg'], 192, 'icon-192.png'],
  [svgs['finken-app-icon.svg'], 512, 'icon-512.png'],
  [faviconSvg, 32, 'favicon-32.png'],
  [svgs['finken-app-icon-square.svg'], 512, 'maskable-512.png'],
  [svgs['finken-app-icon-square.svg'], 180, 'apple-touch-icon.png'],
]) {
  await page.setContent(page0(sized(svg, px)));
  await (await page.$('svg')).screenshot({ path: I(file), omitBackground: true });
}

await browser.close();
console.log('done');

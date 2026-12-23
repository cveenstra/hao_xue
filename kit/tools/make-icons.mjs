// Makes the PNG icons from the drawings that app.config.mjs names. Beside them it writes
// down what each was made from, so a test can tell when a drawing has changed since.
//   node kit/tools/make-icons.mjs
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from './files.mjs';

export const RECORD = 'icons/made-from.json';
/** What the record has to say: for every PNG its size and the SHA-256 of its drawing. */
export const recordOf = (config) => Object.fromEntries(config.icons.map(({ from, to, size }) => [to, { from, size, sha256: createHash('sha256').update(readFileSync(join(config.root, from))).digest('hex') }]));
/** Width and height as a PNG file states them. */
export const sizeOf = (png) => (png.subarray(1, 4).toString('latin1') === 'PNG' ? [png.readUInt32BE(16), png.readUInt32BE(20)] : null);

if (import.meta.main) {
  const config = await loadConfig(), { chromium } = await import('playwright-core'), browser = await chromium.launch(), page = await browser.newPage();
  for (const { from, to, size } of config.icons) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>*{margin:0}img{display:block;width:100vw;height:100vh}</style><img src="data:image/svg+xml;base64,${readFileSync(join(config.root, from)).toString('base64')}">`);
    const png = await page.screenshot({ omitBackground: true });
    writeFileSync(join(config.root, to), png);
    console.log(`${to}: ${(png.length / 1024).toFixed(1)} kB`);
  }
  await browser.close();
  writeFileSync(join(config.root, RECORD), `${JSON.stringify(recordOf(config), null, 1)}\n`);
}

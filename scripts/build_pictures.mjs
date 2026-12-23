// Takes the pictures of the README again, from the app as it is now: docs/*.png.
//   node scripts/build_pictures.mjs
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { inTurn, loadConfig } from '../kit/tools/files.mjs';
import { serve } from '../kit/tools/serve.mjs';

// The file, the window, day or night, and the name of one of the walker's screens (kit/tools/screens.mjs).
const PICTURES = [
  ['today', [390, 844], 'light', 'used: today'], ['question', [390, 844], 'light', 'zh2en w:w130, right'],
  ['writing', [390, 844], 'dark', 'write c:院, slip'], ['desk', [1280, 720], 'light', 'used: today'],
];
const config = await loadConfig(), site = await serve(config), browser = await chromium.launch(), folder = join(config.root, 'docs');
mkdirSync(folder, { recursive: true });
await inTurn(PICTURES, async ([file, [width, height], colorScheme, name]) => {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce', deviceScaleFactor: width < 900 ? 1.5 : 1 }), page = await context.newPage();
  await page.goto(site.url); await page.waitForFunction(() => globalThis.kit);
  await page.evaluate(async (wanted) => { const { screensOf } = await import(new URL('kit/tools/screens.mjs', document.baseURI)); kit.show(screensOf(kit.app).find((s) => s.name === wanted).state); }, name);
  await page.screenshot({ path: join(folder, `${file}.png`) }); await context.close();
  console.log(`docs/${file}.png: ${Math.round(statSync(join(folder, `${file}.png`)).size / 1024)} kB`);
});
await browser.close(); await site.close();

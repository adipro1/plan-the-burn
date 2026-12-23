/**
 * Takes the pictures of the parts for the workshop's lists, with the game's own models and light.
 * Start `npm run dev -- --port 5199` first, then: node scripts/photograph-parts.mjs
 * Set CHROMIUM_PATH to use a browser that is already installed.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const executablePath = process.env.CHROMIUM_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage();
await page.route('**/blank', (route) =>
  route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Photos</title>' }),
);
await page.goto('http://localhost:5199/blank');
const photos = await page.evaluate(async () => {
  // The game's modules keep `three` to themselves, so the pieces come from one of its scenes.
  const { workshop } = await import('/src/render/WorkshopView.ts');
  const { ShipParts } = await import('/src/render/shipParts.ts');
  const { photograph } = await import('/src/render/photograph.ts');
  return photograph(workshop, await ShipParts.load());
});
mkdirSync('public/parts', { recursive: true });
for (const [name, data] of Object.entries(photos))
  writeFileSync(`public/parts/${name}.webp`, Buffer.from(data.split(',')[1], 'base64'));
console.log(`${Object.keys(photos).length} pictures`);
await browser.close();

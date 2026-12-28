/**
 * Takes the pictures of the buildings for the build menu, with the game's own models and light.
 * Start `npm run dev -- --port 5199` first, then: node scripts/photograph-buildings.mjs
 * Set CHROMIUM_PATH to use a browser that is already installed, and PORT for another address.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const ALL = ['office', 'hall', 'lab', 'tests', 'warehouse', 'control', 'station'];
// `ONLY=pad` leaves the pictures of all others as they are.
const KINDS = process.env.ONLY === 'pad' ? [] : ALL;
const executablePath = process.env.CHROMIUM_PATH;
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader'],
  ...(executablePath && { executablePath }),
});
const page = await browser.newPage();
await page.route('**/blank', (route) =>
  route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Photos</title>' }),
);
await page.goto(`http://localhost:${process.env.PORT ?? '5199'}/blank`);
const photos = await page.evaluate(async (kinds) => {
  const { LandPhotos } = await import('/src/render/land/photograph.ts');
  const camera = new LandPhotos();
  await camera.load();
  const taken = {};
  for (const kind of kinds)
    for (const level of [1, 2, 3])
      taken[`${kind}-${level}`] = camera.building({ kind, level, stage: 0 }, [480, 300]);
  for (const level of [1, 2, 3]) taken[`pad-${level}`] = await camera.pad([480, 300], level);
  return taken;
}, KINDS);
mkdirSync('public/land/pictures', { recursive: true });
for (const [name, data] of Object.entries(photos))
  writeFileSync(`public/land/pictures/${name}.webp`, Buffer.from(data.split(',')[1], 'base64'));
console.log(`${Object.keys(photos).length} pictures`);
await browser.close();

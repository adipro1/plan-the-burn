/**
 * Draws the texts of the short videos as transparent pictures: node film/shorts/captions.mjs <folder>
 * In the game's own typeface, away from the buttons that the apps put at the bottom and the right.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const TEXTS = {
  'fish-1': 'a film star is paying me<br>to send their dead goldfish<br>to space',
  'fish-2': 'so obviously I said yes',
  'fish-3': 'goodbye, Bubbles',
  'fish-4': 'he’s doing great',
  'dummy-1': 'this is Norman.<br>Norman has no idea.',
  'dummy-2': 'meanwhile, outside:',
  'dummy-3': 'the parachute only<br>opened halfway',
  'dummy-4': 'cut it, or wait?<small>tell me in the comments</small>',
  'dummy-5': 'so I cut it',
  'dummy-6': 'please open',
  'dummy-7': 'Norman is fine',
  'silence-1': 'no, the sound<br>isn’t broken',
  'silence-2': 'the rocket is<br>just 3 km away',
  'silence-4': 'wait for it',
  'silence-3': 'and from up close:',
  end: '<i>the game I’m making</i><b>Mission Horizon</b><small>free in your browser, on a computer</small>',
};
for (let tenth = 0; tenth <= 94; tenth++)
  TEXTS[`clock-${String(tenth)}`] = `<u>${(tenth / 10).toFixed(1)} s</u>`;

const [, , folder = 'captions'] = process.argv;
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ viewport: { width: 1080, height: 700 } });
await page.goto(`http://localhost:${process.env.PORT ?? '5199'}/film/shorts/cards.html`);
await page.setContent(`<style>
  @font-face { font-family: Archivo; src: url(/src/ui/fonts/archivo.woff2); font-weight: 100 900; font-stretch: 62% 125%; }
  body { margin: 0; background: transparent }
  p { margin: 40px auto; width: max-content; text-align: center; color: #fff; font: 780 70px/1.16 Archivo;
      -webkit-text-stroke: 14px #0b1424; paint-order: stroke fill; }
  small { display: block; margin-top: 12px; font-size: 44px; font-weight: 640; -webkit-text-stroke-width: 11px }
  i { display: block; font: 600 46px/1.3 Archivo; -webkit-text-stroke-width: 11px }
  b { display: block; font: 850 112px/1.15 Archivo; }
  u { text-decoration: none; font-size: 120px; font-variant-numeric: tabular-nums }
</style><p></p>`);
await page.evaluate(() => document.fonts.load('780 70px Archivo'));
for (const [name, text] of Object.entries(TEXTS)) {
  await page.evaluate((html) => (document.querySelector('p').innerHTML = html), text);
  await page.screenshot({ path: `${folder}/${name}.png`, omitBackground: true });
}
await browser.close();

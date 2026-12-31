/**
 * Takes the game's own cards as transparent pictures: node film/shorts/cards.mjs <folder> <photo>
 * The job of the goldfish, the newspaper with `photo` (a picture of the blast, inside this repository),
 * what Norman says, and the question about the parachute with its clock.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [, , folder = 'cards', photo = ''] = process.argv;
mkdirSync(folder, { recursive: true });
const home = `http://localhost:${process.env.PORT ?? '5199'}`;

/** Opens a page in which only the card is left. */
async function open(address, card, width) {
  // A new browser each time: a second film in the same one doesn't start.
  const browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader'],
    executablePath: process.env.CHROMIUM_PATH,
  });
  const page = await browser.newPage({ viewport: { width, height: 960 }, deviceScaleFactor: 2.4 });
  await page.goto(`${home}/${address}`, { timeout: 300_000 });
  await page.waitForFunction((one) => window.lab?.film || document.querySelector(one), card, {
    timeout: 300_000,
  });
  await page.addStyleTag({
    content: `html, body, main, .paper-table, *:has(${card}) { background: transparent !important; box-shadow: none !important; border-color: transparent !important }
      canvas { visibility: hidden !important } * { animation: none !important }
      .paper { rotate: 0deg !important; box-shadow: none !important } .paper canvas { visibility: visible !important }`,
  });
  await page.waitForTimeout(800);
  return page;
}
const take = (page, card, name) =>
  page.locator(card).screenshot({ path: `${folder}/${name}.png`, omitBackground: true });
/** For a page with a single card. */
async function only(address, card, width, name) {
  const page = await open(address, card, width);
  await take(page, card, name);
  await page.context().browser().close();
}

await only('film/shorts/cards.html?card=job', '.bet', 500, 'job');
if (photo)
  await take(
    await open(`film/shorts/cards.html?card=paper&photo=${photo}`, '.paper', 640),
    '.paper',
    'paper',
  );

const film =
  'labs/home.html?held=never&looks=across&sea=rough&shield=1&strength=1&way=middle&line=';
for (const [line, beats] of [
  ['wait', ['window', 'blue']],
  ['cut', ['cheer']],
]) {
  const page = await open(film + line, '.home-heard', 960);
  for (const key of beats) {
    await page.evaluate((one) => {
      const beat = window.lab.film.film.beats.find((other) => other.key === one);
      window.lab.film.show(beat.start + beat.lasts * 0.8);
    }, key);
    await page.waitForTimeout(3500);
    await take(page, '.home-heard', key);
  }
  await page.context().browser().close();
}
// Without an answer in the address the film asks.
const page = await open(film.replace('&line=', ''), '.home-ask', 500);
await page.evaluate(() => window.lab.film.skip());
const next = (old) => document.querySelector('.trouble-clock span')?.textContent !== old;
await page.locator('.home-ask').waitFor({ timeout: 60_000 });
for (let i = 0; i < 6; i++) {
  const left = await page.locator('.trouble-clock span').textContent();
  await take(page, '.home-ask', `ask-${left}`);
  await page.waitForFunction(next, left, { timeout: 30_000 });
}
await page.context().browser().close();

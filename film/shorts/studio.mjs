/**
 * Films the game picture by picture, however slowly the computer draws. The clock of the page
 * stands still between two pictures. Start `npm run dev -- --port 5199` first.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

export async function studio(address, { width = 1080, height = 1920 } = {}) {
  const executablePath = process.env.CHROMIUM_PATH;
  const browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
    ...(executablePath && { executablePath }),
  });
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (error) => console.log('page error:', error.message));
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    const clock = performance.now.bind(performance);
    let still = false;
    let now = 0;
    let waiting = [];
    performance.now = () => (still ? now : clock());
    window.requestAnimationFrame = (call) =>
      still ? waiting.push(call) : real((t) => (still ? waiting.push(call) : call(t)));
    window.studio = {
      stop: () => {
        now = clock();
        still = true;
      },
      // Lets the page draw once and returns the picture.
      picture: (seconds, quality) => {
        now += seconds * 1000;
        const calls = waiting;
        waiting = [];
        for (const call of calls) call(now);
        return quality ? document.querySelector('canvas').toDataURL('image/jpeg', quality) : '';
      },
    };
  });
  await page.goto(`http://localhost:${process.env.PORT ?? '5199'}/${address}`);
  await page.waitForFunction(() => window.lab?.ready || window.lab?.film, null, {
    timeout: 600_000,
  });
  await page.evaluate(() => window.studio.stop());
  await new Promise((done) => setTimeout(done, 500));
  return {
    page,
    /** `set` runs in the page with the time of the picture before it is drawn. */
    async shoot(folder, times, set, step = 1 / 30, first = 0) {
      mkdirSync(folder, { recursive: true });
      let i = first;
      for (const time of times) {
        const data = await page.evaluate(
          ([source, t, dt]) => {
            // The code comes from the film script beside this file.
            new Function('t', `return (${source})(t)`)(t);
            return window.studio.picture(dt, 0.94);
          },
          [set.toString(), time, step],
        );
        writeFileSync(
          `${folder}/${String(i++).padStart(4, '0')}.jpg`,
          Buffer.from(data.split(',')[1], 'base64'),
        );
      }
    },
    close: () => browser.close(),
  };
}

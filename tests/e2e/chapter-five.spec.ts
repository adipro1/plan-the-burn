import { type Page, expect, test } from '@playwright/test';
import { readSave } from '../../src/game/company/save.ts';
import { devText } from '../../src/text/dev.ts';
import { marsText } from '../../src/text/mars.ts';
import { europaRoomText } from '../../src/text/europa-room.ts';

// Without a graphics card a picture takes up to a second, so everything here gets a lot of time.
const LOADING = 120_000;
test.use({ viewport: { width: 1000, height: 640 } });

const europaOf = async (page: Page) =>
  readSave(await page.evaluate(() => localStorage.getItem('field-to-orbit/9')))?.company.europa;

test('a dive past Europa is flown, and its finds wait for the quiet week', async ({ page }) => {
  test.setTimeout(480_000);
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first();
  await page.goto('/?dev');
  for (const name of [devText.open, devText.spots['at-jupiter']]) {
    await expect(button(name)).toBeVisible({ timeout: LOADING });
    await button(name).dispatchEvent('click');
  }
  const dive = button(europaRoomText.tour.dive);
  await expect(dive).toBeVisible({ timeout: LOADING });
  await dive.dispatchEvent('click');
  // Whatever it asks on the way, the first answer.
  const week = page.getByRole('region', { name: europaRoomText.week.title });
  await expect(async () => {
    for (const next of [
      button(marsText.skip),
      page.getByRole('alertdialog').getByRole('button').first(),
      button(europaRoomText.fine),
    ])
      if (await next.isVisible()) await next.dispatchEvent('click');
    await expect(week).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 300_000 });
  const { tour } = (await europaOf(page)) ?? {};
  expect(tour?.moves.length).toBeGreaterThan(0);
  // A refresh in the middle of it all changes nothing.
  await page.reload();
  expect((await europaOf(page))?.tour?.moves).toEqual(tour?.moves);
  expect(problems).toEqual([]);
});

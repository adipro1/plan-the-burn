import { readFileSync } from 'node:fs';
import { type Page, expect, test } from '@playwright/test';
import { readSave } from '../../src/game/company/save.ts';
import { devText } from '../../src/text/dev.ts';
import { marsText } from '../../src/text/mars.ts';
import { marsRoomText as room } from '../../src/text/mars-room.ts';
import { titleText } from '../../src/text/screens.ts';

// Without a graphics card a picture takes up to a second, so everything here gets a lot of time.
const LOADING = 120_000;
test.use({ viewport: { width: 1000, height: 640 } });
test.beforeEach(() => test.setTimeout(480_000));

const TEST_GAME = 'field-to-orbit/9';
const press = async (page: Page, name: string | RegExp) => {
  const target = page.getByRole('button', {
    name,
    ...(typeof name === 'string' && { exact: true }),
  });
  await expect(target.first()).toBeVisible({ timeout: LOADING });
  await target.first().dispatchEvent('click');
};
const testGame = async (page: Page) =>
  readSave(await page.evaluate((key) => localStorage.getItem(key), TEST_GAME))?.company;
const errorsOf = (page: Page) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  return problems;
};

test('the test menu starts a chapter and leaves the saved games alone', async ({ page }) => {
  const own = readFileSync('tests/saves/busy.json', 'utf8');
  await page.addInitScript((text) => localStorage.setItem('field-to-orbit/1', text), own);
  // Players do not see it.
  await page.goto('/');
  await expect(page.getByRole('button', { name: titleText.saves })).toBeVisible({
    timeout: LOADING,
  });
  await expect(page.getByRole('button', { name: devText.open })).toHaveCount(0);

  await page.goto('/?dev');
  await press(page, devText.open);
  await press(page, devText.spots['before-the-moon-flight']);
  await expect.poll(() => testGame(page), { timeout: LOADING }).toBeTruthy();
  expect((await testGame(page))?.name).toBe('Test 3');
  expect(await page.evaluate(() => localStorage.getItem('field-to-orbit/1'))).toBe(own);
});

test('the rover lands on Mars, and what happened is kept', async ({ page }) => {
  const problems = errorsOf(page);
  await page.goto('/?dev');
  await press(page, devText.open);
  await press(page, devText.spots['before-the-mars-landing']);
  await press(page, room.arrive.watch.rover);
  // Whatever it asks, the first answer. The crew has a plan for every one.
  await expect(async () => {
    const skip = page.getByRole('button', { name: marsText.skip, exact: true });
    if (await skip.isVisible()) await skip.dispatchEvent('click');
    const answer = page.getByRole('alertdialog').getByRole('button').first();
    if (await answer.isVisible()) await answer.dispatchEvent('click');
    await expect(page.getByRole('button', { name: room.told.fine, exact: true })).toBeVisible({
      timeout: 1500,
    });
  }).toPass({ timeout: 300_000 });
  const mars = (await testGame(page))?.mars;
  expect(mars?.told?.kind).toBe('landing');
  await press(page, room.told.fine);
  await expect.poll(async () => (await testGame(page))?.mars?.told).toBeNull();
  expect(problems).toEqual([]);
});

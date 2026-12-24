import { type Page, expect, test } from '@playwright/test';
import { agencyText } from '../../src/text/agency.ts';
import { titleText } from '../../src/text/screens.ts';
import { workshopText } from '../../src/text/workshop.ts';
import { saves } from '../games.ts';
import { layoutProblems } from './layout.ts';

// Nothing may cover, cut off or push out anything that can be pressed, in any window.
const SIZES = [
  { width: 1100, height: 620 },
  { width: 1280, height: 712 },
  { width: 1920, height: 1000 },
] as const;
const LOADING = 120_000;
const SLOW = 60_000;
test.beforeEach(() => test.setTimeout(900_000));

const press = async (page: Page, name: string | RegExp) => {
  const button = page.getByRole('button', {
    name,
    ...(typeof name === 'string' && { exact: true }),
  });
  await expect(button.first()).toBeVisible({ timeout: SLOW });
  await button.first().evaluate((element: HTMLElement) => element.click());
};

/** Looks at what is on the screen in every size, after its short movements have ended. */
async function look(page: Page, where: string): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect
      .poll(() => layoutProblems(page), {
        message: `${where} at ${String(size.width)}`,
        timeout: SLOW,
        intervals: [1500, 1500, 3000],
      })
      .toEqual([]);
  }
}

async function start(page: Page, save: string | undefined): Promise<void> {
  if (save === undefined) throw new Error('This moment never came.');
  await page.setViewportSize(SIZES[0]);
  await page.addInitScript((text) => localStorage.setItem('field-to-orbit/1', text), save);
  await page.goto('/');
  await expect(page.locator('.pennant')).toBeVisible({ timeout: LOADING });
}

test('nothing lies on anything else on the title and in the agency', async ({ page }) => {
  await start(page, saves().busy);
  await look(page, 'title');
  for (const name of [titleText.saves, titleText.settings, titleText.fresh]) {
    await press(page, name);
    await look(page, name);
  }
  await press(page, new RegExp(`^${titleText.goOn}`));
  await expect(page.locator('.dock')).toBeVisible({ timeout: SLOW });
  await look(page, 'land');
  const doors = await page.locator('.dock-button').allTextContents();
  expect(doors.length).toBeGreaterThan(3);
  for (const name of [...doors, new RegExp(`^${agencyText.bar.money}`), agencyText.bar.settings]) {
    await press(page, name);
    await look(page, String(name));
  }
});

test('nothing lies on anything else in the workshop', async ({ page }) => {
  await start(page, saves().busy);
  await press(page, new RegExp(`^${titleText.goOn}`));
  await press(page, agencyText.screens.craft);
  // The dock has a button of the same name.
  await page
    .getByRole('region', { name: agencyText.screens.craft })
    .getByRole('button', { name: workshopText.list.build })
    .first()
    .evaluate((element: HTMLElement) => element.click(), undefined, { timeout: SLOW });
  await expect(page.locator('.ws-card').first()).toBeVisible({ timeout: SLOW });
  await look(page, 'workshop');
  // The first card is the body, which is always there.
  await page
    .locator('.ws-card')
    .first()
    .evaluate((element: HTMLElement) => element.click());
  await expect(page.locator('.ws-part')).toBeVisible({ timeout: SLOW });
  await look(page, 'a part');
});

test('nothing lies on anything else while two people disagree', async ({ page }) => {
  await start(page, saves().scene);
  await press(page, new RegExp(`^${titleText.goOn}`));
  await expect(page.locator('.scene')).toBeVisible({ timeout: SLOW });
  await look(page, 'a question');
});

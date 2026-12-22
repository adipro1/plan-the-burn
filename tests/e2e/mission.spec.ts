import { type Page, expect, test } from '@playwright/test';
import { en } from '../../src/text/en.ts';

const push = (page: Page) => page.getByRole('slider', { name: en.plan.control });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('a player drags the burn, commits and reaches orbit', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(en.plan.hint)).toBeVisible();

  // Grab the handle and pull it slowly to the right until the game says the orbit holds.
  const handle = page.locator('.pull-handle');
  await expect(handle).toBeVisible();
  const box = await handle.boundingBox();
  if (!box) throw new Error('The handle is not on the page.');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  const holds = page.getByText(en.plan.verdicts.good);
  let pulled = 0;
  while (pulled < 500 && !(await holds.isVisible())) await page.mouse.move(x + (pulled += 8), y);
  // The first plan that holds is near the lower limit, so go on to the middle of the range.
  await page.mouse.move(x + pulled + 30, y);
  await expect(holds).toBeVisible();

  // Once the camera has settled, the handle is still under the pointer.
  await expect
    .poll(async () => {
      const now = await handle.boundingBox();
      return now ? Math.abs(now.x + now.width / 2 - (x + pulled + 30)) : Infinity;
    })
    .toBeLessThan(20);
  await page.mouse.up();
  const plan = await push(page).inputValue();

  await button(page, en.plan.commit).click();
  await expect(page.getByRole('heading', { name: en.result.good })).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId('telemetry-altitude')).toHaveText(/^2\d\d km$/);

  await button(page, en.result.again).click();
  await expect(push(page)).toHaveValue(plan);
});

test('a push that is too weak falls back, using only the keyboard', async ({ page }) => {
  await page.goto('/');
  await push(page).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(push(page)).toHaveValue('3');
  // Past the sound button to Commit.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');

  await page.getByRole('button', { name: en.time.skip }).focus();
  for (let i = 0; i < 4; i++) {
    if (await page.getByRole('button', { name: en.time.skip }).isVisible())
      await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  await expect(page.getByRole('heading', { name: en.result.falls })).toBeVisible({
    timeout: 30000,
  });
});

test('time can be paused, sped up and the panels hidden', async ({ page }) => {
  await page.goto('/');
  await push(page).fill('205');
  await button(page, en.plan.commit).click();
  await button(page, en.time.pause).click();
  const next = page.getByTestId('telemetry-next');
  await page.waitForTimeout(200);
  const frozen = await next.textContent();
  await page.waitForTimeout(400);
  await expect(next).toHaveText(frozen ?? '');

  await button(page, en.time.slower).click();
  await expect(page.getByTestId('warp')).toHaveText(/^100?×$/);
  await expect(next).not.toHaveText(frozen ?? '');

  await page.keyboard.press('h');
  await expect(next).toBeHidden();
  await page.keyboard.press('h');
  await expect(next).toBeVisible();
});

test('people who ask for less motion get the same game with a still camera', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const from = page.locator('.pull-from');
  await expect(from).toBeVisible();
  const before = await from.boundingBox();
  await push(page).fill('205');
  await expect(page.getByText(en.plan.verdicts.good)).toBeVisible();
  await page.waitForTimeout(300);
  // A real burn shifts its own middle by a hair, far less than a pixel.
  const after = await from.boundingBox();
  expect(after?.x).toBeCloseTo(before?.x ?? NaN, 0);
  expect(after?.y).toBeCloseTo(before?.y ?? NaN, 0);
});

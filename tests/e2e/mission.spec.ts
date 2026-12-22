import { type Page, expect, test } from '@playwright/test';
import { en } from '../../src/text/en.ts';

const push = (page: Page) => page.getByRole('slider', { name: en.plan.control });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('a player drags the burn, commits and reaches orbit', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(en.plan.hint)).toBeVisible();

  // Drag the handle slowly to the right until the game says the orbit holds.
  const box = await push(page).boundingBox();
  if (!box) throw new Error('The burn control is not on the page.');
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 14, y);
  await page.mouse.down();
  const holds = page.getByText(en.plan.verdicts.good);
  for (let x = 14; x < box.width; x += 8) {
    await page.mouse.move(box.x + x, y);
    if (await holds.isVisible()) break;
  }
  // The first plan that holds is near the lower limit, so go on to the middle of the range.
  const reached = Number(await push(page).inputValue());
  await page.mouse.move(box.x + 14 + ((box.width - 28) * (reached + 22)) / 400, y);
  await page.mouse.up();
  await expect(holds).toBeVisible();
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

  await expect(page.getByTestId('warp')).toHaveText('100×');
  await button(page, en.time.slower).click();
  await expect(page.getByTestId('warp')).toHaveText('10×');
  await expect(next).not.toHaveText(frozen ?? '');

  await page.keyboard.press('h');
  await expect(next).toBeHidden();
  await page.keyboard.press('h');
  await expect(next).toBeVisible();
});

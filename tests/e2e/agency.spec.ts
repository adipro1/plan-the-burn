import { type Page, expect, test } from '@playwright/test';
import { en } from '../../src/text/en.ts';
import { button } from './start.ts';

const STORE = 'plan-the-burn';
// A step that hangs should say so quickly.
test.use({ actionTimeout: 15000 });
test.describe.configure({ mode: 'parallel' });

const strength = (page: Page) => page.getByRole('slider', { name: en.planner.push });

/** Opens headquarters as an agency that has flown the first flight. */
async function open(page: Page): Promise<void> {
  await page.goto('/old.html');
  await page.evaluate(
    ([key]) => localStorage.setItem(key ?? '', '{"version":1,"agency":"Nordlicht"}'),
    [STORE],
  );
  await page.reload();
  await button(page, en.title.continue).click({ timeout: 20000 });
  await expect(page.getByRole('heading', { name: 'Nordlicht' })).toBeVisible();
}

const job = (page: Page, name: string) => page.getByRole('button', { name }).first();

/** Takes the second job and builds a craft that can do it. */
async function build(page: Page): Promise<void> {
  await job(page, en.missions['higher-ground'].name).click();
  await button(page, en.headquarters.design).click();
  await expect(page.getByText(en.workshop.advice.swap('tank', en.parts.tank.m))).toBeVisible();
  await page.getByRole('button', { name: en.parts.slots.tank }).click();
  // The radio button itself is invisible. Players press the row with the picture.
  await page.locator('label', { hasText: en.parts.tank.m }).click();
  await expect(page.getByText(/This can do the job/)).toBeVisible();
}

test('a job from headquarters to its points: build, two burns, research', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('points')).toHaveText(en.headquarters.points(36));
  await build(page);
  await button(page, en.workshop.fly).click();

  await button(page, en.planner.add).click({ timeout: 20000 });
  await strength(page).fill('138');
  await button(page, en.planner.add).click();
  await expect(page.getByRole('combobox', { name: en.planner.place })).toHaveValue('highest');
  await strength(page).fill('136');
  await expect(page.getByTestId('plan')).toHaveText(en.planner.verdicts.good);
  await button(page, en.planner.commit).click();

  // A page that is closed on the way goes on where it was.
  await page.waitForTimeout(3000);
  await page.reload();
  await button(page, en.title.continue).click({ timeout: 20000 });
  await expect(button(page, en.time.skip)).toBeVisible();
  // With the keyboard, because a click waits for a picture that stands still.
  for (let i = 0; i < 20 && !(await page.getByTestId('score').isVisible()); i++) {
    const skip = button(page, en.time.skip);
    if (await skip.isVisible()) await skip.press('Enter', { timeout: 2000 }).catch(() => undefined);
    await page.waitForTimeout(500);
  }
  await expect(page.getByRole('heading', { name: en.result.jobGood })).toBeVisible({
    timeout: 30000,
  });
  await expect(page.getByTestId('gained')).toHaveText(/^\+[5-9]\d research points$/);

  await button(page, en.result.headquarters).click();
  await page.getByRole('tab', { name: en.headquarters.research }).click();
  await button(page, en.research.learn).click();
  await expect(button(page, en.research.giveBack)).toBeVisible();
  const left = await page.getByTestId('points').textContent();
  // Everything is still there after a reload.
  await page.reload();
  await button(page, en.title.continue).click({ timeout: 20000 });
  await expect(page.getByTestId('points')).toHaveText(left ?? '');
  await expect(job(page, en.missions['fixed-star'].name)).toContainText(en.headquarters.open);
});

test('burns are put on the path and pulled with the mouse', async ({ page }) => {
  await open(page);
  await build(page);
  await button(page, en.workshop.fly).click();
  await expect(page.getByTestId('plan')).toHaveText(en.planner.empty, { timeout: 20000 });
  // Let the camera arrive. The craft is on the path, so a burn fits a little ahead of it.
  const craft = page.locator('[data-marker="craft"] svg');
  await expect(craft).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(4000);
  const at = await craft.boundingBox();
  if (!at) throw new Error('The craft is not on the page.');
  await page.mouse.move(at.x + at.width / 2 + 14, at.y + at.height / 2 - 10);
  const here = page.locator('[data-marker="ghost"] .mark-label');
  await expect(here).toBeVisible();
  await page.mouse.down();
  await page.mouse.up();
  await expect(strength(page)).toHaveValue('0');

  const handle = page.locator('[data-marker="burn-0"] [data-handle]');
  await page.waitForTimeout(500);
  const box = await handle.boundingBox();
  if (!box) throw new Error('The handle is not on the page.');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let by = 10; by <= 120; by += 10) await page.mouse.move(x + by, y + by / 4);
  await page.mouse.up();
  expect(Number(await strength(page).inputValue())).toBeGreaterThan(20);

  await button(page, en.planner.remove).click();
  await expect(page.getByTestId('plan')).toHaveText(en.planner.empty);
});

test('parts and jobs that are not open yet cannot be chosen', async ({ page }) => {
  await open(page);
  await build(page);
  // The larger tanks are not researched.
  await expect(page.getByRole('radio', { name: en.parts.tank.l })).toBeDisabled();
  await expect(button(page, en.workshop.fly)).toBeEnabled();
  await button(page, en.workshop.back).click();
  await expect(job(page, en.missions['fixed-star'].name)).toContainText(
    en.headquarters.lockedBy(en.missions['higher-ground'].name),
  );
});

import { devices, expect, test } from '@playwright/test';
import { en } from '../../src/text/en.ts';
import { arrive, button, push } from './start.ts';

test('the launch film plays to its end and the flight begins paused', async ({ page }) => {
  await page.goto('/old.html');
  // The title shows one button and nothing else to press.
  await expect(button(page, en.title.launch)).toBeEnabled({ timeout: 20000 });
  await expect(page.getByRole('button')).toHaveCount(1);
  await button(page, en.title.launch).click();
  await expect(button(page, en.launch.skip)).toBeVisible();
  await expect(push(page)).toBeAttached({ timeout: 30000 });
  await expect(page.getByText(en.radio.calls.arrival('229 km')).first()).toBeAttached();
  await expect(page.getByTestId('telemetry-altitude')).toHaveText('229 km');
});

test('no sound is prepared before the first click', async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor() {
        super();
        document.documentElement.dataset['sound'] = 'yes';
      }
    };
  });
  await page.goto('/old.html');
  await expect(button(page, en.title.launch)).toBeEnabled({ timeout: 20000 });
  expect(await page.locator('html').getAttribute('data-sound')).toBeNull();
  await button(page, en.title.launch).click();
  await expect(page.locator('html')).toHaveAttribute('data-sound', 'yes');
});

test('naming the agency is offered after success and survives a reload', async ({ page }) => {
  await arrive(page);
  await push(page).fill('205');
  await button(page, en.plan.commit).click();
  await button(page, en.result.next).click({ timeout: 30000 });
  await expect(button(page, en.naming.done)).toBeDisabled();
  await page.getByLabel(en.naming.field).fill('  Nordlicht   Space ');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Nordlicht Space' })).toBeVisible();

  await button(page, en.credits.open).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await button(page, en.credits.close).click();

  await button(page, en.founded.again).click();
  await expect(push(page)).toHaveValue('205');

  // It is remembered: the next visit goes to the agency instead of the launch.
  await page.goto('/old.html');
  await button(page, en.title.continue).click({ timeout: 20000 });
  await expect(page.getByRole('heading', { name: 'Nordlicht Space' })).toBeVisible();

  // From there the first flight can be flown again, and nobody asks for a name.
  await page.getByRole('button', { name: en.missions['first-orbit'].name }).click();
  await button(page, en.headquarters.fly).click();
  await push(page).fill('205');
  await button(page, en.plan.commit).click();
  await expect(button(page, en.result.again)).toBeVisible({ timeout: 30000 });
  await expect(button(page, en.result.headquarters)).toBeVisible();
  await expect(button(page, en.result.next)).toBeHidden();
});

test('the game also runs inside another page, as on itch.io', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 412, height: 800 });
  await page.setContent(
    `<iframe src="${baseURL}/old.html" allow="autoplay; fullscreen" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>`,
  );
  const game = page.frameLocator('iframe');
  const press = (name: string) => game.getByRole('button', { name, exact: true });
  await press(en.title.launch).click({ timeout: 20000 });
  await press(en.launch.skip).click();
  await game.getByRole('slider').fill('205');
  await press(en.plan.commit).click();
  await press(en.result.next).click({ timeout: 30000 });
  await game.getByLabel(en.naming.field).fill('Nordlicht');
  await press(en.naming.done).click();
  await expect(game.getByRole('heading', { name: 'Nordlicht' })).toBeVisible();
  // The link of the inner page would be the wrong one to share.
  await expect(press(en.founded.copy)).toBeHidden();
});

test('a broken save does not stop the game', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('plan-the-burn', '{"version":1,"agency":'));
  await arrive(page);
  await expect(push(page)).toHaveValue('0');
});

test.describe('on a phone', () => {
  const { viewport, userAgent, hasTouch, isMobile } = devices['Pixel 7'];
  test.use({ viewport, userAgent, hasTouch, isMobile });

  test('everything fits and every control is big enough for a thumb', async ({ page }) => {
    await arrive(page);
    const checkSizes = async () => {
      const sizes = await page
        .locator('main button:visible, main input:visible')
        .evaluateAll((all) =>
          all.map((element) => {
            const { width, height, right, bottom } = element.getBoundingClientRect();
            return { width, height, right, bottom, name: element.textContent };
          }),
        );
      expect(sizes.length).toBeGreaterThan(1);
      for (const size of sizes) {
        expect(size.width, size.name ?? '').toBeGreaterThanOrEqual(44);
        expect(size.height, size.name ?? '').toBeGreaterThanOrEqual(44);
        expect(size.right, size.name ?? '').toBeLessThanOrEqual(viewport.width);
        expect(size.bottom, size.name ?? '').toBeLessThanOrEqual(viewport.height);
      }
    };
    await checkSizes();
    await push(page).fill('205');
    await button(page, en.plan.commit).tap();
    await checkSizes();
    await button(page, en.result.next).tap({ timeout: 30000 });
    await checkSizes();
    await page.getByLabel(en.naming.field).fill('Nordlicht');
    await button(page, en.naming.done).tap();
    await expect(page.getByText(en.founded.phone)).toBeVisible();
    await expect(button(page, en.founded.copy)).toBeVisible();
    await checkSizes();
  });
});

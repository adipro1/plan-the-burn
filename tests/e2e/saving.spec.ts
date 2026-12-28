import { type FrameLocator, type Page, expect, test } from '@playwright/test';
import { readSave } from '../../src/game/company/save.ts';
import { agencyText, lessonText } from '../../src/text/agency.ts';
import { savingText as text, titleText } from '../../src/text/screens.ts';

// Without a graphics card a picture takes up to a second, so everything here gets a lot of time.
const LOADING = 120_000;
const SLOW = 60_000;
test.use({ viewport: { width: 1000, height: 640 } });
test.beforeEach(() => test.setTimeout(600_000));

const press = async (where: Page | FrameLocator, name: string) => {
  const target = where.getByRole('button', { name, exact: true });
  await expect(target).toBeVisible({ timeout: LOADING });
  await target.dispatchEvent('click');
};

/** As on itch.io with blocked cookies: inside another page the browser forbids to keep anything. */
test('a game that cannot be saved inside a page moves to its own window', async ({ page }) => {
  await page.context().addInitScript(() => {
    if (window.self !== window.top)
      Object.defineProperty(window, 'localStorage', {
        get: () => {
          throw new DOMException('Denied', 'SecurityError');
        },
      });
  });
  await page.route('**/around.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<iframe src="/" style="border:0;width:980px;height:600px"></iframe>',
    }),
  );
  await page.goto('/around.html');
  const game = page.frameLocator('iframe');
  // It is said before anybody has something to lose.
  await expect(game.getByRole('button', { name: text.own })).toBeVisible({ timeout: LOADING });
  await press(game, titleText.fresh);
  await press(game, agencyText.start.begin);
  await expect(game.getByText(text.inside)).toBeVisible({ timeout: SLOW });

  // The box can be closed, and a small sign brings it back.
  await press(game, text.close);
  await expect(game.getByText(text.inside)).toHaveCount(0);
  await press(game, text.sign);
  await expect(game.getByText(text.inside)).toBeVisible();

  const opened = page.waitForEvent('popup');
  await game.getByRole('button', { name: text.own }).click({ timeout: SLOW });
  const own = await opened;
  await expect(own.getByRole('heading', { name: lessonText.hall.title })).toBeVisible({
    timeout: LOADING,
  });
  await expect(own.getByText(text.inside)).toHaveCount(0);
  const kept = await own.evaluate(() => localStorage.getItem('field-to-orbit/1'));
  expect(readSave(kept)?.company.name).toBe(agencyText.start.suggestion);

  // Only one of them goes on.
  await expect(game.getByRole('alertdialog', { name: text.moved })).toBeVisible({ timeout: SLOW });
  await press(game, text.stay);
  await expect(game.getByRole('alertdialog')).toHaveCount(0);
  await expect(game.getByText(text.inside)).toBeVisible();
});

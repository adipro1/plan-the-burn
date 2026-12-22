import { expect, test } from '@playwright/test';
import { GAME_NAME, en } from '../../src/text/en.ts';

test('the page opens with the right name, background and fonts', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });

  await page.goto('/');
  await expect(page).toHaveTitle(GAME_NAME);
  await expect(page.getByRole('heading', { name: en.mission.name })).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(11, 12, 14)');

  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
  expect(loaded.join()).toContain('IBM Plex Sans');
  expect(loaded.join()).toContain('IBM Plex Mono');
  expect(problems).toEqual([]);
});

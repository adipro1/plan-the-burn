import { expect, test } from '@playwright/test';
import { GAME_NAME } from '../../src/text/en.ts';
import { arrive } from './start.ts';

test('the page opens with the right name, background and fonts', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });

  await page.goto('/old.html');
  await expect(page).toHaveTitle(GAME_NAME);
  await expect(page.getByRole('heading', { name: GAME_NAME })).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(11, 12, 14)');

  await arrive(page);
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
  expect(loaded.join()).toContain('Field Sans');
  expect(loaded.join()).toContain('Field Mono');
  expect(problems).toEqual([]);
});

import { expect, test } from '@playwright/test';
import { marsText as text } from '../../src/text/mars.ts';

test('the landing trial on Mars runs from the button to the end', async ({ page }) => {
  test.setTimeout(150_000);
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  // Seed 4 with these answers: the river, by the book, twisted lines that turn back, take it.
  await page.goto('/mars.html?seed=4');
  await expect(page.getByText(text.honest)).toBeVisible({ timeout: 90_000 });
  await page.getByRole('button', { name: text.start }).click();
  await page.getByRole('button', { name: text.skip }).click();
  // The three photos of the places stand in their buttons, and nothing covers the names.
  const places = page.getByRole('alertdialog').getByRole('button');
  await expect(places).toHaveCount(3, { timeout: 20_000 });
  for (const place of await places.all()) {
    const button = await place.boundingBox();
    const photo = await place.locator('canvas').boundingBox();
    expect(photo?.width).toBeLessThan(button?.width ?? 0);
    expect(photo?.height).toBeLessThan(button?.height ?? 0);
  }
  await page.keyboard.press('3');
  await expect(page.getByRole('alertdialog')).toBeHidden({ timeout: 20_000 });
  for (const key of ['2', '1', '1']) {
    await page.getByRole('button', { name: text.skip }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible({ timeout: 20_000 });
    await page.keyboard.press(key);
    await expect(page.getByRole('alertdialog')).toBeHidden({ timeout: 20_000 });
  }
  await page.getByRole('button', { name: text.skip }).click();
  await expect(page.getByRole('heading', { name: 'We are on Mars' })).toBeVisible({
    timeout: 40_000,
  });
  await expect(page.getByRole('button', { name: text.again })).toBeVisible();
  expect(problems).toEqual([]);
});

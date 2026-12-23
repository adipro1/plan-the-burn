import { type Page, expect } from '@playwright/test';
import { en } from '../../src/text/en.ts';

export const push = (page: Page) => page.getByRole('slider', { name: en.plan.control });
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Opens the page, starts the launch and skips the film, as an impatient player would. */
export async function arrive(page: Page): Promise<void> {
  await page.goto('/old.html');
  await button(page, en.title.launch).click({ timeout: 20000 });
  await button(page, en.launch.skip).click();
  await expect(push(page)).toBeAttached();
}

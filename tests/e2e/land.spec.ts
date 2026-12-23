import { type Locator, type Page, expect, test } from '@playwright/test';
import { LOOK_TEST_FLIGHT } from '../../src/data/rocket.ts';
import { en } from '../../src/text/en.ts';
import { NEW_NAME, landText as text } from '../../src/text/land.ts';
import { km } from '../../src/ui/format.ts';

// Without a graphics card a picture takes up to a second, so everything here gets a lot of time.
const LOADING = 120_000;
const SLOW = 60_000;
test.use({ viewport: { width: 800, height: 560 } });
test.beforeEach(() => test.setTimeout(400_000));

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
/** Clicks without waiting for the button to stand still, because the names move with the picture. */
async function press(target: Locator): Promise<void> {
  await expect(target).toBeVisible({ timeout: SLOW });
  await target.evaluate((element: HTMLElement) => element.click());
}

/** Opens the page, waits for the island and returns the list that collects all errors. */
async function openLand(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await page.goto('/');
  await expect(button(page, text.launch.watch)).toBeVisible({ timeout: LOADING });
  return problems;
}

test('the land opens without errors and shows its credits', async ({ page }) => {
  const problems = await openLand(page);
  await expect(page).toHaveTitle(NEW_NAME);
  await expect(heading(page, text.launch.title)).toBeVisible();
  await expect(page.getByText(text.failed)).toHaveCount(0);

  await press(button(page, text.credits));
  const credits = page.getByRole('dialog', { name: en.credits.title });
  await expect(credits).toBeVisible({ timeout: SLOW });
  await press(credits.getByRole('button', { name: en.credits.close, exact: true }));
  await expect(credits).toHaveCount(0, { timeout: SLOW });
  expect(problems).toEqual([]);
});

test('a building can be visited and left again', async ({ page }) => {
  const problems = await openLand(page);
  for (const place of [text.places.office, text.places.hall]) {
    await press(button(page, place.name));
    await expect(heading(page, place.name)).toBeVisible({ timeout: SLOW });
    await expect(page.getByText(place.text)).toBeVisible();
    await press(button(page, text.back));
    await expect(heading(page, text.launch.title)).toBeVisible({ timeout: SLOW });
    await expect(button(page, text.back)).toHaveCount(0);
  }
  expect(problems).toEqual([]);
});

test('the slider changes the time of day', async ({ page }) => {
  const problems = await openLand(page);
  const slider = page.getByRole('slider', { name: text.time });
  await expect(page.getByText(text.hour(9), { exact: true })).toBeVisible();
  for (const hour of [20.5, 6.25]) {
    await slider.fill(String(hour), { timeout: SLOW });
    await expect(page.getByText(text.hour(hour), { exact: true })).toBeVisible({ timeout: SLOW });
  }
  expect(problems).toEqual([]);
});

test('a launch goes from the pad to orbit and back to the land', async ({ page }) => {
  const problems = await openLand(page);
  await press(button(page, text.launch.watch));
  await expect(page.getByText(text.launch.ready)).toBeVisible({ timeout: SLOW });
  await press(button(page, text.launch.go));

  const clock = page.getByText(/^T[−+]\d+:\d\d$/);
  const seconds = async () => {
    const [, sign, minutes, rest] =
      /^T(.)(\d+):(\d\d)$/.exec((await clock.textContent()) ?? '') ?? [];
    return (sign === '+' ? 1 : -1) * (Number(minutes) * 60 + Number(rest));
  };
  const height = page.getByRole('definition').first();
  const kilometres = async () => Number.parseFloat((await height.textContent()) ?? '');

  await expect(page.getByText(text.launch.height, { exact: true })).toBeVisible({ timeout: SLOW });
  const start = await seconds();
  expect(start).toBeLessThan(0);
  expect(await kilometres()).toBe(0);
  // The clock runs through the countdown, and then the rocket climbs by itself.
  await expect.poll(seconds, { timeout: SLOW * 2 }).toBeGreaterThan(start + 3);
  await expect.poll(kilometres, { timeout: SLOW * 4 }).toBeGreaterThan(0);
  expect(await seconds()).toBeGreaterThan(0);

  await press(button(page, text.launch.skip));
  await expect(heading(page, text.done.title)).toBeVisible({ timeout: SLOW * 2 });
  // The numbers of the flight, not only the sentence around them.
  const [, speed, round] =
    /up at (.+) km\/h and goes round the Earth once every (.+)\.$/.exec(
      (await page.getByText(`It flies ${km(LOOK_TEST_FLIGHT.altitude)} up at`).textContent()) ?? '',
    ) ?? [];
  expect(Number(speed?.replace(/\D/g, ''))).toBeGreaterThan(27_300);
  expect(Number(speed?.replace(/\D/g, ''))).toBeLessThan(27_700);
  expect(round).toBe('1 h 34 min');

  await press(button(page, text.done.home));
  await expect(button(page, text.launch.watch)).toBeVisible({ timeout: SLOW });
  expect(problems).toEqual([]);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });

  test('the page says kindly that it needs a computer', async ({ page }) => {
    await page.goto('/');
    await expect(heading(page, text.phone.title)).toBeVisible();
    await expect(page.getByText(text.phone.text)).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);

    await button(page, text.phone.anyway).tap();
    await expect(page.getByText(text.phone.text)).toHaveCount(0);
    await expect(page.locator('canvas')).toBeAttached({ timeout: SLOW });
  });
});

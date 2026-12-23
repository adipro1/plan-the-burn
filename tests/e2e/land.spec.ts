import { type Locator, type Page, expect, test } from '@playwright/test';
import { flyNext, nextFlight, play } from '../../src/game/company/company.ts';
import { writeSave } from '../../src/game/company/save.ts';
import { agencyText, buildingText, stepText } from '../../src/text/agency.ts';
import { en } from '../../src/text/en.ts';
import { NEW_NAME, landText as text } from '../../src/text/land.ts';
import { km } from '../../src/ui/format.ts';
import { toTheLaunch } from '../first-launch.ts';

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

/** Opens the page, waits for the land and returns the list that collects all errors. */
async function openLand(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await page.goto('/');
  await expect(heading(page, agencyText.start.title)).toBeVisible({ timeout: LOADING });
  return problems;
}

/** Starts a new game in the empty field. */
async function begin(page: Page): Promise<string[]> {
  const problems = await openLand(page);
  await press(button(page, agencyText.start.begin));
  await expect(page.getByText(agencyText.start.suggestion)).toBeVisible({ timeout: SLOW });
  return problems;
}

const build = stepText({ kind: 'build', building: 'hall' });
const hall = buildingText('hall').name;

test('the empty field opens without errors and shows its credits', async ({ page }) => {
  const problems = await begin(page);
  await expect(page).toHaveTitle(NEW_NAME);
  await expect(button(page, agencyText.empty)).toHaveCount(4);
  await expect(page.getByText(text.failed)).toHaveCount(0);

  await press(button(page, agencyText.screens.settings));
  await press(button(page, text.credits));
  const credits = page.getByRole('dialog', { name: en.credits.title });
  await expect(credits).toBeVisible({ timeout: SLOW });
  await press(credits.getByRole('button', { name: en.credits.close, exact: true }));
  await expect(credits).toHaveCount(0, { timeout: SLOW });
  expect(problems).toEqual([]);
});

test('the hall is built, visited and still there after loading again', async ({ page }) => {
  const problems = await begin(page);
  await press(button(page, build.button ?? ''));
  await press(button(page, agencyText.build.place).first());
  const site = page.getByRole('button', { name: new RegExp(`^${hall}, `) });
  await expect(site).toBeAttached({ timeout: SLOW });
  await expect(page.getByText(stepText({ kind: 'sign' }).text)).toBeVisible({ timeout: SLOW });
  // The launch pad can be visited too, and the view comes back.
  await press(button(page, agencyText.pad));
  await press(button(page, text.back));
  await expect(button(page, text.back)).toHaveCount(0, { timeout: SLOW });
  await press(site);
  await expect(heading(page, hall)).toBeVisible({ timeout: SLOW });

  await page.reload();
  await expect(site).toBeVisible({ timeout: LOADING });
  await expect(button(page, agencyText.empty)).toHaveCount(3);
  expect(problems).toEqual([]);
});

test('a broken save starts a new game instead of an error', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('field-to-orbit', '{"version":1,'));
  const problems = await openLand(page);
  await expect(page.getByText(agencyText.start.broken)).toBeVisible();
  expect(problems).toEqual([]);
});

test('the slider changes the time of day', async ({ page }) => {
  const problems = await begin(page);
  await press(button(page, agencyText.screens.settings));
  const slider = page.getByRole('slider', { name: text.time });
  await expect(page.getByText(text.hour(9), { exact: true })).toBeVisible({ timeout: SLOW });
  for (const hour of [20.5, 6.25]) {
    await slider.fill(String(hour), { timeout: SLOW });
    await expect(page.getByText(text.hour(hour), { exact: true })).toBeVisible({ timeout: SLOW });
  }
  expect(problems).toEqual([]);
});

/** A game on the evening before its first launch, which will go well. */
function eveBeforeLaunch(): string {
  for (let seed = 1; seed < 50; seed++) {
    const { company } = toTheLaunch(seed);
    const flight = nextFlight(company);
    if (!flight || flyNext(company)?.reports[0]?.outcome !== 'success') continue;
    const eve = play(company, flight.day - 1);
    return writeSave({ company: eve, seen: eve.nextId });
  }
  throw new Error('No launch went well.');
}

test('the first launch goes from the pad to orbit, is paid, and ends on the land', async ({
  page,
}) => {
  await page.addInitScript(
    (save) => localStorage.setItem('field-to-orbit', save),
    eveBeforeLaunch(),
  );
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/');
  await expect(button(page, agencyText.bar.speeds[1])).toBeVisible({ timeout: LOADING });
  await press(button(page, agencyText.bar.speeds[1]));
  await press(button(page, agencyText.launch.watch));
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
  await expect(heading(page, agencyText.result.titles.success)).toBeVisible({ timeout: SLOW * 2 });
  // The numbers of the flight, not only the sentence around them.
  const [, speed, round] =
    /up at (.+) km\/h and goes round the Earth once every (.+)\.$/.exec(
      (await page.getByText(`It flies ${km(500)} up at`).textContent()) ?? '',
    ) ?? [];
  expect(Number(speed?.replace(/\D/g, ''))).toBeGreaterThan(27_300);
  expect(Number(speed?.replace(/\D/g, ''))).toBeLessThan(27_700);
  expect(round).toBe('1 h 35 min');

  await expect(page.getByText(agencyText.result.pay)).toBeVisible();
  await press(button(page, agencyText.result.home));
  await expect(button(page, agencyText.screens.jobs)).toBeVisible({ timeout: SLOW });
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

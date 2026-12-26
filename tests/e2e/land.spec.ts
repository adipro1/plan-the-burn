import { type Locator, type Page, expect, test } from '@playwright/test';
import { CASES } from '../../src/data/company/troubles.ts';
import { flyNext, nextFlight, play } from '../../src/game/company/company.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import { agencyText, buildingText, lessonText } from '../../src/text/agency.ts';
import { flightText, troubleText } from '../../src/text/flight.ts';
import { chapterTwoText } from '../../src/text/chapter-two.ts';
import { homeText } from '../../src/text/home.ts';
import { ownFlightText } from '../../src/text/own-flight.ts';
import { en } from '../../src/text/en.ts';
import { NEW_NAME, landText as text } from '../../src/text/land.ts';
import { soundText } from '../../src/text/sound.ts';
import { photoText } from '../../src/text/jobs.ts';
import { savesText, titleText } from '../../src/text/screens.ts';
import { km } from '../../src/ui/format.ts';
import { toTheLaunch } from '../first-launch.ts';
import { badEve, capsuleEve, troubledEve } from '../games.ts';

// Without a graphics card a picture takes up to a second, so everything here gets a lot of time.
const LOADING = 120_000;
const SLOW = 60_000;
test.use({ viewport: { width: 800, height: 560 } });
test.beforeEach(() => test.setTimeout(900_000));

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
/** Clicks without waiting for the button to stand still, because the names move with the picture. */
async function press(target: Locator): Promise<void> {
  await expect(target).toBeVisible({ timeout: SLOW });
  await target.evaluate((element: HTMLElement) => element.click());
}

/** Opens the page, waits for the title over the land and returns the list that collects all errors. */
async function openLand(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await page.goto('/');
  await expect(button(page, titleText.settings)).toBeVisible({ timeout: LOADING });
  return problems;
}

/** Starts a new game in the empty field. */
async function begin(page: Page): Promise<string[]> {
  const problems = await openLand(page);
  await press(button(page, titleText.fresh));
  await expect(heading(page, agencyText.start.title)).toBeVisible({ timeout: SLOW });
  await press(button(page, agencyText.start.begin));
  await expect(page.getByText(agencyText.start.suggestion)).toBeVisible({ timeout: SLOW });
  return problems;
}

/** The one thing that the game asks for right now. */
const task = (page: Page) => page.locator('.guide').getByRole('heading');
const doTask = (page: Page) => press(page.locator('.guide .action-tag'));

test('the empty field opens without errors and shows its credits', async ({ page }) => {
  const problems = await begin(page);
  await expect(page).toHaveTitle(NEW_NAME);
  // Nothing but the first task: no menu and no other button to press.
  await expect(task(page)).toHaveText(lessonText.hall.title);
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.locator('.guide').getByRole('button')).toHaveCount(1);
  await expect(page.getByText(text.failed)).toHaveCount(0);

  await press(button(page, agencyText.bar.settings));
  await press(button(page, text.credits));
  const credits = page.getByRole('dialog', { name: en.credits.title });
  await expect(credits).toBeVisible({ timeout: SLOW });
  await press(credits.getByRole('button', { name: en.credits.close, exact: true }));
  await expect(credits).toHaveCount(0, { timeout: SLOW });
  expect(problems).toEqual([]);
});

/** What the browser keeps of the game in a slot. */
const saved = async (page: Page, slot = 1) =>
  readSave(await page.evaluate((key) => localStorage.getItem(key), `field-to-orbit/${slot}`))
    ?.company;

/** Drags the card that the game asks for onto the satellite, along the way that the hand shows. */
async function dragPart(page: Page): Promise<void> {
  const hand = page.locator('.ws-hand');
  await expect(hand).toBeAttached({ timeout: SLOW });
  const way = () =>
    hand.evaluate((element) => {
      const { left, top } = element.style;
      const [x, y] = ['--to-x', '--to-y'].map((name) => element.style.getPropertyValue(name));
      return [left, top, x, y].map((length) => Number.parseFloat(length ?? ''));
    });
  // The camera is still on its way into the room. The card itself always bobs by about 4 pixels.
  let before: number[] = [];
  await expect
    .poll(
      async () => {
        const now = await way();
        const calm = now.every((value, i) => Math.abs(value - (before[i] ?? NaN)) < 6);
        before = now;
        return calm;
      },
      { timeout: SLOW, intervals: [2000] },
    )
    .toBe(true);
  const [x = NaN, y = NaN, right = NaN, down = NaN] = before;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (const share of [0.3, 0.7, 1]) await page.mouse.move(x + right * share, y + down * share);
  // One picture has to be drawn with the part in the hand.
  await page.waitForTimeout(3000);
  await page.mouse.up();
}

test('a new game goes from the title to the first satellite in orbit, also after loading again', async ({
  page,
}) => {
  const problems = await begin(page);
  await doTask(page);
  await expect(task(page)).toHaveText(lessonText.job.title, { timeout: SLOW * 2 });
  await doTask(page);
  await expect(task(page)).toHaveText(lessonText.team.title, { timeout: SLOW });

  await page.reload();
  await expect(task(page)).toHaveText(lessonText.team.title, { timeout: LOADING });
  const badges = page.locator('.guide .badge');
  await expect(badges).toHaveCount(2);
  await press(badges.last());
  // The first part is dragged onto the satellite, the others are fitted with the button.
  const lines = Object.values(lessonText.design.parts).map(([line]) => line);
  await expect(task(page)).toHaveText(lines[0] ?? '', { timeout: SLOW });
  await dragPart(page);
  for (const line of lines.slice(1)) {
    await expect(task(page)).toHaveText(line, { timeout: SLOW });
    await doTask(page);
  }
  await expect(task(page)).toHaveText(lessonText.design.done, { timeout: SLOW });
  await doTask(page);
  await expect(task(page)).toHaveText(lessonText.send.title, { timeout: SLOW * 4 });
  await doTask(page);
  // Nobody has to ask for the first launch. The rocket is on the pad when its day has come.
  await expect(page.getByText(text.launch.ready)).toBeVisible({ timeout: SLOW * 4 });
  await press(button(page, text.launch.go));
  await press(button(page, text.launch.skip));
  // The first success is in the newspaper, and then the patch of the first goal comes home.
  await press(button(page, flightText.paper.close));
  await expect(heading(page, flightText.result.titles.first)).toBeVisible({ timeout: SLOW * 2 });
  await expect(page.locator('.goal-reached')).toBeVisible();
  await press(button(page, flightText.result.home));
  await expect(button(page, agencyText.screens.jobs)).toBeVisible({ timeout: SLOW });
  const company = await saved(page);
  expect(company?.name).toBe(agencyText.start.suggestion);
  expect(company?.reports.map(({ outcome }) => outcome)).toEqual(['success']);
  expect(problems).toEqual([]);
});

test('a broken save is shown as broken, and a new game starts beside it', async ({ page }) => {
  const broken = '{"version":1,';
  await page.addInitScript((save) => {
    if (!localStorage.getItem('field-to-orbit/1')) localStorage.setItem('field-to-orbit', save);
  }, broken);
  const problems = await openLand(page);
  // The title says so already, and the list says that the other games are fine.
  const list = page.getByRole('button', { name: titleText.saves });
  await expect(list).toContainText(savesText.broken);
  await press(list);
  await expect(heading(page, savesText.broken)).toBeVisible({ timeout: SLOW });
  await expect(page.getByText(savesText.empty, { exact: true })).toHaveCount(3);
  await press(button(page, titleText.fresh));
  await press(button(page, agencyText.start.begin));
  await expect(task(page)).toHaveText(lessonText.hall.title, { timeout: SLOW });
  // The broken one is still there, letter by letter, for whoever can repair it.
  expect(await page.evaluate(() => localStorage.getItem('field-to-orbit/1'))).toBe(broken);
  expect((await saved(page, 2))?.name).toBe(agencyText.start.suggestion);
  expect(problems).toEqual([]);
});

test('the settings change the volume and the time of day', async ({ page }) => {
  const problems = await begin(page);
  await press(button(page, agencyText.bar.settings));
  const volume = page.getByRole('slider', { name: soundText.all });
  await volume.fill('0.2', { timeout: SLOW });
  await expect(volume).toHaveValue('0.2');
  const slider = page.getByRole('slider', { name: text.time });
  await expect(page.getByText(text.hour(9), { exact: true })).toBeVisible({ timeout: SLOW });
  for (const hour of [20.5, 6.25]) {
    await slider.fill(String(hour), { timeout: SLOW });
    await expect(page.getByText(text.hour(hour), { exact: true })).toBeVisible({ timeout: SLOW });
  }
  // The next visit remembers it.
  await page.reload();
  await expect(task(page)).toHaveText(lessonText.hall.title, { timeout: LOADING });
  await press(button(page, agencyText.bar.settings));
  await expect(volume).toHaveValue('0.2', { timeout: SLOW });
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
  // The only game of an older version, from before there were four places for games.
  const old = eveBeforeLaunch();
  await page.addInitScript((save) => {
    if (!localStorage.getItem('field-to-orbit/1')) localStorage.setItem('field-to-orbit', save);
  }, old);
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/');
  await expect(button(page, titleText.settings)).toBeVisible({ timeout: LOADING });
  // It has moved into the first place, letter by letter.
  expect(
    await page.evaluate(() =>
      ['', '/1', '/2'].map((slot) => localStorage.getItem(`field-to-orbit${slot}`)),
    ),
  ).toEqual([null, old, null]);
  await press(page.locator('.pennant .action-tag'));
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
  // The first success is in the newspaper.
  await press(button(page, flightText.paper.close));
  await expect(heading(page, flightText.result.titles.first)).toBeVisible({ timeout: SLOW * 2 });
  // The numbers of the flight, not only the sentence around them.
  const [, speed, round] =
    /up at (.+) km\/h and goes round the Earth once every (.+)\.$/.exec(
      (await page.getByText(`It flies ${km(500)} up at`).textContent()) ?? '',
    ) ?? [];
  expect(Number(speed?.replace(/\D/g, ''))).toBeGreaterThan(27_300);
  expect(Number(speed?.replace(/\D/g, ''))).toBeLessThan(27_700);
  expect(round).toBe('1 h 35 min');

  await expect(page.getByText(flightText.result.pay)).toBeVisible();
  await press(button(page, flightText.result.home));
  await expect(button(page, agencyText.screens.jobs)).toBeVisible({ timeout: SLOW });
  // The rest of the agency opens little by little.
  await expect(button(page, agencyText.screens.research)).toHaveCount(0);

  // A building opens when it is clicked, and the pad can be visited.
  await press(button(page, buildingText('hall').name));
  await expect(heading(page, agencyText.screens.craft)).toBeVisible({ timeout: SLOW });
  await press(button(page, agencyText.close));
  await press(button(page, agencyText.pad));
  await press(button(page, text.back));
  await expect(button(page, text.back)).toHaveCount(0, { timeout: SLOW });
  expect(problems).toEqual([]);
});

/** Goes on with a game on the evening before a launch. */
async function openEve(page: Page, save: string): Promise<string[]> {
  await page.addInitScript((game) => {
    if (!localStorage.getItem('field-to-orbit/1')) localStorage.setItem('field-to-orbit/1', game);
  }, save);
  const problems = await openLand(page);
  await press(page.locator('.pennant .action-tag'));
  await expect(heading(page, agencyText.launch.title)).toBeVisible({ timeout: SLOW });
  return problems;
}

test('trouble in flight waits for an answer, asks the same after loading again, and counts', async ({
  page,
}) => {
  const { save, plan, after } = troubledEve();
  const words = troubleText(plan.trouble ?? '');
  const at = plan.options.findIndex(({ key }) => after(key).outcome === 'success');
  const good = plan.options[at]?.key ?? '';
  const problems = await openEve(page, save);
  const question = page.getByRole('alertdialog', { name: words?.says ?? '' });
  const fly = async () => {
    await press(button(page, agencyText.launch.watch));
    await expect(page.getByText(text.launch.ready)).toBeVisible({ timeout: SLOW });
    await press(button(page, text.launch.go));
    // Skipping never jumps over a question.
    await press(button(page, text.launch.skip));
    await expect(question).toBeVisible({ timeout: SLOW });
  };
  await fly();
  await expect(question.getByRole('button')).toHaveCount(plan.options.length);
  await page.reload();
  await expect(heading(page, agencyText.launch.title)).toBeVisible({ timeout: LOADING });
  // The dice are part of the save: the same trouble with the same chances.
  const reports = after(good);
  expect((await saved(page))?.crafts.find(({ id }) => id === reports.craft)?.flight).toEqual(plan);
  await fly();
  await press(question.getByRole('button').nth(at));
  await expect(question).toHaveCount(0, { timeout: SLOW });
  await expect
    .poll(
      async () => {
        // The trouble can come so late that the flight ends before anybody skips.
        const skip = button(page, text.launch.skip);
        if (await skip.isVisible())
          await skip
            .evaluate((one: HTMLElement) => one.click(), undefined, { timeout: 5000 })
            .catch(() => undefined);
        return (await saved(page))?.reports.at(-1);
      },
      { timeout: SLOW * 2, intervals: [1000] },
    )
    .toMatchObject({ craft: reports.craft, choice: good, outcome: 'success', pay: reports.pay });
  await press(button(page, photoText.keep).or(button(page, flightText.result.home)).first());
  expect(problems).toEqual([]);
});

test('a loss that nobody watched is explained, and the player finds the cause', async ({
  page,
}) => {
  const { save, after } = badEve();
  const { craft, cause = '' } = after();
  const problems = await openEve(page, save);
  await press(button(page, agencyText.launch.skip));
  await press(button(page, flightText.paper.close));
  await expect(heading(page, flightText.hunt.title)).toBeVisible({ timeout: SLOW });
  // Loading the page again brings the clues back.
  await page.reload();
  const hunt = page.locator('.hunt');
  await press(button(page, flightText.paper.close));
  await press(
    hunt.getByRole('button', {
      name: flightText.hunt.parts[CASES[cause]?.guilty ?? ''] ?? '',
      exact: true,
    }),
  );
  await expect(heading(page, flightText.hunt.right)).toBeVisible({ timeout: SLOW });
  await press(button(page, flightText.hunt.goOn));
  await expect(page.getByText(flightText.result.learned.right)).toBeVisible({ timeout: SLOW });
  expect((await saved(page))?.reports.at(-1)).toMatchObject({
    craft,
    cause,
    outcome: 'lost',
    solved: 'right',
  });
  expect(problems).toEqual([]);
});

test('an own rocket goes into orbit, and its capsule comes home as the player says', async ({
  page,
}) => {
  const { save, answers } = capsuleEve();
  const { way = 'middle' } = answers[0] ?? {};
  const { line = 'wait' } = answers[1] ?? {};
  await page.addInitScript((game) => {
    if (!localStorage.getItem('field-to-orbit/1')) localStorage.setItem('field-to-orbit/1', game);
  }, save);
  const problems = await openLand(page);
  await press(page.locator('.pennant .action-tag'));
  await press(button(page, chapterTwoText.launch.button));
  const ask = (says: string) => page.getByRole('alertdialog', { name: says });
  /** Escape goes on through the films, but never past a question. */
  const skipTo = async (wanted: Locator) => {
    await expect
      .poll(
        async () => {
          if (await wanted.isVisible()) return true;
          await page.keyboard.press('Escape');
          return false;
        },
        { timeout: LOADING, intervals: [400] },
      )
      .toBe(true);
  };
  const phase = async () => (await saved(page))?.hangar?.reports.at(-1)?.phase;
  await skipTo(ask(homeText.way.says));
  await press(
    ask(homeText.way.says).getByRole('button').nth(['steep', 'middle', 'flat'].indexOf(way)),
  );
  expect(await phase()).toMatchObject({ choice: { way }, end: null });

  await skipTo(ask(homeText.line.says));
  await expect(ask(homeText.way.says)).toHaveCount(0);
  await press(ask(homeText.line.says).getByRole('button').nth(['cut', 'wait'].indexOf(line)));
  const card = page.getByRole('dialog', { name: homeText.story.soft[0] });
  await skipTo(card);
  expect(await phase()).toMatchObject({ end: { outcome: 'success', choice: { way, line } } });
  await press(button(page, ownFlightText.home));
  await expect(card).toHaveCount(0, { timeout: SLOW });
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

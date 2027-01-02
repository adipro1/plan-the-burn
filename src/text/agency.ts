import type { Step } from '../game/company/guide.ts';
import type { Notice } from '../game/company/state.ts';
import { TAX } from '../game/company/tax.ts';
import { TECHNOLOGIES } from '../data/company/technologies.ts';
import { playText } from './play.ts';
import { extrasText, goalText, newMoneyKinds } from './jobs.ts';
import { companyTextA as a } from './company-a.ts';
import { companyTextB as b } from './company-b.ts';
import { companyTextC as c } from './company-c.ts';
import { chapterTwoText as two } from './chapter-two.ts';
import { chapterThreeText as three } from './chapter-three.ts';
import { marsWayText as four } from './mars-way.ts';
import { europaCall, europaLandText as five } from './europa-land.ts';
import { later as laterWords } from './later.ts';
import { seatsText } from './seats.ts';

const from = (
  list: Readonly<Record<string, unknown>>,
  key: string | number | undefined,
): string => {
  const found = list[String(key)];
  if (typeof found === 'string') return found;
  const name = (found as { name?: unknown } | undefined)?.name;
  return typeof name === 'string' ? name : String(key ?? '');
};

/** Small jobs are named after their parts: what to do, and where. */
export function missionText(key: string): { name: string; text: string } {
  const known = (a.missions as Record<string, { name: string; text: string }>)[key];
  if (known) return known;
  const [, job = '', orbit = ''] = key.split('-');
  const { name, text } = (a.smallJobs as Record<string, { name: string; text: string }>)[job] ?? {
    name: key,
    text: '',
  };
  return { name, text: `${text} ${from(a.smallOrbits, orbit)}.` };
}

export const clientName = (key: string) => from(a.clients, key);
export const buildingText = (key: string) =>
  (a.buildings as Record<string, { name: string; text: string }>)[key] ?? { name: key, text: '' };
export const technologyText = (key: string) =>
  (b.technologies as Record<string, { name: string; text: string }>)[key] ?? {
    name: key,
    text: '',
  };
export const leaderName = (key: string) => from(b.leaders, key);
export const traitText = (key: string) =>
  (b.traits as Record<string, { name: string; text: string }>)[key] ?? { name: key, text: '' };
export const teamName = (key: string) => from(b.teams, key);
/** A part or a body. */
export const partText = (key: string) =>
  (c.parts as Record<string, { name: string; text: string }>)[key] ??
  (c.bodies as Record<string, { name: string; text: string }>)[key] ?? { name: key, text: '' };
export const spotName = (key: string) => from(c.spots, key);
export const supplierText = (key: string) =>
  (c.suppliers as Record<string, { name: string; text: string }>)[key] ?? { name: key, text: '' };
export const testText = (key: string) =>
  (c.tests as Record<string, { name: string; text: string }>)[key] ?? { name: key, text: '' };
export const problemText = (key: string) => from(c.problems, key);
export const changeText = (key: string) => from(c.changes, key);

const refusals: Readonly<Record<string, string>> = {
  ...c.refusals,
  ...b.refusals,
  ...a.refusals,
  ...two.refusals,
  ...three.refusals,
  ...four.refusals,
  ...five.refusals,
};
export const refusalText = (key: string) =>
  refusals[key] ?? laterWords.refusals[key] ?? 'This is not possible right now.';

/** Panels are several things, and an antenna is one. */
const lateText = (part: string, days: number) =>
  `${part} ${/[^s]s$/.test(part) ? 'come' : 'comes'} ${String(days)} ${days === 1 ? 'day' : 'days'} late`;
const nearDays = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayText = (day: number) => nearDays.format(Date.UTC(2027, 2, 1 + day));

/** One sentence for everything that the agency reports. */
export function noticeText({ kind, values }: Notice): {
  title: string;
  text: string;
} {
  switch (kind) {
    case 'building-ready':
      return {
        title: `${from(a.buildings, values['building'])} finished`,
        text: buildingText(String(values['building'])).text,
      };
    case 'craft-ready':
      return {
        title: 'Your satellite is finished',
        text: 'Test it first, or send it to the next rocket.',
      };
    case 'test-done': {
      const found = Number(values['found']);
      return {
        title: `${from(c.tests, values['test'])} finished`,
        text:
          found === 0
            ? `It found nothing wrong. That makes a hidden fault less likely.`
            : `It found ${found === 1 ? 'one fault' : `${String(found)} faults`}. Your team has repaired ${found === 1 ? 'it' : 'them'}.`,
      };
    }
    case 'research-done': {
      const { name, text } = technologyText(String(values['technology']));
      return { title: `${name} researched`, text };
    }
    case 'deadline-missed':
      return {
        title: 'A deadline has passed',
        text: `${missionText(String(values['mission'])).name}: you can still do it, but it pays less every month.`,
      };
    case 'milestone-reached':
      if (values['mission'] === 'ocean') return { title: five.notices.over, text: '' };
      if (values['mission'] === 'docking') return { title: two.end.notice, text: two.end.title };
      return {
        title: 'Chapter 1 is complete',
        text: 'Three of your satellites now photograph the whole Earth. You began with an empty field.',
      };
    case 'assembly-started':
      return { title: 'Your team is building the satellite', text: '' };
    case 'rocket-built':
      return { title: two.rollOut.text(String(values['name'])), text: two.rollOut.about };
    case 'rocket-stranger':
      return { title: seatsText.knocks(String(values['stranger'])), text: '' };
    case 'rocket-fired':
      return { title: two.fire.done(String(values['name'])), text: '' };
    case 'rocket-on-pad':
      return { title: two.launch.text(String(values['name'])), text: '' };
    case 'delivery-late':
      return {
        title: lateText(partText(String(values['part'])).name, Number(values['days'])),
        text: '',
      };
    case 'part-delivered':
      return { title: `${partText(String(values['part'])).name} is in your store`, text: '' };
    case 'new-offer':
      return { title: `New job: ${missionText(String(values['mission'])).name}`, text: '' };
    case 'team-tired':
      return { title: b.notices['team-tired'](teamName(String(values['team']))), text: '' };
    case 'research-data':
      return {
        title: b.notices['research-data'](technologyText(String(values['technology'])).name),
        text: '',
      };
    case 'satellite-retired':
      return { title: a.notices['satellite-retired'], text: '' };
    case 'tax-letter':
      return playText.tax.letter(
        dayText(Number(values['on'])),
        `${String(TAX.free)} M`,
        becameText(values),
      );
    case 'tax-paid':
      return playText.tax.paid(`${String(values['due'])} M`);
    case 'tax-gift':
      return playText.tax.gift(`${String(values['due'])} M`);
    case 'tax-none':
      return { title: playText.tax.none, text: '' };
    case 'goal-reached':
      return {
        title: `Reached: ${goalText[String(values['goal'])]?.name ?? ''}`,
        text: goalText[String(values['goal'])]?.text ?? '',
      };
    case 'mars-window':
      return four.notices.window(dayText(Number(values['until'])));
    case 'mars-call':
    case 'mars-there':
    case 'mars-stored':
    case 'mars-fetched': {
      const key = kind.slice('mars-'.length) as 'call' | 'there' | 'stored' | 'fetched';
      return four.notices[key](String(values['name']));
    }
    case 'mars-yard':
      return four.notices.yard;
    case 'mars-letter':
      return four.notices.letter;
    case 'mars-names':
      return four.notices.names;
    case 'mars-picture':
      return four.notices.picture;
    case 'mars-dust':
      return four.notices.dust(String(values['grams']));
    case 'europa-call':
      return europaCall(String(values['ask']), String(values['name']));
    case 'europa-letter':
      return five.notices.letter[values['key'] === 'help' ? 'help' : 'lights'];
    case 'europa-back':
      return five.notices.back(String(values['name']));
    case 'landing-place': {
      const [title, text] = three.places.news[values['place'] === 'ship' ? 'ship' : 'field'];
      return { title, text };
    }
    default:
      return laterWords.notice?.({ kind, values }) ?? { title: from(c.notices, kind), text: '' };
  }
}

const sentence = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** What Toni would buy before the mayor comes, inside a sentence. */
function becameText({ advice, what }: Notice['values']): string | null {
  const key = String(what);
  switch (advice) {
    case 'build':
      return `${key === 'office' ? 'an' : 'a'} ${buildingText(key).name.toLowerCase()}`;
    case 'enlarge':
      return `a larger ${buildingText(key).name.toLowerCase()}`;
    case 'land':
      return 'the land next door';
    case 'extra': {
      const { name } = extrasText.items[key] ?? { name: '' };
      return key === 'statue' ? name : name.charAt(0).toLowerCase() + name.slice(1);
    }
    default:
      return null;
  }
}

const waits = {
  works: 'The builders are at work',
  parts: 'The parts are on their way',
  assembly: 'Your crew is building the satellite',
  test: 'The test is running',
  rocket: 'The satellite is on its way to the rocket',
  'own-rocket': two.waits.building(two.nameless),
  firing: two.waits.firing(two.nameless),
  rolling: two.waits.rolling(two.nameless),
  window: four.waits.window,
} as const;

/** What everybody waits for, when it is known which thing that is. */
export const waitText = {
  satellite: 'the satellite',
  satelliteFor: (whom: string) => `the satellite for ${whom}`,
  /** Whoever was "a radio club" on the list is "the radio club" from then on. */
  client: (name: string) =>
    /^(A|An|The) /.test(name)
      ? name.replace(/^\S+/, 'the')
      : /^\S+ [a-z]/.test(name)
        ? `${name.charAt(0).toLowerCase()}${name.slice(1)}`
        : name,
  parts: (whom: string | null) =>
    `The parts${whom === null ? '' : ` for ${whom}`} are on their way`,
  making: (satellite: string) => `Your crew is building ${satellite}`,
  testing: (satellite: string) => `The test of ${satellite} is running`,
  rocket: (satellite: string) => `${sentence(satellite)} is on its way to the rocket`,
  ready: (satellite: string) => `${sentence(satellite)} is ready`,
  research: (idea: string) => `In the lab: ${idea.toLowerCase().replace('earth', 'Earth')}`,
  works: (building: string) => `The builders work on the ${building.toLowerCase()}`,
  deadline: 'All is running',
  money: 'Waiting for the end of the month',
  moneyAbout: 'Then bills and income are settled.',
  mayor: 'The mayor is coming',
  days: {
    making: (day: string) => `Ready on ${day}`,
    testing: (day: string) => `Done on ${day}`,
    rocket: (day: string) => `Flies on ${day}`,
    'own-rocket': two.waits.built,
    firing: two.waits.fired,
    rolling: two.waits.there,
    research: (day: string) => `Done on ${day}`,
    works: (day: string) => `Ready on ${day}`,
    centre: three.waits.ready,
    place: three.waits.ready,
    deadline: (day: string) => `Deadline on ${day}`,
    money: (day: string) => `On ${day}`,
    mayor: (day: string) => `Here on ${day}`,
    ...four.days,
    europa: five.days,
  },
} as const;

/** What a larger building would change now, and why. */
const larger: Readonly<Record<string, readonly [string, string]>> = {
  tests: ['Enlarge the test centre', 'A vacuum chamber can find what broke on the last flight.'],
  control: ['Enlarge mission control', 'More time to think, the next time something goes wrong.'],
  office: ['Enlarge the office', 'Every desk is taken.'],
  hall: ['Enlarge the hall', 'You have two jobs and one bench. Make it two.'],
  lab: ['Enlarge the lab', 'The lab does one project at a time. Make it two.'],
};

/** The one line that says what to do next, and the button beside it. */
export function stepText(step: Step): { text: string; about?: string; button: string | null } {
  switch (step.kind) {
    case 'build': {
      const why: Record<string, [string, string]> = {
        hall: ['Build your assembly hall', 'This is where satellites are put together.'],
        office: [
          'Build an office',
          'Your crew shares a small cabin. An office has room for twelve.',
        ],
        lab: ['Build a research lab', 'Better parts bring better jobs.'],
      };
      const [text, about] = why[step.building] ?? ['', ''];
      return { text, about, button: 'See the buildings' };
    }
    case 'land':
      return {
        text: 'Your land is full',
        about: 'A neighbour would sell you theirs now.',
        button: 'See the offer',
      };
    case 'enlarge': {
      const works = step.why && two.works[step.why][step.building];
      if (works) return { text: works.text, about: works.about, button: two.works.button };
      const [text, about] = larger[step.building] ?? ['', ''];
      return { text, about, button: 'See the building' };
    }
    case 'wait':
      return { text: step.why === 'quiet' ? '' : waits[step.why], button: null };
    case 'sign':
      return { text: 'Choose your next job', button: 'See the jobs' };
    case 'hire-builders':
      return {
        text: 'Your crew is too small',
        about: 'With more hands a satellite is finished sooner.',
        button: 'See your crew',
      };
    case 'hire-scientists':
      return {
        text: 'The lab needs scientists',
        about: step.idea
          ? two.scientists(
              TECHNOLOGIES[step.idea]?.scientists ?? 0,
              technologyText(step.idea).name.toLowerCase(),
            )
          : 'Three of them are enough to start.',
        button: 'Find scientists',
      };
    case 'research':
      return {
        text: 'Your scientists are free',
        ...(step.idea && {
          about:
            two.ideas[step.idea] ??
            three.ideas[step.idea] ??
            four.ideas[step.idea] ??
            five.ideas[step.idea] ??
            '',
        }),
        button: 'Choose a project',
      };
    case 'design':
      return { text: 'Build the satellite for your job', button: 'Open the workshop' };
    case 'finish':
      return { text: 'Your satellite is ready', button: 'Test or launch it' };
    case 'pad':
      return { text: two.pad.text, about: two.pad.about, button: agencyText.build.place };
    case 'astronauts':
      return three.steps[step.why];
    case 'escape': {
      const { text, button } = three.steps.escape;
      return { text, button };
    }
    case 'investors': {
      const { text, button } = three.steps.investors;
      return { text, button };
    }
    case 'place':
      return three.steps.place;
    case 'mars':
      return four.steps[step.why];
    case 'europa':
      return five.steps[step.why];
    case 'rocket':
      return {
        text:
          step.why === 'great'
            ? two.choose.more.text
            : { ...two.rocket, ...three.rocket, ...four.rocket, ...five.rocket }[step.why].text,
        button: two.rocket.button,
      };
    case 'choose':
      return {
        ...(step.why === 'scouts' ? four.scouts : two.choose[step.why]),
        button: step.why === 'practise' ? two.choose.plan : two.choose.button,
      };
    case 'fire':
      return { text: two.rollOut.text(two.nameless), button: two.fire.button };
    case 'roll-out': {
      const { text, about, button } = two.rollOut;
      return { text: text(two.nameless), about, button };
    }
    case 'launch':
      return { text: two.launch.text(two.nameless), button: two.launch.button };
    case 'free':
      return { text: 'All is running', button: null };
  }
}

/** The first satellite, one thing at a time. */
export const lessonText = {
  steps: ['Hall', 'Job', 'Crew', 'Parts', 'Build', 'Launch'],
  hall: {
    title: 'Build your assembly hall',
    text: 'This is where your satellites are put together.',
    button: (price: string) => `Build it for ${price}`,
    tag: 'The hall goes here',
  },
  works: 'The builders are at work',
  job: {
    title: 'The university has a job for you',
    text: (now: string, later: string) =>
      `Students want to hear their own satellite call from space. They pay ${now} now and ${later} when it works.`,
    button: 'Take the job',
  },
  team: { title: 'Who should build it?', text: 'Pick one. The rest of the crew comes along.' },
  design: {
    title: 'Build the satellite',
    text: 'Three parts are enough for this one.',
    button: 'Open the workshop',
    parts: {
      antenna: ['It has to call home', 'Fit the antenna'],
      battery: ['It has to work at night too', 'Fit the battery'],
      panels: ['It needs power from the Sun', 'Fit the solar panels'],
    } as Readonly<Record<string, readonly [string, string]>>,
    done: 'That is a working satellite',
    order: (price: string) => `Order the parts for ${price}`,
  },
  parts: 'The parts are on their way',
  assembly: (name: string) => `${name} builds your satellite`,
  send: {
    title: 'Your satellite is ready',
    text: 'You rent a place on a rocket. The spaceport checks your first satellite with you.',
    button: (price: string) => `Put it on the rocket for ${price}`,
  },
  rocket: 'Your satellite goes onto the rocket',
  first: 'Your first satellite is calling',
} as const;

export const agencyText = {
  stage: 'Rough game',
  /** The player's co-founder, who explains things. */
  toni: 'Toni',
  start: {
    title: 'We bought a field',
    text: 'You, me and my aunt’s savings. Let’s put something in space.',
    name: 'What is your agency called?',
    suggestion: 'Open Sky',
    difficulty: 'Difficulty',
    levels: {
      easy: ['Easy', '12 M to start, long deadlines, better parts'],
      normal: ['Normal', '8 M to start'],
      hard: ['Hard', '7 M to start, short deadlines, worse parts'],
    },
    begin: 'Start',
    broken: 'Your last game could not be read, so this is a new start.',
  },
  bar: {
    money: 'Money',
    month: (amount: string) => `${amount} a month`,
    day: (day: number) => `Day ${String(day + 1)}`,
    pause: 'Pause',
    speeds: { 2: 'Normal speed', 5: 'Fast' },
    settings: 'Settings',
    menu: 'Your agency',
  },
  screens: {
    jobs: 'Jobs',
    craft: 'Spacecraft',
    rocket: 'Rocket',
    astronauts: 'Astronauts',
    station: 'Station',
    mars: 'Mars',
    europa: 'Europa',
    people: 'Crew',
    research: 'Research',
    store: 'Parts',
    money: 'Money',
    settings: 'Settings',
    build: 'Buildings',
    extras: 'Extras',
    wall: 'The wall',
  },
  close: 'Close',
  back: 'Back',
  goOn: 'Go on',
  run: 'Let time run',
  look: 'Take a look',
  more: 'More',
  days: (n: number) => (n === 1 ? '1 day' : `${String(n)} days`),
  plot: (n: number) => `Plot ${String(n + 1)}`,
  empty: 'Empty plot',
  /** The empty place by the sea, where the launch pad can stand. */
  headland: 'The headland',
  pad: 'Launch pad',
  building: (days: number) => `${String(days)} days to go`,
  level: (n: number) => `Level ${String(n)}`,
  build: {
    here: 'What goes here?',
    cost: (cost: string, days: number) => `${cost}, ${String(days)} days`,
    place: 'Build',
    where: (building: string) => `Where should the ${building.toLowerCase()} stand?`,
    click: 'Click one of the free plots.',
    spot: 'Here',
    cancel: 'Not now',
    sell: 'Sell this building',
    sure: (gain: string) => `Half of its price comes back: ${gain}.`,
    yes: 'Sell it',
    no: 'Keep it',
  },
  jobs: {
    signed: 'Your jobs',
    offers: 'On offer',
    later: 'You need better parts for these',
    none: 'Nothing right now. A new job comes every few weeks.',
    pay: (now: string, later: string) => `${now} now, ${later} when it works`,
    each: (now: string, later: string) => `${now} now, ${later} for each satellite that works`,
    days: (days: number) => `Due in ${String(days)} days`,
    for: (name: string, client: string) =>
      `${name} for ${client.charAt(0).toLowerCase()}${client.slice(1)}`,
    due: (name: string, days: number) =>
      days < 1
        ? `${name}: the deadline is today`
        : `${name}: ${String(days)} ${days === 1 ? 'day' : 'days'} until the deadline`,
    keeps: (amount: string) => `The satellite stays yours and earns ${amount} a month.`,
    missing: (names: string) => `Research first: ${names}`,
    sign: 'Take it',
    left: (n: number) =>
      `${String(Math.abs(n))} ${Math.abs(n) === 1 ? 'day' : 'days'} ${n >= 0 ? 'left' : 'late'}`,
    progress: (done: number, needed: number) => `${String(done)} of ${String(needed)} working`,
    design: 'Build',
    working: 'In the making',
    ready: 'Ready, and waiting for you',
    look: 'Take a look',
    onRocket: 'On its rocket',
    goal: 'Three satellites that photograph the Earth',
    goalText: 'Do this and the first chapter is won.',
  },
  people: {
    desks: (used: number, room: number) => `${String(used)} of ${String(room)} desks taken`,
    full: 'Every desk is taken',
    /** For Toni, when somebody is needed and nobody would have a place to sit. */
    crowded: { about: 'But every desk is taken.', button: 'Make room for them' },
    office: 'Build an office',
    bigger: (win: string) => `Level 2: ${win.charAt(0).toLowerCase()}${win.slice(1)}`,
    enlarge: (price: string) => `Enlarge the office for ${price}`,
    choose: 'Who should lead?',
    nobody: 'Nobody is looking for this job today. Ask again in a few weeks.',
    does: {
      engineering: 'Fewer hidden faults',
      assembly: 'Faster building',
      research: 'Faster research',
      operations: 'Safer flights',
    },
    need: (n: number) => (n === 1 ? 'One more would help' : `${String(n)} more would help`),
    enough: 'Enough people',
    tired: 'Still tired. They recover when there is less to do.',
    busy: 'Too much work. They get tired, slow down and make mistakes.',
    sure: (name: string) => `Really let ${name} go?`,
    team: 'Change a team',
    more: 'One more',
    pay: 'Whoever leaves gets one more month of pay.',
    hire: (pay: string) => `Hire one, ${pay} a month`,
    letGo: (name: string) => `Let ${name} go`,
    less: 'Let one go',
    but: (weakness: string) => `But ${weakness.charAt(0).toLowerCase()}${weakness.slice(1)}`,
    count: (team: string, n: number) => `${team}: ${String(n)}`,
  },
  research: {
    now: 'In the lab',
    needed: 'Needed to photograph the whole Earth',
    others: 'Other ideas',
    known: 'Known',
    price: (days: number, monthly: string) => `${String(days)} days, ${monthly} a month`,
    few: (n: number) => `Needs ${String(n)} scientists`,
    left: (days: number | null) =>
      days === null ? 'Nobody works on it' : `${String(days)} days to go`,
    start: 'Start',
    stop: 'Stop',
  },
  craft: {
    none: 'Take a job first. It says what the satellite has to do.',
    stages: {
      parts: 'Waiting for parts',
      assembly: 'Being built',
      ready: 'Ready',
      testing: 'Being tested',
      waiting: 'On its way to the rocket',
      flying: 'Flying',
      gone: '',
    },
    left: (days: number) => `${String(days)} days`,
    unknown: 'Waits for a free hall',
    chance: 'Chance that it works',
    use: 'Use it for',
  },
  store: {
    room: (used: number, room: number) => `${String(used)} of ${String(room)} places used`,
    empty: 'No spare parts. When you order a satellite, its parts come straight to the hall.',
    sell: (price: string) => `Sell for ${price}`,
    arrives: (days: number) => `arrives in ${String(days)} days`,
    buy: 'Buy for the store',
    order: 'Order',
  },
  money: {
    now: 'In the bank',
    income: 'Your satellites earn each month',
    fixed: 'Fixed costs each month',
    forecast: 'If you do nothing new',
    after: (months: number) => (months === 1 ? 'in 1 month' : `in ${String(months)} months`),
    last: 'Last 90 days',
    kinds: {
      ...newMoneyKinds,
      tax: playText.tax.kind,
      crew: 'Ideas of the crew',
      contract: 'Jobs',
      satellite: 'Your satellites',
      sale: 'Sales',
      rescue: 'Toni’s aunt',
      insurance: 'Insurance',
      parts: 'Parts',
      launch: 'Launches',
      rockets: 'Your rockets',
      tests: 'Tests',
      salaries: 'Salaries',
      upkeep: 'Upkeep of buildings',
      research: 'Research',
      building: 'Building',
      land: 'Land',
      operations: 'Control room',
    } as Readonly<Record<string, string>>,
    satellites: 'Your satellites in orbit',
    noSatellites: 'None that earn money yet. Some jobs let you keep the satellite.',
    help: 'Money is getting short. These are ways to get help before it is gone.',
  },
  rescue: {
    title: 'The money has run out',
    text: 'The game goes on, but help has its price. Choose one.',
    sell: (building: string, gain: string) => `Sell the ${building.toLowerCase()} for ${gain}`,
    letGo: (people: number, team: string, saves: string) =>
      `Let ${String(people)} ${people === 1 ? 'person' : 'people'} go: ${team}, saves ${saves} a month`,
    contract: (gain: string) => `Take a rush job, ${gain} now`,
  },
  launch: {
    title: 'Launch day',
    watch: 'Go to the launch pad',
    skip: 'Only tell me the result',
  },
  settings: {
    volume: 'Sound',
    fast: 'Watch how smoothly it runs',
    new: 'Start a new game',
    sure: 'Your present game will be deleted. Start again?',
    yes: 'Yes, start again',
    no: 'No, keep playing',
    saved: 'The game saves by itself in this browser.',
  },
  captions: {
    weak: 'A signal, but something is not right.',
    silence: 'No signal. It stays silent.',
  },
} as const;

import type { Step } from '../game/company/guide.ts';
import type { Notice } from '../game/company/state.ts';
import { companyTextA as a } from './company-a.ts';
import { companyTextB as b } from './company-b.ts';
import { companyTextC as c } from './company-c.ts';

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
export const faultText = (key: string) => from(c.faults, key);
export const testWouldHaveFound = (key: string) => from(c.wouldHaveFound, key);
export const testMissed = (key: string) => from(c.missed, key);
export const problemText = (key: string) => from(c.problems, key);
export const changeText = (key: string) => from(c.changes, key);

const refusals: Readonly<Record<string, string>> = { ...c.refusals, ...b.refusals, ...a.refusals };
export const refusalText = (key: string) => refusals[key] ?? 'This is not possible right now.';

/** One sentence for everything that the agency reports. */
export function noticeText({ kind, values }: Notice): { title: string; text: string } {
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
      return {
        title: 'Chapter 1 is complete',
        text: 'Three of your satellites now photograph the whole Earth. You began with an empty field.',
      };
    case 'assembly-started':
      return { title: 'Your team is building the satellite', text: '' };
    case 'delivery-late':
      return {
        title: `${partText(String(values['part'])).name} comes ${String(values['days'])} days late`,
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
    default:
      return { title: from(c.notices, kind), text: '' };
  }
}

const waits = {
  works: 'The builders are at work',
  parts: 'The parts are on their way',
  assembly: 'Your crew is building the satellite',
  test: 'The test is running',
  rocket: 'The satellite is on its way to the rocket',
} as const;

/** The one line that says what to do next, and the button beside it. */
export function stepText(step: Step): { text: string; about?: string; button: string | null } {
  switch (step.kind) {
    case 'build': {
      const why: Record<string, [string, string]> = {
        hall: ['Build your assembly hall', 'This is where satellites are put together.'],
        office: [
          'Build an office',
          'Your crew shares a small cabin. An office has room for ten people.',
        ],
        lab: ['Build a research lab', 'Better parts bring better jobs.'],
      };
      const [text, about] = why[step.building] ?? ['', ''];
      return { text, about, button: 'See the buildings' };
    }
    case 'wait':
      return { text: waits[step.why], button: null };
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
        text: 'The lab is empty',
        about: 'Three people are enough to start.',
        button: 'Find scientists',
      };
    case 'research':
      return { text: 'Your scientists are free', button: 'Choose a project' };
    case 'design':
      return { text: 'Build the satellite for your job', button: 'Open the workshop' };
    case 'finish':
      return { text: 'Your satellite is ready', button: 'Test or launch it' };
    case 'free':
      return { text: 'All is running', button: null };
  }
}

/** The first satellite, one thing at a time. */
export const lessonText = {
  steps: ['Hall', 'Job', 'Crew', 'Design', 'Build', 'Launch'],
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
    title: 'Design the satellite',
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
    speeds: { 4: 'Normal speed', 12: 'Fast' },
    settings: 'Settings',
    menu: 'Your agency',
  },
  screens: {
    jobs: 'Jobs',
    craft: 'Spacecraft',
    people: 'Crew',
    research: 'Research',
    store: 'Parts',
    money: 'Money',
    settings: 'Settings',
    build: 'Build',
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
  pad: 'Launch pad',
  building: (days: number) => `${String(days)} days to go`,
  level: (n: number) => `Level ${String(n)}`,
  build: {
    here: 'What should stand here?',
    yours: 'Enlarge or sell a building',
    change: 'Open',
    cost: (cost: string, days: number) => `${cost}, ${String(days)} days`,
    upkeep: (cost: string) => `${cost} a month to run`,
    place: 'Build',
    where: (building: string) => `Where should the ${building.toLowerCase()} stand?`,
    click: 'Click one of the free plots.',
    spot: 'Here',
    cancel: 'Not now',
    upgrade: 'Enlarge',
    larger: 'Make it bigger',
    sell: (gain: string) => `Sell for ${gain}`,
    sure: 'Really sell it?',
    buy: (price: string) => `Buy more land for ${price}`,
    works: (days: number) => `The builders need ${String(days)} more days.`,
    rooms: {
      office: (n: number) => `Room for ${String(n)} people`,
      hall: (n: number) => `Spacecraft up to ${String(n)} kg`,
      lab: (n: number) => `${String(n)} ${n === 1 ? 'project' : 'projects'} at the same time`,
      tests: (n: number) =>
        ['', 'Shaking test', 'Vacuum and heat test as well', 'Engine firing as well'][n] ?? '',
      warehouse: (n: number) => `Room for ${String(n)} spare parts`,
      control: (n: number) => `${String(n)} missions at the same time, and no rented control room`,
      station: () => 'Not useful yet: it matters from chapter 2 on',
      pad: () => '',
    },
  },
  jobs: {
    signed: 'Your jobs',
    offers: 'On offer',
    later: 'You need better parts for these',
    none: 'Nothing right now. A new job comes every few weeks.',
    pay: (now: string, later: string) => `${now} now, ${later} when it works`,
    each: (now: string, later: string) => `${now} now, ${later} for each satellite that works`,
    days: (days: number) => `${String(days)} days`,
    for: (name: string, client: string) =>
      `${name} for ${client.charAt(0).toLowerCase()}${client.slice(1)}`,
    due: (name: string, days: number) => `${name}: ${String(days)} days until the deadline`,
    keeps: (amount: string) => `The satellite stays yours and earns ${amount} a month.`,
    missing: (names: string) => `Research first: ${names}`,
    sign: 'Take it',
    left: (n: number) =>
      `${String(Math.abs(n))} ${Math.abs(n) === 1 ? 'day' : 'days'} ${n >= 0 ? 'left' : 'late'}`,
    progress: (done: number, needed: number) => `${String(done)} of ${String(needed)} working`,
    design: 'Design',
    working: 'In the making',
    goal: 'Three satellites that photograph the Earth',
    goalText: 'Do this and the first chapter is won.',
  },
  people: {
    desks: (used: number, room: number) => `${String(used)} of ${String(room)} desks taken`,
    full: 'Every desk is taken. A bigger office makes room for more.',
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
    open: 'Waiting for a design',
    design: 'Design',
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
    about: (share: string) => `about ${share}`,
    testWhy: 'Look for hidden faults first?',
    test: (price: string, days: number) => `${price}, ${String(days)} days`,
    testFinds: {
      shaking: 'Finds two of three loose parts',
      vacuum: 'Finds two of three faults from heat and cold',
      firing: 'Finds two of three engine faults',
    },
    tested: 'Done',
    run: 'Test',
    insure: (price: string, payout: string) =>
      `Insure it for ${price}. You get ${payout} back if it is lost.`,
    launch: (price: string) => `Put it on the rocket for ${price}`,
    use: 'Use it for',
  },
  designer: {
    for: (mission: string) => mission,
    name: 'Name of the design',
    saved: 'Start from a design that has worked',
    fresh: 'New design',
    flown: (name: string, n: number) =>
      `${name}, has worked ${n === 1 ? 'once' : `${String(n)} times`}`,
    body: 'Body',
    leave: 'Nothing',
    weight: 'Weight',
    limit: (kg: string) => `of ${kg}`,
    pays: 'Still to come from this job',
    cargo: 'From the client',
    cargoIs: (kg: string, watts: string) => (watts ? `${kg}, uses ${watts}` : kg),
    range: 'Fuel range',
    needs: (value: string) => `needs ${value}`,
    fits: 'This will do the job.',
    supplier: 'Where the parts come from',
    fromStore: (n: number) => `${String(n)} parts come from your warehouse.`,
    order: (price: string) => `Order the parts for ${price}`,
    more: 'More options',
    all: 'Show every spot',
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
      crew: 'Ideas of the crew',
      contract: 'Jobs',
      satellite: 'Your satellites',
      sale: 'Sales',
      rescue: 'Rescue',
      insurance: 'Insurance',
      parts: 'Parts',
      launch: 'Launches',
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
    text: (design: string) => `${design} is on the rocket.`,
    watch: 'Go to the launch pad',
    skip: 'Only tell me the result',
  },
  result: {
    titles: {
      success: 'It works',
      first: 'Your first satellite is calling',
      partial: 'It works, but not completely',
      lost: 'The satellite is lost',
    },
    orbit: (km: string, speed: string, round: string) =>
      `It flies ${km} up at ${speed} and goes round the Earth once every ${round}.`,
    lost: 'It reached its orbit, but it never sent a signal.',
    why: 'What happened',
    pay: 'Paid for this flight',
    noPay: 'Nothing. The money from the signature stays yours.',
    insurance: 'Insurance',
    own: (amount: string) => `The satellite stays yours and earns ${amount} a month.`,
    learned: 'Your crew has learned from it.',
    trust: 'But new clients will pay you less for a year.',
    proven: 'The next copy of this design is more reliable.',
    again: 'The job has to be done again.',
    home: 'Back to your land',
  },
  chapter: {
    since: (name: string) => `${name} has existed for`,
    flights: 'Launches',
    lost: 'Satellites lost',
    jobs: 'Jobs done',
    own: 'Your own satellites in orbit',
    next: 'Chapter 2 is not built yet. You can go on with your agency as long as you like.',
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

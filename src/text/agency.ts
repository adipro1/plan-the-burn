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
  const design = String(values['design'] ?? '');
  switch (kind) {
    case 'building-ready':
      return {
        title: `${from(a.buildings, values['building'])} finished`,
        text: buildingText(String(values['building'])).text,
      };
    case 'craft-ready':
      return {
        title: `${design} is finished`,
        text: 'Test it first, or send it to the next rocket.',
      };
    case 'test-done': {
      const found = Number(values['found']);
      return {
        title: `${from(c.tests, values['test'])} finished`,
        text:
          found === 0
            ? `It found nothing wrong with ${design}. That makes a hidden fault less likely.`
            : `It found ${found === 1 ? 'one fault' : `${String(found)} faults`} in ${design}. Your team has repaired ${found === 1 ? 'it' : 'them'}.`,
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
        text: 'Three of your satellites photograph the whole Earth. This is where the rough game ends for now. You can keep playing.',
      };
    case 'assembly-started':
      return { title: `Your team is building ${design}`, text: '' };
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
  works: 'The builders are at work. Let time run.',
  parts: 'The parts are on their way. Let time run.',
  assembly: 'Your team is building the satellite. Let time run.',
  test: 'The test is running. Let time run.',
  rocket: 'The satellite is on its way to the rocket. Let time run.',
} as const;

/** The one line that says what to do next, and the button beside it. */
export function stepText(step: Step): { text: string; button: string | null } {
  switch (step.kind) {
    case 'build': {
      const why: Record<string, string> = {
        hall: 'Everything starts with a place to build spacecraft.',
        office: 'An office makes room for more people.',
        lab: 'A lab lets you research better parts.',
      };
      return {
        text: why[step.building] ?? '',
        button: `Build ${buildingText(step.building).name.toLowerCase()}`,
      };
    }
    case 'wait':
      return { text: waits[step.why], button: null };
    case 'sign':
      return { text: 'A client is waiting for an answer.', button: 'See the jobs' };
    case 'hire-builders':
      return {
        text: 'You need an engineer, and at least two people to put the satellite together.',
        button: 'Hire people',
      };
    case 'hire-scientists':
      return { text: 'Research needs three people.', button: 'Hire scientists' };
    case 'research':
      return { text: 'The lab is empty.', button: 'Choose a project' };
    case 'design':
      return { text: 'A signed job needs its satellite.', button: 'Design it' };
    case 'finish':
      return { text: 'A finished satellite is waiting in the hall.', button: 'Test or launch' };
    case 'free':
      return { text: 'Everything is running. Let time run, or plan ahead.', button: null };
  }
}

export const agencyText = {
  stage: 'Rough game',
  start: {
    title: 'An empty field and a little money',
    text: 'Build a private space agency here. In this version you play the first chapter: from the empty field to three satellites that photograph the Earth.',
    name: 'Name of your agency',
    suggestion: 'Open Sky',
    difficulty: 'Difficulty',
    levels: {
      easy: ['Easy', '16 M to start, long deadlines, better parts'],
      normal: ['Normal', '12 M to start'],
      hard: ['Hard', '9 M to start, short deadlines, worse parts'],
    },
    begin: 'Start',
    broken: 'Your last game could not be read, so this is a new start.',
  },
  bar: {
    money: 'Money',
    month: (amount: string) => `${amount} a month`,
    day: (day: number) => `Day ${String(day + 1)}`,
    pause: 'Pause',
    speeds: { 1: 'Normal speed', 4: 'Fast', 12: 'Very fast' },
    held: 'Time stands still while you plan.',
  },
  screens: {
    jobs: 'Jobs',
    craft: 'Spacecraft',
    people: 'People',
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
  plot: (n: number) => `Plot ${String(n + 1)}`,
  empty: 'Empty plot',
  pad: 'Launch pad',
  building: (days: number) => `${String(days)} days to go`,
  level: (n: number) => `Level ${String(n)}`,
  build: {
    text: 'What should stand here?',
    yours: 'Your buildings',
    change: 'Enlarge or sell',
    more: 'New buildings',
    choose: 'Which plot?',
    cost: (cost: string, days: number, upkeep: string) =>
      `${cost}, ${String(days)} days to build, ${upkeep} a month`,
    place: 'Build here',
    have: 'You already have one.',
    upgrade: (n: number) => `Enlarge to level ${String(n)}`,
    sell: (gain: string) => `Sell for ${gain}`,
    sure: 'Really sell it?',
    land: 'More land',
    buy: (price: string) => `Buy the next plot for ${price}`,
    noLand: 'All the land around you is yours.',
    works: (level: number, days: number) =>
      `The builders work on level ${String(level)}. ${String(days)} days to go.`,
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
    offers: 'On the table',
    signed: 'Signed',
    none: 'Nothing on the table. New jobs come every few weeks.',
    pay: 'Pays',
    now: (amount: string) => `${amount} of it now`,
    time: 'Time',
    days: (n: number) => `${String(n)} days`,
    needs: 'Needs',
    keeps: (amount: string) => `You keep the satellite, and it earns about ${amount} a month.`,
    three: 'Each of the three satellites brings a third of the rest.',
    missing: (names: string) => `Needs research first: ${names}`,
    sign: 'Sign',
    left: (n: number) => (n >= 0 ? `${String(n)} days left` : `${String(-n)} days late`),
    progress: (done: number, needed: number) => `${String(done)} of ${String(needed)} working`,
    design: 'Design a satellite',
    working: 'Its satellite is being made.',
    goal: 'Goal of the chapter',
    goalText: 'Three working satellites that photograph Earth',
    goalSteps: {
      first: 'First satellite for the university',
      technologies: 'Three technologies',
      flights: 'Three working satellites',
    },
    equipment: {
      radio: 'antenna',
      camera: 'camera',
      receiver: 'ship receiver',
      grapple: 'arm or net',
      engine: 'engine and tank',
    } as Readonly<Record<string, string>>,
  },
  people: {
    desks: (used: number, room: number) => `${String(used)} of ${String(room)} desks taken`,
    costs: (amount: string) => `Salaries: ${amount} a month`,
    nobody: 'Nobody leads this team yet.',
    does: {
      engineering: 'A good team makes fewer hidden faults.',
      assembly: 'A bigger team builds faster.',
      research: 'More scientists finish projects sooner.',
      operations: 'Directs flights and looks after your own satellites.',
    },
    hire: 'Hire',
    letGo: 'Let go',
    month: (amount: string) => `${amount} a month`,
    team: 'People in the team',
    more: 'One more',
    less: 'One less',
    leaving: (cost: string) => `${cost} a month each, and again to let one go`,
    tired: 'This team has too much to do. It is slower and overlooks more. Hire more people.',
    experience: 'Experience',
    without: 'Not needed for your first satellite.',
  },
  research: {
    noLab: 'You need a research lab first.',
    scientists: (n: number, have: number) =>
      `Needs ${String(n)} scientists, you have ${String(have)}`,
    about: (days: number) => `about ${String(days)} days`,
    left: (days: number | null) =>
      days === null ? 'Nobody works on it' : `${String(days)} days to go`,
    start: 'Start',
    stop: 'Stop',
    known: 'Known',
    needed: 'Needed for the goal of the chapter',
    month: (amount: string) => `${amount} a month`,
  },
  craft: {
    noHall: 'You need an assembly hall first.',
    waitHall: 'The assembly hall is still being built.',
    noJob: 'Sign a job first. It says what the satellite has to do.',
    open: 'Jobs without a satellite',
    design: 'Design',
    now: 'In work',
    none: 'No satellite is being made.',
    stages: {
      parts: 'Waiting for parts',
      assembly: 'Being built',
      ready: 'Finished',
      testing: 'Being tested',
      waiting: 'Waiting for the rocket',
      flying: 'Flying',
      gone: '',
    },
    until: (days: number) => `${String(days)} days to go`,
    unknown: 'waits for a free hall',
    chance: 'Chance that everything works',
    range: (low: string, high: string) => `${low} to ${high}`,
    test: (price: string, days: number) => `${price}, ${String(days)} days`,
    rented: 'on a rented machine',
    tested: 'Done',
    testWhy: 'Tests',
    run: 'Run test',
    insure: (price: string, payout: string) =>
      `Insure it for ${price}. Pays ${payout} if it is lost.`,
    launch: (price: string) => `Send to the rocket, ${price}`,
    rocket: (days: number) => `The next shared rocket flies in ${String(days)} days.`,
    flown: (n: number) =>
      n === 0
        ? 'New design'
        : `Has worked ${n === 1 ? 'once' : `${String(n)} times`}, so it is more reliable`,
  },
  designer: {
    for: (mission: string) => `Satellite for: ${mission}`,
    name: 'Name',
    saved: 'Use a design that you know',
    body: 'Body',
    empty: 'Empty',
    leave: 'Leave this spot empty',
    needed: 'needed',
    weight: 'Weight',
    limit: (kg: string) => `at most ${kg}`,
    cost: 'Parts cost',
    pays: (amount: string) => `The job still pays ${amount}. Launch and control cost about 1 M.`,
    range: 'Fuel range',
    needs: (value: string) => `needs ${value}`,
    fits: 'This design does the job.',
    supplier: 'Where the parts come from',
    days: (n: number) => `${String(n)} days`,
    fromStore: (n: number) => `${String(n)} parts are already in your store.`,
    order: (price: string) => `Order and build, ${price}`,
    choose: 'Choose a spot on the satellite.',
    first: 'This is the only job for now, so start simple: antenna, battery and solar panels.',
    earns: 'More income from your own satellites',
    reliable: 'Reliable',
    risky: 'Fails more easily',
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
    noSatellites: 'None yet. Some jobs let you keep the satellite.',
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
    text: (design: string) => `${design} is on top of the rocket.`,
    watch: 'Go to the launch pad',
    skip: 'Only tell me the result',
  },
  result: {
    titles: {
      success: 'It works',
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
    learned: 'Your team has learned from it, so this fault becomes less likely.',
    proven: 'This design has now proven itself, so its next copy is more reliable.',
    again: 'The job has to be done again.',
    home: 'Back to your land',
  },
  settings: {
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

import { europaLandText } from './europa-land.ts';
import { marsWayText } from './mars-way.ts';

/** Everything that the rocket workshop says: parts, what is wrong with a rocket, and what helps. */

const metres = (value: number) => `${String(value)} m`;
const engines = (count: number) => (count === 1 ? '1 engine' : `${String(count)} engines`);

/** What is wrong, in one short sentence. Used in the workshop and after a flight. */
const problems: Readonly<Record<string, string>> = {
  'no-stage': 'There is no rocket yet.',
  'too-many-stages': 'That is one stage too many.',
  'no-nose': 'It has no nose.',
  'no-engine': 'It has no engine.',
  'no-tank': 'Nobody sells a tank of this length.',
  'engines-do-not-fit': 'The engines do not fit under this tank.',
  'needs-ground-engine': 'This engine only works in space.',
  'wider-above': 'It is wider at the top than at the bottom.',
  'burns-too-long': 'So much fuel would burn the engine through.',
  'cannot-steer': 'This engine cannot steer into orbit.',
  'nose-does-not-fit': 'The nose does not fit on this tank.',
  'nose-stays-shut': 'This nose never opens in space.',
  'payload-does-not-fit': 'The cargo is too big for this nose.',
  'no-booster': 'Nobody makes this booster.',
  'boosters-do-not-fit': 'The boosters do not fit here.',
  'boosters-too-long': 'The boosters are longer than the tank.',
  'not-researched': 'The lab has to work this out first.',
  'cannot-come-back': 'Its first stage cannot come back from this flight.',
  'too-weak': 'It is too heavy to leave the ground.',
  'hall-too-small': 'It is too heavy for the crane in the hall.',
  'no-pad': 'It has no pad to fly from yet.',
  'pad-too-small': 'It is too heavy for the pad.',
  'needs-bridge': 'People need a bridge to their hatch. That is the second level of the pad.',
  'tips-over': 'Without fins it tips over after a few seconds.',
  'too-fast-in-thick-air': 'It gets so fast that the air tears it apart.',
  'burns-against-its-weight': 'It burns most of its fuel just to stay up.',
  'too-short': 'It runs out of fuel too early.',
  'carries-too-little': 'It is not strong enough for this load.',
  'too-low': 'It does not get high enough for this job.',
  explosion: 'An engine blew up.',
  'engine-stop': 'An engine stopped too early.',
  'weak-engine': 'An engine lost its strength.',
  'booster-explosion': 'A booster blew up.',
  leak: 'A valve leaked, and the fuel ran out.',
  'loose-fin': 'A fin came off.',
  drift: 'It lost its sense of direction.',
  'stuck-joint': 'The stages did not let go of each other.',
  'stuck-fairing': 'The nose did not open.',
};

/** What helps, as an order that also fits on a button. */
const changes: Readonly<Record<string, string>> = {
  'add-stage': 'Add a stage',
  'remove-stage': 'Take a stage off',
  'choose-nose': 'Choose a nose',
  'choose-engine': 'Choose an engine',
  'choose-tank': 'Choose a tank',
  'fewer-engines': 'Use fewer engines',
  'wider-stage': 'Use a wider tank',
  'use-ground-engine': 'Use an engine for the ground',
  'wider-stage-below': 'Use a wider tank below',
  'more-engines': 'Use more engines',
  'shorter-tank': 'Use a shorter tank',
  'use-steering-engine': 'Use an engine that steers',
  'use-fairing': 'Use a nose that opens',
  'larger-nose': 'Use a larger nose',
  'choose-booster': 'Choose another booster',
  'other-boosters': 'Use other boosters',
  'longer-tank': 'Use a longer tank',
  'more-engines-or-less-tank': 'Use more engines or a shorter tank',
  'upgrade-hall': 'Enlarge the hall',
  'build-pad': 'Build the launch pad',
  'upgrade-pad': 'Enlarge the launch pad',
  'less-weight': 'Make it lighter',
  'throw-it-away': 'Let the first stage fall',
  'add-boosters': 'Add boosters',
  'fewer-boosters': 'Use fewer boosters',
  'add-fins': 'Add fins',
  'shorter-rocket': 'Make it shorter',
  'less-payload': 'Carry less',
  'research-rocket-engine': 'Ask the lab for a better engine',
  'research-rocket-stages': 'Ask the lab for stages',
  'research-radiators': 'Ask the lab for radiators',
  'research-precise-burns': 'Ask the lab for precise burns',
  'research-landing-engine': 'Ask the lab for the landing engine',
  'fire-on-the-stand': 'Fire the engines on the stand first',
  'fire-twice': 'Fire them twice, the second time harder',
  'spare-engine': 'Use more engines, so that one may stop',
  'learn-by-flying': 'Fly again. Every flight makes this engine safer',
  'shake-it': 'Shake the rocket before it flies',
  'test-in-vacuum': 'Test it without air first',
};

/**
 * Why the rules refuse to build a rocket, in the same words as in the workshop. Null for a refusal
 * that is not about the rocket itself.
 */
export const rocketRefusal = (why: string): string | null =>
  why.startsWith('rocket-') ? (problems[why.slice('rocket-'.length)] ?? null) : null;

export const rocketText = {
  problems,
  changes,
  /** For the first try: where to look, but not what to do. */
  hints: {
    'tips-over': 'It would tip over right away. What could hold it straight?',
    'cannot-steer': 'Somebody has to steer into orbit. Which engine can?',
    'nose-stays-shut': 'The satellite has to get out up there. Which nose opens?',
    'wider-above': 'The top is wider than the bottom. The air will not like that.',
    'burns-against-its-weight': 'It burns its fuel just to stay up. Who could push harder?',
    'too-short': 'It falls back. Which stage could push longer?',
    'carries-too-little': 'Nearly there. Where could a little more strength come from?',
  } as Readonly<Record<string, string>>,
  /** Seabirds and waders. The engines are birds of the coast too. */
  names: [
    'Puffin',
    'Kittiwake',
    'Curlew',
    'Sandpiper',
    'Skua',
    'Fulmar',
    'Avocet',
    'Razorbill',
    'Guillemot',
    'Oystercatcher',
    'Osprey',
    'Albatross',
  ] as readonly string[],
  title: 'Rocket workshop',
  /** Until the workshop is there. */
  opening: 'Opening the big hall',
  failed: 'The rocket hall did not open.',
  retry: 'Try again',
  name: 'Name of the rocket',
  dice: 'Another name',
  leave: 'Leave',
  bank: 'In the bank',
  parts: {
    nose: 'Nose',
    tank: 'Tank',
    engine: 'Engines',
    fins: 'Fins',
    boosters: 'Boosters',
    add: 'Add',
  },
  stage: (number: number) => `Stage ${String(number)}`,
  /** What each part does, in one line above its cards. */
  about: {
    nose: 'Instruments, and a parachute for the way home.',
    tank: 'More fuel flies higher, and weighs more.',
    engine: 'They have to lift everything above them.',
    fins: 'They keep the nose in front.',
    boosters: 'Cheap strength for the start. Nobody can switch them off.',
    /** The nose of a rocket that brings something into orbit. */
    shell: 'It keeps the air off the load, and opens in space.',
    first: 'Lifts everything, then falls away.',
    upper: 'Starts high up. Light beats large.',
    add: 'One more stage?',
    addBoth: 'One more stage, or strength from the side?',
    addSide: 'What could still help it up?',
  },
  /** The size of a tank from above. */
  widths: { slim: 'Slim', medium: 'Medium', wide: 'Wide', huge: 'Huge' },
  widthTight: 'Narrower than what stands on it',
  widthLoose: 'Wider than what it stands on',
  additions: { top: 'On top', below: 'Below', boosters: 'Boosters', fins: 'Fins' },
  boosterCount: (count: number) => (count === 0 ? 'None' : String(count)),
  boosterTitle: (count: number) => (count === 0 ? 'No boosters' : `${String(count)} boosters`),
  takeOff: 'Take this stage off',
  engines: {
    wren: 'Wren',
    swift: 'Swift',
    'swift-long': 'Long Swift',
    heron: 'Heron',
    tern: 'Tern',
    gannet: 'Gannet',
    petrel: 'Petrel',
    plover: 'Plover',
  } as Readonly<Record<string, string>>,
  noses: {
    'test-nose': 'Test nose',
    'small-fairing': 'Small shell',
    'medium-fairing': 'Medium shell',
    'large-fairing': 'Large shell',
  } as Readonly<Record<string, string>>,
  metres,
  each: (price: string) => `${price} each`,
  /** How well the crew knows an engine, from its first day on. */
  known: { 1: 'New to us', 2: 'Known', 3: 'Trusted' },
  knownAbout: 'Every flight and every firing makes this engine safer, for good.',
  count: engines,
  /** How strong an engine is, and whether it can steer. */
  strength: 'Strength',
  steers: 'It steers',
  steersNot: 'It cannot steer',
  fins: { on: '4 fins', off: 'No fins' },
  /** Said on the tag at the part. */
  tag: {
    engine: (count: number, name: string) => `${String(count)} ${name}${count === 1 ? '' : 's'}`,
    tank: (length: number) => `${metres(length)} tank`,
    noFins: 'No fins',
    stage: (number: number, count: number, name: string) =>
      `Stage ${String(number)}, ${count === 1 ? name : `${String(count)} ${name}s`}`,
    boosters: (count: number) => `${String(count)} boosters`,
    add: 'Add',
  },
  later: {
    engine: 'Stronger engines come from the lab later.',
    nose: 'Noses for satellites come later.',
  },
  purpose: 'What is this flight for?',
  test: { name: 'Test flight', about: 'How high does it get?' },
  jobs: {
    'weather-balloon': { name: 'Weather job', about: (km: string) => `Instruments up to ${km}` },
    'first-orbit': { name: 'A song from orbit', about: () => 'A beacon that sings up there' },
    groceries: { name: 'Groceries for up there', about: () => 'Food for your station' },
    'moon-robot': { name: 'A robot on the Moon', about: () => 'A lander with everything on it' },
    'moon-lander-up': { name: 'A lander for two', about: () => 'It waits in orbit for its people' },
    'moon-crew': { name: 'People on the Moon', about: () => 'The ship for three, and its stage' },
    'module-living': { name: 'A room to live in', about: () => 'Three beds for your station' },
    'module-power': { name: 'Two large wings', about: () => 'Power for your station' },
    'module-greenhouse': { name: 'A greenhouse', about: () => 'Salad for your station' },
    'module-cupola': { name: 'Seven windows', about: () => 'A dome for your station' },
    'module-dock': { name: 'A second port', about: () => 'Room for one more ship' },
    'station-supplies': { name: 'Food and air', about: () => 'For everybody up there' },
    'station-crew': { name: 'Two who stay', about: () => 'They move into your station' },
    'station-guest': { name: 'A guest for the station', about: () => 'Two of yours fly along' },
    'dummy-first': {
      name: 'Norman goes first',
      about: () => 'The crew capsule, with a doll in it',
    },
    'first-human': { name: 'The first of us', about: () => 'One person, for one day' },
    'dummy-three': { name: 'Norman and friends', about: () => 'The capsule with three seats' },
    'week-above': { name: 'A week above', about: () => 'Three people, for seven days' },
    'shared-ride': { name: 'Only strangers', about: () => 'Every seat is for sale' },
    'there-and-back': { name: 'There and back', about: () => 'A capsule that comes home' },
    'polar-weather': {
      name: 'Weather over the poles',
      about: () => 'Round the Earth, top to bottom',
    },
    'lost-satellite': { name: 'The lost satellite', about: () => 'A tug that pushes it up again' },
    sweeping: { name: 'Sweeping', about: () => 'Catch one piece of space junk' },
    'the-eye': { name: 'The eye', about: () => 'One piece of a telescope' },
    'far-watcher': { name: 'The far watcher', about: () => 'A very long way up' },
    station: { name: 'Your own station', about: () => 'The heaviest load of all' },
    docking: { name: 'The last ten metres', about: () => 'A small craft for the station' },
    ...Object.fromEntries(
      [marsWayText, europaLandText].flatMap(({ about, jobs }) =>
        Object.entries(about).map(([key, line]) => [
          key,
          { name: jobs[key]?.name ?? key, about: () => line },
        ]),
      ),
    ),
  } as Readonly<Record<string, { name: string; about: (km: string) => string }>>,
  /** What stands under the nose, and where it goes. */
  cargo: {
    'weather-balloon': 'Instruments',
    'first-orbit': 'Beacon',
    'there-and-back': 'Capsule',
    'polar-weather': 'Radar',
    'lost-satellite': 'Tug',
    sweeping: 'Net',
    'the-eye': 'Telescope',
    'far-watcher': 'Relay',
    station: 'Station',
    docking: 'Small craft',
    'dummy-first': 'Crew capsule',
    'first-human': 'Crew capsule',
    'dummy-three': 'Large crew capsule',
    'week-above': 'Large crew capsule',
    'station-crew': 'Large crew capsule',
    'station-guest': 'Large crew capsule',
    'module-living': 'Living module',
    'module-power': 'Solar mast',
    'module-greenhouse': 'Greenhouse',
    'module-cupola': 'Window dome',
    'module-dock': 'Second port',
    'station-supplies': 'Food and air',
    ...marsWayText.cargo,
    ...europaLandText.cargo,
  } as Readonly<Record<string, string>>,
  where: {
    low: '200 km up',
    station: '400 km up',
    high: '600 km up',
    polar: '600 km, over the poles',
    transfer: '36,000 km out',
  } as Readonly<Record<string, string>>,
  /** For whoever has been in space. */
  board: {
    heading: 'For your own rocket',
    build: 'Build a rocket',
    choose: 'Take it',
    /** One of several flights for the same job. */
    piece: (number: number, of: number) => `Flight ${String(number)} of ${String(of)}`,
    pay: 'Pays',
    seats: (pay: string) => `up to ${pay}`,
    places: (count: number) => `${String(count)} seats`,
    /** Why the second flight for the same client brings less. */
    again: 'They have seen it work, so it pays less now',
    fold: 'Fewer flights',
    next: 'After that',
    needs: (things: string) => `Your lab first has to know: ${things}`,
    after: (job: string) => `Comes after: ${job}`,
    making: 'Your crew is building for this',
    busy: 'The hall is taken until your rocket has flown.',
    lab: 'To the lab',
  },
  /** What a flight with nothing but strangers can bring. */
  strangers: (count: number, pay: string) => `${String(count)} seats, up to about ${pay}`,
  own: 'Your own satellite',
  others: 'Other flights',
  pays: (amount: string) => `pays ${amount}`,
  gauges: {
    lift: 'Push against weight',
    liftValue: (times: string) => `${times} times`,
    weight: 'Weight with fuel',
    chance: 'Chance that it works',
    none: 'None',
    /** It would work, but nobody can build it today. */
    notYet: 'Not yet',
  },
  /** The way up. */
  up: {
    title: 'How high it flies',
    /** For a rocket that cannot be built yet. */
    dream: 'How high it would fly',
    /** Until the parts can work together. */
    none: 'Nowhere',
    ground: 'Ground',
    space: 'Edge of space',
    airliner: 'Airliners',
    station: 'Space station',
    wanted: 'Your job',
    best: 'Your record',
  },
  /** The way round the Earth, and the one number that matters there. */
  orbit: {
    title: (goal: string) => `Carries ${goal}`,
    goals: {
      low: 'to 200 km',
      station: 'to the station',
      high: 'to 600 km',
      polar: 'over the poles',
      transfer: 'very far out',
    } as Readonly<Record<string, string>>,
    needs: 'Has to carry',
    free: 'Still free',
    short: 'Missing',
    speed: 'Speed for an orbit',
    enough: 'Fast enough',
    slow: (speed: string) => `${speed} too slow`,
  },
  drawings: {
    title: 'Where do you want to begin?',
    about: 'Every line can be changed.',
    open: 'Drawings',
    carries: (load: string) => `Carries ${load}`,
    chance: 'Chance',
    tip: 'Toni’s tip',
    own: 'Keep what stands here',
    names: {
      'nine-small': { name: 'Nine small ones', about: 'If one stops, it may still arrive' },
      'one-big': { name: 'One big one', about: 'Twice the load, and no spare engine' },
      'one-big-boosted': { name: 'With boosters', about: 'Four pushes for heavy days' },
      'three-steps': { name: 'Three steps', about: 'The small one on top goes very far' },
      large: { name: 'The large one', about: 'As tall as a church' },
      'moon-rocket': { name: 'The big one', about: 'Nine engines, and one more' },
      'large-boosted': { name: 'Everything we have', about: 'Bring ear plugs' },
    } as Readonly<Record<string, { readonly name: string; readonly about: string }>>,
  },
  says: {
    orbit: 'It stays up there, with room to spare.',
    orbitFull: 'It stays up there, with nothing to spare.',
    /** For whatever swings past the Earth to Mars. The rocket only has to bring it up. */
    mars: 'It gets up there. The Earth throws it the rest of the way.',
    /** For the two halves of the ship to Europa. */
    europa: europaLandText.says,
    /** It would get there, but with this many parts something breaks more often than not. */
    tooMuch: 'More push than you need. Fewer parts, better odds.',
    poor: 'It could get there, but the odds are poor. The stand would help.',
    drawings: 'Take one of these. Afterwards you can change everything.',
    pad: (weight: string, most: string) =>
      `Too heavy for the pad: ${weight} with fuel. It carries ${most}.`,
    space: (km: string) => `${km} up. That is space.`,
    good: (km: string) => `${km} up, and back on a parachute.`,
    higher: (km: string) => `${km} up. The space station will look small from there.`,
    lower: (km: string) => `${km} up. The space station flies at 400.`,
    job: 'High enough for this job.',
    crane: (weight: string, most: string) =>
      `Too heavy for this hall: ${weight} empty. The crane lifts ${most}.`,
    next: 'You can draw the next one already.',
  },
  /** On parts that make the rocket too heavy. */
  heavy: {
    hall: (most: string) => `Too heavy for now. The crane lifts ${most}.`,
    pad: (most: string) => `Too heavy for now. The pad carries ${most}.`,
  },
  hall: {
    enlarge: (price: string) => `Enlarge the hall for ${price}`,
    days: (days: number) => `Ready in ${String(days)} days`,
    short: (have: string) => `You have ${have}`,
    leaves: (left: string) => `Leaves you ${left}`,
    wins: (count: number) =>
      count === 1 ? 'After 1 more good flight' : `After ${String(count)} more good flights`,
    opens: (days: number) =>
      days === 1
        ? 'The larger hall opens tomorrow'
        : `The larger hall opens in ${String(days)} days`,
  },
  /** The change that the button makes, with what will be there afterwards. */
  fix: {
    fins: 'Add fins',
    engines: (count: number) => `Use ${engines(count)}`,
    tank: (length: number) => `Use the ${metres(length)} tank`,
    /** Several things at once, each with its name. */
    use: (things: readonly string[]) =>
      `Use ${things.length > 1 ? `${things.slice(0, -1).join(', ')} and ${things.at(-1) ?? ''}` : (things[0] ?? '')}`,
    things: {
      engines: (count: number, name: string) => `${String(count)} ${name}${count === 1 ? '' : 's'}`,
      tank: (length: number) => `the ${metres(length)} tank`,
      width: { slim: 'a slim', medium: 'a medium', wide: 'a wide', huge: 'a huge' },
      wide: (width: string, length: number) => `${width} tank of ${metres(length)}`,
      boosters: (count: number) => (count === 0 ? 'no boosters' : `${String(count)} boosters`),
    },
    drawing: (name: string) => `Take my drawing: ${name}`,
    stage: 'Add a stage',
    lessStage: 'Take a stage off',
    engine: (count: number, name: string) =>
      `Use ${String(count)} ${name}${count === 1 ? '' : 's'}`,
    wider: 'Use a wider tank',
    slimmer: 'Use a slimmer tank',
    boosters: (count: number) => `Use ${String(count)} boosters`,
    noBoosters: 'Take the boosters off',
    /** For a rocket with more than one stage. */
    at: (stage: number, change: string) => `Stage ${String(stage)}: ${change}`,
    longTank: (length: number) => `${metres(length)} tank`,
  },
  /** Under the button that builds, when it does nothing. */
  cannot: {
    'hall-too-small': 'Too heavy for the hall',
    'pad-too-small': 'Too heavy for the pad',
    'needs-bridge': 'The pad has no bridge yet',
    'no-pad': 'No launch pad yet',
    other: 'It cannot fly like this',
    money: 'Not enough money',
  },
  /** Opens the place where the crew capsule is put together. */
  capsule: 'Crew capsule',
  build: (price: string) => `Build it for ${price}`,
  /** For a rocket that cannot do what it is for. */
  anyway: 'Build it anyway',
  hopeless: {
    job: (price: string) => `${price}. It will not get there`,
    test: (price: string) => `${price}. It will not get far`,
  },
  days: (days: number) => (days === 1 ? 'Ready in 1 day' : `Ready in ${String(days)} days`),
  short: (price: string, have: string) => `This costs ${price}, and you have ${have}.`,
  /** The rocket that has the hall now. */
  inHall: {
    building: (days: number) => (days === 1 ? 'Ready tomorrow' : `Ready in ${String(days)} days`),
    ready: 'Finished. It waits for you',
    firing: (days: number) =>
      days === 1 ? 'On the stand until tomorrow' : `On the stand for ${String(days)} days`,
    rolling: 'On its way to the pad',
    pad: 'Waits on the pad',
  },
  turn: 'Drag to turn the rocket',
};

import { newFound } from './jobs.ts';
import type { TestKind } from '../game/company/state.ts';

/** Texts for the workshop: building a satellite by hand, and the test bench. */
export const workshopText = {
  /** What a test shows, before it could do harm in space. */
  found: {
    ...newFound,
    'loose-screws': 'loose screws',
    'loose-cable': 'a loose battery cable',
    'cold-battery': 'a battery that hates the cold',
    'stuck-panel': 'a panel that sticks',
    'loose-plug': 'a loose plug on the antenna',
    'hot-radio': 'a radio that runs hot',
    'shifted-lens': 'a wobbly lens',
    'foggy-lens': 'a lens that fogs up',
    'noisy-receiver': 'a receiver full of noise',
    'stiff-joint': 'a joint that freezes',
    'frozen-valve': 'a valve that freezes',
    'cracked-nozzle': 'a crack in the nozzle',
    'leaking-tank': 'a leak in the tank',
    'computer-crash': 'a computer that crashes',
    'broken-cargo': 'cracks in what the client packed',
    'spoiled-cargo': 'cargo that hates the cold',
    'lost-direction': 'a gyroscope that spins off',
  } as Readonly<Record<string, string>>,
  close: 'Leave the workshop',
  bank: 'In the bank',
  parts: 'Parts',
  scroll: { left: 'Earlier parts', right: 'More parts' },
  card: (name: string, weight: string, price: string) => `${name}, ${weight}, ${price}`,
  helps: 'This helps',
  gauges: {
    weight: 'Weight',
    day: 'Power by day',
    night: 'Power at night',
    fuel: 'Fuel range',
    of: (value: string, most: string) => `${value} of ${most}`,
    needs: (value: string) => `needs ${value}`,
  },
  job: {
    left: (days: number) =>
      days < 0
        ? `${String(-days)} days late`
        : days === 1
          ? '1 day left'
          : `${String(days)} days left`,
    pays: (amount: string) => `${amount} when it works`,
    client: (weight: string) => `The crate is from the client: ${weight}.`,
  },
  empty: 'Drag a part onto the satellite.',
  again: 'It has the same parts as last time. Change what you like.',
  fits: (days: number) =>
    days === 0
      ? 'Everything is here. The crew can start today.'
      : `This works. The last part arrives in ${String(days)} days.`,
  build: (price: string) => `Build it for ${price}`,
  buildAgain: (price: string) => `Build it again for ${price}`,
  short: (price: string, have: string) => `This costs ${price}, and you have ${have}.`,
  part: {
    off: 'Take it off',
    done: 'Close',
    stored: 'There is one in your store, so this costs nothing.',
    from: 'Who makes it',
    all: 'All parts from them',
    weight: 'Weighs',
    uses: 'uses',
    makes: 'makes',
    stores: 'stores',
    carries: 'carries up to',
  },
  /** From careful to careless, by how many more faults slip through than usual. */
  risk: (faults: number) =>
    faults < 0.9
      ? 'Checked twice'
      : faults < 1.1
        ? 'Usual risk'
        : faults < 1.8
          ? 'Risky'
          : 'Very risky',
  days: (days: number) => (days === 1 ? '1 day' : `${String(days)} days`),
  lesson: {
    antenna: 'Drag the antenna onto the satellite.',
    battery: 'The battery goes behind the little door.',
    panels: 'They go on both sides, facing the Sun.',
    done: 'Your crew takes over from here.',
  } as Readonly<Record<string, string>>,
  bench: {
    title: 'Test bench',
    chance: 'Chance that it works',
    between: (low: string, high: string) => `between ${low} and ${high}`,
    tests: { shaking: 'Shaking table', vacuum: 'Heat and cold', firing: 'Engine firing' },
    /** What to do with the lever. */
    pull: {
      shaking: 'Hold the lever to the right and see what comes loose.',
      vacuum: 'Hold it to the left for cold, then to the right for heat.',
      firing: 'Hold the lever to the right to run the engine.',
    } as Readonly<Record<TestKind, string>>,
    lever: 'Lever',
    zones: { normal: 'Like in flight', hard: 'Harder', cold: 'Cold', hot: 'Hot' },
    hard: 'Harder finds more, but may break a good part.',
    price: (price: string, days: string) => `${price} and ${days}`,
    rented: 'The table is rented, so it costs more time and money.',
    finds: {
      shaking: 'Finds loose screws, cables and lenses.',
      vacuum: 'Finds parts that freeze or overheat.',
      firing: 'Finds faults in the engine.',
    } as Readonly<Record<TestKind, string>>,
    lastTime: 'This would have shown what went wrong last time.',
    lockedBy: {
      shaking: '',
      vacuum: 'Needs a test centre of level 2.',
      firing: 'Needs a test centre of level 3.',
    } as Readonly<Record<TestKind, string>>,
    locked: 'Locked',
    buildCentre: 'See the buildings',
    done: 'Done',
    nothing: 'Nothing came loose. A good sign, but no promise.',
    fixed: (faults: readonly string[]) => {
      const last = faults.at(-1) ?? '';
      const list = faults.length > 1 ? `${faults.slice(0, -1).join(', ')} and ${last}` : last;
      return `The test found ${list}. The crew puts ${faults.length > 1 ? 'them' : 'it'} right.`;
    },
    broke: (part: string) =>
      `You shook a good part to pieces: ${part.toLowerCase()}. A new one is on its way.`,
    brokeHeat: (part: string) =>
      `That was too much for a good part: ${part.toLowerCase()}. A new one is on its way.`,
    repairs: (days: string) => `The crew needs ${days} to set up and repair.`,
    wait: 'Let them work',
    insure: (price: string) => `Insure it for ${price}`,
    payout: (price: string) => `You get ${price} back if it is lost.`,
    launch: (price: string) => `Put it on the rocket for ${price}`,
    tooDear: (price: string) => `The test costs ${price}. That is more than you have.`,
    ready: 'Ready. Test it first, or trust it as it is.',
    allDone: 'Every test is done. It is as good as you can make it.',
  },
  list: {
    ready: 'Go to the bench',
    build: 'Build',
    again: 'Build again',
    open: 'Waiting to be built',
  },
} as const;

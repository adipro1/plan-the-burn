/**
 * node scripts/rockets.ts: prints what the sample rockets of chapter 2 can lift, next to what the
 * same calculation says about real small rockets and what their makers promise.
 */
import { pathToFileURL } from 'node:url';
import { ROCKET_GOALS } from '../src/data/company/rockets.ts';
import type { RocketGoalKey } from '../src/data/company/rockets.ts';
import { bodyOf, checkRocket, goalOf, measureRocket } from '../src/game/company/rocket/design.ts';
import { rocketChance, rocketRisks, testedWith } from '../src/game/company/rocket/faults.ts';
import { payloadTo, previewRocket } from '../src/game/company/rocket/preview.ts';
import { SAMPLES } from '../src/game/company/rocket/samples.ts';
import { flyRocket } from '../src/sim/rocketAscent.ts';
import type { RocketBody, RocketGoal, RocketStage } from '../src/sim/rocketAscent.ts';
import { massOfRocket } from '../src/sim/rocketEquation.ts';
import { mostPayload, planLean } from '../src/sim/rocketSearch.ts';

type Numbers = Omit<RocketStage, 'middle' | 'steers'>;
const stage = (numbers: Numbers): RocketStage => ({
  ...numbers,
  steers: true,
  middle: numbers.length / 2,
});
const real = (stages: Numbers[], fairing: number, length: number, width: number): RocketBody => ({
  stages: stages.map(stage),
  boosters: null,
  payload: 0,
  fairing,
  length,
  width,
  finArea: 0,
  strongestAir: 80,
  strongestPush: 7,
});

export interface Reference {
  readonly name: string;
  readonly body: RocketBody;
  readonly goal: RocketGoal;
  /** kg that its maker promises. */
  readonly promised: number;
  /** Share by which the calculation may differ. The published numbers of the stages differ too. */
  readonly tolerance: number;
}

/**
 * Stages: spaceflight101.com (Electron, Vega) and Wikipedia (Falcon 1 with Merlin 1A: 27.2 t,
 * 318 kN, burning 169 s and 378 s; its split into dry mass and propellant follows from these).
 */
const ELECTRON = real(
  [
    {
      dryMass: 950,
      propellant: 9250,
      engines: 9,
      thrust: 26_000,
      seaThrust: 24_900,
      isp: 311,
      leastThrottle: 0.6,
      restarts: 0,
      length: 12.1,
    },
    {
      dryMass: 250,
      propellant: 2050,
      engines: 1,
      thrust: 25_800,
      seaThrust: 8000,
      isp: 343,
      leastThrottle: 0.6,
      restarts: 1,
      length: 2.4,
    },
  ],
  44,
  18,
  1.2,
);
const FALCON = real(
  [
    {
      dryMass: 1360,
      propellant: 21_100,
      engines: 1,
      thrust: 361_000,
      seaThrust: 318_000,
      isp: 290,
      leastThrottle: 1,
      restarts: 0,
      length: 14,
    },
    {
      dryMass: 540,
      propellant: 3600,
      engines: 1,
      thrust: 31_000,
      seaThrust: 9000,
      isp: 327,
      leastThrottle: 1,
      restarts: 1,
      length: 3,
    },
  ],
  136,
  21.3,
  1.7,
);
const VEGA = real(
  [
    {
      dryMass: 8553,
      propellant: 87_710,
      engines: 1,
      thrust: 2_200_000,
      seaThrust: 1_900_000,
      isp: 280,
      leastThrottle: 1,
      restarts: 0,
      length: 11,
    },
    {
      dryMass: 2486,
      propellant: 23_814,
      engines: 1,
      thrust: 871_000,
      seaThrust: 700_000,
      isp: 287.5,
      leastThrottle: 1,
      restarts: 0,
      length: 8,
    },
    {
      dryMass: 1433,
      propellant: 10_567,
      engines: 1,
      thrust: 260_000,
      seaThrust: 100_000,
      isp: 295.9,
      leastThrottle: 1,
      restarts: 0,
      length: 4,
    },
    {
      dryMass: 688,
      propellant: 577,
      engines: 1,
      thrust: 2450,
      seaThrust: 800,
      isp: 314.6,
      leastThrottle: 1,
      restarts: 4,
      length: 2,
    },
  ],
  540,
  30,
  3,
);
const orbit = (perigee: number, apogee: number, latitude: number, polar = false): RocketGoal => ({
  kind: 'orbit',
  perigee,
  apogee,
  latitude,
  polar,
});

export const REFERENCES: readonly Reference[] = [
  {
    name: 'Electron, 200 km',
    body: ELECTRON,
    goal: orbit(200, 200, 39),
    promised: 300,
    tolerance: 0.25,
  },
  // Its orbit runs a little against the turn of the Earth, which this flat model leaves out.
  {
    name: 'Electron, 500 km over the poles',
    body: ELECTRON,
    goal: orbit(500, 500, 39, true),
    promised: 200,
    tolerance: 0.35,
  },
  {
    name: 'Falcon 1, 185 km',
    body: FALCON,
    goal: orbit(185, 185, 9),
    promised: 420,
    tolerance: 0.15,
  },
  {
    name: 'Falcon 1, 200 km over the poles',
    body: FALCON,
    goal: orbit(200, 200, 9, true),
    promised: 290,
    tolerance: 0.15,
  },
  {
    name: 'Vega, 700 km over the poles',
    body: VEGA,
    goal: orbit(700, 700, 5, true),
    promised: 1430,
    tolerance: 0.2,
  },
  {
    name: 'Vega, 200 to 1500 km',
    body: VEGA,
    goal: orbit(200, 1500, 5),
    promised: 1963,
    tolerance: 0.2,
  },
];

function printReferences(): boolean {
  const rows = REFERENCES.map(({ name, body, goal, promised, tolerance }) => {
    const payload = mostPayload(body, goal);
    const off = payload / promised - 1;
    return {
      Rocket: name,
      'Mass t': Number((massOfRocket(body) / 1000).toFixed(1)),
      'Promised kg': promised,
      'Calculated kg': Math.round(payload),
      Difference: `${(off * 100).toFixed(0)}%`,
      OK: Math.abs(off) <= tolerance ? 'yes' : 'NO',
    };
  });
  console.log('Real rockets in the same calculation');
  console.table(rows);
  return rows.every(({ OK }) => OK === 'yes');
}

const percent = (range: readonly [number, number]) =>
  range.map((one) => Math.round(one * 100)).join(' to ') + '%';

function printSamples(): void {
  const means = { knows: () => true, hall: 30_000 };
  const goals = (Object.keys(ROCKET_GOALS) as RocketGoalKey[]).filter((key) => key !== 'height');
  const rows = SAMPLES.map(({ key, plan, payload, goal, pad }) => {
    const numbers = measureRocket(plan, payload);
    const body = bodyOf(plan, payload);
    const { lean } = planLean(body, goalOf(goal));
    const flight = flyRocket(body, goalOf(goal), lean);
    const risks = rocketRisks(plan);
    const all = testedWith({ shaking: 'normal', vacuum: 'normal', firing: 'normal' });
    return {
      Rocket: key,
      OK:
        checkRocket(plan, payload, goal, { ...means, pad })
          .map((one) => one.problem)
          .join() || 'yes',
      M: numbers.price,
      t: Number((numbers.mass / 1000).toFixed(1)),
      m: Number(numbers.height.toFixed(1)),
      'Thrust/weight': Number(numbers.lift.toFixed(2)),
      'm/s': Math.round(numbers.deltaV),
      ...Object.fromEntries(
        goals.map((one) => [
          `${one} kg`,
          goal === 'height' ? '' : Math.round(payloadTo(plan, one)),
        ]),
      ),
      'Highest km': goal === 'height' ? Math.round(flight.highest) : '',
      'Strongest air': `${Math.round(flight.strongestAir.pressure)} of ${Math.round(body.strongestAir)}`,
      Untested: percent(rocketChance(plan, payload, goal, risks)),
      Tested: percent(rocketChance(plan, payload, goal, risks, all)),
    };
  });
  console.log('Sample rockets of the game: kg to each orbit, and the chance of a first flight');
  console.table(rows);
}

function printSpeed(): void {
  const sample = SAMPLES.find(({ key }) => key === 'large');
  if (!sample) return;
  let near: number | undefined;
  for (let i = 0; i < 40; i++) near = previewRocket(sample.plan, 1000 + i, 'low', near).lean;
  const start = performance.now();
  for (let i = 0; i < 100; i++) near = previewRocket(sample.plan, 1000 + i, 'low', near).lean;
  const half = performance.now();
  for (let i = 0; i < 40; i++) previewRocket(sample.plan, 1000 + i, 'low');
  const end = performance.now();
  console.log(
    `One preview takes ${((half - start) / 100).toFixed(1)} ms, the first one ${((end - half) / 40).toFixed(1)} ms.`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const fine = printReferences();
  printSamples();
  printSpeed();
  if (!fine) process.exitCode = 1;
}

export type Branch =
  | 'propulsion'
  | 'structures'
  | 'navigation'
  | 'communication'
  | 'power'
  | 'science'
  | 'heat'
  | 'deep-space';
export type Chapter = 1 | 2 | 3 | 4 | 5;

/** The last chapter that every player can begin. The next one is built, but only opens for tests. */
export const LAST_CHAPTER: Chapter = 1;

/**
 * Technologies of an open chapter whose parts and missions are not in the game yet. Nobody can
 * start them, so that they never take money for nothing.
 */
export const NOT_BUILT: ReadonlySet<string> = new Set([
  'rocket-engine',
  'rocket-stages',
  'precise-burns',
  'relay-satellites',
  'sun-tracking-panels',
  'weather-radar',
  'radiators',
  'long-life-parts',
]);

export interface Technology {
  /** Branch and chapter as a number, such as 23. The calendar uses it, so it never changes. */
  readonly number: number;
  readonly branch: Branch;
  readonly chapter: Chapter;
  /** Everything that has to be known first. */
  readonly needs: readonly string[];
  /** Work in scientist days. */
  readonly work: number;
  /** M a month. */
  readonly monthly: number;
  /** Scientists needed to begin, with the leader. */
  readonly scientists: number;
  /** Missions whose data shortens the work. Later chapters add theirs with their missions. */
  readonly helpedBy: readonly string[];
  /** Keys of parts, missions or abilities that become possible. */
  readonly unlocks: readonly string[];
}

interface Step {
  readonly key: string;
  readonly work: number;
  readonly monthly: number;
  readonly scientists: number;
  readonly unlocks: readonly string[];
  /** Needed from other branches. The previous step of the same branch is always needed. */
  readonly also?: readonly string[];
  readonly helpedBy?: readonly string[];
}

/**
 * Eight branches with one step per chapter, in the order of the chapters. Four scientists do about
 * four scientist days in a day, so 240 to 480 days of work are two to four months in chapter 1.
 */
const BRANCHES: Readonly<Record<Branch, readonly Step[]>> = {
  propulsion: [
    step('small-thrusters', 360, 0.05, 3, ['small-thruster', 'space-junk']),
    step('rocket-engine', 760, 0.2, 6, ['rocket-engine'], { also: ['light-frame'] }),
    step('landing-engine', 1200, 0.5, 9, ['landing-engine'], { also: ['precise-burns'] }),
    step('reusable-boosters', 1700, 0.9, 15, ['reusable-booster'], { also: ['landing-radar'] }),
    step('ion-engine', 2100, 1.4, 20, ['ion-engine'], { also: ['high-efficiency-panels'] }),
  ],
  structures: [
    step('light-frame', 280, 0.03, 2, ['small-satellite-light'], { helpedBy: ['space-junk'] }),
    step('rocket-stages', 700, 0.18, 5, ['rocket-stage']),
    step('landing-legs', 900, 0.35, 8, ['landing-legs']),
    step('folding-rover-bay', 1400, 0.7, 13, ['rover-bay']),
    step('light-tanks', 1800, 1.2, 18, ['light-tank']),
  ],
  navigation: [
    step('star-tracker', 320, 0.04, 3, ['star-tracker', 'space-junk'], {
      helpedBy: ['ship-tracking'],
    }),
    step('precise-burns', 560, 0.12, 4, ['precise-burns'], {
      also: ['small-thrusters'],
      helpedBy: ['space-junk'],
    }),
    step('landing-radar', 1000, 0.45, 9, ['landing-radar']),
    step('planet-flybys', 1500, 0.65, 14, ['flyby-routes']),
    step('self-steering-probes', 2000, 1.1, 20, ['self-steering'], {
      also: ['self-repairing-software'],
    }),
  ],
  communication: [
    step(
      'better-antenna',
      220,
      0.03,
      2,
      ['strong-antenna', 'ship-receiver', 'double-receiver', 'ship-tracking', 'earth-photos'],
      {
        helpedBy: ['university-radio', 'choir-radio'],
      },
    ),
    step('relay-satellites', 640, 0.16, 5, ['relay-antenna'], {
      also: ['folding-solar-panels'],
      helpedBy: ['ship-tracking'],
    }),
    step('large-dish', 900, 0.35, 8, ['large-dish']),
    step('deep-space-link', 1400, 0.7, 13, ['deep-space-radio']),
    step('laser-link', 1900, 1.2, 18, ['laser-radio']),
  ],
  power: [
    step('folding-solar-panels', 300, 0.04, 2, ['folding-panel'], {
      helpedBy: ['ship-tracking'],
    }),
    step('sun-tracking-panels', 560, 0.14, 4, ['sun-tracking-panel'], { also: ['star-tracker'] }),
    step('lunar-night-batteries', 950, 0.4, 8, ['night-battery']),
    step('high-efficiency-panels', 1300, 0.65, 12, ['high-efficiency-panel']),
    step('nuclear-battery', 2200, 1.5, 22, ['nuclear-battery']),
  ],
  science: [
    step(
      'earth-camera',
      320,
      0.06,
      3,
      ['earth-camera', 'wide-camera', 'weather-camera', 'earth-photos'],
      {
        helpedBy: ['university-radio'],
      },
    ),
    step('weather-radar', 680, 0.18, 5, ['weather-radar'], {
      helpedBy: ['weather-camera', 'earth-photos'],
    }),
    step('moonquake-sensor', 900, 0.35, 8, ['moonquake-sensor']),
    step('rover-laboratory', 1600, 0.85, 14, ['rover-laboratory'], {
      also: ['folding-rover-bay'],
    }),
    step('ice-radar', 2100, 1.3, 20, ['ice-radar']),
  ],
  heat: [
    step('insulating-foil', 240, 0.03, 2, ['insulating-foil'], { helpedBy: ['weather-camera'] }),
    step('radiators', 540, 0.12, 4, ['radiator']),
    step('lunar-night-heaters', 850, 0.3, 8, ['night-heater'], {
      also: ['lunar-night-batteries'],
    }),
    step('heat-shield', 1700, 0.9, 15, ['heat-shield']),
    step('fast-arrival-shield', 2000, 1.3, 20, ['fast-arrival-shield']),
  ],
  'deep-space': [
    step('reliable-electronics', 400, 0.06, 3, ['reliable-computer', 'earth-photos'], {
      helpedBy: ['university-radio', 'weather-camera'],
    }),
    step('long-life-parts', 720, 0.2, 6, ['long-life-parts'], { helpedBy: ['earth-photos'] }),
    step('self-repairing-software', 1100, 0.45, 10, ['self-repair']),
    step('hibernation', 1300, 0.6, 12, ['hibernation']),
    step('radiation-vault', 2200, 1.5, 22, ['radiation-vault']),
  ],
};

export const TECHNOLOGIES: Readonly<Record<string, Technology>> = Object.fromEntries(
  Object.entries(BRANCHES).flatMap(([branch, steps], row) =>
    steps.map((one, column): [string, Technology] => {
      const previous = steps[column - 1];
      return [
        one.key,
        {
          number: (row + 1) * 10 + column + 1,
          branch: branch as Branch,
          chapter: (column + 1) as Chapter,
          needs: [...(previous ? [previous.key] : []), ...(one.also ?? [])],
          work: one.work,
          monthly: one.monthly,
          scientists: one.scientists,
          helpedBy: one.helpedBy ?? [],
          unlocks: one.unlocks,
        },
      ];
    }),
  ),
);

function step(
  key: string,
  work: number,
  monthly: number,
  scientists: number,
  unlocks: readonly string[],
  extra: Pick<Step, 'also' | 'helpedBy'> = {},
): Step {
  return { key, work, monthly, scientists, unlocks, ...extra };
}

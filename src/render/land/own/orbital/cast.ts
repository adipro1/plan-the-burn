import type { GuestKey, ModuleKey } from '../../../../data/company/orbital.ts';
import type { StationEvent } from '../../../../game/company/orbital/state.ts';
import type { Feels, Pose } from './people.ts';
import { KNOTS, type RoomKey } from './layout.ts';

/** Who is where in the station, and what they do there. */
export interface Role {
  readonly room: RoomKey;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Turned to the right, and rolled to the left, rad. */
  readonly yaw: number;
  readonly roll: number;
  readonly pose: Pose;
  readonly feels?: Feels;
}
export interface Dwells {
  readonly key: string;
  /** 0 to 1 */
  readonly mood: number;
}
type Part = readonly [x: number, y: number, z: number, yaw: number, roll: number, pose: Pose];
const role = (room: RoomKey, [x, y, z, yaw, roll, pose]: Part, feels?: Feels): Role => ({
  room,
  x,
  y,
  z,
  yaw,
  roll,
  pose,
  ...(feels && { feels }),
});

const LAB: readonly Role[] = [
  role('lab', [-0.72, 0.0, -0.05, -1.5, 0.05, 'work']),
  role('lab', [0.62, -0.02, -0.08, -1.35, -0.12, 'work']),
];
const LIVING: readonly Role[] = [
  role('living', [6.55, -0.12, -0.12, -0.95, 0.06, 'eat']),
  role('living', [5.4, 0.12, 0.0, 0.5, 0.35, 'read']),
  role('living', [5.35, -0.1, -0.1, 0.9, -0.05, 'eat']),
  role('living', [7.05, 0.12, -0.05, -1.45, 0.0, 'work']),
];
const BEDS: readonly Role[] = [0, 1, 2].map((i) =>
  role('living', [3.83 + i * 0.54, -0.05, -0.5, 0, 0, 'sleep']),
);
const GREEN: readonly Role[] = [role('greenhouse', [8.72, 2.35, -0.05, 0.75, 0.1, 'garden'])];
const DOME: readonly Role[] = [role('cupola', [8.75, -0.72, -0.02, 0.5, Math.PI - 0.25, 'down'])];
const DOCK: readonly Role[] = [
  role('dock', [11.2, 0.0, -0.05, 0.7, 0.1, 'hold']),
  role('dock', [11.75, 0.1, -0.05, -0.6, -0.15, 'read']),
];

/** Seconds for one thing before the next one. */
export const TURN = 19;

/** What somebody does in this part of the day. Two people never want the same place. */
function daily(modules: readonly ModuleKey[], at: number, turn: number, people: number): Role {
  const has = (key: ModuleKey) => modules.includes(key);
  const list: Role[] = [
    ...(LAB[0] ? [LAB[0]] : []),
    ...(has('living') ? [LIVING[0], BEDS[0], LIVING[1]] : []),
    ...(has('greenhouse') ? GREEN : []),
    ...(has('living') ? [LIVING[3]] : []),
    ...(has('cupola') ? DOME : []),
    ...(LAB[1] ? [LAB[1]] : []),
    ...(has('dock') ? DOCK : []),
    ...(has('living') ? [LIVING[2], BEDS[1], BEDS[2]] : []),
  ].filter((one): one is Role => one !== undefined);
  // Everybody goes through the same day, some hours apart.
  const apart = Math.max(1, Math.floor(list.length / Math.max(1, people)));
  return list[(turn + at * apart) % list.length] ?? (LAB[0] as Role);
}

/** The scene of an event: the one it is about, and the other. */
const SCENES: Readonly<Record<StationEvent['key'], readonly [Role, Role]>> = {
  hiss: [
    role('lab', [-0.55, 0.05, 0, 0.7, 0.25, 'hold'], 'flat'),
    role('lab', [0.6, -0.05, 0, -0.8, -0.1, 'float'], 'flat'),
  ],
  birthday: [
    role('living', [5.35, -0.02, 0, 0.6, 0.05, 'wave'], 'happy'),
    role('living', [6.6, 0.02, -0.05, -0.6, -0.1, 'sing'], 'open'),
  ],
  screwdriver: [
    role('living', [5.6, 0.1, 0, -0.5, 0.5, 'float'], 'flat'),
    role('living', [6.9, -0.05, 0, -0.7, -0.35, 'read'], 'happy'),
  ],
  fire: [
    role('lab', [-0.35, -0.02, 0, 0.8, 0.12, 'hold'], 'sad'),
    role('living', [4.9, 0, 0, -0.9, 0.2, 'float'], 'open'),
  ],
  homesick: [
    role('living', [5.75, 0.02, 0.0, 0.25, 0.2, 'curl'], 'sad'),
    role('lab', [0.5, 0, 0, -2.2, 0, 'work'], 'flat'),
  ],
  quarrel: [
    role('living', [5.2, 0.05, 0, 1.0, 0.08, 'argue'], 'open'),
    role('living', [6.35, 0.0, 0, -1.0, -0.08, 'argue'], 'sad'),
  ],
  wing: [
    role('living', [5.5, 0.05, 0, 0.4, 0.15, 'hold'], 'flat'),
    role('lab', [0.4, 0, 0, 0.6, 0, 'float'], 'flat'),
  ],
  antenna: [
    role('lab', [0.45, 0.02, 0, 0.5, 0.1, 'read'], 'flat'),
    role('living', [6.0, 0, 0, -0.7, 0, 'eat'], 'flat'),
  ],
  tomatoes: [
    role('greenhouse', [8.72, 2.5, 0, 0.35, 0.1, 'hold'], 'happy'),
    role('living', [7.0, 0, 0, 0.8, 0.1, 'wave'], 'happy'),
  ],
  toilet: [
    role('living', [6.9, 0.05, 0, -0.4, 0.2, 'hold'], 'sad'),
    role('lab', [0.3, 0, 0, 0.8, 0, 'curl'], 'sad'),
  ],
  guitar: [
    role('living', [5.35, 0.02, 0, 0.45, 0.12, 'sing'], 'open'),
    role('living', [6.9, -0.02, 0, 0.7, -0.05, 'curl'], 'sad'),
  ],
  smudge: [
    role('cupola', [8.75, -0.72, 0, 0.5, Math.PI - 0.25, 'down'], 'happy'),
    role('living', [6.2, 0, 0, -0.6, 0.1, 'read'], 'flat'),
  ],
  telescope: [
    role('lab', [0.4, 0, 0, 0.6, 0.1, 'read'], 'flat'),
    role('living', [6, 0, 0, -0.5, 0, 'float'], 'flat'),
  ],
};
/** What a guest does when it gets difficult. */
const TROUBLES: Readonly<Record<GuestKey, Role>> = {
  opera: role('living', [5.6, 0.05, 0, 0.15, 0.05, 'sing'], 'open'),
  buttons: role('living', [6.1, 0.05, -0.05, 0.3, -0.45, 'hold'], 'sad'),
  critic: role('living', [6.5, -0.08, 0, -0.5, 0, 'eat'], 'sad'),
  lifts: role('dock', [11.9, 0, 0, 0.8, 0.1, 'wave'], 'happy'),
  gnomes: role('living', [5.7, 0, 0, 0.3, 0.15, 'curl'], 'sad'),
  perfume: role('living', [5.2, 0.05, 0, 0.5, 0.1, 'argue'], 'sad'),
  gambler: role('living', [6.45, -0.05, 0, -0.55, 0.05, 'read'], 'happy'),
  raincoats: role('living', [5.72, 0.08, 0, 2.7, 0, 'float'], 'happy'),
};

/** Where to look when something happens. Null: from outside. */
export function placeOf(event: StationEvent, modules: readonly ModuleKey[]): RoomKey | null {
  if (event.key === 'wing' || event.key === 'antenna') return null;
  const { room } = SCENES[event.key][0];
  return room === 'lab' || modules.includes(room as ModuleKey) ? room : 'lab';
}
/** A guest has their trouble in the living module when its own room is not there yet. */
function troubleOf(guest: GuestKey, modules: readonly ModuleKey[]): Role {
  const found = TROUBLES[guest];
  const { room } = found;
  if (room === 'lab' || modules.includes(room as ModuleKey)) return found;
  return { ...found, room: 'living', x: 5.6, y: 0, z: -0.1 };
}
export const troubleAt = (guest: GuestKey, modules: readonly ModuleKey[]): RoomKey =>
  troubleOf(guest, modules).room;

export interface Household {
  readonly modules: readonly ModuleKey[];
  readonly people: readonly Dwells[];
  readonly event: StationEvent | null;
  /** A guest who makes trouble. */
  readonly trouble: GuestKey | null;
}
export function roleOf(
  { modules, people, event, trouble }: Household,
  at: number,
  clock: number,
): Role {
  const one = people[at];
  const key = one?.key ?? '';
  const feels: Feels = (one?.mood ?? 1) > 0.55 ? 'happy' : (one?.mood ?? 1) > 0.35 ? 'flat' : 'sad';
  const dress = (found: Role): Role => (found.feels ? found : { ...found, feels });
  const here = (found: Role | undefined): found is Role =>
    found !== undefined && (found.room === 'lab' || modules.includes(found.room as ModuleKey));
  if (trouble !== null && trouble === key) return dress(troubleOf(trouble, modules));
  if (event) {
    const which = event.who.indexOf(key);
    const scene = SCENES[event.key][which === 1 ? 1 : 0];
    if (which >= 0 && here(scene)) return dress(scene);
  }
  const turn = Math.floor(clock / TURN);
  const taken = [
    ...(event ? SCENES[event.key].filter((_, i) => event.who[i] !== null) : []),
    ...(trouble ? [troubleOf(trouble, modules)] : []),
  ];
  // Nobody floats into the middle of a quarrel.
  for (let i = 0; i < 6; i++) {
    const found = daily(modules, at, turn + i * 5, people.length);
    if (taken.every((other) => other.room !== found.room || Math.abs(other.x - found.x) > 0.9))
      return dress(found);
  }
  return dress(daily(modules, at, turn, people.length));
}

const over = (room: RoomKey) => ['greenhouse', 'cupola', 'dock'].includes(room);

/** The way from one place to another: always through the middle of the hatches. */
export function wayBetween(a: Role, b: Role): readonly (readonly [number, number])[] {
  if (a.room === b.room)
    return [
      [a.x, a.y],
      [b.x, b.y],
    ];
  const hub = KNOTS[1].x;
  const out = (room: RoomKey, to: number): (readonly [number, number])[] => {
    switch (room) {
      case 'greenhouse':
        return [
          [hub, 1.7],
          [hub, 0.1],
        ];
      case 'cupola':
        return [[hub, -0.3]];
      case 'dock':
        return [[10.3, 0]];
      case 'living':
        return [[to > 5.5 ? 7.5 : 3.45, 0]];
      default:
        return [[1.6, 0]];
    }
  };
  const middle: (readonly [number, number])[] = over(a.room) && over(b.room) ? [[hub, 0]] : [];
  const passes =
    (a.room === 'lab' && over(b.room)) || (b.room === 'lab' && over(a.room))
      ? a.room === 'lab'
        ? ([
            [3.45, 0],
            [7.5, 0],
          ] as const)
        : ([
            [7.5, 0],
            [3.45, 0],
          ] as const)
      : [];
  return [
    [a.x, a.y],
    ...out(a.room, b.x),
    ...middle,
    ...passes,
    ...out(b.room, a.x).toReversed(),
    [b.x, b.y],
  ];
}

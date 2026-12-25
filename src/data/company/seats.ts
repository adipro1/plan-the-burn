/** Strangers with small satellites, who look for a seat on somebody's rocket. */
export interface StrangerInfo {
  /** kg */
  readonly mass: number;
  /** M */
  readonly pay: number;
  /**
   * What this one asks for besides a seat. `name`: the rocket has to carry a certain name.
   * `alone`: never beside the other one who asks for that. `fired`: the engines have to have been
   * on the test stand.
   */
  readonly wants?: 'name' | 'alone' | 'fired';
}

/** About 1.2 M for 60 to 90 kg. Small ones are for the last gap. */
export const STRANGERS: Readonly<Record<string, StrangerInfo>> = {
  beekeepers: { mass: 65, pay: 1.2 },
  'cheese-maker': { mass: 85, pay: 1.5 },
  'school-club': { mass: 40, pay: 0.6 },
  'chess-club': { mass: 60, pay: 1.1 },
  'olive-farmer': { mass: 75, pay: 1.3 },
  'tide-watchers': { mass: 90, pay: 1.5 },
  'radio-pirates': { mass: 70, pay: 1.4 },
  'night-bakers': { mass: 55, pay: 1 },
  'lost-dogs': { mass: 45, pay: 0.8 },
  'postcard-company': { mass: 80, pay: 1.4 },
  // Her grandchildren have paid for it, and the rocket has to be called after her.
  grandmother: { mass: 60, pay: 1.8, wants: 'name' },
  // Two professors who have not spoken since a dinner in 1998.
  'professor-lind': { mass: 70, pay: 1.6, wants: 'alone' },
  'professor-moreau': { mass: 70, pay: 1.6, wants: 'alone' },
  // Pays well and trusts nobody.
  'insurance-man': { mass: 50, pay: 1.7, wants: 'fired' },
};

export const SEATS = {
  /** So many ask for a seat on one rocket. */
  offers: 4,
  /** So many more come while the rocket is being built, and at which share of that time. */
  late: [0.35, 0.75],
  /** So many places the frame below the nose has. */
  most: 3,
  /** Days before the same stranger has something new to send. */
  rest: 300,
  /** What people say when strangers have lost their satellites, for each of them, and after a full rocket. */
  lost: -0.02,
  full: 0.02,
  /** kg. With less room than this the rocket counts as full, as with all places taken. */
  gap: 40,
} as const;

const pays = Object.values(STRANGERS).map(({ pay }) => pay);
/** M that a rocket with nothing but strangers brings, about. */
export const SHARED_PAY = Math.round(
  (SEATS.most * pays.reduce((sum, pay) => sum + pay, 0)) / pays.length,
);

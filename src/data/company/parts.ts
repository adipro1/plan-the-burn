/** What a part does. A spot on a body accepts one or more of these. */
export type PartFunction =
  | 'radio'
  | 'battery'
  | 'panel'
  | 'camera'
  | 'receiver'
  | 'grapple'
  | 'engine'
  | 'tank'
  | 'computer'
  | 'guidance'
  | 'cover';

/** Anything that can be ordered: a part or a body. Mass in kg without fuel, price in M. */
export interface Item {
  readonly mass: number;
  readonly price: number;
  /** The technology that opens it. Null means it is there from the start. */
  readonly needs: string | null;
  /** Average number of hidden faults that it brings into a new design. */
  readonly faults: number;
}

export interface PartInfo extends Item {
  readonly function: PartFunction;
  /** W that it needs on average. */
  readonly uses: number;
  /** W that panels make in full sunlight. */
  readonly makes?: number;
  /** Wh that a battery stores. */
  readonly stores?: number;
  /** km over which a radio reaches the ground. */
  readonly reach?: number;
  /** Factor on what a satellite of your own earns, because its data is worth more or less. */
  readonly earns?: number;
  /** N */
  readonly thrust?: number;
  /** Specific impulse, s. */
  readonly isp?: number;
  /** kg of fuel in a full tank. It is filled for free. */
  readonly propellant?: number;
  /** Places that it takes in the box on the rocket, folded up. */
  readonly room: number;
  /** What it adds to things that only some clients ask for. */
  readonly gives?: Gives;
  /** Something on it moves in space, which some experiments cannot stand. */
  readonly moves?: true;
}

/** Things that only some clients ask for, as small whole numbers that add up. */
export type Quality = 'sharp' | 'signal' | 'warmth' | 'life' | 'hearing';
export type Gives = Readonly<Partial<Record<Quality, number>>>;

/** The parts of chapter 1. */
export const PARTS: Readonly<Record<string, PartInfo>> = {
  // Every satellite needs these three.
  'rod-antenna': {
    function: 'radio',
    mass: 4,
    price: 0.28,
    needs: null,
    faults: 0.55,
    uses: 6,
    reach: 1500,
    room: 3,
    gives: { signal: 1 },
  },
  'strong-antenna': {
    function: 'radio',
    mass: 9,
    price: 0.42,
    needs: 'better-antenna',
    faults: 0.45,
    uses: 12,
    reach: 45000,
    earns: 1.3,
    room: 6,
    gives: { signal: 3 },
  },
  // A coil that jumps out of its tin like a jack-in-the-box. Usually.
  'spring-antenna': {
    function: 'radio',
    mass: 2,
    price: 0.34,
    needs: null,
    faults: 0.95,
    uses: 7,
    reach: 3000,
    room: 1,
    gives: { signal: 2 },
    moves: true,
  },
  'small-battery': {
    function: 'battery',
    mass: 6,
    price: 0.12,
    needs: null,
    faults: 0.5,
    uses: 0,
    stores: 48,
    room: 2,
  },
  'large-battery': {
    function: 'battery',
    mass: 14,
    price: 0.2,
    needs: null,
    faults: 0.4,
    uses: 0,
    stores: 150,
    room: 4,
    gives: { warmth: 1 },
  },
  // Thin, light and full of power, and it takes everything personally.
  'pouch-battery': {
    function: 'battery',
    mass: 7,
    price: 0.32,
    needs: null,
    faults: 0.95,
    uses: 0,
    stores: 115,
    room: 1,
  },
  'fixed-panels': {
    function: 'panel',
    mass: 8,
    price: 0.25,
    needs: null,
    faults: 0.3,
    uses: 0,
    makes: 62,
    room: 2,
  },
  // Twice as long and nothing that moves, but as heavy as a door.
  'long-panels': {
    function: 'panel',
    mass: 23,
    price: 0.42,
    needs: null,
    faults: 0.25,
    uses: 0,
    makes: 112,
    room: 7,
  },
  // Much more power, but a hinge that has to open.
  'folding-panel': {
    function: 'panel',
    mass: 12,
    price: 0.4,
    needs: 'folding-solar-panels',
    faults: 0.5,
    uses: 0,
    makes: 170,
    room: 4,
    moves: true,
  },

  // Instruments: what the customer pays for.
  'wide-camera': {
    function: 'camera',
    mass: 9,
    price: 0.3,
    needs: 'earth-camera',
    faults: 0.35,
    uses: 12,
    earns: 0.6,
    room: 2,
    gives: { sharp: 1 },
  },
  'earth-camera': {
    function: 'camera',
    mass: 22,
    price: 0.55,
    needs: 'earth-camera',
    faults: 0.45,
    uses: 22,
    room: 5,
    gives: { sharp: 3 },
  },
  'ship-receiver': {
    function: 'receiver',
    mass: 8,
    price: 0.25,
    needs: 'better-antenna',
    faults: 0.5,
    uses: 10,
    room: 3,
    gives: { hearing: 1 },
  },
  'double-receiver': {
    function: 'receiver',
    mass: 13,
    price: 0.42,
    needs: 'better-antenna',
    faults: 0.2,
    uses: 16,
    room: 5,
    gives: { hearing: 2 },
  },
  'grapple-arm': {
    function: 'grapple',
    mass: 30,
    price: 0.5,
    needs: null,
    faults: 0.35,
    uses: 14,
    room: 7,
    moves: true,
  },
  'catch-net': {
    function: 'grapple',
    mass: 14,
    price: 0.3,
    needs: null,
    faults: 0.7,
    uses: 4,
    room: 4,
    moves: true,
  },

  // Moving in orbit. Cold gas is cheap and simple but carries a craft only a short way.
  'cold-gas-jets': {
    function: 'engine',
    mass: 5,
    price: 0.15,
    needs: null,
    faults: 0.2,
    uses: 2,
    thrust: 4,
    isp: 70,
    room: 1,
    moves: true,
  },
  'small-thruster': {
    function: 'engine',
    mass: 9,
    price: 0.35,
    needs: 'small-thrusters',
    faults: 0.35,
    uses: 4,
    thrust: 20,
    isp: 225,
    room: 3,
    moves: true,
  },
  'small-tank': {
    function: 'tank',
    mass: 4,
    price: 0.08,
    needs: null,
    faults: 0.12,
    uses: 0,
    propellant: 12,
    room: 2,
  },
  'large-tank': {
    function: 'tank',
    mass: 9,
    price: 0.15,
    needs: null,
    faults: 0.2,
    uses: 0,
    propellant: 40,
    room: 5,
  },

  // These replace something simple that is built into every body, or protect the rest.
  'reliable-computer': {
    function: 'computer',
    mass: 5,
    price: 0.2,
    needs: 'reliable-electronics',
    faults: 0.08,
    uses: 4,
    room: 2,
    gives: { life: 2 },
  },
  // Two old computers that check each other. Heavy and hungry, but nobody has to invent it.
  'twin-computer': {
    function: 'computer',
    mass: 11,
    price: 0.16,
    needs: null,
    faults: 0.18,
    uses: 9,
    room: 3,
    gives: { life: 2 },
  },
  'star-tracker': {
    function: 'guidance',
    mass: 3,
    price: 0.18,
    needs: 'star-tracker',
    faults: 0.1,
    uses: 3,
    room: 1,
    gives: { sharp: 1, hearing: 1 },
  },
  'insulating-foil': {
    function: 'cover',
    mass: 2,
    price: 0.08,
    needs: 'insulating-foil',
    faults: 0,
    uses: 0,
    room: 0,
    gives: { warmth: 2 },
  },
  // Keeps everything warm with the power that the rest would like to have.
  'electric-heater': {
    function: 'cover',
    mass: 4,
    price: 0.06,
    needs: null,
    faults: 0.05,
    uses: 12,
    room: 1,
    gives: { warmth: 2 },
  },
};

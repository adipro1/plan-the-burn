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
}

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
  },
  'small-battery': {
    function: 'battery',
    mass: 6,
    price: 0.12,
    needs: null,
    faults: 0.5,
    uses: 0,
    stores: 60,
  },
  'large-battery': {
    function: 'battery',
    mass: 14,
    price: 0.2,
    needs: null,
    faults: 0.4,
    uses: 0,
    stores: 150,
  },
  'fixed-panels': {
    function: 'panel',
    mass: 8,
    price: 0.25,
    needs: null,
    faults: 0.3,
    uses: 0,
    makes: 62,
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
  },
  'earth-camera': {
    function: 'camera',
    mass: 22,
    price: 0.55,
    needs: 'earth-camera',
    faults: 0.45,
    uses: 22,
  },
  'ship-receiver': {
    function: 'receiver',
    mass: 8,
    price: 0.25,
    needs: 'better-antenna',
    faults: 0.5,
    uses: 10,
  },
  'double-receiver': {
    function: 'receiver',
    mass: 13,
    price: 0.42,
    needs: 'better-antenna',
    faults: 0.2,
    uses: 16,
  },
  'grapple-arm': {
    function: 'grapple',
    mass: 30,
    price: 0.5,
    needs: null,
    faults: 0.35,
    uses: 14,
  },
  'catch-net': {
    function: 'grapple',
    mass: 14,
    price: 0.3,
    needs: null,
    faults: 0.7,
    uses: 4,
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
  },
  'small-tank': {
    function: 'tank',
    mass: 4,
    price: 0.08,
    needs: null,
    faults: 0.12,
    uses: 0,
    propellant: 12,
  },
  'large-tank': {
    function: 'tank',
    mass: 9,
    price: 0.15,
    needs: null,
    faults: 0.2,
    uses: 0,
    propellant: 40,
  },

  // These replace something simple that is built into every body, or protect the rest.
  'reliable-computer': {
    function: 'computer',
    mass: 5,
    price: 0.2,
    needs: 'reliable-electronics',
    faults: 0.08,
    uses: 4,
  },
  'star-tracker': {
    function: 'guidance',
    mass: 3,
    price: 0.18,
    needs: 'star-tracker',
    faults: 0.1,
    uses: 3,
  },
  'insulating-foil': {
    function: 'cover',
    mass: 2,
    price: 0.08,
    needs: 'insulating-foil',
    faults: 0,
    uses: 0,
  },
};

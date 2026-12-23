/** The rented rocket. An invented one; masses in kg, thrust in N, isp in s, lengths in m. */
export interface Stage {
  readonly dryMass: number;
  readonly propellant: number;
  readonly thrust: number;
  readonly isp: number;
}
export interface Rocket {
  readonly booster: Stage;
  readonly upper: Stage;
  readonly fairing: number;
  /** Area that meets the air, m², and how badly it slips through. */
  readonly area: number;
  readonly drag: number;
  /** The engines throttle down so that nobody on board feels more than this, in g. */
  readonly strongestPush: number;
}

export const RENTED_ROCKET: Rocket = {
  booster: { dryMass: 11500, propellant: 112000, thrust: 1_950_000, isp: 298 },
  upper: { dryMass: 1300, propellant: 8300, thrust: 66_000, isp: 342 },
  fairing: 420,
  area: 14.9,
  drag: 0.35,
  strongestPush: 4.5,
};

/** The first satellite of the look test: 0.18 t, on its way to 460 km. */
export const LOOK_TEST_FLIGHT = {
  payload: 180,
  altitude: 460,
  /** The island lies in the Atlantic, near the Azores. Degrees. */
  latitude: 37,
  longitude: -25.1,
} as const;

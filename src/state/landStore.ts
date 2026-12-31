import { create } from 'zustand';
import type { Growth } from '../game/company/life.ts';

/** What the player is looking at. */
export type LandMode = 'land' | 'ready' | 'launch' | 'done';
/** The number of a plot, the launch pad across the bay, the training centre or the red yard. */
export type Place = number | 'pad' | 'centre' | 'yard';
/** `auto` follows the graphics chip. The others stay on one side of the scale. */
export type Look = 'auto' | 'smooth' | 'beautiful';

/** How the people who watch a launch feel. Null when nobody is there. */
export type FlightMood = 'waiting' | 'flying' | 'cheering' | 'shocked' | null;

export interface Smoothness {
  /** Pictures per second on average. */
  readonly average: number;
  /** Pictures per second in the slowest hundredth of all pictures. */
  readonly slowest: number;
}

interface LandState {
  /** The land is there, and the title can be shown. */
  loaded: boolean;
  /** So are the launch and the workshop, which follow quietly. */
  whole: boolean;
  /** The player has gone on faster than that. */
  waits: boolean;
  /** Share of the loading that is done, 0 to 1. */
  progress: number;
  failed: boolean;
  mode: LandMode;
  place: Place | null;
  hour: number;
  /** The hour in the picture while a party or the night after it moves the clock, or null. */
  skyHour: number | null;
  look: Look;
  muted: boolean;
  /** Of all sounds, 0 to 1. */
  volume: number;
  /** The picture is dark while the scene changes behind it. */
  dark: boolean;
  /** The last picture of a film, which stays in the place of the dark until the next one begins. */
  held: string | null;
  /** What the satellite does once it flies alone. A lost one never sends a signal. */
  outcome: 'success' | 'partial' | 'lost';
  flightMood: FlightMood;
  /** What has just come to the land after a success, as long as its name is shown. */
  news: Growth | null;
  /** Trouble on the way: the film waits for the player's answer. */
  asking: boolean;
  /** The caption on the screen, by the name of the moment. */
  caption: string | null;
  land: Smoothness | null;
  launch: Smoothness | null;
  /** Sharpness of the picture, as a share of the screen's own pixels. */
  sharpness: number;
  /** The size of the drawn picture and of the screen under it, in the screen's own pixels. */
  drawn: readonly [width: number, height: number];
  screen: readonly [width: number, height: number];
  /** Steps of detail for the land and the launch that this graphics chip can draw. */
  steps: readonly [land: number, launch: number] | null;
  /** How long the graphics chip works on one picture, ms. 0 when the browser does not tell. */
  chipTime: number;
  /** The views with late pictures, for the report that can be copied. */
  landSlow: readonly string[];
  launchSlow: readonly string[];
  chip: string;
}

export const useLand = create<LandState>()(() => ({
  loaded: false,
  whole: false,
  waits: false,
  progress: 0,
  failed: false,
  mode: 'land',
  place: null,
  hour: 9,
  skyHour: null,
  look: 'auto',
  muted: false,
  volume: 0.6,
  dark: false,
  held: null,
  outcome: 'success',
  flightMood: null,
  news: null,
  asking: false,
  caption: null,
  land: null,
  launch: null,
  sharpness: 1,
  drawn: [0, 0],
  screen: [0, 0],
  steps: null,
  chipTime: 0,
  landSlow: [],
  launchSlow: [],
  chip: '',
}));

/** Values of the launch that change with every picture. The screen reads them ten times a second. */
export const flightNow = { t: 0, pace: 1, altitude: 0, speed: 0, fromOrbit: false };

/**
 * The film of an own rocket, for the same reason: seconds of the film and of the flight, km and km/s.
 */
export const ownNow = {
  /** Whether the film of an own rocket is what is shown. */
  on: false,
  seconds: 0,
  lasts: 1,
  t: 0,
  altitude: 0,
  speed: 0,
  beat: '',
  /** Place and speed around the middle of the Earth, km and km/s, for the way that lies ahead. */
  state: { x: 0, y: 0, vx: 0, vy: 0 },
  /** Seconds before zero at which the engines light. The stand counts to the ignition itself. */
  lights: -1.7,
  /** How strongly the engines burn, 0 to 1. */
  power: 0,
  /** Seconds of the flight at which it is lost, stops its engines and opens its parachute. */
  lossAt: Infinity,
  cutoff: Infinity,
  opens: Infinity,
  /** Seconds of the film at which the nose meets the water. */
  touches: Infinity,
};

/** Pictures taken during the flight: at lift-off, of a loss, and at the end. For the newspaper. */
export const snapshots: Partial<Record<'start' | 'loss' | 'end', HTMLCanvasElement>> = {};

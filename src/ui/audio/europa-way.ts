import { shot } from './engine.ts';
import type { FilmSound } from './mars.ts';

/**
 * What the films on the way to Jupiter sound like. In empty space there is nothing to hear, so all of
 * it comes through the hull or over the radio: engines are low and far, metal is short and dry.
 */
type Heard = (sound: FilmSound, beat: string | null) => void;
interface Of<Now> {
  readonly now: Now;
}

export const meetSound = ({ now }: Of<{ gap: number; moves: number; jams: boolean }>): Heard => {
  let [held, jammed] = [now.gap <= 0, now.jams];
  return (sound, beat) => {
    sound.level('mars-creak', 0.35 * now.moves, 0.25);
    if (beat === 'dawn') shot('radio', { gain: 0.3, after: 0.6 });
    if (beat === 'near')
      for (const after of [0.8, 2.3, 4.1]) shot('release', { gain: 0.16, after });
    if (!held && now.gap <= 0) {
      shot('mars-stands', { gain: 0.5 });
      shot('snap-metal', { gain: 0.5, after: 0.14 });
      shot('control', { gain: 0.35, after: 0.9 });
    }
    if (!jammed && now.jams) {
      shot('snap-panel', { gain: 0.6 });
      shot('ping', { gain: 0.3, after: 0.1 });
    }
    [held, jammed] = [now.gap <= 0, now.jams];
  };
};

export const wingSound = ({
  now,
}: Of<{ engine: number; moves: number; pulls: number; bends: boolean }>): Heard => {
  let [pulls, bent] = [now.pulls, now.bends];
  return (sound, beat) => {
    sound.level('mars-engine', now.engine * 0.45, 0.06);
    sound.level('mars-creak', 0.5 * now.moves, 0.15);
    if (beat === 'out' || beat === 'ready') shot('radio', { gain: 0.3, after: 0.3 });
    if (now.pulls > pulls) shot('grab-metal', { gain: 0.35 });
    if (beat === 'opens') shot('mars-lets-go', { gain: 0.5 });
    if (!bent && now.bends) shot('crack', { gain: 0.35 });
    if (beat === 'whole') shot(now.bends ? 'weak' : 'built', { gain: 0.4, after: 0.3 });
    [pulls, bent] = [now.pulls, now.bends];
  };
};

export const leaveSound =
  ({ now }: Of<{ engine: number }>): Heard =>
  (sound, beat) => {
    sound.level('mars-engine', now.engine * 0.9, 0.35);
    if (beat === 'letgo') {
      shot('radio', { gain: 0.3 });
      shot('release', { gain: 0.5, after: 1.1 });
    }
    if (beat === 'burns') shot('control', { gain: 0.5, after: 1.6 });
    if (beat === 'drops') shot('mars-lets-go', { gain: 0.55, after: 0.5 });
    if (beat === 'alone') shot('note', { gain: 0.5, after: 0.6 });
  };

export const marsPassSound =
  ({ now }: Of<{ near: number }>): Heard =>
  (sound, beat) => {
    sound.level('mars-wind', now.near, 0.7);
    if (beat === 'photo') shot('tap', { gain: 0.9, after: 0.12 });
    if (beat === 'dusk') shot('note', { gain: 0.35, after: 1.4 });
    if (beat === 'star') shot('signal', { gain: 0.35, after: 1.2 });
    if (beat === 'sleeps') shot('signal', { gain: 0.25, after: 1.6 });
    if (beat === 'away') shot('note', { gain: 0.45, after: 0.4 });
  };

export const homeSound = ({
  now,
}: Of<{ groups: number; on: boolean; mina: boolean; hall: boolean }>): Heard => {
  let { groups, mina, hall } = now;
  return (_, beat) => {
    if (now.mina && !mina && now.groups === 0) shot('tap', { gain: 0.7, pan: -0.2 });
    // One soft switch for every part of the town, and a large one for the hall.
    if (now.groups > groups)
      shot('tap', { gain: now.on ? 0.5 : 0.6, pan: ((now.groups % 3) - 1) * 0.4 });
    if (now.hall && !hall) {
      shot('lever', { gain: 0.5 });
      shot('note', { gain: 0.5, after: 0.5 });
    }
    ({ groups, mina, hall } = now);
    if (beat === 'comes') shot('radio', { gain: 0.25, after: 0.5 });
    if (beat === 'on') shot('signal', { gain: 0.35, after: 0.5 });
  };
};

export const brakeSound = ({ now }: Of<{ engine: number; coughs: number }>): Heard => {
  let { coughs } = now;
  return (sound, beat) => {
    // The engine itself stumbles, so the sign can be heard with closed eyes.
    sound.level('mars-engine', now.engine * 0.85, 0.045);
    if (now.coughs > coughs) shot('mars-lets-go', { gain: 0.28 });
    ({ coughs } = now);
    if (beat === 'turns') shot('release', { gain: 0.3, after: 0.3 });
    if (beat === 'burns') shot('valves', { gain: 0.35 });
    if (beat === 'coughs') shot('ooh', { gain: 0.2, after: 0.5 });
    if (beat === 'catches') shot('control', { gain: 0.4, after: 2.2 });
    if (beat === 'orbit') {
      shot('signal', { gain: 0.45, after: 0.4 });
      shot('control', { gain: 0.55, after: 1.2 });
    }
  };
};

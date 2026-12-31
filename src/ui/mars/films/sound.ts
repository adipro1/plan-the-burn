import { useEffect, useEffectEvent } from 'react';
import type { ArriveScene } from '../../../render/mars/voyage/ArriveScene.ts';
import type { BounceScene } from '../../../render/mars/bounce/BounceScene.ts';
import type { SwingScene } from '../../../render/mars/voyage/SwingScene.ts';
import { loadGroup, shot } from '../../audio/engine.ts';
import { type FilmSound, createFilmSound } from '../../audio/mars.ts';

/** Runs for every picture of a film. `beat` is the view that has just begun, or null. */
export type Heard = (sound: FilmSound, beat: string | null) => void;

/** Plays what a film sounds like, and fades it out when the film goes. */
export function useFilmSound(beatOf: () => string, heard: Heard): void {
  const now = useEffectEvent((sound: FilmSound, last: string) => {
    const beat = beatOf();
    heard(sound, beat === last ? null : beat);
    return beat;
  });
  useEffect(() => {
    for (const group of ['desk', 'mars', 'launch', 'workshop'] as const) void loadGroup(group);
    const sound = createFilmSound();
    let last = '';
    let frame = requestAnimationFrame(function tick() {
      frame = requestAnimationFrame(tick);
      last = now(sound, last);
    });
    return () => {
      cancelAnimationFrame(frame);
      sound.quiet(0.7);
    };
  }, []);
}

/** A soft rush where the Earth is near, and its engine through the hull. */
export const swingSound =
  ({ now }: SwingScene): Heard =>
  (sound, beat) => {
    sound.level('mars-wind', now.beat === 'past' ? 0.4 : 0.05, 0.6);
    sound.level('mars-engine', now.engine * 0.45, 0.2);
    if (beat === 'away') shot('signal', { gain: 0.35, after: 0.5 });
  };

/** Its engine, then nothing at all until the signal is back. */
export const arriveSound =
  ({ now }: ArriveScene): Heard =>
  (sound, beat) => {
    const near = now.beat === 'burns' ? 0.6 : now.beat === 'behind' && !now.hidden ? 0.16 : 0;
    sound.level('mars-engine', now.engine * near, 0.25);
    if (beat === 'burns') shot('radio', { gain: 0.3 });
    if (beat === 'back') {
      shot('signal', { gain: 0.5, after: 0.5 });
      shot('control', { gain: 0.5, after: 1.1 });
    }
    if (beat === 'picture') shot('note', { gain: 0.5, after: 3.7 });
  };

/** The thin wind, four soft thumps when the bags fill, and one for every time it hits the ground. */
export const bounceSound = ({ now }: BounceScene): Heard => {
  // What was there before the film began has been heard already.
  let [bags, hits] = [now.bags, now.hits];
  return (sound, beat) => {
    const falls = now.beat === 'hangs' || now.beat === 'puffs';
    sound.level(
      'mars-wind',
      now.beat === 'near' ? 0 : falls ? 0.7 : now.speed > 1 ? 0.5 : 0.85,
      0.4,
    );
    sound.level('mars-creak', now.beat === 'hangs' ? 0.5 : 0, 0.4);
    if (beat === 'puffs') shot('mars-lets-go', { gain: 0.5 });
    if (now.bags > bags && now.beat === 'puffs') shot('snap-panel', { gain: 0.5 });
    bags = now.bags;
    if (now.hits > hits) shot('mars-stands', { gain: 0.15 + 0.75 * now.hard });
    hits = now.hits;
    if (beat === 'gone') shot('mars-lost', { gain: 0.6 });
    if (beat === 'shrinks') shot('mars-chute', { gain: 0.25 });
    if (beat === 'opens')
      for (const after of [1.7, 2.4, 3.1]) shot('snap-panel', { gain: 0.35, after });
    if (beat === 'rises') shot('control', { gain: 0.5, after: 2.4 });
  };
};

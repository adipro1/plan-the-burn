import { useEffect, useEffectEvent, useState } from 'react';
import type { Texture, WebGLRenderer } from 'three';
import type { Room } from '../../../render/land/LandStage.ts';
import type { Screen } from '../../../render/land/Screen.ts';
import type { Livery } from '../../../render/rocket/looks.ts';
import { liveryOf } from '../../../render/rocket/livery.ts';
import { useAgency } from '../../../state/agencyStore.ts';
import type { FilmStage } from './stage.ts';

interface Film extends Room {
  rehearse(gl: WebGLRenderer, screen: Screen): void;
}

/**
 * Makes a film behind the dark, draws all of it once, and shows it. Null until it is there. Without
 * its picture the story goes on all the same: then `fail` is called.
 */
export function useFilm<T extends Film>(
  stage: FilmStage,
  make: (gl: WebGLRenderer, noise: Texture, livery: Livery) => Promise<T>,
  fail: () => void,
  /** What has to happen before its first picture. */
  begin?: (film: T) => void,
): T | null {
  const [film, setFilm] = useState<T | null>(null);
  const made = useEffectEvent(make);
  const failed = useEffectEvent(fail);
  const begins = useEffectEvent((one: T) => begin?.(one));
  useEffect(() => {
    let wanted = true;
    stage
      .host(async (gl, screen) => {
        const livery = liveryOf(useAgency.getState().company ?? { name: 'Mission Horizon' });
        const ready = await made(gl, stage.space.noise, livery);
        if (!wanted) {
          ready.dispose?.();
          return null;
        }
        ready.rehearse(gl, screen);
        begins(ready);
        return ready;
      })
      .then((ready) => {
        if (wanted && ready) setFilm(ready);
      })
      .catch((error: unknown) => {
        console.error(error);
        if (wanted) failed();
      });
    return () => {
      wanted = false;
    };
  }, [stage]);
  return film;
}

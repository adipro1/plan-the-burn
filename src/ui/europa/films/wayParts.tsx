import type { ReactNode } from 'react';
import type { WebGLRenderer } from 'three';
import type { Room } from '../../../render/land/LandStage.ts';
import type { Screen } from '../../../render/land/Screen.ts';
import type { Reel } from '../../../render/mars/voyage/Reel.ts';
import type { Livery } from '../../../render/rocket/looks.ts';
import { Words, useBeat, useReel } from '../../mars/films/Frame.tsx';
import { type Heard, useFilmSound } from '../../mars/films/sound.ts';
import { useFilm } from '../../mars/films/useFilm.ts';
import type { WayStage } from './wayStage.ts';

interface Shown extends Room {
  rehearse(gl: WebGLRenderer, screen: Screen): void;
}

/** Makes a film behind the dark. Null until it is there. Without it the story goes on: `fail`. */
export const useWayFilm = <T extends Shown>(
  stage: WayStage,
  make: (gl: WebGLRenderer, space: WayStage['space'], livery: Livery) => Promise<T>,
  fail: () => void,
): T | null => useFilm(stage, (gl, _, livery) => make(gl, stage.space, livery), fail);

interface Film<Key extends string> {
  readonly reel: Reel<Key>;
  skip(): void;
}
/** One line below, what it sounds like, and the way out. For films without a question. */
export function Captions<Key extends string>({
  film,
  words,
  heard,
  onDone,
}: {
  film: Film<Key>;
  words: (beat: Key) => ReactNode;
  heard: Heard;
  onDone: () => void;
}) {
  const beat = useBeat(film.reel);
  useReel(film.reel, { onEnd: onDone });
  useFilmSound(() => film.reel.now().shot.key, heard);
  return <Words caption={words(beat)} onSkip={() => film.skip()} />;
}

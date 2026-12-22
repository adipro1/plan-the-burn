import { useEffect } from 'react';
import { clock, useFlight } from '../state/flightStore.ts';
import { IGNITION, SEPARATION, film, useGame } from '../state/gameStore.ts';
import { allowSound, play, setMuted } from './sound.ts';

/** The control clicks once for every this many m/s. */
const CLICK_EVERY = 8;

/** Connects what happens in the game to its sounds. */
export function useSound(): void {
  const muted = useFlight((s) => s.muted);
  useEffect(() => setMuted(muted), [muted]);

  useEffect(() => {
    let stopEngine: (() => void) | null = null;
    let stopLaunch: (() => void) | null = null;
    let separated = false;
    const unlock = () => {
      allowSound();
      setMuted(useFlight.getState().muted);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    const unsubscribe = useFlight.subscribe((now, before) => {
      const click = Math.floor(now.deltaV / CLICK_EVERY);
      if (now.phase === 'planning' && click !== Math.floor(before.deltaV / CLICK_EVERY)) {
        play((s) => s.step(now.deltaV / now.mission.burn.maxDeltaV));
      }
      if (now.phase === 'done' && before.phase === 'flying') {
        play((s) => (now.flownOutcome?.verdict === 'falls' ? s.failure() : s.success()));
      }
    });
    // The engine is heard exactly while it runs, whatever the speed of time.
    const watch = setInterval(() => {
      const inFilm = useGame.getState().stage === 'launch';
      if (inFilm && film.t >= IGNITION && !stopLaunch) stopLaunch = play((s) => s.launch());
      if (inFilm && film.t >= SEPARATION && !separated) {
        separated = true;
        play((s) => s.separation());
      }
      if (!inFilm) {
        stopLaunch?.();
        stopLaunch = null;
        separated = false;
      }
      const { flown, paused, phase } = useFlight.getState();
      const burn = flown?.burns.find((b) => b.ignition <= clock.t && clock.t < b.cutoff);
      const runs = phase === 'flying' && !paused && burn !== undefined;
      if (runs && !stopEngine) stopEngine = play((s) => s.engine(60));
      if (!runs && stopEngine) {
        stopEngine();
        stopEngine = null;
      }
    }, 30);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      unsubscribe();
      clearInterval(watch);
      stopEngine?.();
      stopLaunch?.();
    };
  }, []);
}

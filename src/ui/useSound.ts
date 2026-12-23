import { useEffect } from 'react';
import { clock, useFlight } from '../state/flightStore.ts';
import { workshopSounds } from '../state/scene.ts';
import { allowSound, play, setMuted } from './sound.ts';

/** The control clicks once for every this many m/s. */
const CLICK_EVERY = 8;

/** Connects what happens in the game to its sounds. */
export function useSound(): void {
  useEffect(() => {
    workshopSounds.landed = () => play((s) => s.landed());
  }, []);
  const muted = useFlight((s) => s.muted);
  useEffect(() => setMuted(muted), [muted]);

  useEffect(() => {
    let stopEngine: (() => void) | null = null;
    const unlock = () => {
      allowSound();
      setMuted(useFlight.getState().muted);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    const unsubscribe = useFlight.subscribe((now, before) => {
      const { burns, selected, mission } = now;
      const push = burns[selected]?.push ?? 0;
      const every = Math.max(CLICK_EVERY, mission.strongest / 50);
      const click = Math.floor(push / every);
      const editing = now.phase === 'planning' || now.correcting;
      if (editing && burns.length === before.burns.length && selected === before.selected) {
        if (click !== Math.floor((before.burns[selected]?.push ?? 0) / every))
          play((s) => s.step(Math.min(1, Math.abs(push) / mission.strongest)));
      } else if (burns.length > before.burns.length && before.mission === mission) {
        play((s) => s.placed());
      }
      if (now.phase === 'done' && before.phase === 'flying') {
        play((s) =>
          now.flownOutcome?.verdict === 'falls'
            ? s.failure()
            : now.score
              ? s.success()
              : s.cutoff(),
        );
      }
    });
    // The engine is heard exactly while it runs, whatever the speed of time.
    const watch = setInterval(() => {
      const { flown, paused, phase } = useFlight.getState();
      const burn = flown?.burns.find((b) => b.ignition <= clock.t && clock.t < b.cutoff);
      const runs = phase === 'flying' && !paused && burn !== undefined;
      if (runs && !stopEngine) stopEngine = play((s) => s.engine(60));
      if (!runs && stopEngine) {
        stopEngine();
        stopEngine = null;
        play((s) => s.cutoff());
      }
    }, 30);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      unsubscribe();
      clearInterval(watch);
      stopEngine?.();
    };
  }, []);
}

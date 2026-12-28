import { LandStage } from '../../src/render/land/LandStage.ts';
import { flightNow, useLand } from '../../src/state/landStore.ts';

/**
 * The launch of the rented rocket for a film: every moment can be asked for. The picture stays
 * "dark" for the game, so that the flight does not go on by itself between two pictures.
 */
const canvas = document.querySelector('canvas');
if (canvas) {
  useLand.setState({ look: 'beautiful', steps: [4, 4] });
  const stage = new LandStage(canvas);
  await stage.load();
  useLand.setState({ loaded: true, mode: 'launch', dark: true, flightMood: 'waiting' });
  Object.assign(window, {
    lab: {
      stage,
      flightNow,
      useLand,
      ready: true,
      set: (t: number) => {
        flightNow.t = t;
      },
    },
  });
}

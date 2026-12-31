/**
 * Takes the pictures for the short videos: node film/shorts/shoot.mjs <scene> <folder> [every nth]
 * Each scene is one camera of the game. The size is upright, or square where the frame moves later.
 */
import { studio } from './studio.mjs';

const FPS = 30;
const range = (from, to, seconds) =>
  Array.from(
    { length: Math.round(seconds * FPS) },
    (_, i) => from + ((to - from) * i) / (seconds * FPS),
  );

const launch = (fate) => ({
  address: 'film/shorts/stage.html',
  size: { width: 1080, height: 1920 },
  fate,
  set: (t) => {
    window.lab.set(t);
    window.lab.useLand.setState({
      flightMood: t > window.lab.stage.launch.lossAt ? 'shocked' : 'flying',
    });
  },
});
const breakup = launch({ trouble: 'shaking', ending: 'breakup', answered: true, fault: null });
const fireball = launch({
  trouble: 'engine-pressure',
  ending: 'fireball',
  answered: true,
  fault: null,
});
const home = (more) => ({
  address: `labs/home.html?way=middle&held=never&looks=across&sea=rough&shield=1&strength=1&${more}`,
  size: { width: 1920, height: 1920 },
  set: (t) => window.lab.film.show(t),
});

/** Name of the scene, then the moments of the flight or of the film that it shows. */
const SCENES = {
  'fish-pad': [breakup, range(-8.6, -4.5, 4.1)],
  'fish-engines': [breakup, range(-2.4, -0.2, 2.2)],
  'fish-rise': [breakup, range(3.6, 6, 2.4)],
  'fish-high': [breakup, range(56.2, 60.4, 2.4)],
  'fish-loss': [breakup, range(60.4, 68.8, 8.4)],
  silence: [{ ...fireball, meadow: true }, range(15.2, 29.4, 14.2)],
  'silence-again': [fireball, range(31.2, 36.4, 5.2)],
  'dummy-window': [home('line=wait'), range(20.4, 24.6, 4.2)],
  'dummy-fire': [home('line=wait'), range(29, 31.4, 2.4)],
  'dummy-blue': [home('line=wait'), range(33.9, 36.3, 2.4)],
  'dummy-bang': [home('line=wait'), range(38.3, 42.5, 2.8)],
  'dummy-stuck': [home('line=wait'), range(42.6, 47.1, 6.4)],
  'dummy-knife': [home('line=cut'), range(42.7, 48.9, 5.2)],
  'dummy-splash': [home('line=cut'), range(54.1, 57.9, 3.4)],
  'dummy-cheer': [home('line=cut'), range(59.5, 65.2, 5.6)],
};

// After a break, `FIRST=147` goes on from that picture.
const first = Number(process.env.FIRST ?? 0);
const [, , names = '', folder = 'shots', nth = '1'] = process.argv;
for (const name of names.split(',')) {
  const [scene, times] = SCENES[name];
  const film = await studio(scene.address, scene.size);
  if (scene.fate)
    await film.page.evaluate(
      async ([fate, meadow]) => {
        const { EVERYTHING } = await import('/src/render/land/Life.ts');
        const { MEADOW, PAD } = await import('/src/data/land.ts');
        const { stage } = window.lab;
        const grown = EVERYTHING.grown.slice(0, 5);
        // An agency after some flights, with the guests that it would have.
        stage.showLife({ ...EVERYTHING, wins: 5, losses: 1, grown, guests: 130, wreck: false });
        stage.launch.setFate(fate);
        if (!meadow) return;
        // One upright view over the heads of the guests, from before the blast until it is heard.
        const { lossAt, shots } = stage.launch;
        const late = 9.4;
        for (const shot of shots) {
          if (shot.place !== 'land' || shot.along || shot.replay || shot.from < 8) continue;
          shot.crowd = true;
          shot.aim = (camera, { t, time }) => {
            const [x, z] = MEADOW.eye;
            camera.position.set(x, 24.75, z);
            camera.up.set(0, 1, 0);
            const s = Math.min(1, Math.max(0, (t - 15) / 12));
            camera.lookAt(
              PAD.at[0] + window.studioLook[0],
              window.studioLook[1] - 20 * s,
              PAD.at[1],
            );
            const hit = t > lossAt + late ? Math.exp(-(t - lossAt - late) * 2.4) : 0;
            const shake = (0.006 * hit * 42) / 40;
            camera.rotateX(shake * (Math.sin(time * 41) + 0.6 * Math.sin(time * 67.3)));
            camera.rotateY(shake * (Math.sin(time * 37.7) + 0.6 * Math.sin(time * 59.1)));
            camera.fov = window.studioLook[2];
          };
        }
      },
      [scene.fate, scene.meadow ?? false],
    );
  // The game draws less sharply on a slow computer. For a film it takes all the time it needs.
  await film.page.evaluate(async () => {
    const { Governor, STEPS } = await import('/src/render/land/FrameMeter.ts');
    Governor.prototype.add = function () {
      const before = this.step;
      this.step = STEPS.length - 1;
      return this.step !== before;
    };
  });
  await film.page.evaluate(
    (look) => (window.studioLook = look),
    JSON.parse(process.env.LOOK ?? '[110,500,35]'),
  );
  // The shadows, the smoke and the people need a few pictures to find their places.
  await film.shoot(`${folder}/warm`, [times[first], times[first], times[first]], scene.set);
  const began = Date.now();
  const taken = times.filter((_, i) => i % Number(nth) === 0 && i >= first);
  await film.shoot(`${folder}/${name}`, taken, scene.set, Number(nth) / FPS, first);
  console.log(name, taken.length, `${String((Date.now() - began) / taken.length)} ms each`);
  await film.close();
}

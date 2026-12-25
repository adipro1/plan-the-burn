import { createRoot } from 'react-dom/client';
import { ACESFilmicToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import {
  type MoonCraftKey,
  type MoonPlan,
  endMoon,
  flyMoon,
  planMoon,
} from '../../game/company/rocket/moon.ts';
import { Screen } from '../../render/land/Screen.ts';
import { MoonScene } from '../../render/moon/MoonScene.ts';
import type { MoonBeat } from '../../render/moon/schedule.ts';
import { createNoise } from '../../render/noise.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { createRandom } from '../../sim/rng.ts';
import '../styles.css';
import { Landing } from './OwnMoon.tsx';

/**
 * A page for trying a landing on the Moon alone. The address says which one:
 *   ?craft=robot | crew  &seed=  &skill=  &surprise=alarm | radar | boulders | dust
 *   &say=plain,book,take (answers so far)  &end=lies (looks for a seed whose landing ends like this)
 *   &walk=1 (the crew outside)  &name= (of the agency)
 * For pictures, window.lab.go(view, share) stops the film at one moment.
 */
const wish = new URLSearchParams(location.search);
const craft = (wish.get('craft') ?? 'robot') as MoonCraftKey;
let said = (wish.get('say') ?? '').split(',').filter(Boolean);
const story = wish.get('end');
const surprise = wish.get('surprise');

function findPlan(): MoonPlan {
  for (let seed = Number(wish.get('seed') ?? 1); ; seed++) {
    const plan = planMoon(createRandom(seed), craft, Number(wish.get('skill') ?? 0));
    if (surprise && plan.surprise !== surprise) continue;
    if (story && endMoon(plan, said).story !== story) continue;
    return plan;
  }
}

const canvas = document.createElement('canvas');
Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%' });
document.body.prepend(canvas);
Object.assign(document.body.style, { margin: '0', background: '#000', overflow: 'hidden' });
const gl = new WebGLRenderer({ canvas, antialias: false, depth: false });
gl.toneMapping = ACESFilmicToneMapping;
gl.autoClear = false;
gl.shadowMap.enabled = true;
gl.shadowMap.type = PCFShadowMap;
gl.shadowMap.autoUpdate = false;
gl.info.autoReset = false;

const plan = findPlan();
// A flight that has to end in some way is flown to its end.
if (story) said = [...endMoon(plan, said).choices];
const screen = new Screen();
const [wide, high] = [innerWidth, innerHeight];
screen.resize(gl, wide, high, 1, 1);
const began = performance.now();
const scene = await MoonScene.make(
  gl,
  createNoise(),
  liveryOf({ name: wish.get('name') ?? 'Field Works' }),
  craft,
);
scene.rehearse(gl, screen);
const loaded = Math.round(performance.now() - began);
if (wish.has('walk')) scene.walk(plan, said);
else scene.start(plan, said);

let last = performance.now();
const lab = {
  scene,
  plan,
  loaded,
  end: () => flyMoon(plan, said).end,
  info: () => ({ ...gl.info.render, programs: gl.info.programs?.length }),
  /** Stops at a view of the film. Returns false when this flight does not have it. */
  go(key: MoonBeat, share: number, which = 0): boolean {
    const beat = scene.film?.beats.filter((one) => one.key === key)[which];
    if (!beat) return false;
    scene.show(beat.start + beat.lasts * share);
    gl.info.reset();
    scene.draw(gl, screen, 0, wide, high);
    return true;
  },
  /** Flies on by some seconds and gives back the most triangles and shaders of a picture. */
  run(seconds: number, step = 0.25) {
    scene.frozen = false;
    let most = 0;
    for (let left = seconds; left > 0; left -= step) {
      gl.info.reset();
      scene.draw(gl, screen, step, wide, high);
      most = Math.max(most, gl.info.render.triangles);
    }
    scene.frozen = true;
    return { most, programs: gl.info.programs?.length, beat: scene.now.beat };
  },
  play() {
    scene.frozen = false;
  },
};
Object.assign(window, { lab });
if (wish.has('still')) scene.frozen = true;
const tick = (now: number) => {
  requestAnimationFrame(tick);
  const seconds = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (scene.frozen) return;
  gl.info.reset();
  scene.draw(gl, screen, seconds, wide, high);
};
requestAnimationFrame(tick);

const root = document.querySelector('#root');
if (root && !wish.has('bare'))
  createRoot(root).render(
    <div className="agency" style={{ position: 'fixed', inset: 0 }}>
      <Landing
        plan={plan}
        said={said}
        scene={scene}
        who={{ portrait: 'toni', name: 'Toni', short: 'Toni' }}
        onAnswer={(choice) => {
          said = [...said, choice];
        }}
        onDone={() => {
          document.title = 'done';
        }}
      />
    </div>,
  );

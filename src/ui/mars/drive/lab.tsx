import {
  type DrivePlan,
  type DriveState,
  driveOn,
  planDrive,
} from '../../../game/company/mars/drive.ts';
import type { RoverDesign, RoverTool } from '../../../game/company/mars/rover.ts';
import type { MarsSite } from '../../../game/company/rocket/mars.ts';
import { DriveScene } from '../../../render/mars/drive/DriveScene.ts';
import { createRandom } from '../../../sim/rng.ts';
import '../../styles.css';
import { createRoot } from 'react-dom/client';
import { takePhoto } from '../../../render/mars/drive/photo.ts';
import DriveFilm from './DriveFilm.tsx';
import { labStage } from './labStage.ts';

/**
 * A drive that is made here. The address says which one: ?seed= &site= &size= &wheels= &power=
 * &tools=drill,lamp &say=short,round (orders; what is missing is chosen by the crew)
 * &trouble=sand (looks for a drive that meets it). For pictures: lab.go(leg, view, share).
 */
const wish = new URLSearchParams(location.search);
const design = {
  name: wish.get('name') ?? 'Marta',
  size: wish.get('size') ?? 'large',
  wheels: wish.get('wheels') ?? 'hard',
  power: wish.get('power') ?? 'nuclear',
  tools: (wish.get('tools') ?? 'drill,lamp').split(',') as RoverTool[],
} as RoverDesign;
const said = (wish.get('say') ?? '').split(',').filter(Boolean);

/** The whole drive, with the orders that were asked for and the crew for the rest. */
function whole(plan: DrivePlan): DriveState {
  const orders: string[] = [];
  let state = driveOn(plan, orders);
  while (state.next) {
    const { ways, crew } = state.next;
    const wanted = said[orders.length];
    orders.push(ways.some(({ key }) => key === wanted) ? (wanted ?? crew) : crew);
    state = driveOn(plan, orders);
  }
  return state;
}
function find(): DriveState {
  for (let seed = Number(wish.get('seed') ?? 1); ; seed++) {
    const state = whole(
      planDrive(createRandom(seed * 7919), {
        site: (wish.get('site') ?? 'river') as MarsSite,
        design,
        skill: 0.5,
        health: 0.9,
        orbiter: true,
      }),
    );
    const trouble = wish.get('trouble');
    if (!trouble || state.legs.some((leg) => leg.trouble === trouble) || seed > 900) return state;
  }
}

const state = find();
const stage = labStage();
const upTo = (count: number): DriveState => ({ ...state, legs: state.legs.slice(0, count) });
const livery = {
  hull: 'white',
  accent: 0xffb71b,
  stripes: 'bands',
  name: 'Mission Horizon',
} as const;
if (wish.has('film')) {
  // The film as the game shows it: one order after the other, and the rover standing in between.
  const box = document.createElement('div');
  box.className = 'agency';
  Object.assign(box.style, { position: 'fixed', inset: '0' });
  document.body.append(box);
  const root = createRoot(box);
  const log: string[] = [];
  const show = (leg: number, plays: boolean) =>
    root.render(
      <DriveFilm
        stage={stage}
        state={upTo(leg + 1)}
        leg={plays ? leg : null}
        onDone={() => {
          log.push(`done ${String(leg)} ${String(Math.round(performance.now()))}`);
          show(leg, false);
        }}
      />,
    );
  Object.assign(window, {
    lab: {
      stage,
      state,
      log,
      show,
      root,
      photo: (leg: number) => takePhoto(state, leg, livery, stage),
      get live() {
        return DriveScene.live;
      },
    },
  });
  show(Number(wish.get('film')) || 0, true);
} else {
  await still();
}
document.title = 'ready';

async function still() {
  const scene = await stage.host(async (gl, screen) => {
    const made = await DriveScene.make(gl, stage.space.noise, livery, upTo(1));
    made.play(upTo(1), 0);
    made.rehearse(gl, screen);
    return made;
  });
  if (!scene) throw new Error('No scene.');
  let shown = -1;
  Object.assign(window, {
    lab: {
      stage,
      scene,
      state,
      /** One moment of one order, or the rover as it stands after it. Returns ms for a picture. */
      go(leg: number, view: string, share: number): number | null {
        if (view === 'stand') {
          scene.play(upTo(leg + 1), null);
          shown = -1;
          scene.show(share * 30);
        } else {
          if (shown !== leg) scene.play(upTo(leg + 1), leg);
          shown = leg;
          const beat = scene.film?.beats.find(({ key }) => key === view);
          if (!beat) return null;
          scene.show(beat.start + beat.lasts * share);
        }
        // Some pictures to let the shadows and the dust catch up.
        stage.run(0.3);
        return stage.run(0.1);
      },
      /** The film plays by itself from its beginning. */
      play(leg: number | null) {
        scene.frozen = false;
        scene.play(upTo((leg ?? state.legs.length - 1) + 1), leg);
        stage.hold(false);
      },
    },
  });
}

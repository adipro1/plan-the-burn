import { createRoot } from 'react-dom/client';
import { ACESFilmicToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import {
  type Junk,
  type MeetFlight,
  type MeetKind,
  type MeetPlan,
  type Surprise,
  flyMeet,
  planMeet,
} from '../../game/company/rocket/meet.ts';
import { Planet } from '../../render/land/Planet.ts';
import { Screen } from '../../render/land/Screen.ts';
import { MeetRoom } from '../../render/land/own/meet/MeetRoom.ts';
import { createNoise } from '../../render/noise.ts';
import { createRandom } from '../../sim/rng.ts';
import '../styles.css';
import { Meeting } from './OwnMeet.tsx';

/**
 * A page for trying a meeting alone. The address says which one:
 *   ?kind=rescue | junk | telescope | station | dock  &leg=1..3  &seed=  &skill=
 *   &surprise= &junk= (take the first seed that has them)  &say=steady,wait,now (answers so far)
 *   &end=success &has=pull,hit (looks for a whole meeting that has these)
 * For pictures, window.lab.go(section, share) stops the film at one moment.
 */
const wish = new URLSearchParams(location.search);
const kind = (wish.get('kind') ?? 'dock') as MeetKind;
const leg = Number(wish.get('leg') ?? 1);
const surprise = wish.get('surprise') as Surprise | null;
const junk = wish.get('junk') as Junk | null;
const said = (wish.get('say') ?? '').split(',').filter(Boolean);
const outcome = wish.get('end');
const has = wish.get('has');

/** A whole meeting with calls by chance, until one has what the address asks for. */
function findFlight(): MeetPlan {
  for (let seed = Number(wish.get('seed') ?? 1); ; seed++) {
    const plan = planMeet(kind, createRandom(seed), Number(wish.get('skill') ?? 0), leg);
    const fits = (!surprise || plan.surprise === surprise) && (!junk || plan.junk === junk);
    if (!fits && seed < 9000) continue;
    if (!outcome && !has) return plan;
    const dice = createRandom(seed + 1);
    const tries = [...said];
    let flight = flyMeet(plan, tries);
    while (flight.next && tries.length < 30) {
      const able = flight.next.options.filter(({ possible }) => possible);
      tries.push(able[Math.floor(dice() * able.length)]?.key ?? flight.next.crew);
      flight = flyMeet(plan, tries);
    }
    const good =
      (!outcome || flight.end?.outcome === outcome) &&
      (!has || has.split(',').every((key) => flight.sections.some((one) => one.key === key)));
    if (!good && seed < 9000) continue;
    said.splice(0, said.length, ...tries);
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

const plan = findFlight();
const noise = createNoise();
const planet = new Planet(noise, { latitude: 40, longitude: 10 });
const screen = new Screen();
await planet.load();
const wide = innerWidth;
const high = innerHeight;
screen.resize(gl, wide, high, 1, 1);
planet.width = Math.round(wide * 0.6);
planet.height = Math.round(high * 0.6);
let flight: MeetFlight = flyMeet(plan, said);
const room = await MeetRoom.make(gl, screen, { planet, noise }, flight);
room.rehearse(gl, screen);
if (wish.get('from') !== 'start') room.startAfter(said.length);

let last = performance.now();
let still = false;
const lab = {
  room,
  plan,
  draws: () => ({ ...gl.info.render, programs: gl.info.programs?.length }),
  flight: () => flight,
  /** Stops at a part of the film. Returns false when this flight does not have it. */
  go(section: string, share: number, which = 0): boolean {
    still = true;
    return room.showAt(section, share, which, (seconds) => {
      room.draw(gl, screen, seconds, wide, high);
    });
  },
  run(seconds: number, step = 0.1) {
    still = true;
    for (let left = seconds; left > 0; left -= step) room.draw(gl, screen, step, wide, high);
  },
  play() {
    still = false;
  },
};
Object.assign(window, { lab });
gl.info.autoReset = false;
const tick = (now: number) => {
  requestAnimationFrame(tick);
  const seconds = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (still) return;
  gl.info.reset();
  room.draw(gl, screen, seconds, wide, high);
};
requestAnimationFrame(tick);

const root = document.querySelector('#root');
if (root)
  createRoot(root).render(
    <div className="agency" style={{ position: 'fixed', inset: 0 }}>
      <Meeting
        plan={plan}
        said={said}
        room={room}
        who={{ portrait: 'toni', name: 'Toni', short: 'Toni' }}
        onAnswer={(choice) => {
          said.push(choice);
          flight = flyMeet(plan, said);
        }}
        onDone={() => {
          document.title = 'done';
        }}
      />
    </div>,
  );

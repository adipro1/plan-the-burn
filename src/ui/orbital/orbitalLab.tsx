import type { ModuleKey } from '../../data/company/orbital.ts';
import { newAstronaut } from '../../game/company/astronauts/crew.ts';
import { type WalkKind, flyWalk, planWalk } from '../../game/company/orbital/spacewalk.ts';
import { StationRoom } from '../../render/land/own/orbital/StationRoom.ts';
import { WalkRoom } from '../../render/land/own/orbital/WalkRoom.ts';
import { createRandom } from '../../sim/rng.ts';
import '../styles.css';
import { playable } from './labGame.tsx';
import { labStage } from './labStage.ts';

const wish = new URLSearchParams(location.search);
const list = (key: string, other: string) => (wish.get(key) ?? other).split(',').filter(Boolean);
const stage = await labStage();
const modules = list('modules', 'living,power,greenhouse,cupola,dock') as ModuleKey[];
if (wish.has('see')) {
  await playable(stage, wish.get('see') ?? '', modules);
} else if (wish.get('at') === 'walk') {
  const has = list('has', '');
  const said: string[] = [];
  let plan = null;
  for (let seed = Number(wish.get('seed') ?? 1); seed < 3000 && !plan; seed++) {
    const one = newAstronaut(wish.get('who') ?? 'emil', []);
    const tried = planWalk(
      (wish.get('kind') ?? 'leak') as WalkKind,
      one,
      newAstronaut('kenji', []),
      createRandom(seed),
    );
    const dice = createRandom(seed + 7);
    said.length = 0;
    let flight = flyWalk(tried, said);
    while (flight.next) {
      const { options } = flight.next;
      const fixed = list('say', '').find((key) => options.some((other) => other.key === key));
      said.push(fixed ?? options[Math.floor(dice() * options.length)]?.key ?? flight.next.crew);
      flight = flyWalk(tried, said);
    }
    if (has.every((key) => flight.sections.some((other) => other.key === key))) plan = tried;
  }
  if (!plan) throw new Error('No such walk.');
  const flight = flyWalk(plan, said);
  const room = await stage.host(async (gl, screen) => {
    const made = await WalkRoom.make(gl, screen, stage.space, flight, modules, {
      hull: 'white',
      accent: 0xffb71b,
      stripes: 'bands',
      name: 'Mission Horizon',
    });
    made.rehearse(gl, screen);
    return made;
  });
  const go = (key: string, share: number, which = 0) =>
    room?.showAt(key as never, share, which, (seconds) => stage.run(seconds, seconds));
  Object.assign(window, { lab: { stage, room, flight, go } });
} else {
  const room = await stage.host(async (gl, screen) => {
    const made = await StationRoom.make(gl, screen, stage.space, {
      modules,
      arriving: (wish.get('arriving') as ModuleKey | null) ?? null,
      people: list('crew', 'ines,callum,priya').map((key) => ({ key, mood: 0.8 })),
      broken: [],
      event: null,
      guest: null,
      trouble: false,
      accent: 0xffb71b,
    });
    made.rehearse(gl, screen);
    return made;
  });
  Object.assign(window, { lab: { stage, room } });
}

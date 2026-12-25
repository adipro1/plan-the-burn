import { StationRoom } from '../../render/land/own/orbital/StationRoom.ts';
import type { ModuleKey } from '../../data/company/orbital.ts';
import '../styles.css';
import { labStage } from './labStage.ts';

const wish = new URLSearchParams(location.search);
const list = (key: string, other: string) => (wish.get(key) ?? other).split(',').filter(Boolean);
const stage = await labStage();
const room = await stage.host(async (gl, screen) => {
  const made = await StationRoom.make(gl, screen, stage.space, {
    modules: list('modules', 'living,power,greenhouse,cupola,dock') as ModuleKey[],
    arriving: null,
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

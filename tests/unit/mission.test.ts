import { describe, expect, it } from 'vitest';
import { FIRST_ORBIT } from '../../src/data/missions.ts';
import { assemble } from '../../src/game/craft.ts';
import { judge, missionFlight, missionSetup } from '../../src/game/mission.ts';
import { automaticWarp } from '../../src/game/pace.ts';
import { type Clock, advance } from '../../src/sim/clock.ts';
import { altitude } from '../../src/sim/elements.ts';
import { fly } from '../../src/sim/flight.ts';
import { predict } from '../../src/sim/predict.ts';
import { FIRST_CRAFT, MISSION_1 } from '../reference/cases.ts';

const setup = missionSetup(FIRST_ORBIT);
const { goal } = FIRST_ORBIT.standard;
const push = (deltaV: number) => [{ time: 300, deltaV, angle: 0 }];
const verdict = (deltaV: number) => judge(goal, predict(setup, push(deltaV), 0).trajectory).verdict;

describe('Mission 1', () => {
  it('builds the craft and start from the reference results out of its data', () => {
    expect(assemble(FIRST_ORBIT.design, FIRST_ORBIT.payload)).toEqual(FIRST_CRAFT);
    expect(setup.start).toEqual(MISSION_1.start);
    expect(Math.round(altitude(setup.start))).toBe(229);
  });

  it('goes from falling back, through too low and right, to too high as the push grows', () => {
    const verdicts = Array.from({ length: 401 }, (_, deltaV) => verdict(deltaV));
    const order = verdicts.filter((v, i) => v !== verdicts[i - 1]);
    expect(order).toEqual(['falls', 'too-low', 'good', 'too-high']);
  });

  it('succeeds with the push the spec names, whatever the guidance does', () => {
    for (let seed = 0; seed < 300; seed++) {
      expect(
        judge(goal, fly(missionFlight(FIRST_ORBIT, FIRST_ORBIT.design, push(203), seed))).verdict,
      ).toBe('good');
    }
  });

  it('takes about five seconds to watch at the automatic pace', () => {
    const trajectory = fly(missionFlight(FIRST_ORBIT, FIRST_ORBIT.design, push(203), 1));
    let clock: Clock = { t: 0, warp: 1 };
    let frames = 0;
    while (clock.t < trajectory.end.t) {
      clock = advance({ t: clock.t, warp: automaticWarp(trajectory, clock.t) }, trajectory, 1 / 60);
      frames++;
    }
    expect(frames / 60).toBeGreaterThan(3.5);
    expect(frames / 60).toBeLessThan(6);
  });
});

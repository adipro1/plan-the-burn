import type { Step } from '../game/company/guide.ts';

/** Toni's card when there is more than one good thing to do. */
export const optionsText = {
  title: 'What do we do next?',
  ask: 'What would you do?',
  /** On the buttons. */
  names: {
    sign: 'Take a new job',
    design: 'Build a satellite',
    rocket: 'Build a rocket',
    choose: 'Plan a rocket flight',
    'hire-builders': 'Hire people',
    'hire-scientists': 'Hire scientists',
    research: 'Start research',
    build: 'Put up a building',
    land: 'Buy more land',
  } as Readonly<Partial<Record<Step['kind'], string>>>,
  /** The golden one in chapter 4, until something can fly to Mars. */
  mars: {
    name: 'Mars needs one idea from the lab',
    hire: 'Mars needs more scientists',
    would: 'I’d look at Mars first. The planets do not wait for anybody.',
  },
  /** What Toni would do, and why. */
  would: {
    sign: 'I’d look for a job first. Clients pay a part right away.',
    design: 'I’d build the satellite first. The client is counting the days.',
    rocket: 'I’d build the rocket. Satellites can wait a little.',
    choose: 'I’d fly for somebody. We could use the money.',
    'hire-builders': 'I’d hire somebody first. More hands finish sooner.',
    'hire-scientists': 'I’d find scientists. The lab can’t start without them.',
    research: 'I’d start with the lab. Your scientists have nothing to do.',
    build: 'I’d build first.',
    land: 'I’d buy the land. We have no room left to build.',
  } as Readonly<Partial<Record<Step['kind'], string>>>,
  building: {
    office: 'I’d build an office. Your crew shares a small cabin.',
    lab: 'I’d build a research lab. Better parts bring better jobs.',
    tests: 'I’d build a test centre. Then a test costs less.',
  } as Readonly<Record<string, string>>,
} as const;

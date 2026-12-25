import type { RocketPhase, RocketReport } from '../../game/company/rocket/hangar.ts';
import { flyMeet } from '../../game/company/rocket/meet.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { ComebackScene } from '../../render/land/own/comeback/ComebackScene.ts';
import type { HomeScene } from '../../render/land/own/home/HomeScene.ts';
import type { MoonCraftKey } from '../../game/company/rocket/moon.ts';
import type { MeetRoom } from '../../render/land/own/meet/MeetRoom.ts';
import type { MoonScene } from '../../render/moon/MoonScene.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { comebackText } from '../../text/comeback.ts';
import { homeText } from '../../text/home.ts';
import { crewScene } from './crewScene.ts';
import { moonwalkScene } from './moonwalkScene.ts';

/**
 * What comes after the climb is made while the film of the climb runs, so that nobody waits between
 * the two. Only its first pictures are drawn when it begins, behind the dark.
 */
type Phase<Kind extends RocketPhase['kind']> = Extract<RocketPhase, { kind: Kind }>;

/** The way home is the same scene for every capsule. It is made once and used again. */
let home: Promise<HomeScene> | null = null;
let painted = '';
export function homeScene(stage: LandStage): Promise<HomeScene> {
  const livery = liveryOf(useAgency.getState().company ?? { name: '' });
  // Another agency has another name on its capsule.
  if (painted !== JSON.stringify(livery)) home = null;
  painted = JSON.stringify(livery);
  home ??= Promise.all([
    import('../../render/land/own/home/HomeScene.ts'),
    document.fonts.load("800 76px 'Archivo'"),
  ])
    .then(([{ HomeScene }]) =>
      stage.furnish((gl, screen) =>
        HomeScene.make(gl, screen, stage.world, stage.launch, livery, {
          name: homeText.name,
          note: homeText.note,
        }),
      ),
    )
    .catch((error: unknown) => {
      home = null;
      throw error;
    });
  return home;
}

/** The way back of a first stage, made once for each agency. */
let comeback: Promise<ComebackScene> | null = null;
let named = '';
export function comebackScene(stage: LandStage): Promise<ComebackScene> {
  const livery = liveryOf(useAgency.getState().company ?? { name: '' });
  if (named !== JSON.stringify(livery)) comeback = null;
  named = JSON.stringify(livery);
  comeback ??= Promise.all([
    import('../../render/land/own/comeback/ComebackScene.ts'),
    document.fonts.load("800 76px 'Archivo'"),
  ])
    .then(([{ ComebackScene }]) =>
      ComebackScene.make(stage.world, stage.launch, livery, comebackText.ship),
    )
    .catch((error: unknown) => {
      comeback = null;
      throw error;
    });
  return comeback;
}

/** Every meeting has craft of its own. */
let meeting: { readonly key: string; readonly room: Promise<MeetRoom> } | null = null;
export function meetRoom(stage: LandStage, { plan, choices }: Phase<'meet'>): Promise<MeetRoom> {
  const key = JSON.stringify([plan, choices]);
  if (meeting?.key === key) return meeting.room;
  forgetMeeting();
  const room = import('../../render/land/own/meet/MeetRoom.ts').then(({ MeetRoom }) =>
    stage.furnish((gl, screen) => MeetRoom.make(gl, screen, stage.space, flyMeet(plan, choices))),
  );
  meeting = { key, room };
  room.catch(() => {
    if (meeting?.room === room) meeting = null;
  });
  return room;
}

/** One that was made and never shown makes room for the next. */
function forgetMeeting(): void {
  const { room } = meeting ?? {};
  meeting = null;
  room?.then((made) => !made.on && made.dispose()).catch(() => undefined);
}
/** The stage has it now, and throws it away when it is over. */
export const letGoOfMeeting = (): void => {
  meeting = null;
};

/** The Moon belongs to one flight, and the stage throws it away when that is over. */
let moon: { readonly key: string; readonly scene: Promise<MoonScene> } | null = null;
export function moonScene(stage: LandStage, craft: MoonCraftKey): Promise<MoonScene> {
  const livery = liveryOf(useAgency.getState().company ?? { name: '' });
  const key = JSON.stringify([craft, livery]);
  if (moon?.key === key) return moon.scene;
  const scene = import('../../render/moon/MoonScene.ts').then((all) =>
    stage.furnish((gl) => all.MoonScene.make(gl, stage.space.noise, livery, craft)),
  );
  moon = { key, scene };
  scene.catch(() => {
    if (moon?.scene === scene) moon = null;
  });
  return scene;
}
export const letGoOfMoon = (): void => {
  moon = null;
};

/** Begins with it. Whatever goes wrong here is tried again when it is needed. */
export function makeNext(
  stage: LandStage,
  { phase, back, capsule, crew = [] }: RocketReport,
): void {
  const all: Promise<unknown>[] = [];
  if (back?.end === null) all.push(import('./OwnComeback.tsx'), comebackScene(stage));
  if (phase?.end === null && phase.kind !== 'crew') all.push(...partsOf(stage, phase));
  // It was there in the morning already. After loading the page again it comes now.
  if (phase?.kind === 'crew' && capsule) all.push(crewScene(stage, capsule, crew));
  for (const one of all) one.catch(() => undefined);
}
function partsOf(
  stage: LandStage,
  phase: Exclude<RocketPhase, { readonly kind: 'crew' }>,
): readonly Promise<unknown>[] {
  switch (phase.kind) {
    case 'home':
      return [import('./OwnHome.tsx'), homeScene(stage)];
    case 'meet':
      return [import('./OwnMeet.tsx'), meetRoom(stage, phase)];
    case 'moon':
      return [import('./OwnMoon.tsx'), moonScene(stage, phase.plan.craft)];
    case 'moonwalk':
      return [import('./OwnMoonwalk.tsx'), moonwalkScene(stage, phase.plan)];
  }
}

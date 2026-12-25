import type { RocketPhase, RocketReport } from '../../game/company/rocket/hangar.ts';
import { flyMeet } from '../../game/company/rocket/meet.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { HomeScene } from '../../render/land/own/home/HomeScene.ts';
import type { MeetRoom } from '../../render/land/own/meet/MeetRoom.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { homeText } from '../../text/home.ts';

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

/** Begins with it. Whatever goes wrong here is tried again when it is needed. */
export function makeNext(stage: LandStage, { phase }: RocketReport): void {
  if (!phase || phase.end) return;
  const page = phase.kind === 'home' ? import('./OwnHome.tsx') : import('./OwnMeet.tsx');
  page.catch(() => undefined);
  const next = phase.kind === 'home' ? homeScene(stage) : meetRoom(stage, phase);
  next.catch(() => undefined);
}

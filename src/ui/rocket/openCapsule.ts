import { capsuleOf } from '../../game/company/rocket/capsule.ts';
import type { Company } from '../../game/company/state.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import type { CapsuleRoom } from '../../render/land/own/crew/CapsuleRoom.ts';
import { liveryOf } from '../../render/rocket/livery.ts';

interface OpenCapsule {
  readonly stage: LandStage;
  readonly room: CapsuleRoom;
}
let known: { readonly stage: LandStage; readonly room: Promise<OpenCapsule> } | null = null;

/** The place of the crew capsule. It is loaded once and then stays, like the rocket hall. */
export function openCapsule(company: Company): Promise<OpenCapsule> {
  const stage = LandStage.now;
  if (!stage) return Promise.reject(new Error('There is no land yet.'));
  if (known?.stage === stage) return known.room;
  const room = import('../../render/land/own/crew/CapsuleRoom.ts').then(({ CapsuleRoom }) =>
    stage.furnish(async (gl, screen) => {
      const made = await CapsuleRoom.load(gl, screen, liveryOf(company), capsuleOf(company).design);
      stage.lend(made);
      return { stage, room: made };
    }),
  );
  known = { stage, room };
  // A failed try must not stay in the way of the next one.
  room.catch(() => {
    known = null;
  });
  return room;
}

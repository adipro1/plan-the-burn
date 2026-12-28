import { chapterOf } from '../../game/company/rocket/hangar.ts';
import { useEffect, useMemo } from 'react';
import { HEADLAND } from '../../data/company/buildings.ts';
import { ROCKET_WORK } from '../../data/company/rockets.ts';
import type { Company } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { RocketOnLand } from '../../render/land/own/OwnPad.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { endFiringFilm, endOwnFilm, endRollOut } from '../../state/ownFlight.ts';
import { useLand } from '../../state/landStore.ts';
import { makeNext } from './nextScene.ts';

/** Shows the rocket on its way to the pad and on it, and its film once the player has said go. */
export function useOwn(stage: LandStage | null, company: Company | null, loaded: boolean): void {
  const rocket = company?.hangar?.rocket;
  const moving = rocket?.stage === 'rolling';
  const left = moving ? Math.max(0, (rocket.until ?? 0) - (company?.day ?? 0)) : 0;
  const seen = JSON.stringify(
    company && rocket && (moving || rocket.stage === 'pad')
      ? ({
          plan: rocket.plan,
          livery: liveryOf(company),
          stage: moving ? 'rolling' : 'pad',
          share: moving ? 1 - left / ROCKET_WORK.roll : 1,
          ...(rocket.capsule && { capsule: rocket.capsule }),
        } satisfies RocketOnLand)
      : null,
  );
  const shown = useMemo(() => JSON.parse(seen) as RocketOnLand | null, [seen]);
  useEffect(() => {
    if (loaded) stage?.showOwnRocket(shown);
  }, [stage, loaded, shown]);

  const step = useAgency((s) => s.own?.step);
  const mode = useLand((s) => s.mode);
  useEffect(() => {
    const { own, company: before } = useAgency.getState();
    if (!loaded || !stage || !before || step !== 'film' || !own) return;
    void stage.playOwn(own.report, liveryOf(before));
    makeNext(stage, own.report);
  }, [stage, loaded, step]);
  useEffect(() => {
    if (mode !== 'done') return;
    // The land comes back with the rocket on its pad.
    if (useAgency.getState().arrival) stage?.home(endRollOut, HEADLAND);
    else if (useAgency.getState().firing) endFiringFilm();
    else endOwnFilm();
  }, [stage, mode]);
  const arrives = useAgency((s) => s.arrival !== null);
  useEffect(() => {
    const { arrival } = useAgency.getState();
    const { plan, capsule } = arrival?.hangar?.rocket ?? {};
    if (loaded && stage && arrives && arrival && plan)
      void stage.playRoad(plan, liveryOf(arrival), capsule);
  }, [stage, loaded, arrives]);
  const fires = useAgency((s) => s.firing?.step);
  useEffect(() => {
    const { firing, company: before } = useAgency.getState();
    if (loaded && stage && before && fires === 'film' && firing)
      void stage.playFiring(firing.rocket, liveryOf(before));
  }, [stage, loaded, fires]);
}

/** Whether the headland can be clicked: from chapter 2 on, or when something stands there. */
export const seesHeadland = (company: Company): boolean =>
  chapterOf(company) >= 2 || company.buildings.some(({ plot }) => plot === HEADLAND);

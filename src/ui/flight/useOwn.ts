import { useEffect, useMemo } from 'react';
import { HEADLAND } from '../../data/company/buildings.ts';
import { ROCKET_WORK } from '../../data/company/rockets.ts';
import type { Company } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { RocketOnLand } from '../../render/land/own/OwnPad.ts';
import type { Livery } from '../../render/rocket/looks.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { endOwnFilm } from '../../state/ownFlight.ts';
import { useLand } from '../../state/landStore.ts';

/** Stand-in for `liveryOf` of the workshop, which gives every agency a colour of its own. */
const liveryOf = ({ name }: Pick<Company, 'name'>): Livery => ({
  hull: 'white',
  accent: 0xffb71b,
  stripes: 'bands',
  name,
});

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
    if (loaded && stage && before && step === 'film' && own)
      void stage.playOwn(own.report, liveryOf(before));
  }, [stage, loaded, step]);
  useEffect(() => {
    if (mode === 'done') endOwnFilm();
  }, [mode]);
}

/** Whether the headland can be clicked: from chapter 2 on, or when something stands there. */
export const seesHeadland = (company: Company): boolean =>
  company.chapter === 2 || company.buildings.some(({ plot }) => plot === HEADLAND);

import { useEffect, useMemo } from 'react';
import { centreOf } from '../../game/company/astronauts/crew.ts';
import { chapterOf, hangarOf } from '../../game/company/rocket/hangar.ts';
import { isUp } from '../../game/company/orbital/station.ts';
import type { Company } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { LaterView } from '../../render/land/Later.ts';
import type { YardView } from '../../render/land/yard/place.ts';
import { marsOf, yardOf } from '../../game/company/mars/agency.ts';

/** What chapter 3 has put on the land, or null as long as it is nothing. */
function seenOf(company: Company): LaterView | null {
  if (chapterOf(company) < 3) return null;
  const { astronauts: corps } = company;
  const field = hangarOf(company).places?.field;
  const trains = (station: string) =>
    !!corps?.crew.some(
      (one) => one.status === 'ready' && one.station === station && !isUp(company, one.person),
    );
  return {
    centre: centreOf(company)?.step ?? null,
    spinning: trains('centrifuge'),
    flying: trains('simulator'),
    field: field === undefined ? null : field > company.day && !built(company) ? 'site' : 'done',
    stones: corps?.lost.length ?? 0,
    yard: yardSeen(company),
  };
}
/** The yard of chapter 4. Its twin looks as it was drawn, and drives when somebody practises. */
function yardSeen(company: Company): YardView | null {
  const yard = yardOf(company);
  if (!yard) return null;
  const { rover, driver } = marsOf(company) ?? {};
  const { size, wheels, power } = rover ?? {};
  return {
    step: yard.step,
    twin: size && wheels && power ? { size, wheels, power } : null,
    drives: !!driver,
  };
}
/** While it is only mended after a hard landing, it looks as it did. */
const built = (company: Company): boolean => (hangarOf(company).lessons?.tries ?? 0) > 0;

/** Keeps the land as it is in the game. The picture changes only when something of it does. */
export function useLater(stage: LandStage | null, company: Company | null, loaded: boolean): void {
  const now = JSON.stringify(company ? seenOf(company) : null);
  const seen = useMemo(() => JSON.parse(now) as LaterView | null, [now]);
  useEffect(() => {
    if (loaded) stage?.showLater(seen);
  }, [stage, loaded, seen]);
}

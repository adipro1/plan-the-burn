import { GOALS } from '../../data/company/goals.ts';
import { freshPatches } from '../../game/company/records.ts';
import type { RocketReport } from '../../game/company/rocket/hangar.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { Patch } from '../agency/Patch.tsx';
import { useCompany } from '../agency/parts.tsx';
import { million } from '../format.ts';

const text = chapterTwoText.fresh;

/** What stays of a flight: the patches that it has earned, and what admirers send for them. */
export function FreshPatches({ report }: { report: RocketReport }) {
  const fresh = freshPatches(useCompany(), report);
  if (fresh.length === 0) return null;
  const money = fresh.reduce((sum, key) => sum + (GOALS[key]?.money ?? 0), 0);
  return (
    <div className="mt-3 flex items-center gap-3">
      <span className="flex">
        {fresh.map((key) => (
          <Patch key={key} mission={key} size={58} />
        ))}
      </span>
      <p className="text-left font-semibold">
        {text.wall(fresh.length)}
        {money > 0 && <span className="block text-foil">{text.brings(million(money))}</span>}
      </p>
    </div>
  );
}

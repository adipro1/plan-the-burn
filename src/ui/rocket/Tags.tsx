import { useLayoutEffect, useMemo, useRef } from 'react';
import { ENGINES } from '../../data/company/rockets.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { stageOf } from '../../render/rocket/hall/RocketHall.ts';
import type { PointName, RocketHall } from '../../render/rocket/hall/RocketHall.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { enlarged } from '../land/scale.ts';

/** What the player can open beside the rocket. */
export type Choice = PointName | 'add';

/** px from one name to the next. */
const ROOM_FOR_NAME = 43;
const nothing = () => undefined;

const wordsOf = (plan: RocketPlan, key: Choice): string => {
  const { tag, parts } = text;
  if (key === 'add') return tag.add;
  if (key === 'nose') return parts.nose;
  if (key === 'fins') return plan.fins ? parts.fins : tag.noFins;
  if (key === 'boosters') return tag.boosters(plan.booster?.count ?? 0);
  const number = stageOf(key);
  const one = plan.stages[number - 1];
  if (!one) return '';
  const name = text.engines[one.engine] ?? '';
  if (key.startsWith('stage')) return tag.stage(number, one.count, name);
  return key.startsWith('tank') ? tag.tank(one.tank) : tag.engine(one.count, name);
};

/**
 * The names of a rocket from the top down. One stage has a name for each part. With more of them a
 * whole stage has one name, so that there are never more than a few.
 */
export function namesOf({ stages, booster, fins }: RocketPlan, more: boolean): Choice[] {
  const steers = ENGINES[stages[0]?.engine ?? '']?.steers ?? false;
  const several = stages.length > 1;
  return [
    'nose',
    ...(several
      ? stages.map((_, i) => `stage-${stages.length - i}` as const)
      : (['tank-1'] as const)),
    ...(booster ? (['boosters'] as const) : []),
    ...(fins || !(several || steers) ? (['fins'] as const) : []),
    ...(several ? [] : (['engine-1'] as const)),
    ...(more ? (['add'] as const) : []),
  ];
}

/** The names of the parts stand beside the rocket and follow it. */
export function Tags({
  hall,
  plan,
  more,
  capsule = false,
  chosen,
  calls,
  onChoose,
}: {
  hall: RocketHall;
  plan: RocketPlan;
  /** People sit on top, in a capsule that has its own drawing. */
  capsule?: boolean;
  /** Something can be added. */
  more: boolean;
  chosen: Choice | null;
  /** The part that Toni wants to be looked at. */
  calls: Choice | null;
  onChoose: (choice: Choice) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const names = useMemo(
    () => namesOf(plan, more).filter((key) => key !== 'nose' || !capsule),
    [plan, more, capsule],
  );
  useLayoutEffect(() => {
    const said = new Map<string, string>();
    const parts = names.filter((key) => key !== 'add');
    const follow = () => {
      const big = enlarged();
      const places = parts
        .map((key) => ({ key: key as Choice, ...hall.screenOf(key) }))
        .toSorted((a, b) => a.y - b.y);
      const line = Math.max(...places.map(({ x }) => x)) / big + 22;
      // Names that would cover each other make room, from the top down.
      let last = -99;
      const put = (key: Choice, x: number, y: number) => {
        const element = box.current?.querySelector<HTMLElement>(`[data-part="${key}"]`);
        last = Math.max(y, last + ROOM_FOR_NAME);
        const next = `translate(${line.toFixed(1)}px, ${last.toFixed(1)}px)`;
        if (!element || said.get(key) === next) return;
        said.set(key, next);
        element.style.transform = next;
        element.style.setProperty('--lead', `${(line - x + 4).toFixed(1)}px`);
      };
      for (const { key, x, y } of places) put(key, x / big, y / big);
      if (names.includes('add')) put('add', line, last + ROOM_FOR_NAME + 6);
    };
    hall.tell({ onFrame: follow });
    follow();
    return () => hall.tell({ onFrame: nothing });
  }, [hall, names]);
  return (
    <div ref={box} className="rk-tags">
      {names.map((key) => (
        <div key={key} data-part={key} data-look={calls === key ? '' : undefined}>
          <button
            type="button"
            aria-pressed={chosen === key}
            onClick={() => onChoose(key)}
            onPointerEnter={() => hall.point(key === 'add' ? null : key)}
            onPointerLeave={() => hall.point(null)}
          >
            {key === 'add' && (
              <svg viewBox="0 0 24 24" className="ws-sign size-4" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            )}
            {wordsOf(plan, key)}
          </button>
        </div>
      ))}
    </div>
  );
}

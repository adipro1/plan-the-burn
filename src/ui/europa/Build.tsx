import { type Half, LATE_COSTS } from '../../data/company/europa.ts';
import type { ShipDesign } from '../../game/company/europa/ship.ts';
import { technologyText } from '../../text/agency.ts';
import { europaRoomText } from '../../text/europa-room.ts';
import { date, monthDay } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Ship } from './draw/Ship.tsx';
import { Toni } from './pieces.tsx';
import type { EuropaView, HalfView } from './view.ts';
import { Board, Measures } from './Wall.tsx';

const text = europaRoomText.build;

/** The same sheet, while the ship is being built. Whatever is up there already has its colours. */
export function Build({
  view,
  design,
  onDraw,
  onLab,
  onBuild,
  onLand,
  onWay,
}: {
  readonly view: EuropaView;
  readonly design: ShipDesign;
  readonly onDraw: () => void;
  readonly onLab: () => void;
  readonly onBuild: (half: Half) => void;
  readonly onLand: () => void;
  readonly onWay: () => void;
}) {
  const { halves, draws, start, day } = view;
  const open = halves.find(({ state }) => state === 'open');
  const ready = halves.find(({ state }) => state === 'pad');
  // Whatever the lab is not thinking about yet needs somebody to say so.
  const idea = halves.find(({ state, idea: one }) => state === 'idea' && one?.readyOn == null);
  const some = halves.some(({ state }) => state === 'up');
  const main = ready ? (
    <MainButton onClick={onLand}>{text.land}</MainButton>
  ) : open ? (
    <MainButton onClick={() => onBuild(open.half)}>{text.make(open.half)}</MainButton>
  ) : idea ? (
    <MainButton onClick={onLab}>{text.lab}</MainButton>
  ) : null;
  return (
    <>
      <Board label={text.title}>
        <div className="eu-drawing" data-builds>
          <header>
            <h1>{design.name}</h1>
          </header>
          <svg viewBox="-470 -272 940 560" className="eu-plan" data-look="chalk" aria-hidden="true">
            <Measures />
            <g
              data-up={halves
                .filter(({ state }) => state === 'up')
                .map(({ half }) => half)
                .join(' ')}
            >
              <Ship tools={design.tools} armour={design.armour} tank gap={34} />
            </g>
          </svg>
          {halves.map((half) => (
            <HalfTag key={half.half} half={half} />
          ))}
          <p className="eu-good-day">
            <span>{text.day}</span>
            <b>{date(start)}</b>
            <span>
              {day > start
                ? text.late(day - start, (day - start) * LATE_COSTS)
                : europaRoomText.inDays(start - day)}
            </span>
          </p>
        </div>
      </Board>
      <footer className="mars-foot">
        <Toni>
          {some
            ? europaRoomText.toni.half
            : main && !idea
              ? europaRoomText.toni.build
              : europaRoomText.toni.idea}
        </Toni>
        <div>
          <SideButton onClick={onWay}>{text.way}</SideButton>
          {draws && <SideButton onClick={onDraw}>{europaRoomText.wall.change}</SideButton>}
          {main}
        </div>
      </footer>
    </>
  );
}

function HalfTag({ half: { half, state, idea } }: { half: HalfView }) {
  const [name, about] = text.halves[half];
  const words = (): string => {
    if (state !== 'idea' || !idea) return state === 'idea' ? '' : text[state];
    const called = technologyText(idea.key).name;
    if (idea.readyOn !== null) return text.learning(called, monthDay(idea.readyOn));
    return idea.scientists > 0 ? text.scientists(idea.scientists) : text.idea(called);
  };
  return (
    <div className="eu-half-tag" data-half={half} data-state={state}>
      <b className="title">{name}</b>
      <span>{about}</span>
      <p>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          {state === 'up' ? (
            <path d="M4 10.500l4 4 8-9" />
          ) : state === 'rocket' ? (
            <path d="M10 2v8l5 4" />
          ) : state === 'pad' || state === 'open' ? (
            <path d="M10 16V4M5 9l5-5 5 5" />
          ) : (
            <path d="M6 9V6a4 4 0 018 0v3M4 9h12v8H4z" />
          )}
        </svg>
        {words()}
      </p>
    </div>
  );
}

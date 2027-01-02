import { PROOF } from '../../data/company/europa.ts';
import type { TourState } from '../../game/company/europa/tour.ts';
import { europaRoomText } from '../../text/europa-room.ts';
import { play } from '../agency/effects.ts';
import { enlarged } from '../land/scale.ts';
import { calm } from './pieces.tsx';
import type { Hint } from './Tour.tsx';

const text = europaRoomText.tour;
/** The bar goes a little beyond what makes it certain. */
const ALL = 120;
const at = (points: number) => `${(Math.min(1, Math.max(0, points / ALL)) * 100).toFixed(2)}%`;

/**
 * The one bar that counts. Filled: safe at home. Striped: still on board, and it can be lost. The
 * outline behind them is what the next dive may bring.
 */
export function Home({ tour, hint }: { readonly tour: TourState; readonly hint: Hint | null }) {
  const { aboard, last } = tour;
  // The last picture is sent home at once.
  const home = tour.home + (last?.found ?? 0);
  const proof = Math.round(home);
  const held = home + aboard;
  return (
    <section className="eu-home land-panel" data-sends={hint?.sends || undefined}>
      <header>
        <h2>{text.home}</h2>
        <b className="title" key={proof}>
          {proof}
          <small>{text.of(PROOF.certain)}</small>
        </b>
      </header>
      <div className="eu-proof">
        <i className="eu-proof-safe" style={{ width: at(home) }} />
        <i className="eu-proof-aboard" style={{ left: at(home), width: at(aboard) }} />
        {hint?.finds && (
          <i
            className="eu-proof-may"
            style={{ left: at(held), width: at(Math.min(ALL - held, hint.finds[1])) }}
          />
        )}
        {(['strong', 'certain'] as const).map((mark) => (
          <span
            key={mark}
            style={{ left: at(PROOF[mark]) }}
            data-on={home >= PROOF[mark] || undefined}
          >
            {text.marks[mark]}
          </span>
        ))}
      </div>
    </section>
  );
}

/** One small chip for every four points, and twenty of them to show a chance. */
const CHIPS = 20;

/** What lies on board and can still be lost, and how likely that is. */
export function Memory({
  aboard,
  risk,
  next,
  sends,
}: {
  readonly aboard: number;
  /** Chance from 0 to 1 that it fails, or null where nothing is about to happen. */
  readonly risk: number | null;
  /** It is about the dive after this week. */
  readonly next: boolean;
  /** The mouse lies on sending it home. */
  readonly sends: boolean;
}) {
  const points = Math.round(aboard);
  const red = risk === null ? 0 : risk > 0.004 ? Math.max(1, Math.round(risk * CHIPS)) : 0;
  return (
    <section
      className="eu-memory land-panel"
      data-full={points > 0 || undefined}
      data-sends={sends || undefined}
    >
      <header>
        <h2>{text.memory}</h2>
        <b className="title" key={points}>
          {points > 0 ? `+${String(points)}` : text.empty}
        </b>
      </header>
      {points > 0 && <p className="eu-unsafe">{text.unsafe}</p>}
      {risk !== null && (
        <div className="eu-risk" data-high={risk > 0.2 || undefined}>
          <p>
            <span>{next ? text.failsNext : text.fails}</span>
            <b>{europaRoomText.percent(risk)}</b>
          </p>
          <div aria-hidden="true">
            {Array.from({ length: CHIPS }, (_, i) => (
              <i key={i} data-bad={i < red || undefined} />
            ))}
          </div>
          <small>{text.failsWhat}</small>
        </div>
      )}
    </section>
  );
}

/** The finds leave the memory and fly home, one after the other, and each of them arrives. */
export function sendHome(room: HTMLElement | null, points: number): void {
  const from = room?.querySelector('.eu-memory header b')?.getBoundingClientRect();
  const to = room?.querySelector('.eu-proof-aboard')?.getBoundingClientRect();
  if (!room || !from || !to || points < 1 || calm()) return;
  const big = enlarged();
  const many = Math.min(16, Math.max(4, Math.round(points / 2)));
  const [x, y] = [(from.left + from.width / 2) / big, (from.top + from.height / 2) / big];
  for (let i = 0; i < many; i++) {
    const one = document.createElement('i');
    one.className = 'eu-find';
    one.style.left = `${String(x)}px`;
    one.style.top = `${String(y)}px`;
    room.append(one);
    const goal = [
      (to.left + (to.width * (i + 0.5)) / many) / big - x,
      (to.top + to.height / 2) / big - y,
    ] as const;
    const [dx, dy] = goal;
    const side = (i % 2 ? 1 : -1) * (14 + (i % 5) * 9);
    const flight = one.animate(
      [
        { transform: 'translate(0, 0) scale(.4)', opacity: 0 },
        {
          transform: `translate(${String(dx * 0.12 + side)}px, ${String(dy * 0.28)}px) scale(1.2)`,
          opacity: 1,
          offset: 0.25,
        },
        {
          transform: `translate(${String(dx * 0.62)}px, ${String(dy * 0.86 - 20 + side)}px) scale(1)`,
          opacity: 1,
          offset: 0.72,
        },
        { transform: `translate(${String(dx)}px, ${String(dy)}px) scale(.5)`, opacity: 0.9 },
      ],
      { duration: 950, delay: i * 55, easing: 'cubic-bezier(.45, 0, .3, 1)', fill: 'both' },
    );
    flight.finished
      .then(() => {
        one.remove();
        if (i === many - 1) play('right');
      })
      .catch(() => one.remove());
  }
}

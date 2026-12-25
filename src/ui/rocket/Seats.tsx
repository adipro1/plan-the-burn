import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ROCKET_JOBS, SHARED_RIDE } from '../../data/company/rockets.ts';
import { SEATS } from '../../data/company/seats.ts';
import { chanceOfRocket } from '../../game/company/rocket/agency.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { BuiltRocket, SeatOffer } from '../../game/company/rocket/hangar.ts';
import {
  giveSeatBack,
  isFull,
  roomFor,
  seatClosed,
  takeSeat,
} from '../../game/company/rocket/seats.ts';
import type { Company } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { RocketDesign } from '../../render/rocket/design.ts';
import { designOf } from '../../render/rocket/fromPlan.ts';
import type { RocketHall } from '../../render/rocket/hall/RocketHall.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import type { Livery } from '../../render/rocket/looks.ts';
import { doIt, open, useAgency } from '../../state/agencyStore.ts';
import { rocketText } from '../../text/rocket.ts';
import { seatsText as text } from '../../text/seats.ts';
import { play } from '../agency/effects.ts';
import { Face, type Mood } from '../agency/Face.tsx';
import { craftName } from '../agency/names.ts';
import { useCompany } from '../agency/parts.tsx';
import { kg, million } from '../format.ts';
import { MainButton } from '../MainButton.tsx';
import { enlarged } from '../land/scale.ts';
import { Corner } from '../workshop/WorkshopScreen.tsx';
import { GOOD_CHANCE, POOR_CHANCE } from '../workshop/pieces.tsx';
import { Running } from './Running.tsx';
import './seats.css';

const nothing = () => undefined;
type Places = readonly (string | null)[];
const FREE: Places = Array.from({ length: SEATS.most }, () => null);

/** The rocket that strangers can still get into, or null. */
export function sellingRocket(company: Company): BuiltRocket | null {
  const { rocket } = hangarOf(company);
  return rocket?.offers && rocket.stage !== 'rolling' && rocket.stage !== 'pad' ? rocket : null;
}

const designWith = (rocket: BuiltRocket, livery: Livery, riders: Places): RocketDesign => {
  const design = designOf(rocket.plan, livery);
  return { ...design, nose: { ...design.nose, load: rocket.job !== SHARED_RIDE, riders } };
};

/** Strangers who have got off leave their place free, and new ones take the first free one. */
function placed(old: Places, seats: readonly SeatOffer[], wish: number | null): Places {
  const next = old.map((one) => (seats.some(({ key }) => key === one) ? one : null));
  for (const { key } of seats) {
    if (next.includes(key)) continue;
    const at = wish !== null && next[wish] === null ? wish : next.indexOf(null);
    if (at >= 0) next[at] = key;
  }
  return next;
}

/** Whoever is on board at this moment, for what comes a little after the click. */
function seatsNow(): readonly SeatOffer[] {
  const { company } = useAgency.getState();
  return (company && hangarOf(company).rocket?.seats) ?? [];
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Whoever says no, or hears it, shakes the head. */
function shakeHead(key: string): void {
  if (calm()) return;
  const way = [0, -9, 9, -7, 7, -3, 0].map((x) => ({
    transform: `translateX(${String(x)}px) rotate(${String(x * 0.7)}deg)`,
  }));
  document
    .querySelector(`[data-stranger="${key}"] .st-face`)
    ?.animate(way, { duration: 620, easing: 'ease-in-out' });
}

/** Somebody who is being carried over to the rocket, or flies there by a click. */
interface Hand {
  readonly key: string;
  readonly from: { readonly x: number; readonly y: number };
}

/**
 * The open nose of the rocket, and everybody who would like to ride along. Their satellites are
 * dragged or clicked onto the frame below the load, where they really are from then on.
 */
export function Seats({
  stage,
  hall,
  onBoard,
}: {
  stage: LandStage;
  hall: RocketHall;
  /** To the drawing board for the next rocket. */
  onBoard: () => void;
}) {
  const company = useCompany();
  const rocket = sellingRocket(company);
  const [livery] = useState(() => liveryOf(company));
  const [first] = useState(rocket);
  // The satellites appear a moment after the click, when they have arrived.
  const [places, setPlaces] = useState<Places>(() => placed(FREE, rocket?.seats ?? [], null));
  const [speaker, setSpeaker] = useState<string | null>(null);
  const [says, setSays] = useState<{ readonly key: string; readonly text: string } | null>(null);
  const [pictures, setPictures] = useState<ReadonlyMap<string, string>>(new Map());
  const [hand, setHand] = useState<Hand | null>(null);
  const carried = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const offers = rocket?.offers ?? [];
  const seats = rocket?.seats ?? [];

  useLayoutEffect(() => {
    if (!first) return undefined;
    hall.clear();
    stage.goToWorkshop(true, hall);
    hall.visitNose(true);
    const taken = placed(FREE, first.seats ?? [], null);
    hall.show(designWith(first, livery, taken), 'still');
    const all = [...(first.offers ?? []), ...(first.seats ?? []), ...(first.late ?? [])];
    let wanted = true;
    void stage
      .furnish((gl) =>
        Promise.resolve(
          hall.photograph(
            gl,
            livery,
            all.map(({ key }) => key),
          ),
        ),
      )
      .then((made) => {
        if (wanted) setPictures(made);
      });
    return () => {
      wanted = false;
      stage.goToWorkshop(false);
    };
  }, [stage, hall, first, livery]);
  useEffect(() => {
    if (first) hall.show(designWith(first, livery, places));
  }, [hall, first, livery, places]);

  // The bubble may cover the lower edge of the picture, so the places stay above it.
  useLayoutEffect(() => {
    const measure = () => {
      const { current } = room;
      const left = current?.querySelector('.rk-label')?.getBoundingClientRect().right ?? 0;
      const top = current?.querySelector('.st-queue')?.getBoundingClientRect().top;
      hall.cover(left, 16, 24, window.innerHeight - (top ?? window.innerHeight) + 84 * enlarged());
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [hall]);

  useEffect(() => {
    hall.tell({ onSeat: (part) => part.startsWith('rider') && play('snap') });
    return () => hall.tell({ onSeat: nothing });
  }, [hall]);

  const full = rocket !== null && seats.length > 1 && isFull(rocket);
  const was = useRef(full);
  useEffect(() => {
    if (full && !was.current) {
      const timer = setTimeout(() => {
        hall.celebrate();
        play('stamp');
        play('cheer');
      }, 620);
      was.current = full;
      return () => clearTimeout(timer);
    }
    was.current = full;
    return undefined;
  }, [full, hall]);

  const free = useMemo(() => (rocket ? roomFor(rocket) : { places: 0, mass: 0 }), [rocket]);
  const chance = useLazyChance(rocket);

  /** The picture of the satellite flies from the hands of its owner to the place, or back. */
  const fly = useCallback(
    (key: string, from: { x: number; y: number }, place: number, done: () => void) => {
      const picture = pictures.get(key);
      const big = enlarged();
      if (!picture || calm()) return done();
      const image = new Image();
      image.src = picture;
      image.className = 'st-flies';
      room.current?.append(image);
      const to = hall.placeOf(place);
      const at = (x: number, y: number, size: number) =>
        `translate(${String(x / big)}px, ${String(y / big)}px) translate(-50%, -50%) scale(${String(size)})`;
      const way = image.animate(
        [
          { transform: at(from.x, from.y, 1), offset: 0 },
          {
            transform: at((from.x + to.x) / 2, Math.min(from.y, to.y) - 40, 1.1),
            offset: 0.55,
          },
          { transform: at(to.x, to.y, 0.72), opacity: 1, offset: 0.94 },
          { transform: at(to.x, to.y, 0.7), opacity: 0, offset: 1 },
        ],
        { duration: 380, easing: 'cubic-bezier(.4,.1,.5,1)', fill: 'both' },
      );
      setTimeout(done, 330);
      way.addEventListener('finish', () => image.remove());
      return undefined;
    },
    [hall, pictures],
  );

  if (!rocket) return null;

  const invite = (key: string, from: { x: number; y: number }, wish: number | null) => {
    const why = seatClosed(company, key);
    if (why !== null) {
      setSays({ key, text: (text.no[why] ?? (() => text.refusals[why] ?? ''))(kg(free.mass)) });
      setSpeaker(key);
      shakeHead(key);
      play('wrong');
      return;
    }
    const pay = offers.find((one) => one.key === key)?.pay ?? 0;
    if (!doIt(takeSeat(key, text.renamed[key]))) return;
    if (pay > 0) play('coin');
    setSays(null);
    setSpeaker(null);
    const next = placed(places, seatsNow(), wish);
    fly(key, from, Math.max(0, next.indexOf(key)), () =>
      setPlaces((old) => placed(old, seatsNow(), wish)),
    );
  };
  const letOff = (key: string) => {
    if (!doIt(giveSeatBack(key))) return;
    play('back');
    setPlaces((old) => placed(old, seatsNow(), null));
  };

  const take = (key: string, event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const button = event.currentTarget;
    const start = { x: event.clientX, y: event.clientY };
    let carrying = false;
    const middle = () => {
      const box = button.querySelector('.st-thing')?.getBoundingClientRect();
      return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : start;
    };
    const stop = new AbortController();
    const move = (next: PointerEvent) => {
      if (!carrying && Math.hypot(next.clientX - start.x, next.clientY - start.y) > 7) {
        carrying = true;
        play('grab');
        setHand({ key, from: start });
        setSpeaker(key);
      }
      const big = enlarged();
      const { current } = carried;
      if (carrying && current)
        current.style.transform = `translate(${String(next.clientX / big)}px, ${String(next.clientY / big)}px)`;
    };
    const up = (next: PointerEvent) => {
      stop.abort();
      setHand(null);
      const point = { x: next.clientX, y: next.clientY };
      if (!carrying) {
        if (next.type === 'pointerup') invite(key, middle(), null);
        return;
      }
      const rest = room.current?.querySelector('.st-queue')?.getBoundingClientRect().top ?? 0;
      if (next.type !== 'pointerup' || point.y > rest) return;
      // Whoever is dropped anywhere near the rocket gets the nearest free place.
      const near = places
        .map((one, i) => ({ one, i, at: hall.placeOf(i) }))
        .filter(({ one }) => one === null)
        .toSorted(
          (a, b) =>
            Math.hypot(a.at.x - point.x, a.at.y - point.y) -
            Math.hypot(b.at.x - point.x, b.at.y - point.y),
        )[0];
      invite(key, point, near?.i ?? null);
    };
    window.addEventListener('pointermove', move, { signal: stop.signal });
    window.addEventListener('pointerup', up, { signal: stop.signal });
    window.addEventListener('pointercancel', up, { signal: stop.signal });
  };

  const talks = offers.find(({ key }) => key === speaker) ?? (full ? undefined : offers[0]);
  const spoken = talks && text.strangers[talks.key];
  const earned = seats.reduce((sum, { pay }) => sum + pay, 0);
  const noRoom =
    seats.length === 0 && (free.places === 0 || offers.every((o) => o.mass > free.mass));
  const more = rocket.stage === 'building' && (rocket.late?.length ?? 0) > 0;

  return (
    <div ref={room} className="ws rk st" data-carrying={hand ? '' : undefined}>
      <Loads company={company} rocket={rocket} free={free} earned={earned} chance={chance}>
        <button type="button" className="rk-quiet" onClick={onBoard}>
          {text.board}
        </button>
      </Loads>
      <Corner />
      <Spots hall={hall} places={places} seats={seats} waiting={hand !== null} onOff={letOff} />
      {full && (
        <output className="st-full">
          <b>{text.full.stamp}</b>
          <div>
            <h2 className="title">{text.full.title}</h2>
            <p>{text.full.about}</p>
          </div>
        </output>
      )}
      <section className="st-queue land-sheet" aria-label={text.title}>
        <ul>
          {offers.map(({ key, mass, pay }) => {
            const heavy = mass > free.mass;
            const mood: Mood = says?.key === key ? 'worried' : speaker === key ? 'happy' : 'calm';
            const name = text.strangers[key]?.name ?? key;
            return (
              <li key={key} data-stranger={key}>
                <button
                  type="button"
                  aria-label={`${name}, ${kg(mass)}, ${million(pay)}`}
                  data-talks={talks?.key === key || undefined}
                  data-away={hand?.key === key || undefined}
                  onPointerEnter={() => {
                    if (!hand) setSpeaker(key);
                  }}
                  onFocus={() => setSpeaker(key)}
                  onPointerLeave={() => setSays(null)}
                  onPointerDown={(event) => take(key, event)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    const { x, y, width } = event.currentTarget.getBoundingClientRect();
                    invite(key, { x: x + width / 2, y: y + 60 }, null);
                  }}
                >
                  <span className="st-face">
                    <Face portrait={key} mood={mood} />
                  </span>
                  {pictures.has(key) && (
                    <img className="st-thing" src={pictures.get(key)} alt="" draggable={false} />
                  )}
                  <span className="st-tag">
                    <b data-heavy={heavy || undefined}>{kg(mass)}</b>
                    <em>{million(pay)}</em>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {offers.length === 0 && (
          <p className="st-nobody">{more ? text.nobody.more : text.nobody.none}</p>
        )}
        <MainButton onClick={() => open(null)}>{text.thanks}</MainButton>
      </section>
      {talks && spoken && !hand && (
        <Bubble key={talks.key} of={talks.key}>
          <b>{spoken.name}</b>
          {says?.key === talks.key ? (
            <span data-no="">{says.text}</span>
          ) : noRoom && speaker === null ? (
            <span>{text.nobody.noRoom}</span>
          ) : (
            <>
              <span>{spoken.about}</span>
              {spoken.wants && <i>{spoken.wants}</i>}
            </>
          )}
        </Bubble>
      )}
      {hand && (
        <div
          ref={carried}
          className="st-hand"
          style={{
            transform: `translate(${String(hand.from.x / enlarged())}px, ${String(hand.from.y / enlarged())}px)`,
          }}
        >
          <img src={pictures.get(hand.key)} alt="" />
        </div>
      )}
    </div>
  );
}

/** The chance flies every kind of failure once, so it comes a moment after the click. */
function useLazyChance(rocket: BuiltRocket | null): readonly [number, number] | null {
  const [range, setRange] = useState<readonly [number, number] | null>(null);
  useEffect(() => {
    if (!rocket) return undefined;
    const timer = setTimeout(() => setRange(chanceOfRocket(rocket)), 60);
    return () => clearTimeout(timer);
  }, [rocket]);
  return range;
}

const share = (mass: number) => ({ flexGrow: mass });
const whole = (value: number) => String(Math.round(value * 100));

/** What the rocket carries already, as a bar with one piece for everybody. */
function Loads({
  company,
  rocket,
  free,
  earned,
  chance,
  children,
}: {
  company: Company;
  rocket: BuiltRocket;
  free: { readonly places: number; readonly mass: number };
  earned: number;
  chance: readonly [number, number] | null;
  children: React.ReactNode;
}) {
  const { seats = [], payload, job, craft } = rocket;
  const riders = seats.reduce((sum, { mass }) => sum + mass, 0);
  const own = payload - riders;
  const all = payload + free.mass;
  const satellite = company.crafts.find(({ id }) => id === craft);
  const load = satellite
    ? craftName(company, satellite)
    : job !== null && ROCKET_JOBS[job] && job !== SHARED_RIDE
      ? (rocketText.jobs[job]?.name ?? text.load.job)
      : text.load.none;
  const middle = chance ? (chance[0] + chance[1]) / 2 : 1;
  return (
    <section className="ws-label rk-label land-sheet st-loads">
      <h1 key={rocket.name} className="title st-name">
        {rocket.name}
      </h1>
      <p className="st-load">
        {load}
        {job !== SHARED_RIDE && <span>{kg(own)}</span>}
      </p>
      <p className="st-free" data-none={free.places === 0 || free.mass < SEATS.gap || undefined}>
        <b>
          <Running value={free.mass} say={kg} />
        </b>
        <span>{text.free}</span>
      </p>
      <div className="st-bar" role="presentation">
        <i style={share(own)} data-own="" />
        {seats.map(({ key, mass }) => (
          <i key={key} style={share(mass)} />
        ))}
        <i style={share(Math.max(0, all - payload))} data-free="" />
      </div>
      <p className="st-places">{text.places(free.places)}</p>
      <dl>
        <dt>{text.earned}</dt>
        <dd className="st-money">
          <Running value={earned} say={million} />
        </dd>
        <dt>{text.chance}</dt>
        <dd data-state={middle < POOR_CHANCE ? 'bad' : middle < GOOD_CHANCE ? 'open' : 'good'}>
          {chance && rocketText.gauges.between(whole(chance[0]), `${whole(chance[1])} %`)}
        </dd>
      </dl>
      {children}
    </section>
  );
}

/** The three places in the picture: a ring where somebody fits, and a face where somebody sits. */
function Spots({
  hall,
  places,
  seats,
  waiting,
  onOff,
}: {
  hall: RocketHall;
  places: Places;
  seats: readonly SeatOffer[];
  waiting: boolean;
  onOff: (key: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const said: string[] = [];
    const follow = () => {
      const big = enlarged();
      for (let i = 0; i < SEATS.most; i++) {
        const { x, y } = hall.placeOf(i);
        const next = `translate(${(x / big).toFixed(1)}px, ${(y / big).toFixed(1)}px)`;
        const one = box.current?.children[i];
        if (said[i] === next || !(one instanceof HTMLElement)) continue;
        said[i] = next;
        one.style.transform = next;
      }
    };
    hall.tell({ onFrame: follow });
    follow();
    return () => hall.tell({ onFrame: nothing });
  }, [hall]);
  return (
    <div ref={box} className="st-spots" data-waiting={waiting || undefined}>
      {places.map((key, i) => {
        const seat = seats.find((one) => one.key === key);
        return (
          <div key={i} data-free={key === null || undefined}>
            {seat && (
              <button
                type="button"
                title={text.off(text.strangers[seat.key]?.name ?? '', million(seat.pay))}
                aria-label={text.off(text.strangers[seat.key]?.name ?? '', million(seat.pay))}
                onClick={() => onOff(seat.key)}
              >
                <Face portrait={seat.key} mood="happy" />
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** What somebody in the queue says, over the own head. */
function Bubble({ of, children }: { of: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const { current } = box;
      const button = document.querySelector(`[data-stranger="${of}"]`)?.getBoundingClientRect();
      if (!current || !button) return;
      const big = enlarged();
      const middle = (button.left + button.width / 2) / big;
      const half = current.offsetWidth / 2;
      const x = Math.max(16 + half, Math.min(window.innerWidth / big - 16 - half, middle));
      current.style.left = `${String(x)}px`;
      current.style.setProperty('--tip', `${String(middle - x + half)}px`);
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [of]);
  return (
    <div ref={box} className="st-bubble" aria-live="polite">
      {children}
    </div>
  );
}

import { type CSSProperties, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  type MeetCall,
  type MeetChoice,
  type MeetFlight,
  type MeetPlan,
  flyMeet,
} from '../../game/company/rocket/meet.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { MeetRoom } from '../../render/land/own/meet/MeetRoom.ts';
import { callText, captionOf, hardText, meetText as text, whyText } from '../../text/meet.ts';
import { SideButton } from '../MainButton.tsx';
import { Face } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { duck, shot } from '../audio/engine.ts';
import { percent } from '../format.ts';
import { FirstPicture } from './FirstPicture.tsx';
import { speaker } from './film.ts';
import { letGoOfMeeting, meetRoom } from './nextScene.ts';
import { keepStation } from './stationPhoto.ts';
import { useEscape } from './useEscape.ts';
import './meet.css';

interface Speaker {
  readonly portrait: string;
  readonly name: string;
  readonly short: string;
}
/** What this screen has to know about a flight. */
interface MeetReport {
  readonly phase?:
    | { readonly kind: 'home' }
    | {
        readonly kind: 'meet';
        readonly plan: MeetPlan;
        readonly choices?: readonly MeetChoice[];
      }
    | null;
}

/**
 * Two craft meet in orbit. `onAnswer` gets every call of the player, so that it can be saved, and
 * `onDone` comes when the film is over. A meeting that was left goes on after the last answer.
 */
export default function OwnMeet({
  report,
  stage,
  onAnswer,
  onDone,
  onFail = onDone,
}: {
  report: MeetReport;
  stage: LandStage;
  onAnswer: (choice: MeetChoice) => void;
  onDone: () => void;
  /** The scene could not be shown. */
  onFail?: () => void;
}) {
  const who = speaker(useCompany());
  const [phase] = useState(report.phase);
  const [room, setRoom] = useState<MeetRoom | null>(null);
  const meet = phase?.kind === 'meet' ? phase : null;
  const leave = useEffectEvent(onFail);
  useEffect(() => {
    if (!meet) return undefined;
    let wanted = true;
    stage
      .host(async (gl, screen) => {
        const ready = await meetRoom(stage, { ...meet, choices: meet.choices ?? [], end: null });
        if (!wanted) return null;
        ready.rehearse(gl, screen);
        ready.startAfter(meet.choices?.length ?? 0);
        letGoOfMeeting();
        return ready;
      })
      .then((ready) => {
        if (wanted && ready) setRoom(ready);
      })
      .catch((error: unknown) => {
        // Without its picture the flight still ends as it was calculated.
        console.error(error);
        if (wanted) leave();
      });
    return () => {
      wanted = false;
    };
  }, [stage, meet]);
  if (!meet || !room) return null;
  return (
    <Meeting
      plan={meet.plan}
      said={meet.choices ?? []}
      room={room}
      who={who}
      onAnswer={onAnswer}
      onDone={onDone}
    />
  );
}

/** How long the last picture of the docking stays, ms. */
const HOLDS = 5000;

const SOUNDS = {
  puff: () => shot('parting', { gain: 0.05 }),
  touch: () => shot('snap-metal', { gain: 0.8 }),
  latch: () => shot('lever', { gain: 0.9 }),
  light: () => shot('note', { gain: 0.55 }),
  lamps: () => shot('snap-panel', { gain: 0.7 }),
  bump: () => shot('grab-metal', { gain: 1 }),
  net: () => shot('release', { gain: 0.9 }),
} as const;

/** The film with everything that is written over it. It needs no agency, so it can be tried alone. */
export function Meeting({
  plan,
  said: before,
  room,
  who,
  onAnswer,
  onDone,
}: {
  plan: MeetPlan;
  said: readonly MeetChoice[];
  room: MeetRoom;
  who: Speaker;
  onAnswer: (choice: MeetChoice) => void;
  onDone: () => void;
}) {
  const said = useRef([...before]);
  const [flight, setFlight] = useState<MeetFlight>(() => flyMeet(plan, before));
  const [section, setSection] = useState('');
  const [asks, setAsks] = useState(false);
  const [picture, setPicture] = useState(false);
  /** The lights of the station are on. Nobody speaks of them before. */
  const [lit, setLit] = useState(false);
  const lamps = useRef(0);
  const [stays, setStays] = useState(false);
  /** The page that comes next shows the picture, so it is put away before that opens. */
  const leave = () => {
    if (room.picture) keepStation(room.picture);
    onDone();
  };
  const skip = () => {
    if (stays) leave();
    else room.skip();
  };
  const { kind, junk, leg } = plan;
  const finish = useEffectEvent(leave);
  const over = useEffectEvent(() => {
    if (kind === 'telescope' && plan.surprise === 'cover' && flight.end?.outcome !== 'lost')
      setPicture(true);
    else finish();
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    room.listen({
      onSection: (key) => {
        setSection(key);
        setAsks(false);
        // The last metres to the station are flown in silence, until its lamps come on.
        if (kind === 'dock' && key === 'last') duck('sting', 34);
        if (key === 'stuck' || key === 'breaks' || key === 'spins') play('alarm');
      },
      onAsk: () => {
        setAsks(true);
      },
      onSound: (what) => {
        SOUNDS[what]();
        // First the windows, and then the floodlight.
        if (what === 'lamps' && ++lamps.current > 1) setLit(true);
      },
      onEnd: () => {
        // The station hangs there with its lights on, and nobody says a word.
        const last = kind === 'dock' && room.now.joined;
        setStays(last);
        timer = setTimeout(over, last ? HOLDS : 700);
      },
    });
    return () => {
      clearTimeout(timer);
      room.listen();
    };
  }, [room, kind]);

  const answer = (choice: MeetChoice) => {
    if (!asks) return;
    setAsks(false);
    said.current.push(choice);
    // It is saved before anybody sees what comes of it.
    onAnswer(choice);
    const next = flyMeet(plan, said.current);
    setFlight(next);
    room.fly(next);
    // The next part has words of its own.
    setSection('');
  };

  useEscape(() => {
    if (picture) onDone();
    else if (!asks) skip();
  });

  const caption = section === 'lamps' && !lit ? '' : captionOf(kind, section, junk, leg);
  const call = asks ? flight.next : null;
  return (
    <div className="meet">
      <Numbers room={room} />
      <Marks room={room} />
      {call ? (
        <Question
          key={flight.sections.length}
          call={call}
          plan={plan}
          tool={flight.tool}
          now={room}
          who={who}
          onAnswer={answer}
        />
      ) : (
        <>
          <output
            key={section}
            className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
          >
            {picture ? '' : caption}
          </output>
          {!picture && (
            <div className="absolute right-4 bottom-4">
              <SideButton onClick={skip}>{text.skip}</SideButton>
            </div>
          )}
        </>
      )}
      {picture && flight.end && (
        <FirstPicture sharp={flight.end.outcome === 'success'} onDone={onDone} />
      )}
    </div>
  );
}

/** Distance and speed, and two gauges. Written 60 times a second without React. */
function Numbers({ room }: { room: MeetRoom }) {
  const bar = useRef<HTMLElement>(null);
  const distance = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const gas = useRef<HTMLElement>(null);
  const battery = useRef<HTMLElement>(null);
  useEffect(() => {
    let frame = 0;
    const put = (one: HTMLElement | null, words: string) => {
      if (one && one.textContent !== words) one.textContent = words;
    };
    const write = () => {
      frame = requestAnimationFrame(write);
      const { now } = room;
      put(distance.current, text.metres(now.distance));
      put(speed.current, text.speedValue(now.speed));
      for (const [one, share] of [
        [gas.current, now.gas],
        [battery.current, now.battery],
      ] as const) {
        one?.style.setProperty('--full', share.toFixed(3));
        if (one) one.dataset['low'] = String(share < 0.2);
      }
      if (bar.current) {
        bar.current.dataset['joined'] = String(now.joined);
        bar.current.dataset['alone'] = String(now.alone);
      }
    };
    write();
    return () => cancelAnimationFrame(frame);
  }, [room]);
  return (
    <section ref={bar} className="land-panel meet-bar">
      <dl className="meet-numbers">
        <div>
          <dt>{text.distance}</dt>
          <dd>
            <b ref={distance} />
            {text.metresUnit}
          </dd>
        </div>
        <div>
          <dt>{text.speed}</dt>
          <dd>
            <b ref={speed} />
            {text.speedUnit}
          </dd>
        </div>
      </dl>
      <div className="meet-gauges">
        <span>{text.gas}</span>
        <i ref={gas} />
        <span>{text.battery}</span>
        <i ref={battery} />
      </div>
    </section>
  );
}

/** Corners around the craft while it is only a dot, and the cross in the picture of the camera. */
function Marks({ room }: { room: MeetRoom }) {
  const corners = useRef<HTMLDivElement>(null);
  const cross = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    const write = () => {
      frame = requestAnimationFrame(write);
      const { now } = room;
      const [a, b, c] = [corners.current, cross.current, ring.current];
      if (!a || !b || !c) return;
      const at = `${(now.markX * 100).toFixed(2)}% ${(now.markY * 100).toFixed(2)}%`;
      const [left = '', top = ''] = at.split(' ');
      a.hidden = !now.marked;
      b.hidden = !now.aims;
      if (now.marked) Object.assign(a.style, { left, top });
      if (now.aims) {
        b.style.setProperty('--middle', `${(now.middle * 100).toFixed(2)}%`);
        Object.assign(c.style, { left, top });
        c.style.setProperty('--ring', `${Math.min(80, now.ring * 200).toFixed(2)}cqh`);
      }
    };
    write();
    return () => cancelAnimationFrame(frame);
  }, [room]);
  return (
    <>
      <div ref={corners} className="meet-corners" hidden />
      <div ref={cross} className="meet-cross" hidden>
        <svg viewBox="-100 -100 200 200" aria-hidden="true">
          <path d="M-92 0h72M20 0h72M0 -92v72M0 20v72" />
          <path d="M-60 -5v10M-40 -5v10M40 -5v10M60 -5v10M-5 -60h10M-5 -40h10M-5 40h10M-5 60h10" />
          <circle r="7" />
        </svg>
        <span ref={ring} />
      </div>
    </>
  );
}

/** Time to decide, s. The first call has nothing that hurries. */
const TIME = 15;
const CALM = 24;
const SETTLES = 0.4;

function Question({
  call,
  plan,
  tool,
  now,
  who,
  onAnswer,
}: {
  call: MeetCall;
  plan: MeetPlan;
  tool: string;
  now: MeetRoom;
  who: Speaker;
  onAnswer: (choice: MeetChoice) => void;
}) {
  const { key, options, crew, why, aim } = call;
  const sign = key === 'again' ? whyText(why) : key === 'grab' ? hardText(why) : '';
  const words = callText(plan.kind, key, plan.junk);
  const calm = key === 'pace' || key === 'push';
  const time = calm ? CALM : TIME;
  const ring = useRef<SVGCircleElement>(null);
  const seconds = useRef<HTMLSpanElement>(null);
  const choose = (at: number) => {
    const option = options[at];
    if (option?.possible) onAnswer(option.key);
  };
  const send = useEffectEvent(onAnswer);
  const typed = useEffectEvent(choose);
  useEffect(() => {
    let left = time;
    let last = performance.now();
    let whole = time;
    let settles = SETTLES;
    let frame = 0;
    const tick = (at: number) => {
      // Nobody loses time while the page is in the background.
      const passed = document.hidden ? 0 : Math.min(0.5, (at - last) / 1000);
      if (settles > 0) settles -= passed;
      else left -= passed;
      last = at;
      const share = Math.max(0, left / time);
      if (ring.current) {
        ring.current.style.strokeDashoffset = String(1 - share);
        ring.current.dataset['late'] = String(left < 3);
      }
      const shown = Math.max(0, Math.ceil(left));
      if (seconds.current) seconds.current.textContent = String(shown);
      if (shown < whole) {
        whole = shown;
        if (shown < 6) play('tick');
      }
      if (left <= 0) return send(crew);
      frame = requestAnimationFrame(tick);
      return undefined;
    };
    frame = requestAnimationFrame(tick);
    const press = (event: KeyboardEvent) => typed(Number(event.key) - 1);
    window.addEventListener('keydown', press);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', press);
    };
  }, [crew, time]);
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (card.current) now.cover(innerHeight - card.current.getBoundingClientRect().top);
    return () => now.cover(0);
  }, [now]);
  const [had] = useState(() => ({ gas: now.now.gas, battery: now.now.battery, aim: aim ?? 0 }));

  return (
    <section
      ref={card}
      className="trouble land-sheet meet-call"
      role="alertdialog"
      aria-label={words.says}
    >
      <header className="trouble-head">
        <span className="trouble-face">
          <Face portrait={who.portrait} mood={calm || key === 'grab' ? 'calm' : 'worried'} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-sky">{who.name}</p>
          <h1 className="text-2xl">{words.says}</h1>
          {sign && <p className="trouble-sign">{sign}</p>}
        </div>
        <div className="trouble-clock" role="timer" aria-label={text.timer}>
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="27" />
            <circle ref={ring} cx="32" cy="32" r="27" pathLength={1} />
          </svg>
          <span ref={seconds}>{time}</span>
        </div>
      </header>
      <div className="trouble-choices" data-many={options.length}>
        {options.map((option, i) => {
          const [name, price] = words.choice(option, tool);
          const { chance, possible } = option;
          return (
            <button
              key={option.key}
              type="button"
              className="trouble-choice"
              disabled={!possible}
              onClick={() => choose(i)}
              data-silent
            >
              <span className="title text-lg">{name}</span>
              <span className="trouble-price">{possible ? price : text.empty}</span>
              {possible && <Left option={option} had={had} />}
              {possible && chance !== null && (
                <span className="trouble-odds">
                  <span className="trouble-gauge" aria-hidden="true">
                    <span style={{ width: `${String(chance * 100)}%` }} data-low={chance < 0.5} />
                  </span>
                  {text.chance(who.short, percent(Math.round(chance * 100) / 100))}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** What would be left of the gas, the battery and the aim. The part that goes flashes under the hand. */
function Left({
  option,
  had,
}: {
  option: MeetCall['options'][number];
  had: { readonly gas: number; readonly battery: number; readonly aim: number };
}) {
  return (
    <span className="meet-left">
      {(['gas', 'battery', 'aim'] as const).map((what) => {
        const left = option[what];
        if (left === null) return null;
        const style = { '--full': left, '--had': had[what] } as CSSProperties;
        return (
          <span key={what}>
            {text[what]}
            <i
              style={style}
              data-less={had[what] - left > 0.015 || undefined}
              data-more={left - had[what] > 0.015 || undefined}
              data-low={left < 0.2 || undefined}
            />
          </span>
        );
      })}
    </span>
  );
}

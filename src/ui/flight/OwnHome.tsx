import { type CSSProperties, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  type HomeChoice,
  type HomeEnd,
  type HomePlan,
  type HomeQuestion,
  endHome,
  homeChoices,
} from '../../game/company/rocket/home.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { HomeScene } from '../../render/land/own/home/HomeScene.ts';
import type { HomeBeat } from '../../render/land/own/home/schedule.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { agencyText } from '../../text/agency.ts';
import { homeText as text } from '../../text/home.ts';
import { SideButton } from '../MainButton.tsx';
import { Face } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { createHomeSound } from '../audio/home.ts';
import { climbed } from '../format.ts';
import { DummyFace } from './DummyFace.tsx';
import { speaker } from './film.ts';
import { homeScene } from './nextScene.ts';
import { useEscape } from './useEscape.ts';
import './home.css';

/** Time to decide, s: the first call is made in peace, the second while it falls. */
const TIME = { way: 25, line: 26 } as const;
/** The bars end here: g and W/m² that count as full, and m/s at the water. */
const FULL = { push: 12, heat: 7.5e5, speed: 20 } as const;

/** What this screen needs of a report. */
interface Flown {
  readonly phase?:
    | {
        readonly kind: 'home';
        readonly plan: HomePlan;
        /** What the player has said so far. */
        readonly choice?: HomeChoice;
        readonly end: HomeEnd | null;
      }
    | { readonly kind: 'meet' };
}

/**
 * The way home of the return capsule: its film, the two calls of the player, and the numbers. Every
 * answer goes to `onAnswer` before its result can be seen.
 */
export function OwnHome({
  report,
  stage,
  onAnswer,
  onDone,
  onFail = onDone,
}: {
  report: Flown;
  stage: LandStage;
  onAnswer: (choice: HomeChoice) => void;
  onDone: () => void;
  /** The scene could not be shown. */
  onFail?: () => void;
}) {
  // Its answers come back with the report, and they do not begin the film again.
  const [phase] = useState(report.phase);
  const plan = phase?.kind === 'home' ? phase.plan : null;
  const before = phase?.kind === 'home' ? (phase.choice ?? phase.end?.choice ?? {}) : {};
  const [scene, setScene] = useState<HomeScene | null>(null);
  const [choice, setChoice] = useState<HomeChoice>(before);
  const [question, setQuestion] = useState<HomeQuestion | null>(null);
  const begin = useEffectEvent((film: HomeScene) => {
    if (plan) film.start(plan, before);
  });
  const ask = useEffectEvent((film: HomeScene) => {
    if (!plan) return;
    const next = homeChoices(plan, choice);
    if (next) setQuestion(next);
    else film.choose(choice);
  });
  const end = useEffectEvent(onDone);
  const fail = useEffectEvent(onFail);
  useEffect(() => {
    let gone = false;
    if (!plan) return undefined;
    const sound = createHomeSound();
    let timer = 0;
    stage
      .host(async (gl, screen) => {
        const film = await homeScene(stage);
        await film.rehearse(gl, screen);
        if (gone) return null;
        film.onAsk = () => ask(film);
        film.onEnd = () => {
          sound.quiet(1.2);
          end();
        };
        begin(film);
        return film;
      })
      .then((film) => {
        if (!film || gone) return;
        setScene(film);
        timer = window.setInterval(() => {
          if (film.on) sound.follow(film.now, film.film?.lands ?? Infinity);
        }, 60);
      })
      .catch((error: unknown) => {
        // Nobody has to miss the result because a file did not arrive.
        console.error(error);
        if (!gone) fail();
      });
    return () => {
      gone = true;
      clearInterval(timer);
      sound.quiet(0.4);
    };
  }, [stage, plan]);

  useEscape(() => {
    if (!question) scene?.skip();
  });

  if (!plan || !scene) return null;
  const answer = (more: HomeChoice) => {
    const now = { ...choice, ...more };
    onAnswer(now);
    setChoice(now);
    setQuestion(null);
    scene.choose(now);
  };
  return (
    <>
      <Numbers scene={scene} />
      {question ? (
        <Question
          key={question.ask}
          plan={plan}
          question={question}
          covers={(pixels) => scene.cover(pixels)}
          onAnswer={answer}
        />
      ) : (
        <>
          <Words scene={scene} plan={plan} choice={choice} />
          <div className="home-skip absolute right-4 bottom-4">
            <SideButton onClick={() => scene.skip()}>{text.skip}</SideButton>
          </div>
        </>
      )}
    </>
  );
}

const say = (to: HTMLElement | null, words: string) => {
  if (to && to.textContent !== words) to.textContent = words;
};

/** Height, push and heat, without React for every picture. */
function Numbers({ scene }: { scene: HomeScene }) {
  const bar = useRef<HTMLElement>(null);
  const height = useRef<HTMLElement>(null);
  const push = useRef<HTMLElement>(null);
  const heat = useRef<HTMLElement>(null);
  useEffect(() => {
    let frame = 0;
    const write = () => {
      frame = requestAnimationFrame(write);
      const { altitude, push: g, heat: hot, beat } = scene.now;
      const silent = beat === 'silence' || beat === 'gone';
      if (bar.current) bar.current.dataset['silent'] = String(silent);
      if (silent) return;
      say(height.current, climbed(altitude));
      say(push.current, text.g(g));
      heat.current?.style.setProperty('--hot', String(Math.min(1, hot / FULL.heat)));
    };
    write();
    return () => cancelAnimationFrame(frame);
  }, [scene]);
  return (
    <section ref={bar} className="land-panel flight-bar home-bar">
      <dl>
        <div>
          <dt>{text.height}</dt>
          <dd ref={height} />
        </div>
        <div>
          <dt>{text.push}</dt>
          <dd ref={push} />
        </div>
        <div>
          <dt>{text.heat}</dt>
          <dd>
            <i ref={heat} className="home-heat" />
          </dd>
        </div>
      </dl>
      <p className="home-silent">{text.silent}</p>
    </section>
  );
}

/** One line for each view: what everybody sees, or what the passenger thinks of it. */
function Words({ scene, plan, choice }: { scene: HomeScene; plan: HomePlan; choice: HomeChoice }) {
  const [beat, setBeat] = useState<HomeBeat>('night');
  const [landed, setLanded] = useState(false);
  const [before, setBefore] = useState<readonly string[]>([]);
  const [hole, setHole] = useState(false);
  /** The capsule has broken up, and nobody talks before that. */
  const [late, setLate] = useState(false);
  /** Long enough in this view to have read how many days it took. */
  const [read, setRead] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => {
      const { beat: now, seconds, worn } = scene.now;
      setBeat(now);
      setHole(worn >= 1);
      setLate(scene.now.heat === 0);
      const cheers = scene.film?.beats.find((one) => one.key === 'cheer');
      setRead(seconds > (cheers?.start ?? Infinity) + 2.4);
      setLanded(seconds > (scene.film?.lands ?? Infinity) + 1.2);
    }, 80);
    return () => clearInterval(timer);
  }, [scene]);
  const last = before.at(-1);
  if (last !== beat) setBefore([...before, beat]);
  const again = before.slice(0, -1).includes(beat);
  const end = choice.line ? endHome(plan, choice) : null;
  const { captions, dummy } = text;

  let [line, own]: [string, boolean] = [captions[beat] ?? '', false];
  if (beat === 'gone' && !late) line = '';
  if (beat === 'window') [line, own] = [(hole ? dummy['hole'] : dummy['window']) ?? '', true];
  if (beat === 'blue') [line, own] = [dummy['blue'] ?? '', true];
  if (beat === 'glow' && again) [line, own] = [dummy['again'] ?? '', true];
  if (end) {
    const alone = end.days > 0 || end.story === 'far';
    if (beat === 'under') line = end.land ? '' : alone ? text.alone : text.soon;
    if (beat === 'splash' && landed)
      line = end.story === 'sunk' || end.story === 'hard' ? text.hits[end.story] : '';
    if (beat === 'field' && landed && end.land) line = text.field(end.land);
    if (beat === 'visit') [line, own] = [dummy['field'] ?? '', true];
    if (beat === 'lone') [line, own] = [dummy['far'] ?? '', true];
    if (beat === 'cheer')
      [line, own] =
        end.days > 0 && !read
          ? [text.days(end.days), false]
          : end.story === 'sunk'
            ? [text.sunk, false]
            : [(end.story === 'hole' ? dummy['leak'] : dummy[end.story]) ?? '', true];
  }
  if (!line) return null;
  if (own)
    return (
      <section
        key={line}
        data-inside={beat === 'window'}
        className="heard home-heard land-sheet pops"
        aria-live="polite"
      >
        <span className="heard-face">
          <DummyFace />
        </span>
        <div>
          <p className="text-sm font-semibold text-sky">{text.name}</p>
          <p className="title text-lg">{line}</p>
        </div>
      </section>
    );
  return (
    <output
      key={line}
      className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
    >
      {line}
    </output>
  );
}

/** One question. The film waits, and a ring shows how long. */
function Question({
  plan,
  question,
  covers,
  onAnswer,
}: {
  plan: HomePlan;
  question: HomeQuestion;
  /** Says how much of the picture lies under the card. */
  covers: (pixels: number) => void;
  onAnswer: (choice: HomeChoice) => void;
}) {
  const company = useAgency((s) => s.company);
  const who = company
    ? speaker(company)
    : { portrait: 'toni', name: agencyText.toni, short: agencyText.toni };
  const time: number = TIME[question.ask];
  const ring = useRef<SVGCircleElement>(null);
  const seconds = useRef<HTMLSpanElement>(null);
  const pick = (key: string | null) => {
    play(key === null ? 'close' : 'confirm');
    if (question.ask === 'way')
      onAnswer({ way: question.options.find((one) => one.key === key)?.key ?? 'middle' });
    else onAnswer({ line: question.options.find((one) => one.key === key)?.key ?? 'wait' });
  };
  const send = useEffectEvent(pick);
  useEffect(() => {
    play(question.ask === 'line' ? 'alarm' : 'open');
    let left = time;
    let last = performance.now();
    let whole = time;
    let frame = 0;
    const tick = (now: number) => {
      // Nobody loses time while the page is in the background.
      left -= document.hidden ? 0 : Math.min(0.5, (now - last) / 1000);
      last = now;
      if (ring.current) {
        ring.current.style.strokeDashoffset = String(1 - Math.max(0, left / time));
        ring.current.dataset['late'] = String(left < 3);
      }
      const shown = Math.max(0, Math.ceil(left));
      if (seconds.current) seconds.current.textContent = String(shown);
      if (shown < whole) {
        whole = shown;
        if (shown < 6) play('tick');
      }
      if (left <= 0) return send(null);
      frame = requestAnimationFrame(tick);
      return undefined;
    };
    frame = requestAnimationFrame(tick);
    const press = (event: KeyboardEvent) => {
      const picked = question.options[Number(event.key) - 1];
      if (picked) send(picked.key);
    };
    window.addEventListener('keydown', press);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', press);
    };
  }, [question, time]);

  const card = useRef<HTMLElement>(null);
  const cover = useEffectEvent(covers);
  useEffect(() => {
    if (card.current) cover(innerHeight - card.current.getBoundingClientRect().top);
    return () => cover(0);
  }, []);

  const words = text[question.ask];
  const sign =
    question.ask === 'way'
      ? text.way.signs[plan.sign]
      : `${text.line.signs[plan.looks]} ${text.line.sea[question.sea]}`;
  return (
    <section
      ref={card}
      className="trouble land-sheet home-ask"
      data-ask={question.ask}
      role="alertdialog"
      aria-label={words.says}
    >
      <header className="trouble-head">
        <span className="trouble-face">
          <Face portrait={who.portrait} mood={question.ask === 'line' ? 'worried' : 'calm'} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-sky">{who.name}</p>
          <h1 className="text-2xl">{words.says}</h1>
          <p className="trouble-sign" data-green={question.ask === 'way' && plan.sign === 'green'}>
            {sign}
          </p>
        </div>
        <div className="trouble-clock" role="timer" aria-label={text.timer}>
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="27" />
            <circle ref={ring} cx="32" cy="32" r="27" pathLength={1} />
          </svg>
          <span ref={seconds}>{time}</span>
        </div>
      </header>
      <div className="trouble-choices" data-many={question.options.length}>
        {question.ask === 'way'
          ? question.options.map(({ key, push, heat }) => (
              <button
                key={key}
                type="button"
                className="trouble-choice"
                onClick={() => pick(key)}
                data-silent
              >
                <Path way={key} />
                <span className="title text-lg">{text.way.choices[key][0]}</span>
                <span className="trouble-price">{text.way.choices[key][1]}</span>
                <span className="home-gauges">
                  <Bar name={text.way.push} share={push / FULL.push} says={text.g(push)} />
                  <Bar name={text.way.heat} share={heat / FULL.heat} hot />
                </span>
              </button>
            ))
          : question.options.map(({ key, lands, worst }) => (
              <button
                key={key}
                type="button"
                className="trouble-choice"
                onClick={() => pick(key)}
                data-silent
              >
                <span className="title text-lg">{text.line.choices[key][0]}</span>
                <span className="trouble-price">
                  {key === 'wait' && worst === null ? text.line.caught : text.line.choices[key][1]}
                </span>
                <span className="home-gauges" data-wide="true">
                  <Bar
                    name={text.line.lands}
                    share={lands / FULL.speed}
                    says={text.line.speed(lands)}
                    mark={question.cracks / FULL.speed}
                  />
                  {worst !== null && (
                    <Bar
                      name={text.line.worst}
                      share={worst / FULL.speed}
                      says={text.line.speed(worst)}
                      mark={question.cracks / FULL.speed}
                    />
                  )}
                </span>
              </button>
            ))}
      </div>
      <p className="trouble-idle">
        {question.ask === 'line' && (
          <span className="home-mark">
            <i aria-hidden="true" />
            {text.line.cracks}
          </span>
        )}
        {words.idle}
      </p>
    </section>
  );
}

function Bar({
  name,
  share,
  says,
  mark,
  hot = false,
}: {
  name: string;
  share: number;
  says?: string;
  mark?: number;
  hot?: boolean;
}) {
  const style = { '--share': Math.min(1, share), '--mark': mark ?? 0 } as CSSProperties;
  return (
    <>
      <span>{name}</span>
      <i
        style={style}
        data-hot={hot}
        data-marked={mark !== undefined}
        data-over={mark !== undefined && share > mark}
        aria-hidden="true"
      />
      <b>{says ?? ''}</b>
    </>
  );
}

/** The bend of the Earth, its air, and the way down through it. */
function Path({ way }: { way: 'steep' | 'middle' | 'flat' }) {
  const line = {
    steep: 'M8 13C60 9 104 14 128 45',
    middle: 'M8 13C80 7 136 15 166 41',
    flat: 'M8 13C100 5 180 14 214 41',
  }[way];
  const end = { steep: [128, 45], middle: [166, 41.5], flat: [214, 41] }[way];
  return (
    <svg className="home-path" viewBox="0 0 240 58" aria-hidden="true">
      <path className="home-air" d="M0 44Q120 16 240 36V58H0Z" />
      <path className="home-earth" d="M0 58V55Q120 32 240 48V58Z" />
      <path className="home-line" d={line} />
      <circle cx={end[0]} cy={end[1]} r="4" />
    </svg>
  );
}

import { type CSSProperties, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  COMING_BACK,
  type ComebackChoice,
  type ComebackEnd,
  type ComebackPlan,
  type ComebackQuestion,
  comebackChoices,
} from '../../game/company/rocket/comeback.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { ComebackScene } from '../../render/land/own/comeback/ComebackScene.ts';
import type { ComebackBeat } from '../../render/land/own/comeback/schedule.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { agencyText } from '../../text/agency.ts';
import { comebackText as text } from '../../text/comeback.ts';
import { SideButton } from '../MainButton.tsx';
import { Face } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { createComebackSound } from '../audio/comeback.ts';
import { climbed, kmPerHour, price } from '../format.ts';
import { speaker } from './film.ts';
import './home.css';
import './comeback.css';

/** Time to decide, s: the first call is made in peace, the second while it falls. */
const TIME = { place: 25, end: 14 } as const;

/** What this screen needs of a report. */
interface Flown {
  readonly phase?:
    | {
        readonly kind: 'comeback';
        readonly plan: ComebackPlan;
        readonly end: ComebackEnd | null;
        /** The rocket whose first stage it is, for its looks. */
        readonly rocket?: RocketPlan;
      }
    | { readonly kind: 'home' | 'meet' };
}

/** The scene is made once and used again for the next stage. */
let made: Promise<ComebackScene> | null = null;
function loadScene(stage: LandStage, plan: ComebackPlan, rocket: RocketPlan) {
  made ??= Promise.all([
    import('../../render/land/own/comeback/ComebackScene.ts'),
    document.fonts.load("800 76px 'Archivo'"),
  ])
    .then(([{ ComebackScene: Scene }]) =>
      stage.furnish((gl, screen) =>
        Scene.load(
          gl,
          screen,
          stage.world,
          stage.launch,
          liveryOf(useAgency.getState().company ?? { name: '' }),
          text.ship,
          { plan, rocket },
        ),
      ),
    )
    .catch((error: unknown) => {
      made = null;
      throw error;
    });
  return made;
}

/**
 * The way back of the first stage: its film, the calls of the player, and the numbers. Every answer
 * goes to `onAnswer` before its result can be seen.
 */
export function OwnComeback({
  report,
  stage,
  onAnswer,
  onDone,
}: {
  report: Flown;
  stage: LandStage;
  onAnswer: (choice: ComebackChoice) => void;
  onDone: () => void;
}) {
  const { phase } = report;
  const back = phase?.kind === 'comeback' ? phase : null;
  const plan = back?.plan ?? null;
  const rocket = back?.rocket ?? COMING_BACK;
  const before = back?.end?.choice ?? {};
  const [scene, setScene] = useState<ComebackScene | null>(null);
  const [choice, setChoice] = useState<ComebackChoice>(before);
  const [question, setQuestion] = useState<ComebackQuestion | null>(null);
  const load = useEffectEvent((made_: ComebackPlan) => loadScene(stage, made_, rocket));
  const begin = useEffectEvent((film: ComebackScene) => {
    if (plan) film.start(plan, before, rocket);
  });
  const ask = useEffectEvent((film: ComebackScene) => {
    if (!plan) return;
    const next = comebackChoices(plan, choice);
    if (next) setQuestion(next);
    else film.choose(choice);
  });
  const end = useEffectEvent(onDone);
  useEffect(() => {
    let gone = false;
    if (!plan) return undefined;
    const sound = createComebackSound();
    let timer = 0;
    load(plan)
      .then((film) => {
        if (gone) return;
        film.onAsk = () => ask(film);
        film.onEnd = () => {
          sound.quiet(1.2);
          end();
        };
        begin(film);
        stage.host(film, () => setScene(film));
        timer = window.setInterval(() => {
          if (!film.on) return;
          const story = film.film?.end?.story;
          sound.follow(film.now, story === 'aside' || story === 'missed');
        }, 60);
      })
      .catch((error: unknown) => {
        // Nobody has to miss the result because a file did not arrive.
        console.error(error);
        if (!gone) end();
      });
    return () => {
      gone = true;
      clearInterval(timer);
      sound.quiet(0.4);
    };
    // The film belongs to one report. Its answers do not begin it again.
  }, [stage, plan]);

  if (!plan || !scene) return null;
  const answer = (more: ComebackChoice) => {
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
        <Question key={question.ask} question={question} onAnswer={answer} />
      ) : (
        <>
          <Words scene={scene} />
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

/** Height, speed and what is left in the tanks, without React for every picture. */
function Numbers({ scene }: { scene: ComebackScene }) {
  const bar = useRef<HTMLElement>(null);
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const left = useRef<HTMLElement>(null);
  useEffect(() => {
    let frame = 0;
    const write = () => {
      frame = requestAnimationFrame(write);
      const { altitude, speed: v, left: share, beat, over } = scene.now;
      const quiet = over > 1.5 || beat === 'gone';
      if (bar.current) bar.current.dataset['silent'] = String(quiet);
      if (quiet) return;
      say(height.current, climbed(altitude));
      say(speed.current, kmPerHour(v / 1000));
      left.current?.style.setProperty('--left', String(share));
      if (left.current) left.current.dataset['low'] = String(share < 0.08);
    };
    write();
    return () => cancelAnimationFrame(frame);
  }, [scene]);
  return (
    <section ref={bar} className="land-panel flight-bar home-bar comeback-bar">
      <dl>
        <div>
          <dt>{text.height}</dt>
          <dd ref={height} />
        </div>
        <div>
          <dt>{text.speed}</dt>
          <dd ref={speed} />
        </div>
        <div>
          <dt>{text.left}</dt>
          <dd>
            <i ref={left} className="comeback-tank" />
          </dd>
        </div>
      </dl>
    </section>
  );
}

/** One line for each view, and at the end what came of it and why. */
function Words({ scene }: { scene: ComebackScene }) {
  const [beat, setBeat] = useState<ComebackBeat>('parted');
  const [told, setTold] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => {
      const { beat: now, over, bang } = scene.now;
      setBeat(now);
      // The picture speaks first.
      const falls = scene.film?.end?.story === 'tipped' || scene.film?.end?.story === 'leg';
      setTold(falls ? bang > 0.4 || over > 4 : over > 1.6);
    }, 80);
    return () => clearInterval(timer);
  }, [scene]);
  const end = scene.film?.end;
  let title = text.captions[beat] ?? '';
  let why = '';
  if (end) {
    if (beat === 'land') title = told ? text.story[end.story][0] : '';
    if (beat === 'joy') title = text.story[end.story][1];
    if (beat === 'again') [title, why] = [end.cause ? text.causes[end.cause] : '', text.again];
    if (beat === 'after') title = text.story[end.story][1];
    if (beat === 'after' && end.cause) why = text.lessons[end.cause];
    if (beat === 'gone') title = told ? text.captions['gone']! : '';
  }
  if (!title) return null;
  return (
    <output
      key={title}
      className="own-caption land-caption comeback-why absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
    >
      {beat === 'again' && <b>{why}</b>}
      <span>{title}</span>
      {beat === 'after' && why && <b>{why}</b>}
    </output>
  );
}

/** One question. The film waits, and a ring shows how long. */
function Question({
  question,
  onAnswer,
}: {
  question: ComebackQuestion;
  onAnswer: (choice: ComebackChoice) => void;
}) {
  const company = useAgency((s) => s.company);
  const who = company
    ? speaker(company)
    : { portrait: 'toni', name: agencyText.toni, short: agencyText.toni };
  const time: number = TIME[question.ask];
  const ring = useRef<SVGCircleElement>(null);
  const seconds = useRef<HTMLSpanElement>(null);
  const keys =
    question.ask === 'place'
      ? question.options.map(({ key }) => key)
      : (['land', 'aside'] as const);
  const pick = (index: number | null) => {
    play(index === null ? 'close' : 'confirm');
    if (question.ask === 'place') {
      const key = question.options[index ?? 0]?.key;
      onAnswer(key ? { place: key } : {});
    } else onAnswer({ end: index === 1 ? 'aside' : 'land' });
  };
  const send = useEffectEvent(pick);
  const many = keys.length;
  useEffect(() => {
    play(question.ask === 'end' ? 'alarm' : 'open');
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
      const at = Number(event.key) - 1;
      if (at >= 0 && at < many) send(at);
    };
    window.addEventListener('keydown', press);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', press);
    };
  }, [question, time, many]);

  const words = text[question.ask];
  const calm = question.ask === 'end' && question.sign === 'green';
  const sign =
    question.ask === 'place'
      ? text.place.sign
      : `${text.end.signs[question.sign]}${question.place === 'ship' ? ` ${text.end.sea[question.sea]}` : ''}`;
  return (
    <section
      className="trouble land-sheet home-ask"
      data-ask={question.ask}
      role="alertdialog"
      aria-label={words.says}
    >
      <header className="trouble-head">
        <span className="trouble-face">
          <Face
            portrait={who.portrait}
            mood={question.ask === 'end' && !calm ? 'worried' : 'calm'}
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-sky">{who.name}</p>
          <h1 className="text-2xl">{words.says}</h1>
          <p className="trouble-sign" data-green={calm || question.ask === 'place'}>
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
      <div className="trouble-choices" data-many={many}>
        {question.ask === 'place'
          ? question.options.map(({ key, spare, wind, stands }, i) => (
              <button
                key={key}
                type="button"
                className="trouble-choice"
                onClick={() => pick(i)}
                data-silent
              >
                <span className="title text-lg">{text.place.choices[key][0]}</span>
                <span className="trouble-price">{text.place.choices[key][1]}</span>
                <span className="home-gauges" data-wide="true">
                  <Bar
                    name={text.place.spare}
                    share={Math.max(0, spare)}
                    says={text.share(Math.max(0, spare))}
                  />
                  <Wind wind={wind} stands={stands} />
                </span>
              </button>
            ))
          : (['land', 'aside'] as const).map((key, i) => (
              <button
                key={key}
                type="button"
                className="trouble-choice"
                onClick={() => pick(i)}
                data-silent
              >
                <span className="title text-lg">{text.end.choices[key].title}</span>
                <span className="trouble-price">
                  {key === 'land'
                    ? text.end.choices.land.text(
                        price(question.repair),
                        question.days,
                        question.place,
                      )
                    : text.end.choices.aside.text(price(question.worth))}
                </span>
                {key === 'land' && (
                  <span className="home-gauges" data-wide="true">
                    <Wind wind={question.wind} stands={question.stands} />
                  </span>
                )}
              </button>
            ))}
      </div>
      <p className="trouble-idle">
        <span className="home-mark">
          <i aria-hidden="true" />
          {text.end.stands}
        </span>
        {words.idle}
      </p>
    </section>
  );
}

/** The wind at the place, and the mark at which the stage would no longer stand. */
function Wind({ wind, stands }: { wind: number; stands: number }) {
  const full = Math.max(18, stands * 1.35, wind * 1.1);
  return (
    <Bar
      name={text.end.wind}
      share={wind / full}
      says={kmPerHour(wind / 1000)}
      mark={stands / full}
    />
  );
}

function Bar({
  name,
  share,
  says,
  mark,
}: {
  name: string;
  share: number;
  says: string;
  mark?: number;
}) {
  const style = { '--share': Math.min(1, share), '--mark': mark ?? 0 } as CSSProperties;
  return (
    <>
      <span>{name}</span>
      <i
        style={style}
        data-marked={mark !== undefined}
        data-over={mark !== undefined && share > mark}
        aria-hidden="true"
      />
      <b>{says}</b>
    </>
  );
}

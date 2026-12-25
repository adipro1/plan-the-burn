import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { type CapsuleDesign, escapeFlight } from '../../game/company/rocket/capsule.ts';
import {
  type CrewChoice,
  type CrewPhase,
  type CrewPlan,
  type CrewQuestion,
  callsOf,
  crewChoices,
  endCrew,
} from '../../game/company/rocket/crewFlight.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { CrewScene } from '../../render/land/own/crew/CrewScene.ts';
import type { CrewBeat } from '../../render/land/own/crew/schedule.ts';
import { ownNow, useLand } from '../../state/landStore.ts';
import { astronautText, astronauts, firstName } from '../../text/astronauts.ts';
import { crewText as text, flyers } from '../../text/crewFlight.ts';
import { homeText } from '../../text/home.ts';
import type { Mood } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { Portrait } from '../astronauts/looks.tsx';
import { createCrewSound } from '../audio/crew.ts';
import { climbed } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { DummyFace } from './DummyFace.tsx';
import { crewScene } from './crewScene.ts';
import { useEscape } from './useEscape.ts';
import './home.css';
import './crewFlight.css';

/** Time to decide, s. */
const TIME = { above: 24, down: 18 } as const;

/** Shows the film of this capsule and this crew. Gives nothing back until it runs. */
function useFilm(
  stage: LandStage,
  design: CapsuleDesign | null,
  crew: readonly string[],
  begin: (film: CrewScene) => void,
  onAsk: (film: CrewScene) => void,
  onEnd: () => void,
  onFail: () => void,
): CrewScene | null {
  const [scene, setScene] = useState<CrewScene | null>(null);
  const start = useEffectEvent(begin);
  const ask = useEffectEvent(onAsk);
  const end = useEffectEvent(onEnd);
  const fail = useEffectEvent(onFail);
  const [cast] = useState({ design, crew });
  useEffect(() => {
    let gone = false;
    const { design: capsule, crew: people } = cast;
    if (!capsule) return undefined;
    const sound = createCrewSound();
    let timer = 0;
    stage
      .host(async (gl, screen) => {
        const film = await crewScene(stage, capsule, people);
        if (gone) return null;
        start(film);
        await film.rehearse(gl, screen);
        if (gone) return null;
        film.onAsk = () => ask(film);
        film.onEnd = () => {
          sound.quiet(1.2);
          end();
        };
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
  }, [stage, cast]);
  return scene;
}

/** The view that the film shows now, without React for every picture. */
function useBeat(scene: CrewScene | null): { beat: CrewBeat | null; share: number } {
  const [now, setNow] = useState<{ beat: CrewBeat | null; share: number }>({
    beat: null,
    share: 0,
  });
  useEffect(() => {
    if (!scene) return undefined;
    const timer = setInterval(() => {
      const { beat, share } = scene.now;
      // Tenths are enough to know when somebody begins to talk.
      const tenth = Math.floor(share * 10) / 10;
      setNow((old) => (old.beat === beat && old.share === tenth ? old : { beat, share: tenth }));
    }, 80);
    return () => clearInterval(timer);
  }, [scene]);
  return now;
}

const Skip = ({ scene }: { scene: CrewScene }) => (
  <div className="home-skip absolute right-4 bottom-4">
    <SideButton onClick={() => scene.skip()}>{text.skip}</SideButton>
  </div>
);

/** Somebody says something, with their face beside it. Nobody means the dummy. */
function Said({
  person,
  line,
  mood = 'calm',
  aside = false,
}: {
  person: string | undefined;
  line: string;
  mood?: Mood;
  aside?: boolean;
}) {
  return (
    <section
      key={line}
      data-inside={aside}
      className="heard home-heard land-sheet pops"
      aria-live="polite"
    >
      <span className="heard-face">
        {person === undefined ? <DummyFace /> : <Portrait person={person} mood={mood} suited />}
      </span>
      <div>
        <p className="text-sm font-semibold text-sky">
          {person === undefined ? homeText.name : firstName(person)}
        </p>
        <p className="title text-lg">{line}</p>
      </div>
    </section>
  );
}
const Caption = ({ children }: { children: ReactNode }) => (
  <output className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl">
    {children}
  </output>
);

/** The morning of the launch: to the rocket, one wave, and up to the hatch. */
export function OwnMorning({
  stage,
  design,
  crew,
  onDone,
  onFail = onDone,
}: {
  stage: LandStage;
  design: CapsuleDesign;
  crew: readonly string[];
  onDone: () => void;
  onFail?: () => void;
}) {
  const scene = useFilm(
    stage,
    design,
    crew,
    (film) => film.startMorning(),
    () => undefined,
    onDone,
    onFail,
  );
  const { beat, share } = useBeat(scene);
  useEscape(() => scene?.skip());
  if (!scene || !beat) return null;
  const [first] = crew;
  const line = text.captions[beat] ?? '';
  const talks = first === undefined ? beat === 'hatch' : beat === 'wave' && share >= 0.2;
  return (
    <>
      {talks ? (
        <Said
          person={first}
          line={first === undefined ? text.norman.goes : (flyers[first]?.goes ?? '')}
          mood="happy"
        />
      ) : (
        line && <Caption key={line}>{line}</Caption>
      )}
      <Skip scene={scene} />
    </>
  );
}

/** The escape rocket goes off on the pad, with nobody in it. */
export function OwnEscapeTest({
  stage,
  design,
  late,
  onDone,
}: {
  stage: LandStage;
  design: CapsuleDesign;
  late: boolean;
  onDone: () => void;
}) {
  const [over, setOver] = useState(false);
  const scene = useFilm(
    stage,
    design,
    [],
    (film) => film.startTest(escapeFlight({ design, late })),
    () => undefined,
    () => setOver(true),
    () => setOver(true),
  );
  const { beat } = useBeat(scene);
  useEscape(() => scene?.skip());
  if (over) {
    const [title, about] = text.capsule.tried[late ? 'late' : 'fine'];
    return (
      <section className="land-sheet crew-tried pops">
        <h1 className="text-2xl">{title}</h1>
        <p>{about}</p>
        <MainButton onClick={onDone}>{text.done}</MainButton>
      </section>
    );
  }
  if (!scene || !beat) return null;
  const line = beat === 'pulled' ? text.captions['pull'] : text.captions[beat];
  return (
    <>
      {line && <Caption key={line}>{line}</Caption>}
      <Skip scene={scene} />
    </>
  );
}

const MOODS: Readonly<Record<string, Mood>> = {
  quiet: 'happy',
  earth: 'happy',
  window: 'worried',
  boat: 'happy',
  parade: 'happy',
};

/** What this screen needs of a report. */
interface Flown {
  readonly phase?: CrewPhase | { readonly kind: string };
}
const phaseOf = ({ phase }: Flown): CrewPhase | null =>
  phase?.kind === 'crew' ? (phase as CrewPhase) : null;

/**
 * Days in orbit and the way home with people on board, or with the dummy: the film, the two calls and
 * the words. Every answer goes to `onAnswer` before its result can be seen.
 */
export function OwnCrew({
  report,
  stage,
  onAnswer,
  onDone,
  onFail = onDone,
}: {
  report: Flown;
  stage: LandStage;
  onAnswer: (choice: CrewChoice) => void;
  onDone: () => void;
  /** The scene could not be shown. */
  onFail?: () => void;
}) {
  // Its answers come back with the report, and they do not begin the film again.
  const [phase] = useState(() => phaseOf(report));
  const plan = phase?.plan ?? null;
  const [choices, setChoices] = useState<readonly CrewChoice[]>(phase?.choices ?? []);
  const [question, setQuestion] = useState<CrewQuestion | null>(null);
  const scene = useFilm(
    stage,
    plan?.design ?? null,
    plan?.crew.map(({ person }) => person) ?? [],
    (film) => plan && film.start(plan, choices),
    (film) => {
      const next = plan && crewChoices(plan, choices);
      if (next) setQuestion(next);
      else film.choose(choices);
    },
    onDone,
    onFail,
  );
  useEscape(() => {
    if (!question) scene?.skip();
  });
  if (!plan || !scene) return null;
  const answer = (choice: CrewChoice) => {
    const now = [...choices, choice];
    onAnswer(choice);
    setChoices(now);
    setQuestion(null);
    scene.choose(now);
  };
  return (
    <>
      <Numbers scene={scene} />
      {question ? (
        <Question
          key={question.ask}
          question={question}
          covers={(pixels) => scene.cover(pixels)}
          onAnswer={answer}
        />
      ) : (
        <>
          <Words scene={scene} plan={plan} choices={choices} />
          <Skip scene={scene} />
        </>
      )}
    </>
  );
}

const say = (to: HTMLElement | null, words: string) => {
  if (to && to.textContent !== words) to.textContent = words;
};
/** W/m² that count as full. */
const HOT = 7.5e5;
/** Views in which numbers would only be in the way. */
const BARE: ReadonlySet<string> = new Set(['earth', 'hush', 'boat', 'parade', 'shore']);

/** Height, push and heat, without React for every picture. */
function Numbers({ scene }: { scene: CrewScene }) {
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
      if (bar.current) {
        bar.current.dataset['silent'] = String(silent);
        bar.current.dataset['bare'] = String(BARE.has(beat));
      }
      if (silent) return;
      say(height.current, climbed(altitude));
      say(push.current, homeText.g(g));
      heat.current?.style.setProperty('--hot', String(Math.min(1, hot / HOT)));
    };
    write();
    return () => cancelAnimationFrame(frame);
  }, [scene]);
  return (
    <section ref={bar} className="land-panel flight-bar home-bar crew-bar">
      <dl>
        <div>
          <dt>{homeText.height}</dt>
          <dd ref={height} />
        </div>
        <div>
          <dt>{homeText.push}</dt>
          <dd ref={push} />
        </div>
        <div>
          <dt>{homeText.heat}</dt>
          <dd>
            <i ref={heat} className="home-heat" />
          </dd>
        </div>
      </dl>
      <p className="home-silent">{homeText.silent}</p>
    </section>
  );
}

/** The film goes on from another second. */
function cutTo(scene: CrewScene, seconds: number): void {
  scene.show(seconds);
  scene.frozen = false;
}
/** What is seen of a capsule whose rocket is gone. */
const AWAY: ReadonlySet<string> = new Set(['far', 'high', 'pulled', 'turned']);

/** One line for each view. What somebody says comes with their face. */
function Words({
  scene,
  plan,
  choices,
}: {
  scene: CrewScene;
  plan: CrewPlan;
  choices: readonly CrewChoice[];
}) {
  const { beat, share } = useBeat(scene);
  // Nobody looks at the smoke for long: the film goes on with those who wait by the sea.
  const [gone] = useState(
    () => plan.lift.how !== 'orbit' && plan.crew.length > 0 && endCrew(plan).outcome === 'lost',
  );
  const leaves = gone && beat !== null && share >= 0.4 && AWAY.has(beat);
  useEffect(() => {
    const crowd = scene.film?.beats.find(({ key }) => key === 'hush');
    if (!leaves || !crowd || scene.now.beat === 'hush') return;
    cutTo(scene, crowd.start);
  }, [leaves, scene]);
  if (!beat || (gone && AWAY.has(beat))) return null;
  const { captions, norman } = text;
  const people = plan.crew.map(({ person }) => person);
  const [first] = people;
  // With several on board each of them gets a word.
  const second = people[1] ?? first;
  const third = people[2] ?? first;
  const mood = MOODS[beat] ?? 'calm';
  const { above } = callsOf(plan, choices);
  if (beat === 'quiet' && share >= 0.2)
    return (
      <Said
        person={first}
        line={first === undefined ? norman.space : (astronauts[first]?.space ?? '')}
        mood={mood}
        aside
      />
    );
  if (beat === 'earth' && share >= 0.3)
    return (
      <Said
        person={second}
        line={second === undefined ? norman.earth : (flyers[second]?.earth ?? '')}
        mood={mood}
      />
    );
  if (beat === 'window')
    return (
      <Said
        person={third}
        line={third === undefined ? norman.back : (flyers[third]?.back ?? '')}
        mood={mood}
        aside
      />
    );
  if (beat === 'boat') {
    const end = endCrew(plan, choices);
    // Whoever is hurt does not have to say anything.
    const well = end.people.find(({ fate }) => fate === 'proud' || fate === 'fine')?.person;
    if (people.length === 0 && end.outcome !== 'lost')
      return <Said person={undefined} line={norman.home} />;
    if (well && share >= 0.2)
      return <Said person={well} line={astronauts[well]?.home ?? ''} mood="happy" />;
    return null;
  }
  let line = captions[beat] ?? '';
  if (beat === 'pulled' && people.length === 0) line = captions['pull'] ?? '';
  if (beat === 'far') line = captions['high'] ?? '';
  if (beat === 'days') line = text.day(2 + Math.floor(share * (plan.days - 1)));
  if (beat === 'trouble')
    line = plan.trouble in text.went ? astronautText.troubles[plan.trouble] : '';
  if (beat === 'after' && above && plan.trouble in text.went)
    line =
      text.went[plan.trouble as keyof typeof text.went][{ well: 0, half: 1, badly: 2 }[above]] ??
      '';
  if (beat === 'waits') line = text.waits;
  if (beat === 'shore') line = share >= 0.3 ? text.quiet : '';
  if (beat === 'parade')
    line =
      first === undefined
        ? text.dummyParade
        : people.length > 1
          ? text.paradeAll
          : text.parade(firstName(first));
  return line ? <Caption key={line}>{line}</Caption> : null;
}

/** One question. The film waits, and a ring shows how long. */
function Question({
  question,
  covers,
  onAnswer,
}: {
  question: CrewQuestion;
  /** Says how much of the picture lies under the card. */
  covers: (pixels: number) => void;
  onAnswer: (choice: CrewChoice) => void;
}) {
  const { ask, options, situation, stress, crew } = question;
  const time: number = TIME[ask];
  const ring = useRef<SVGCircleElement>(null);
  const seconds = useRef<HTMLSpanElement>(null);
  const pick = (key: CrewChoice | null) => {
    play(key === null ? 'close' : 'confirm');
    onAnswer(key ?? crew);
  };
  const send = useEffectEvent(pick);
  useEffect(() => {
    play(ask === 'above' ? 'alarm' : 'open');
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
      const picked = options[Number(event.key) - 1];
      if (picked) send(picked.key);
    };
    window.addEventListener('keydown', press);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', press);
    };
  }, [ask, options, time]);

  const card = useRef<HTMLElement>(null);
  const cover = useEffectEvent(covers);
  useEffect(() => {
    if (card.current) cover(innerHeight - card.current.getBoundingClientRect().top);
    return () => cover(0);
  }, []);

  const words = text[ask];
  const people = new Set(options.map(({ person }) => person));
  const quick = crew.split(':')[0] ?? '';
  const alone = people.size === 1;
  return (
    <section
      ref={card}
      className="trouble land-sheet home-ask"
      data-ask={ask}
      role="alertdialog"
      aria-label={words.says}
    >
      <header className="trouble-head">
        <span className="trouble-face">
          <Portrait person={quick} mood={stress > 0.5 ? 'worried' : 'calm'} suited />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-sky">{firstName(quick)}</p>
          <h1 className="text-2xl">{alone ? words.one(firstName(quick)) : words.says}</h1>
          <p className="trouble-sign">
            {ask === 'down' ? text.down.sign : astronautText.troubles[situation]}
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
      <div className="trouble-choices" data-many={options.length}>
        {options.map(({ key, person, call, exact, price }) => (
          <button
            key={key}
            type="button"
            className="trouble-choice"
            onClick={() => pick(key)}
            data-silent
          >
            {!alone && (
              <span className="crew-idea">
                <span className="crew-small">
                  <Portrait person={person} suited />
                </span>
                {firstName(person)}
              </span>
            )}
            <span className="title text-lg">
              {ask === 'down'
                ? text.down.calls[call]
                : (astronautText.calls[situation] as Partial<Record<string, string>>)[call]}
            </span>
            <span className="trouble-odds">
              <span className="trouble-gauge">
                <span data-low={exact < 0.5} style={{ width: `${String(exact * 100)}%` }} />
              </span>
              {text.odds(Math.round(exact * 10))}
            </span>
            {ask === 'above' && (
              <small className="crew-price" data-price={price}>
                {text.above.price[price]}
              </small>
            )}
          </button>
        ))}
      </div>
      <p className="trouble-idle">{text.above.idle(firstName(quick))}</p>
    </section>
  );
}

/** Until this second of the flight the first word stands under the picture. Then the engines are too loud. */
const FIRST_WORD = 24;
const CABIN_MOODS = { waits: 'calm', talks: 'happy', climbs: 'worried', floats: 'happy' } as const;
/** The shell of the helmet with its open visor, around whoever sits there. */
export const Helmet = () => (
  <svg viewBox="0 0 172 128" className="crew-helmet" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M86-6c44 0 66 28 66 66 0 34-14 58-30 74H50c-16-16-30-40-30-74C20 22 42-6 86-6zm0 14c-33 0-52 20-52 48 0 33 22 56 52 56s52-23 52-56c0-28-19-48-52-48z"
      fill="#eef1f4"
    />
    <path
      fillRule="evenodd"
      d="M86-6c44 0 66 28 66 66 0 34-14 58-30 74h-20c18-14 36-38 36-76 0-28-19-48-52-50z"
      fill="#c3ccd6"
    />
    <path
      d="M86 8c33 0 52 20 52 48 0 33-22 56-52 56S34 89 34 56C34 28 53 8 86 8z"
      fill="none"
      stroke="#5a6475"
      strokeWidth="3"
    />
    <path
      d="M48 40c4-12 13-19 24-21"
      fill="none"
      stroke="#fff"
      strokeWidth="4"
      strokeLinecap="round"
      opacity=".55"
    />
  </svg>
);

/**
 * The small picture from the cabin while the rocket climbs: the face in the helmet, shaken as hard as
 * the flight is, and the voice. It reads the film of the climb directly.
 */
export function CabinPicture({ crew }: { crew: readonly string[] }) {
  const frame = useRef<HTMLElement>(null);
  const [state, setState] = useState<'waits' | 'talks' | 'climbs' | 'floats' | 'lost'>('waits');
  const dark = useLand((s) => s.dark);
  const [who, setWho] = useState(0);
  useEffect(() => {
    let id = 0;
    const move = () => {
      id = requestAnimationFrame(move);
      const { t, power, lossAt, cutoff, altitude } = ownNow;
      const lost = t >= lossAt;
      setState(
        lost
          ? 'lost'
          : t > cutoff
            ? 'floats'
            : t > FIRST_WORD
              ? 'climbs'
              : t > 1
                ? 'talks'
                : 'waits',
      );
      const shake = lost || !frame.current ? 0 : power * (altitude < 40 ? 1 : 0.45);
      const time = performance.now() / 1000;
      frame.current?.style.setProperty(
        '--dx',
        `${(shake * 2.2 * Math.sin(time * 47)).toFixed(2)}px`,
      );
      frame.current?.style.setProperty(
        '--dy',
        `${(shake * 2.6 * Math.sin(time * 61)).toFixed(2)}px`,
      );
      if (crew.length > 1) setWho(Math.floor(Math.max(0, t) / 9) % crew.length);
    };
    id = requestAnimationFrame(move);
    return () => cancelAnimationFrame(id);
  }, [crew.length]);
  const person = crew[who];
  // What they say up there comes in the next picture.
  const line = person !== undefined && state === 'talks' ? (astronauts[person]?.launch ?? '') : '';
  if (dark) return null;
  return (
    <figure ref={frame} className="crew-cabin land-panel" data-state={state}>
      <div className="crew-cabin-picture">
        {state === 'lost' ? (
          <p>{text.noSignal}</p>
        ) : person === undefined ? (
          <DummyFace />
        ) : (
          <Portrait person={person} mood={CABIN_MOODS[state]} suited />
        )}
        {state !== 'lost' && <Helmet />}
        {state !== 'lost' && <b>{text.live}</b>}
      </div>
      <figcaption>
        <strong>{person === undefined ? homeText.name : firstName(person)}</strong>
        {line && <span>{line}</span>}
      </figcaption>
    </figure>
  );
}

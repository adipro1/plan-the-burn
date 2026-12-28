import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  LONGEST_WORDS,
  type MoonwalkChoice,
  type MoonwalkOption,
  type MoonwalkPhase,
  type MoonwalkPlan,
  type MoonwalkQuestion,
  type MoonwalkState,
  cleanWords,
  endMoonwalk,
  flyMoonwalk,
  moonwalkChoices,
} from '../../game/company/rocket/moonwalk.ts';
import { bondOf } from '../../game/company/astronauts/crew.ts';
import type { MoonSite } from '../../game/company/rocket/moon.ts';
import { LONGS } from '../../data/company/moonwalk.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { CrewScene } from '../../render/land/own/crew/CrewScene.ts';
import type { MoonScene } from '../../render/moon/MoonScene.ts';
import { prepareSites } from '../../render/moon/sitePhoto.ts';
import { shoreFilm, walkFilm } from '../../render/moon/walk/film.ts';
import { firstName } from '../../text/astronauts.ts';
import { moonCaption } from '../../text/moon.ts';
import {
  moonwalkCall,
  moonwalkText as text,
  moonwalkers,
  proposalsFor,
  wordsOf,
} from '../../text/moonwalk.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Face, type Mood } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { Portrait } from '../astronauts/looks.tsx';
import { createCrewSound } from '../audio/crew.ts';
import { duck, shot } from '../audio/engine.ts';
import { Left, Numbers, SitePhoto } from './OwnMoon.tsx';
import { crewScene } from './crewScene.ts';
import { takeMoonwalk } from './moonwalkPhoto.ts';
import { letGoOfMoonwalk, moonwalkScene } from './moonwalkScene.ts';
import { tensOf } from '../format.ts';
import { useEscape } from './useEscape.ts';
import './meet.css';
import './moon.css';
import './home.css';
import './crewFlight.css';
import './moonwalk.css';

interface Now {
  readonly beat: string;
  /** Tenths of the view. */
  readonly share: number;
}
const START: Now = { beat: '', share: 0 };

/** What the film shows now, without React for every picture. */
function useNow(read: (() => { beat: string; share: number }) | null): Now {
  const [now, setNow] = useState(START);
  const get = useEffectEvent(() => read?.() ?? START);
  useEffect(() => {
    const timer = setInterval(() => {
      const { beat, share } = get();
      const tenth = Math.floor(share * 20) / 20;
      setNow((old) => (old.beat === beat && old.share === tenth ? old : { beat, share: tenth }));
    }, 60);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/**
 * The landing with people: the way there, the two on the ground, and home. Every answer goes to
 * `onAnswer` before anybody sees what comes of it. A flight that was left goes on after the last one.
 */
export default function OwnMoonwalk({
  report,
  stage,
  onAnswer,
  onDone,
  onFail = onDone,
}: {
  report: { readonly phase?: MoonwalkPhase | { readonly kind: string } | null };
  stage: LandStage;
  onAnswer: (choice: MoonwalkChoice) => void;
  onDone: () => void;
  /** The scene could not be shown. */
  onFail?: () => void;
}) {
  // The answers come back with the report, and they do not begin the film again.
  const [phase] = useState(() =>
    report.phase?.kind === 'moonwalk' ? (report.phase as MoonwalkPhase) : null,
  );
  const [choices, setChoices] = useState<readonly MoonwalkChoice[]>(phase?.choices ?? []);
  const [home, setHome] = useState(() => phase !== null && isDecided(phase.plan, phase.choices));
  if (!phase) return null;
  const { plan } = phase;
  return home ? (
    <Shore plan={plan} choices={choices} stage={stage} onDone={onDone} onFail={onFail} />
  ) : (
    <There
      plan={plan}
      choices={choices}
      stage={stage}
      onAnswer={(choice) => {
        onAnswer(choice);
        setChoices([...choices, choice]);
      }}
      onDone={() => setHome(true)}
      onFail={onFail}
    />
  );
}
const isDecided = (plan: MoonwalkPlan, choices: readonly MoonwalkChoice[]) =>
  moonwalkChoices(plan, choices) === null;

const Opening = () => (
  <div className="meet-opening">
    <output className="title">{text.opening}</output>
  </div>
);

/** From the meeting over the Earth to the last look back. */
function There({
  plan,
  choices,
  stage,
  onAnswer,
  onDone,
  onFail,
}: {
  plan: MoonwalkPlan;
  choices: readonly MoonwalkChoice[];
  stage: LandStage;
  onAnswer: (choice: MoonwalkChoice) => void;
  onDone: () => void;
  onFail: () => void;
}) {
  const [scene, setScene] = useState<MoonScene | null>(null);
  const [question, setQuestion] = useState<MoonwalkQuestion | null>(null);
  const [first] = useState(choices);
  const fail = useEffectEvent(onFail);
  const ended = useEffectEvent(() => {
    const next = moonwalkChoices(plan, choices);
    if (next) setQuestion(next);
    else onDone();
  });
  useEffect(() => {
    let wanted = true;
    stage
      .host(async (gl, screen) => {
        const ready = await moonwalkScene(stage, plan);
        if (!wanted) return null;
        const { plan: moon, film } = walkFilm(plan, first);
        const before = first.length > 0 ? walkFilm(plan, first.slice(0, -1)).film.lasts : 0;
        ready.play(moon, film, Math.min(before, film.lasts));
        ready.rehearse(gl, screen);
        letGoOfMoonwalk();
        prepareSites().catch(console.error);
        return ready;
      })
      .then((ready) => {
        if (!wanted || !ready) return;
        ready.listen({ onAsk: ended, onEnd: ended });
        setScene(ready);
      })
      .catch((error: unknown) => {
        // Without its picture the flight still ends as it was calculated.
        console.error(error);
        if (wanted) fail();
      });
    return () => {
      wanted = false;
    };
  }, [stage, plan, first]);
  useEscape(() => {
    if (!question) scene?.next();
  });
  if (!scene) return <Opening />;
  const answer = (choice: MoonwalkChoice) => {
    const all = [...choices, choice];
    // It is saved before anybody sees what comes of it.
    onAnswer(choice);
    setQuestion(null);
    const { plan: moon, film } = walkFilm(plan, all);
    scene.play(moon, film);
    // The boat and the beach are made while they fly home.
    if (question?.ask === 'lift' || question?.ask === 'go')
      crewScene(
        stage,
        plan.design,
        plan.crew.map(({ person }) => person),
      ).catch(() => undefined);
  };
  const state = flyMoonwalk(plan, choices);
  return (
    <div className="meet">
      <Dials scene={scene} />
      {question ? (
        <Question
          key={`${question.ask} ${String(choices.length)}`}
          question={question}
          plan={plan}
          state={state}
          onAnswer={answer}
        />
      ) : (
        <>
          <Words scene={scene} plan={plan} state={state} choices={choices} />
          <div className="home-skip absolute right-4 bottom-4">
            <SideButton onClick={() => scene.next()}>{text.skip}</SideButton>
          </div>
        </>
      )}
    </div>
  );
}

const LANDS: ReadonlySet<string> = new Set(
  'orbit low brake high stopped over hover sink climb'.split(' '),
);
/** Height, speed and fuel, only while they mean something. */
function Dials({ scene }: { scene: MoonScene }) {
  const { beat } = useNow(() => ({ beat: scene.now.beat, share: 0 }));
  return LANDS.has(beat) ? <Numbers scene={scene} /> : null;
}

/** Somebody says something, with their face beside it. */
function Said({ person, line, mood = 'calm' }: { person: string; line: string; mood?: Mood }) {
  return (
    <section key={line} className="heard home-heard land-sheet pops" aria-live="polite">
      <span className="heard-face">
        <Portrait person={person} mood={mood} suited />
      </span>
      <div>
        <p className="text-sm font-semibold text-sky">{firstName(person)}</p>
        <p className="title text-lg">{line}</p>
      </div>
    </section>
  );
}
const Caption = ({ children }: { children: string }) =>
  children === '' ? null : (
    <output
      key={children}
      className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
    >
      {children}
    </output>
  );

const say = (person: string | undefined, line: 'talk' | 'last' | 'looks' | 'calls' | 'again') =>
  person === undefined ? null : (
    <Said
      person={person}
      line={moonwalkers[person]?.[line] ?? ''}
      mood={line === 'talk' || line === 'last' ? 'calm' : 'happy'}
    />
  );

/** s */
const BEFORE_CUT = 0.4;
/** One line for each view, and none where the picture says it. */
function Words({
  scene,
  plan,
  state,
  choices,
}: {
  scene: MoonScene;
  plan: MoonwalkPlan;
  state: MoonwalkState;
  choices: readonly MoonwalkChoice[];
}) {
  const { beat, share } = useNow(() => {
    const { film, now } = scene;
    const one = film?.beats.findLast(({ start }) => start <= now.seconds + 1e-6);
    if (!one) return { beat: '', share: 0 };
    const since = now.seconds - one.start;
    // A line is gone just before the cut, so that nobody speaks into the next picture.
    return { beat: one.key, share: one.lasts - since < BEFORE_CUT ? 1 : since / one.lasts };
  });
  const heard = useEffectEvent((now: string) => {
    if (['small', 'smaller', 'smallest', 'part', 'quiet', 'found'].includes(now))
      shot('radio', { gain: 0.5 });
    // From the last metres to the first words there is nothing to hear.
    if (now === 'hover' || now === 'still' || now === 'step') duck('sting', 14);
    if (now === 'portrait') {
      shot('note', { gain: 0.5 });
      // Once at once, for everybody who skips, and once more when the camera stands right.
      scene.photograph(takeMoonwalk);
    }
  });
  useEffect(() => heard(beat), [beat]);
  const poses = beat === 'portrait' && share >= 0.6;
  useEffect(() => {
    if (poses) scene.photograph(takeMoonwalk);
  }, [poses, scene]);
  // What clicks or touches the ground is felt through the wall, not heard.
  const bump =
    (beat === 'joined' && share >= 0.4) ||
    (beat === 'still' && share < 0.05) ||
    (beat === 'found' && share >= 0.75);
  useEffect(() => {
    if (bump) shot('snap-metal', { gain: 0.35 });
  }, [bump]);
  const [a, b, c] = plan.crew.map(({ person }) => person);
  const { dock, stays, first, landing, words, errand, lift } = state;
  const { captions } = text;
  if (share >= 1) return null;
  switch (beat) {
    case 'joined':
      return share >= 0.45 && dock ? <Caption>{text.docks[dock]}</Caption> : null;
    case 'small':
    case 'smaller':
    case 'smallest':
      return (
        <>
          <Distance scene={scene} day={captions[beat] ?? ''} />
          {share >= 0.3 && say({ small: a, smaller: b, smallest: c }[beat], 'talk')}
        </>
      );
    case 'lunar':
      return <Caption>{captions['behind'] ?? ''}</Caption>;
    case 'part':
      return share >= 0.3 ? say(stays?.person, 'last') : null;
    case 'still':
      return share < 0.12 ? null : <Caption>{share < 0.45 ? text.contact : text.stands}</Caption>;
    case 'said':
      return share >= 0.28 && first && words ? (
        <blockquote className="moon-words">
          <p>{wordsOf(first.person, words)}</p>
          <footer>{firstName(first.person)}</footer>
        </blockquote>
      ) : null;
    case 'looks':
      return share >= 0.3 ? say(first?.person, 'looks') : null;
    case 'call':
      return share >= 0.2 ? say(first?.person, 'calls') : null;
    case 'ice':
    case 'hole':
    case 'far':
    case 'robot':
      return share >= 0.45 && errand && errand.key !== 'call' ? (
        <Caption>{text.errands[errand.key][errand.end]}</Caption>
      ) : null;
    case 'rise':
      return share < 0.14 && lift ? <Caption>{text.lifts[lift]}</Caption> : null;
    case 'climb':
      return <Caption>{landing?.pulled ? text.pulled : moonCaption(beat, null)}</Caption>;
    case 'found':
      return share >= 0.76 ? (
        say(stays?.person, 'again')
      ) : state.meet && state.meet !== 'well' && share < 0.6 ? (
        <Caption>{text.again[state.meet]}</Caption>
      ) : null;
    case 'quiet':
      return stays ? (
        <Said
          key={Math.floor(share * 3)}
          person={stays.person}
          line={text.quiet[Math.min(2, Math.floor(share * 3))] ?? ''}
          mood="worried"
        />
      ) : null;
    case 'growing':
      return <Distance scene={scene} day={captions[beat] ?? ''} />;
    default:
      return (
        <Caption>
          {captions[beat] ?? moonCaption(beat, flyMoonwalk(plan, choices).flight?.end ?? null)}
        </Caption>
      );
  }
}

/** How far away home is. The number runs with the film. */
function Distance({ scene, day }: { scene: MoonScene; day: string }) {
  const far = useRef<HTMLElement>(null);
  useEffect(() => {
    let frame = 0;
    const write = () => {
      frame = requestAnimationFrame(write);
      const words = text.far(
        (Math.round(scene.now.far / 100) * 100).toLocaleString('en').replaceAll(',', ' '),
      );
      if (far.current && far.current.textContent !== words) far.current.textContent = words;
    };
    write();
    return () => cancelAnimationFrame(frame);
  }, [scene]);
  return (
    <output className="moon-far">
      <strong className="title">{day}</strong>
      <span ref={far} />
    </output>
  );
}

/** One question. Where nobody hurries, there is no clock. */
function Question({
  question,
  plan,
  state,
  onAnswer,
}: {
  question: MoonwalkQuestion;
  plan: MoonwalkPlan;
  state: MoonwalkState;
  onAnswer: (choice: MoonwalkChoice) => void;
}) {
  const { ask } = question;
  if (ask === 'stays') return <Stays question={question} plan={plan} onAnswer={onAnswer} />;
  if (ask === 'words')
    return (
      <FirstWords
        person={state.first?.person ?? ''}
        says={moonwalkCall(question, plan.snag).says}
        onAnswer={onAnswer}
      />
    );
  return <Call question={question} plan={plan} onAnswer={onAnswer} />;
}

function Card({
  ask,
  face,
  name,
  says,
  sign = '',
  clock,
  children,
}: {
  ask: string;
  face: ReactNode;
  name: string;
  says: string;
  sign?: string;
  clock?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className="trouble land-sheet meet-call moonwalk-ask"
      data-ask={ask}
      role="alertdialog"
      aria-label={says}
    >
      <header className="trouble-head">
        <span className="trouble-face">{face}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-sky">{name}</p>
          <h1 className="text-2xl">{says}</h1>
          {sign && <p className="moon-sign">{sign}</p>}
        </div>
        {clock}
      </header>
      {children}
    </section>
  );
}

/** Time runs, and at its end somebody decides by themselves. */
function Clock({ time, onEnd }: { time: number; onEnd: () => void }) {
  const ring = useRef<SVGCircleElement>(null);
  const seconds = useRef<HTMLSpanElement>(null);
  const end = useEffectEvent(onEnd);
  useEffect(() => {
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
      if (left <= 0) return end();
      frame = requestAnimationFrame(tick);
      return undefined;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [time]);
  return (
    <div className="trouble-clock" role="timer" aria-label={text.timer}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" />
        <circle ref={ring} cx="32" cy="32" r="27" pathLength={1} />
      </svg>
      <span ref={seconds}>{time}</span>
    </div>
  );
}

function Call({
  question,
  plan,
  onAnswer,
}: {
  question: MoonwalkQuestion;
  plan: MoonwalkPlan;
  onAnswer: (choice: MoonwalkChoice) => void;
}) {
  const { ask, options, crew, by, time, stress } = question;
  const words = moonwalkCall(question, plan.snag);
  const pick = (option: MoonwalkOption | undefined) => {
    if (!option) return;
    play('confirm');
    onAnswer(option.key);
  };
  const typed = useEffectEvent((event: KeyboardEvent) => pick(options[Number(event.key) - 1]));
  useEffect(() => {
    play(stress > 0.35 ? 'alarm' : 'open');
    const press = (event: KeyboardEvent) => typed(event);
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [stress]);
  const people = ask === 'dock' || ask === 'lift' || ask === 'down' || ask === 'first';
  const mood: Mood = stress > 0.45 ? 'worried' : 'calm';
  return (
    <Card
      ask={ask}
      face={
        by === null ? (
          <Face portrait="toni" mood={mood} />
        ) : (
          <Portrait person={by} mood={mood} suited />
        )
      }
      name={by === null ? text.toni : words.knows || firstName(by)}
      says={words.says}
      sign={words.sign}
      clock={time !== null && <Clock time={time} onEnd={() => onAnswer(crew)} />}
    >
      <div className="trouble-choices" data-many={options.length}>
        {options.map((option) => {
          const { key, person, exact, left, misses, warns } = option;
          const [name, price] = words.choice(key);
          return (
            <button
              key={key}
              type="button"
              className="trouble-choice"
              onClick={() => pick(option)}
              data-silent
            >
              {ask === 'site' && key !== 'home' && <SitePhoto site={key as MoonSite} />}
              {people && person !== undefined && (
                <span className="crew-idea">
                  <span className="crew-small">
                    <Portrait person={person} suited />
                  </span>
                  {ask !== 'first' && firstName(person)}
                </span>
              )}
              <span className="title text-lg">
                {ask === 'first' ? text.first.pick(name) : name}
              </span>
              {price && <span className="trouble-price">{price}</span>}
              {left !== undefined && (
                <Left option={{ key, left, ...(misses !== undefined && { misses }) }} />
              )}
              {warns && text.alarms[warns] && (
                <span className="moon-warns">{text.alarms[warns]}</span>
              )}
              {exact !== undefined && (
                <span className="trouble-odds">
                  <span className="trouble-gauge">
                    <span data-low={exact < 0.5} style={{ width: `${String(exact * 100)}%` }} />
                  </span>
                  {text.odds(tensOf(exact))}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {time !== null && by !== null && <p className="trouble-idle">{text.idle(firstName(by))}</p>}
    </Card>
  );
}

/** Two can go down. Everybody says what they would like, and nobody asks for it. */
function Stays({
  question,
  plan,
  onAnswer,
}: {
  question: MoonwalkQuestion;
  plan: MoonwalkPlan;
  onAnswer: (choice: MoonwalkChoice) => void;
}) {
  const words = moonwalkCall(question, plan.snag);
  const [stays, setStays] = useState<string | null>(null);
  useEffect(() => play('open'), []);
  const down = plan.crew
    .filter(({ person }) => person !== stays)
    .toSorted((a, b) => b.pilot - a.pilot)
    .map(({ person }) => person);
  const [a = '', b = ''] = down;
  const bond = bondOf(plan, a, b);
  const { friends, enemies, lands, longs, pick, down: goes } = text.stays;
  return (
    <Card
      ask="stays"
      face={<Face portrait="toni" mood="calm" />}
      name={text.toni}
      says={words.says}
      sign={words.sign}
    >
      <div className="trouble-choices" data-many="3">
        {plan.crew.map(({ person }) => {
          const wish = LONGS[person] ?? 0.5;
          return (
            <button
              key={person}
              type="button"
              className="trouble-choice moon-who"
              aria-pressed={stays === person}
              onClick={() => {
                play('tick');
                setStays(person);
              }}
              data-silent
            >
              <span className="moon-who-face">
                <Portrait person={person} mood={wish > 0.8 ? 'worried' : 'calm'} suited />
              </span>
              <span className="title text-lg">{firstName(person)}</span>
              <span className="moon-who-says">{moonwalkers[person]?.wants}</span>
              <span className="moon-who-wish" data-longs={wish >= 0.7}>
                {longs[wish < 0.42 ? 0 : wish < 0.7 ? 1 : 2]}
              </span>
            </button>
          );
        })}
      </div>
      <footer className="moon-decides">
        {stays === null ? (
          <p />
        ) : (
          <>
            <p>
              <strong>{goes(firstName(a), firstName(b))}.</strong> {lands(firstName(a))}.
              {bond >= 0.5 && ` ${friends}.`}
              {bond <= -0.3 && ` ${enemies}.`}
            </p>
            <MainButton onClick={() => onAnswer(stays)}>{pick(firstName(stays))}</MainButton>
          </>
        )}
      </footer>
    </Card>
  );
}

/** The first words on another world: three that would fit this person, or the player's own. */
function FirstWords({
  person,
  says,
  onAnswer,
}: {
  person: string;
  says: string;
  onAnswer: (choice: MoonwalkChoice) => void;
}) {
  const [own, setOwn] = useState('');
  const clean = cleanWords(own);
  const { words } = text;
  useEffect(() => play('open'), []);
  return (
    <Card
      ask="words"
      face={<Portrait person={person} mood="calm" suited />}
      name={firstName(person)}
      says={says}
    >
      <div className="trouble-choices moon-say" data-many="3">
        {proposalsFor(person).map((line, i) => (
          <button
            key={line}
            type="button"
            className="trouble-choice"
            onClick={() => onAnswer(`say:${String(i)}`)}
            data-silent
          >
            <span className="title text-lg">{line}</span>
          </button>
        ))}
      </div>
      <form
        className="moon-own"
        onSubmit={(event) => {
          event.preventDefault();
          if (clean !== '') onAnswer(`own:${clean}`);
        }}
      >
        <label>
          <span>{words.own}</span>
          <input
            type="text"
            value={own}
            maxLength={LONGEST_WORDS}
            placeholder={words.place}
            autoComplete="off"
            onChange={({ target }) => setOwn(target.value)}
          />
        </label>
        {clean !== '' && (
          <MainButton onClick={() => onAnswer(`own:${clean}`)}>{words.say}</MainButton>
        )}
      </form>
    </Card>
  );
}

/** Through the fire into the sea, and the night on the beach. */
function Shore({
  plan,
  choices,
  stage,
  onDone,
  onFail,
}: {
  plan: MoonwalkPlan;
  choices: readonly MoonwalkChoice[];
  stage: LandStage;
  onDone: () => void;
  onFail: () => void;
}) {
  const [scene, setScene] = useState<CrewScene | null>(null);
  const [end] = useState(() => endMoonwalk(plan, choices));
  const done = useEffectEvent(onDone);
  const fail = useEffectEvent(onFail);
  const [said] = useState(choices);
  useEffect(() => {
    let wanted = true;
    let timer = 0;
    const sound = createCrewSound();
    stage
      .host(async (gl, screen) => {
        const film = await crewScene(
          stage,
          plan.design,
          plan.crew.map(({ person }) => person),
        );
        if (!wanted) return null;
        film.startHome(shoreFilm(plan, said), endMoonwalk(plan, said).story === 'alone' ? 2 : 0);
        await film.rehearse(gl, screen);
        film.onEnd = () => {
          sound.quiet(1.2);
          done();
        };
        return wanted ? film : null;
      })
      .then((film) => {
        if (!film || !wanted) return;
        setScene(film);
        timer = window.setInterval(() => {
          if (film.on) sound.follow(film.now, film.film?.lands ?? Infinity);
        }, 60);
      })
      .catch((error: unknown) => {
        console.error(error);
        if (wanted) fail();
      });
    return () => {
      wanted = false;
      clearInterval(timer);
      sound.quiet(0.4);
    };
  }, [stage, plan, said]);
  useEscape(() => scene?.skip());
  const { beat, share } = useNow(scene ? () => scene.now : null);
  if (!scene) return null;
  let line = share >= 0.95 ? '' : (text.captions[beat] ?? '');
  if (beat === 'shore') line = share < 0.25 ? '' : share < 0.6 ? text.homes[end.home] : text.shore;
  if (beat === 'beach')
    line =
      end.story === 'alone'
        ? text.shore
        : share < 0.08
          ? ''
          : share < 0.46
            ? end.story === 'walked'
              ? text.beach
              : text.beachTurned
            : share < 0.62
              ? ''
              : text.back;
  return (
    <>
      <Caption key={line}>{line}</Caption>
      <div className="home-skip absolute right-4 bottom-4">
        <SideButton onClick={() => scene.skip()}>{text.skip}</SideButton>
      </div>
    </>
  );
}

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  HOVERS,
  type MoonChoice,
  type MoonFlight,
  type MoonOption,
  type MoonPlan,
  type MoonQuestion,
  type MoonSite,
  flyMoon,
} from '../../game/company/rocket/moon.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { MoonScene } from '../../render/moon/MoonScene.ts';
import type { MoonBeat } from '../../render/moon/schedule.ts';
import { PHOTO, prepareSites, sitePhoto } from '../../render/moon/sitePhoto.ts';
import { moonCall, moonCaption, moonText as text } from '../../text/moon.ts';
import { SideButton } from '../MainButton.tsx';
import { Face } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { duck, shot } from '../audio/engine.ts';
import { speaker } from './film.ts';
import { letGoOfMoon, moonScene } from './nextScene.ts';
import './meet.css';
import './moon.css';

interface Speaker {
  readonly portrait: string;
  readonly name: string;
  readonly short: string;
}
/** What this screen has to know about a flight. */
interface MoonReport {
  readonly phase?:
    | { readonly kind: 'home' | 'meet' }
    | {
        readonly kind: 'moon';
        readonly plan: MoonPlan;
        readonly choices?: readonly MoonChoice[];
      }
    | null;
}

/**
 * A landing on the Moon. `onAnswer` gets every call of the player, so that it can be saved before
 * its result is seen, and `onDone` comes when the film is over. A landing that was left goes on
 * after the last answer. With `walk` it shows the two people outside, after a landing of the crew.
 */
export default function OwnMoon({
  report,
  stage,
  onAnswer,
  onDone,
  onFail = onDone,
  walk = false,
}: {
  report: MoonReport;
  stage: LandStage;
  onAnswer: (choice: MoonChoice) => void;
  onDone: () => void;
  /** The scene could not be shown. */
  onFail?: () => void;
  walk?: boolean;
}) {
  const company = useCompany();
  const who = speaker(company);
  const [phase] = useState(report.phase);
  const [scene, setScene] = useState<MoonScene | null>(null);
  const moon = phase?.kind === 'moon' ? phase : null;
  const leave = useEffectEvent(onFail);
  useEffect(() => {
    if (!moon) return undefined;
    let wanted = true;
    stage
      .host(async (gl, screen) => {
        const ready = await moonScene(stage, moon.plan.craft);
        if (!wanted) return null;
        ready.rehearse(gl, screen);
        if (walk) ready.walk(moon.plan, moon.choices ?? []);
        else ready.start(moon.plan, moon.choices ?? []);
        letGoOfMoon();
        prepareSites().catch(console.error);
        return ready;
      })
      .then((ready) => {
        if (wanted && ready) setScene(ready);
      })
      .catch((error: unknown) => {
        // Without its picture the flight still ends as it was calculated.
        console.error(error);
        if (wanted) leave();
      });
    return () => {
      wanted = false;
    };
  }, [stage, moon, walk]);
  if (!moon || !scene)
    return (
      <div className="meet-opening">
        <output className="title">{text.opening}</output>
      </div>
    );
  return (
    <Landing
      plan={moon.plan}
      said={moon.choices ?? []}
      scene={scene}
      who={who}
      onAnswer={onAnswer}
      onDone={onDone}
    />
  );
}

const DOWN: ReadonlySet<string> = new Set(['still', 'rover', 'photo', 'gone']);
const OUTSIDE: ReadonlySet<string> = new Set(['ladder', 'two', 'flag', 'stand']);

/** The film with everything that is written over it. It needs no agency, so it can be tried alone. */
export function Landing({
  plan,
  said: before,
  scene,
  who,
  onAnswer,
  onDone,
}: {
  plan: MoonPlan;
  said: readonly MoonChoice[];
  scene: MoonScene;
  who: Speaker;
  onAnswer: (choice: MoonChoice) => void;
  onDone: () => void;
}) {
  const said = useRef([...before]);
  const [flight, setFlight] = useState<MoonFlight>(() => flyMoon(plan, before));
  const [beat, setBeat] = useState<MoonBeat>('away');
  const [asks, setAsks] = useState(false);
  const finish = useEffectEvent(onDone);
  const changed = useEffectEvent((now: MoonBeat) => {
    setBeat(now);
    if (now === 'behind') duck('sting', 9);
    // The last metres are silent. There is no air that could carry anything.
    if (now === 'hover' || now === 'gone') duck('sting', 26);
    if (now === 'orbit' || now === 'low' || now === 'rover') shot('radio', { gain: 0.6 });
    if (now === 'photo' && flight.end?.outcome !== 'lost') shot('note', { gain: 0.6 });
  });
  useEffect(() => {
    let frame = 0;
    let last: MoonBeat | null = null;
    let landed = scene.now.seconds > (scene.film?.lands ?? Infinity);
    const watch = () => {
      frame = requestAnimationFrame(watch);
      const { now, film } = scene;
      if (now.beat !== last) changed((last = now.beat));
      if (!landed && film && now.seconds >= film.lands && !OUTSIDE.has(now.beat)) {
        landed = true;
        // Felt through the legs, not heard.
        shot('snap-metal', { gain: film.flight.end?.outcome === 'lost' ? 0.9 : 0.4 });
      }
    };
    watch();
    scene.listen({
      onAsk: () => {
        setAsks(true);
        if (scene.film?.ask === 'alarm' || scene.film?.ask === 'radar') play('alarm');
      },
      onEnd: () => finish(),
    });
    return () => {
      cancelAnimationFrame(frame);
      scene.listen();
    };
  }, [scene]);

  const answer = (choice: MoonChoice) => {
    if (!asks) return;
    setAsks(false);
    said.current.push(choice);
    // It is saved before anybody sees what comes of it.
    onAnswer(choice);
    setFlight(flyMoon(plan, said.current));
    scene.choose([...said.current]);
  };

  const { end, next } = flight;
  const call = asks ? next : null;
  const caption = moonCaption(beat, end);
  return (
    <div className="meet">
      <Numbers scene={scene} />
      {beat === 'photo' && (
        <figure className="moon-photo">
          <figcaption>{end?.outcome === 'success' ? text.photo : text.photoTilted}</figcaption>
        </figure>
      )}
      {call ? (
        <Question
          key={`${call.ask} ${String(flight.parts.length)}`}
          call={call}
          who={who}
          onAnswer={answer}
        />
      ) : (
        <>
          {beat !== 'photo' && caption !== '' && (
            <output
              key={caption}
              className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
            >
              {caption}
            </output>
          )}
          <div className="absolute right-4 bottom-4">
            <SideButton onClick={() => scene.skip()}>{text.skip}</SideButton>
          </div>
        </>
      )}
    </div>
  );
}

/** Height, speed and fuel, straight from the calculated flight. Written without React. */
export function Numbers({ scene }: { scene: MoonScene }) {
  const bar = useRef<HTMLElement>(null);
  const height = useRef<HTMLElement>(null);
  const unit = useRef<HTMLSpanElement>(null);
  const falls = useRef<HTMLElement>(null);
  const moves = useRef<HTMLElement>(null);
  const fuel = useRef<HTMLElement>(null);
  useEffect(() => {
    let frame = 0;
    const put = (one: HTMLElement | null, words: string) => {
      if (one && one.textContent !== words) one.textContent = words;
    };
    const write = () => {
      frame = requestAnimationFrame(write);
      const { now } = scene;
      const [value, of] = text.heightValue(now.height);
      put(height.current, value);
      put(unit.current, of);
      // In orbit nothing falls. There the speed over the ground is the one that counts.
      const flat = now.falls < 1 && now.along > 30;
      put(moves.current, flat ? text.along : text.falls);
      put(falls.current, text.fallsValue(flat ? now.along : now.falls));
      fuel.current?.style.setProperty('--full', now.fuel.toFixed(3));
      if (fuel.current) fuel.current.dataset['low'] = String(now.fuel < 0.08);
      // On the way there and after the landing there is nothing to read.
      const { beat } = now;
      const flies = beat !== 'away' && beat !== 'near' && !DOWN.has(beat) && !OUTSIDE.has(beat);
      if (bar.current) bar.current.dataset['joined'] = String(!flies);
    };
    write();
    return () => cancelAnimationFrame(frame);
  }, [scene]);
  return (
    <section ref={bar} className="land-panel meet-bar" data-joined="true">
      <dl className="meet-numbers">
        <div>
          <dt>{text.height}</dt>
          <dd>
            <b ref={height} />
            <span ref={unit} />
          </dd>
        </div>
        <div>
          <dt ref={moves}>{text.falls}</dt>
          <dd>
            <b ref={falls} />
            {text.fallsUnit}
          </dd>
        </div>
      </dl>
      <div className="meet-gauges">
        <span>{text.fuel}</span>
        <i ref={fuel} />
      </div>
    </section>
  );
}

/** Time to decide, s. The first two calls come in a quiet orbit. */
const TIME = 15;
const CALM = 30;
const SETTLES = 0.4;

function Question({
  call,
  who,
  onAnswer,
}: {
  call: MoonQuestion;
  who: Speaker;
  onAnswer: (choice: MoonChoice) => void;
}) {
  const { ask, options, crew } = call;
  const words = moonCall(call);
  const calm = ask === 'site' || ask === 'brake';
  const time = calm ? CALM : TIME;
  const ring = useRef<SVGCircleElement>(null);
  const seconds = useRef<HTMLSpanElement>(null);
  const choose = (at: number) => {
    const option = options[at];
    if (option) onAnswer(option.key);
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

  return (
    <section className="trouble land-sheet meet-call" role="alertdialog" aria-label={words.says}>
      <header className="trouble-head">
        <span className="trouble-face">
          <Face portrait={who.portrait} mood={calm || ask === 'spot' ? 'calm' : 'worried'} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-sky">{who.name}</p>
          <h1 className="text-2xl">{words.says}</h1>
          {words.sign && <p className="moon-sign">{words.sign}</p>}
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
          const [name, price] = words.choice(option.key);
          return (
            <button
              key={option.key}
              type="button"
              className="trouble-choice"
              onClick={() => choose(i)}
              data-silent
            >
              {ask === 'site' && <SitePhoto site={option.key as MoonSite} />}
              <span className="title text-lg">{name}</span>
              <span className="trouble-price">{price}</span>
              <Left option={option} />
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Seconds of fuel that would be left on the ground, and what a weak engine would do. */
export function Left({ option: { left, misses } }: { option: MoonOption }) {
  if (left === null) return null;
  return (
    <span className="moon-left">
      <span className="trouble-gauge" aria-hidden="true">
        <span
          style={{ width: `${String(Math.min(100, (left / (1.6 * HOVERS)) * 100))}%` }}
          data-low={left < 25}
        />
      </span>
      <span>{text.left(left)}</span>
      {misses !== undefined && <span data-low={misses >= 5}>{text.misses(misses)}</span>}
    </span>
  );
}

/** A photo from the orbit. It is drawn once, from the same ground that the film shows. */
export function SitePhoto({ site }: { site: MoonSite }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let wanted = true;
    sitePhoto(site)
      .then((photo) => wanted && canvas.current?.getContext('2d')?.putImageData(photo, 0, 0))
      .catch(console.error);
    return () => {
      wanted = false;
    };
  }, [site]);
  return <canvas ref={canvas} className="moon-site" {...PHOTO} />;
}

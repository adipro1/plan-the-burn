import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  BACK,
  HOVERS,
  type MarsChoice,
  type MarsFlight,
  type MarsOption,
  type MarsPlan,
  type MarsSite,
  flyMars,
} from '../../game/company/rocket/mars.ts';
import type { MarsScene } from '../../render/mars/MarsScene.ts';
import type { MarsBeat } from '../../render/mars/schedule.ts';
import { MARS_PHOTO, marsPhoto } from '../../render/mars/sitePhoto.ts';
import { marsCall, marsCaption, marsCosts, marsText as text } from '../../text/mars.ts';
import { SideButton } from '../MainButton.tsx';
import { shot } from '../audio/engine.ts';
import { createMarsSound } from '../audio/mars.ts';
import { Ask, type Speaker } from './Ask.tsx';

/** Time to decide, s. The place is chosen in the quiet before the arrival. */
const TIME = 15;
const CALM = 30;
const DOWN: ReadonlySet<MarsBeat> = new Set(['near', 'still', 'photo', 'gone']);
const ALARMS: ReadonlySet<string> = new Set(['lines', 'shield', 'radar']);

/** The film of a landing on Mars with everything that is written over it. */
export function MarsLanding({
  plan,
  said: before,
  scene,
  who,
  onAnswer,
  onDone,
}: {
  plan: MarsPlan;
  said: readonly MarsChoice[];
  scene: MarsScene;
  who: Speaker;
  onAnswer: (choice: MarsChoice) => void;
  onDone: () => void;
}) {
  const said = useRef([...before]);
  const [flight, setFlight] = useState<MarsFlight>(() => flyMars(plan, before));
  const [beat, setBeat] = useState<MarsBeat>('near');
  const [asks, setAsks] = useState(false);
  const finish = useEffectEvent(onDone);
  useEffect(() => {
    let frame = 0;
    let last: MarsBeat | null = null;
    const sound = createMarsSound();
    const watch = () => {
      frame = requestAnimationFrame(watch);
      const { now, film } = scene;
      if (now.beat !== last) setBeat((last = now.beat));
      const { lands = Infinity, asks: until = Infinity } = film ?? {};
      sound.follow(now, lands, film?.flight.end?.outcome ?? null, now.seconds >= until);
    };
    watch();
    scene.listen({
      onAsk: () => {
        setAsks(true);
        scene.cover(true);
        if (ALARMS.has(scene.film?.ask ?? '')) shot('alarm', { gain: 0.35 });
      },
      onEnd: () => finish(),
    });
    return () => {
      cancelAnimationFrame(frame);
      sound.quiet(0.6);
      scene.listen();
    };
  }, [scene]);

  const answer = (choice: MarsChoice) => {
    if (!asks) return;
    setAsks(false);
    scene.cover(false);
    said.current.push(choice);
    onAnswer(choice);
    setFlight(flyMars(plan, said.current));
    scene.choose([...said.current]);
  };

  const { end, next } = flight;
  const call = asks ? next : null;
  const words = call ? marsCall(call) : null;
  const caption = marsCaption(beat, end);
  return (
    <div className="meet">
      <Numbers scene={scene} />
      {beat === 'photo' && (
        <figure className="moon-photo">
          <figcaption>{text.photo}</figcaption>
        </figure>
      )}
      {call && words ? (
        <Ask
          key={`${call.ask} ${String(flight.parts.length)}`}
          says={words.says}
          sign={words.sign}
          crew={call.crew}
          time={call.ask === 'site' ? CALM : TIME}
          mood={ALARMS.has(call.ask) || call.ask === 'swing' ? 'worried' : 'calm'}
          who={who}
          timer={text.timer}
          ticks={3}
          onAnswer={answer}
          answers={call.options.map((option) => {
            const [name, price] = words.choice(option.key);
            return {
              key: option.key,
              name,
              price,
              above: call.ask === 'site' && <Photo site={option.key as MarsSite} />,
              below: <Costs option={option} />,
            };
          })}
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

/** Height, speed, push and fuel, straight from the calculated flight. Written without React. */
function Numbers({ scene }: { scene: MarsScene }) {
  const bar = useRef<HTMLElement>(null);
  const height = useRef<HTMLElement>(null);
  const unit = useRef<HTMLSpanElement>(null);
  const speed = useRef<HTMLElement>(null);
  const push = useRef<HTMLElement>(null);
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
      put(speed.current, text.speedValue(now.speed));
      put(push.current, text.pushValue(now.push));
      fuel.current?.style.setProperty('--full', now.fuel.toFixed(3));
      if (fuel.current) fuel.current.dataset['low'] = String(now.fuel < 0.12);
      if (bar.current) bar.current.dataset['joined'] = String(DOWN.has(now.beat));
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
          <dt>{text.speed}</dt>
          <dd>
            <b ref={speed} />
            {text.speedUnit}
          </dd>
        </div>
        <div>
          <dt>{text.push}</dt>
          <dd>
            <b ref={push} />
            {text.pushUnit}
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

function Costs({ option }: { option: MarsOption }) {
  if (option.left === null) return null;
  const { left } = option;
  return (
    <span className="moon-left">
      <span className="trouble-gauge" aria-hidden="true">
        <span
          style={{ width: `${String(Math.min(100, (left / (0.9 * HOVERS)) * 100))}%` }}
          data-low={left < 10}
        />
      </span>
      {marsCosts(option, BACK).map(({ text: words, low }) => (
        <span key={words} data-low={low}>
          {words}
        </span>
      ))}
    </span>
  );
}

function Photo({ site }: { site: MarsSite }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let wanted = true;
    marsPhoto(site)
      .then((photo) => wanted && canvas.current?.getContext('2d')?.putImageData(photo, 0, 0))
      .catch(console.error);
    return () => {
      wanted = false;
    };
  }, [site]);
  return <canvas ref={canvas} className="moon-site" {...MARS_PHOTO} />;
}

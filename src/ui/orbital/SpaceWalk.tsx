import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { type WalkFlight, flyWalk } from '../../game/company/orbital/spacewalk.ts';
import type { Walk } from '../../game/company/orbital/state.ts';
import { answerWalk, closeWalk } from '../../game/company/orbital/station.ts';
import type { WalkRoom } from '../../render/land/own/orbital/WalkRoom.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { firstName } from '../../text/astronauts.ts';
import { orbitalText } from '../../text/orbital.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Face, type Mood } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import type { SceneProps } from '../astronauts/Astronauts.tsx';
import { Portrait } from '../astronauts/looks.tsx';
import { shot } from '../audio/engine.ts';
import { percent } from '../format.ts';
import { useEscape } from '../flight/useEscape.ts';
import { Ask, Left, Odds, useCover } from './Ask.tsx';
import type { OrbitStage } from './stage.ts';

const text = orbitalText.walk;
const SOUNDS = {
  latch: () => shot('lever', { gain: 0.9 }),
  grab: () => shot('grab-metal', { gain: 0.9 }),
  slip: () => shot('release', { gain: 0.6 }),
  turn: () => shot('snap-metal', { gain: 0.7 }),
  hiss: () => play('alarm'),
  done: () => play('right'),
  puff: () => shot('parting', { gain: 0.05 }),
} as const;

/** Somebody outside: the scene, the calls, and how it went. Every call is saved before it shows. */
export function SpaceWalk({
  company,
  act,
  stage,
  walk,
}: SceneProps & { readonly stage: OrbitStage; readonly walk: Walk }) {
  const [begun] = useState(() => ({
    flight: flyWalk(walk.plan, walk.choices),
    answers: walk.choices.length,
    livery: liveryOf(company),
    modules: company.orbital?.modules ?? [],
    over: walk.end !== null,
  }));
  const [room, setRoom] = useState<WalkRoom | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let wanted = true;
    stage
      .host(async (gl, screen) => {
        const { WalkRoom: Scene } = await import('../../render/land/own/orbital/WalkRoom.ts');
        const made = await Scene.make(
          gl,
          screen,
          stage.space,
          begun.flight,
          begun.modules,
          begun.livery,
        );
        if (!wanted) {
          made.dispose();
          return null;
        }
        made.rehearse(gl, screen);
        made.startAfter(begun.answers);
        if (begun.over) made.skip();
        return made;
      })
      .then((made) => wanted && made && setRoom(made))
      .catch((error: unknown) => {
        // Without its picture it still goes on as it was calculated.
        console.error(error);
        if (wanted) setFailed(true);
      });
    return () => {
      wanted = false;
    };
  }, [stage, begun]);
  if (!room && !failed) return null;
  return <Outside company={company} act={act} walk={walk} room={room} over={begun.over} />;
}

function Outside({
  company,
  act,
  walk,
  room,
  over,
}: SceneProps & { walk: Walk; room: WalkRoom | null; over: boolean }) {
  const { plan } = walk;
  const flight: WalkFlight = flyWalk(plan, walk.choices);
  const [section, setSection] = useState('');
  const [asks, setAsks] = useState(room === null);
  const [ended, setEnded] = useState(over || room === null);
  useEffect(() => {
    if (!room) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    room.listen({
      onSection: (key) => {
        setSection(key);
        setAsks(false);
      },
      onAsk: () => setAsks(true),
      onSound: (what) => SOUNDS[what](),
      onEnd: () => {
        timer = setTimeout(() => setEnded(true), 500);
      },
    });
    return () => {
      clearTimeout(timer);
      room.listen();
    };
  }, [room]);
  const answer = (choice: string) => {
    if (!asks) return;
    if (room) setAsks(false);
    const next = flyWalk(plan, [...walk.choices, choice]);
    if (!act(answerWalk(choice))) return;
    setSection('');
    room?.fly(next);
  };
  const skip = () => room?.skip();
  useEscape(() => {
    if (!asks && !ended) skip();
  });
  const call = asks && !ended ? flight.next : null;
  const { person, mate } = plan;
  const cover = (pixels: number) => room?.cover(pixels);
  const words = call && text.asks[call.key];
  const inside = words?.from === 'mate';
  const speaker = inside && mate ? mate : person;
  const mood: Mood = call?.key === 'line' || call?.key === 'far' ? 'calm' : 'worried';
  return (
    <div className="meet">
      {room && <Suit room={room} />}
      {call && words ? (
        <Ask
          key={walk.choices.length}
          face={
            inside && !mate ? (
              <Face portrait="toni" mood={mood} />
            ) : (
              <Portrait person={speaker} mood={mood} suited />
            )
          }
          name={inside && !mate ? 'Toni' : firstName(speaker)}
          says={words.says}
          time={call.key === 'line' ? 24 : 15}
          crew={call.crew}
          cover={cover}
          onAnswer={answer}
          options={call.options.map(({ key, air, battery, chance }) => ({
            key,
            name: words.answers[key]?.[0] ?? key,
            price: words.answers[key]?.[1] ?? '',
            more:
              chance !== null ? (
                <Odds chance={chance} words={percent(Math.round(chance * 100) / 100)} />
              ) : (
                <Left
                  rows={[
                    [text.air, air, room?.now.air ?? 1],
                    [text.battery, battery, room?.now.battery ?? 1],
                  ]}
                />
              ),
          }))}
        />
      ) : ended && walk.end ? (
        <End company={company} act={act} walk={walk} cover={cover} />
      ) : (
        <>
          <output
            key={section}
            className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
          >
            {section === '' ? '' : text.captions[section as keyof typeof text.captions]}
          </output>
          <div className="absolute right-4 bottom-4">
            <SideButton onClick={skip}>{text.skip}</SideButton>
          </div>
        </>
      )}
    </div>
  );
}

/** What the suit says: air, battery, the time, and where the Sun is. Written without React. */
function Suit({ room }: { room: WalkRoom }) {
  const air = useRef<HTMLElement>(null);
  const battery = useRef<HTMLElement>(null);
  const done = useRef<HTMLElement>(null);
  const clock = useRef<HTMLElement>(null);
  const sun = useRef<HTMLElement>(null);
  const [dark, setDark] = useState(false);
  const change = useEffectEvent((now: boolean) => {
    if (now !== dark) setDark(now);
  });
  useEffect(() => {
    let frame = 0;
    const put = (one: HTMLElement | null, words: string) => {
      if (one && one.textContent !== words) one.textContent = words;
    };
    const write = () => {
      frame = requestAnimationFrame(write);
      const { now } = room;
      put(clock.current, String(Math.floor(now.minutes)));
      put(sun.current, String(Math.max(0, Math.round(now.sun))));
      for (const [one, share] of [
        [air.current, now.air],
        [battery.current, now.battery],
        [done.current, now.done],
      ] as const) {
        one?.style.setProperty('--full', share.toFixed(3));
        if (one && one !== done.current) one.dataset['low'] = String(share < 0.2);
      }
      change(now.dark);
    };
    write();
    return () => cancelAnimationFrame(frame);
  }, [room]);
  return (
    <section className="land-panel meet-bar">
      <dl className="meet-numbers">
        <div>
          <dt>{text.clock}</dt>
          <dd>
            <b ref={clock} />
            min
          </dd>
        </div>
        <div className="walk-sun" data-dark={dark || undefined}>
          <dt>{dark ? text.rise : text.sun}</dt>
          <dd>
            <b ref={sun} />
            min
          </dd>
        </div>
      </dl>
      <div className="meet-gauges walk-gauges">
        <span>{text.air}</span>
        <i ref={air} />
        <span>{text.battery}</span>
        <i ref={battery} />
        <span>{text.done}</span>
        <i ref={done} data-done />
      </div>
    </section>
  );
}

const FACES: Readonly<Record<string, Mood>> = {
  proud: 'happy',
  fine: 'happy',
  scared: 'worried',
  hurt: 'worried',
};
function End({ act, walk, cover }: SceneProps & { walk: Walk; cover: (pixels: number) => void }) {
  const card = useCover(cover);
  const { end, plan } = walk;
  if (!end) return null;
  const name = firstName(plan.person);
  const { title, text: about } = text.ends[end.story];
  // Somebody has died. Nothing else is said, and there are no numbers.
  if (end.fate === 'lost')
    return (
      <section ref={card} className="orbital-card land-sheet walk-end" data-quiet>
        <h1 className="text-2xl">{text.fates.lost(name)}</h1>
        <div className="mt-5">
          <SideButton onClick={() => act(closeWalk())}>{text.close}</SideButton>
        </div>
      </section>
    );
  return (
    <section ref={card} className="orbital-card land-sheet walk-end">
      <span className="walk-end-face">
        <Portrait
          person={plan.person}
          mood={
            end.outcome === 'success' || end.fate !== 'fine' ? (FACES[end.fate] ?? 'calm') : 'calm'
          }
          suited
        />
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl">{title}</h1>
        <p className="mt-1">{about(name)}</p>
        <p className="mt-1 text-sm text-muted">
          {text.fates[end.fate](name)}{' '}
          {text.end(end.minutes, percent(Math.round(end.air * 100) / 100))}
        </p>
      </div>
      <MainButton onClick={() => act(closeWalk())}>{text.close}</MainButton>
    </section>
  );
}

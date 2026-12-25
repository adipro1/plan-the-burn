import { type CSSProperties, type PointerEvent, useState } from 'react';
import { CREW, SKILLS, STATIONS, type Station } from '../../data/company/astronauts.ts';
import {
  type Astronaut,
  type Corps,
  areEnemies,
  areFriends,
  buildCentre,
  centreOf,
} from '../../game/company/astronauts/crew.ts';
import { beginExam, sendTo, testIn, weekFor } from '../../game/company/astronauts/train.ts';
import type { Talk } from '../../game/company/astronauts/crew.ts';
import { astronautText, astronauts, firstName } from '../../text/astronauts.ts';
import { MainButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import type { Mood } from '../agency/Face.tsx';
import { price } from '../format.ts';
import type { SceneProps } from './Astronauts.tsx';
import { Note } from './Interview.tsx';
import { Portrait } from './looks.tsx';
import { RoomPicture } from './rooms.tsx';
import { isFree, isUp } from '../../game/company/orbital/station.ts';
import { useCarry } from './useCarry.ts';

const text = astronautText.training;

export const moodOf = ({ tired, mood, status }: Astronaut): Mood =>
  status !== 'ready' || tired >= CREW.tired
    ? 'worried'
    : mood < 0.3
      ? 'angry'
      : mood > 0.85
        ? 'happy'
        : 'calm';

/** What somebody says about it, or nothing if it is an old story. */
export function lineOf({ person, kind, about, pick }: Talk): string | null {
  const words = astronauts[person];
  if (!words) return null;
  const other = about ? firstName(about) : '';
  switch (kind) {
    case 'training':
      return words.training[pick ?? 0];
    case 'friend':
    case 'quarrel':
    case 'loss':
      return words[kind](other);
    default:
      return words[kind];
  }
}

/** The training centre, cut open like a doll's house. Heads go into rooms, and weeks pass. */
export function TrainingRooms({
  company,
  corps,
  act,
  onClose,
}: SceneProps & { corps: Corps; onClose: () => void }) {
  const [held, setHeld] = useState<string | null>(null);
  const send = (person: string, station: string) => {
    if (act(sendTo(person, station as Station))) play('snap');
    else play('wrong');
    setHeld(null);
  };
  const { ghost, carried, grab, wasCarried } = useCarry(send);
  const centre = centreOf(company);
  const open = centre?.step === 0;
  const wait = testIn(company);
  const next = company.calendar.find(({ type }) => type === 'astronaut-week')?.day;
  const passed = next === undefined ? 0 : 1 - Math.min(7, next - company.day) / 7;
  const last = corps.talk.at(-1);
  const line = last && company.day - last.day < 14 ? lineOf(last) : null;
  const grabbing = (one: Astronaut) => (event: PointerEvent) => {
    if (open && isFree(company, one)) grab(one.person, event);
  };
  return (
    <section
      className="astro rooms"
      aria-label={text.title}
      data-holding={(held ?? carried) ? true : undefined}
    >
      <header className="rooms-head">
        <h1>{text.title}</h1>
        {open && (
          <div className="rooms-week">
            <span>{text.week(corps.weeks + 1)}</span>
            <i>
              <b style={{ width: `${String(passed * 100)}%` }} />
            </i>
          </div>
        )}
        <button type="button" className="round-button" aria-label={text.close} onClick={onClose}>
          <svg
            viewBox="0 0 20 20"
            className="size-5 stroke-current stroke-[2.5]"
            aria-hidden="true"
          >
            <path d="M4 4l12 12M16 4L4 16" />
          </svg>
        </button>
      </header>
      <div className="house" data-closed={!open || undefined}>
        <svg
          className="house-roof"
          viewBox="0 0 800 34"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 34V22L40 4H760L800 22V34Z" fill="#294263" />
          <path d="M0 26H800V34H0Z" fill="#dfe7ef" />
        </svg>
        {STATIONS.map((station) => {
          const inside = corps.crew.filter(
            (one) => isFree(company, one) && one.station === station,
          );
          return (
            <div
              key={station}
              className="room"
              data-place={station}
              data-room={station}
              data-busy={inside.length > 0 || undefined}
              data-near={carried?.over === station || undefined}
            >
              <RoomPicture station={station} />
              {inside.map((one, i) => (
                <span
                  key={one.person}
                  className="room-head"
                  data-lifted={carried?.what === one.person || undefined}
                  style={{ '--seat': i } as CSSProperties}
                  onPointerDown={grabbing(one)}
                >
                  <Portrait person={one.person} mood={moodOf(one)} suited />
                </span>
              ))}
              <button
                type="button"
                className="room-door"
                disabled={!open || held === null}
                aria-label={
                  held === null
                    ? astronautText.stations[station].name
                    : text.place(firstName(held), astronautText.stations[station].name)
                }
                onClick={() => held !== null && send(held, station)}
              />
              <span className="room-name">
                <b>{astronautText.stations[station].name}</b>
                {inside.length === 0 && <span>{astronautText.stations[station].about}</span>}
              </span>
            </div>
          );
        })}
        {!open && (
          <div className="house-plan land-sheet">
            <h2>{astronautText.centre.name}</h2>
            {centre ? (
              <p>{text.building(Math.ceil(centre.ready - company.day))}</p>
            ) : (
              <>
                <p>{astronautText.centre.about}</p>
                <MainButton
                  disabled={company.money < CREW.centre.cost}
                  onClick={() => act(buildCentre())}
                >
                  {astronautText.centre.build}
                </MainButton>
                <p>{astronautText.centre.price(price(CREW.centre.cost), CREW.centre.days)}</p>
              </>
            )}
          </div>
        )}
      </div>
      <ul className="people">
        {corps.crew.map((one) => (
          <Person
            key={one.person}
            company={company}
            corps={corps}
            one={one}
            aim={carried?.what === one.person ? carried.over : null}
            held={held === one.person}
            onGrab={grabbing(one)}
            onPick={() => {
              if (wasCarried() || !open || !isFree(company, one)) return;
              setHeld(held === one.person ? null : one.person);
            }}
          />
        ))}
      </ul>
      <footer className="rooms-foot">
        {line && last ? (
          <blockquote key={line} className="rooms-said">
            <span>
              <Portrait
                person={last.person}
                suited={corps.crew.some((o) => o.person === last.person)}
              />
            </span>
            <p>
              <b>{firstName(last.person)}</b>
              {line}
            </p>
          </blockquote>
        ) : (
          <p className="rooms-hint">{open ? text.drag : ''}</p>
        )}
        {open && (
          <div className="rooms-test">
            {wait > 0 && <p>{text.testIn(wait)}</p>}
            <MainButton
              disabled={wait > 0 || !corps.crew.some((one) => isFree(company, one))}
              onClick={() => act(beginExam)}
            >
              {text.test}
            </MainButton>
          </div>
        )}
      </footer>
      {carried && (
        <div ref={ghost} className="carried carried-head">
          <Portrait person={carried.what} mood="happy" suited />
        </div>
      )}
    </section>
  );
}

/** One of them: how they feel, what they can do, and what a week more would add. */
function Person({
  company,
  corps,
  one,
  aim,
  held,
  onGrab,
  onPick,
}: {
  company: SceneProps['company'];
  corps: Corps;
  one: Astronaut;
  aim: string | null;
  held: boolean;
  onGrab: (event: PointerEvent) => void;
  onPick: () => void;
}) {
  const [turned, setTurned] = useState(false);
  const { person, skills, tired, known, tests, flights } = one;
  const { gains } = weekFor(corps, one, (aim ?? one.station) as Station);
  const others = corps.crew.filter((other) => other !== one);
  const friend = others.find((other) => areFriends(corps, person, other.person));
  const enemy = others.find((other) => areEnemies(corps, person, other.person));
  const name = firstName(person);
  const above = isUp(company, person);
  const ready = isFree(company, one);
  return (
    <li className="person" data-held={held || undefined} data-away={!ready || undefined}>
      <button
        type="button"
        className="person-pick"
        aria-pressed={held}
        aria-label={name}
        disabled={!ready}
        onPointerDown={onGrab}
        onClick={onPick}
      >
        <Portrait person={person} mood={moodOf(one)} suited />
      </button>
      <div className="person-side">
        <p className="person-name">
          <b>{name}</b>
          <button
            type="button"
            className="person-turn"
            aria-pressed={turned}
            aria-label={`${name}, ${astronautText.interview.notes.toLowerCase()}`}
            onClick={() => setTurned(!turned)}
          >
            {astronautText.interview.file}
          </button>
        </p>
        {turned ? (
          <ul className="person-notes">
            {known.map((what) => (
              <Note key={what} person={person} what={what} />
            ))}
            {known.length === 0 && <li className="note">{astronautText.choice.unknown}</li>}
          </ul>
        ) : (
          <>
            <Tired value={tired} />
            <dl className="person-skills">
              {SKILLS.map((skill) => {
                const more = ready ? (gains[skill] ?? 0) : 0;
                return (
                  <div key={skill}>
                    <dt>{astronautText.skills[skill]}</dt>
                    <dd>
                      <i style={{ width: `${String(skills[skill] * 10)}%` }} />
                      {more > 0.02 && (
                        <i
                          className="person-more"
                          style={{
                            left: `${String(skills[skill] * 10)}%`,
                            width: `${String(Math.max(3, more * 10))}%`,
                          }}
                        />
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </>
        )}
        <p
          className="person-state"
          data-bad={(!ready && !above) || (!friend && !!enemy) || undefined}
        >
          {above
            ? text.above
            : !ready
              ? one.until === null
                ? text.grounded
                : text.hurt(Math.ceil(one.until - company.day))
              : friend
                ? text.friends(firstName(friend.person))
                : enemy
                  ? text.enemies(firstName(enemy.person))
                  : flights > 0
                    ? text.flown(flights)
                    : tests > 0
                      ? text.passed(tests)
                      : ''}
        </p>
      </div>
    </li>
  );
}

/** A battery that runs down: green, then yellow, then red. */
function Tired({ value }: { value: number }) {
  const left = 1 - value;
  const state = value >= CREW.worn - 0.1 ? 'worn' : value >= CREW.tired ? 'tired' : 'fresh';
  return (
    <div className="battery" data-state={state}>
      <meter className="sr-only" min={0} max={1} value={left} aria-label={text.fresh} />
      <span>
        <i style={{ width: `${String(Math.max(5, left * 100))}%` }} />
      </span>
      {state !== 'fresh' && <em>{text.tired}</em>}
    </div>
  );
}

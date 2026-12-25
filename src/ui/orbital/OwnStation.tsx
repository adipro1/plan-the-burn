import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  type Damage,
  EVENTS,
  type GuestKey,
  MODULES,
  MODULE_INFOS,
  type ModuleKey,
  STATION,
} from '../../data/company/orbital.ts';
import { corpsOf } from '../../game/company/astronauts/crew.ts';
import type { Orbital } from '../../game/company/orbital/state.ts';
import type { Company } from '../../game/company/state.ts';
import {
  answerEvent,
  beginWalk,
  chanceOf,
  chooseModule,
  closeEvent,
  comeHome,
  daysLeft,
  lettersOf,
  moduleClosed,
  orbitalOf,
  powerOf,
  researchOf,
  seeModule,
  usageOf,
  walkers,
} from '../../game/company/orbital/station.ts';
import { SITES } from '../../game/company/orbital/spacewalk.ts';
import type { StationLook, StationRoom } from '../../render/land/own/orbital/StationRoom.ts';
import { placeOf, troubleAt } from '../../render/land/own/orbital/cast.ts';
import type { RoomKey } from '../../render/land/own/orbital/layout.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { firstName } from '../../text/astronauts.ts';
import { orbitalText as text } from '../../text/orbital.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Face, type Mood } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import type { SceneProps } from '../astronauts/Astronauts.tsx';
import { Portrait } from '../astronauts/looks.tsx';
import { shot } from '../audio/engine.ts';
import { kg, million, percent } from '../format.ts';
import { useEscape } from '../flight/useEscape.ts';
import { Ask, Odds, Said, useCover } from './Ask.tsx';
import { GuestLetters, GuestNow, GuestTold, hasGuestCard } from './Guests.tsx';
import { SpaceWalk } from './SpaceWalk.tsx';
import type { OrbitStage } from './stage.ts';
import '../crew/crew.css';
import '../flight/flight.css';
import '../flight/meet.css';
import './words.ts';
import './orbital.css';

/** Nobody says this about themselves. Toni does. */
const ABOUT_THEM: ReadonlySet<string> = new Set([
  'birthday',
  'homesick',
  'quarrel',
  'guitar',
  'smudge',
]);

type Panel = 'grow' | 'letters' | 'walk' | { readonly person: string } | null;

/** The own station: looked at, lived in, and repaired. The saved state says what is shown. */
export function OwnStation({
  company,
  act,
  stage,
  onClose,
  onBuild,
}: SceneProps & {
  readonly stage: OrbitStage;
  readonly onClose: () => void;
  /** To the workshop with the next module, if the hall is free. */
  readonly onBuild?: () => void;
}) {
  const walk = company.orbital?.walk;
  if (walk)
    return (
      <SpaceWalk
        key={JSON.stringify(walk.plan)}
        company={company}
        act={act}
        stage={stage}
        walk={walk}
      />
    );
  return <Station company={company} act={act} stage={stage} onClose={onClose} onBuild={onBuild} />;
}

function lookOf(company: Company): StationLook {
  const { orbital } = company;
  const { crew } = corpsOf(company);
  const mood = (person: string) => crew.find((one) => one.person === person)?.mood ?? 0.6;
  const visit = orbital?.visit;
  const above = visit && ['up', 'trouble', 'told'].includes(visit.stage) ? visit : null;
  const event = orbital?.event ?? null;
  const hurt = event && (event.key === 'wing' || event.key === 'antenna') ? [event.key] : [];
  return {
    modules: orbital?.modules ?? [],
    arriving: orbital?.fresh ?? null,
    people: [
      ...(orbital?.residents ?? []).map(({ person }) => ({ key: person, mood: mood(person) })),
      ...(above ? above.crew.map((person) => ({ key: person, mood: mood(person) })) : []),
      ...(above ? [{ key: above.guest, mood: above.stage === 'trouble' ? 0.2 : 0.8 }] : []),
    ],
    broken: [...(orbital?.broken ?? []), ...hurt],
    event,
    guest: above?.guest ?? null,
    trouble: above?.stage === 'trouble',
    accent: liveryOf(company).accent,
  };
}

function useStation(
  stage: OrbitStage,
  look: StationLook,
  onDocked: () => void,
): StationRoom | null {
  const [room, setRoom] = useState<StationRoom | null>(null);
  const now = useEffectEvent(() => look);
  const docked = useEffectEvent(onDocked);
  const key = look.modules.join(' ');
  useEffect(() => {
    let wanted = true;
    stage
      .host(async (gl, screen) => {
        const { StationRoom: Scene } = await import('../../render/land/own/orbital/StationRoom.ts');
        const made = await Scene.make(gl, screen, stage.space, {
          ...now(),
          modules: key.split(' ').filter(Boolean) as ModuleKey[],
        });
        if (!wanted) {
          made.dispose();
          return null;
        }
        made.rehearse(gl, screen);
        made.onDocked = () => docked();
        made.onSound = (what) =>
          shot(what === 'puff' ? 'parting' : what === 'touch' ? 'snap-metal' : 'lever', {
            gain: what === 'puff' ? 0.05 : 0.8,
          });
        return made;
      })
      .then((made) => {
        if (wanted && made) setRoom(made);
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      wanted = false;
      setRoom(null);
    };
  }, [stage, key]);
  return room;
}

function Station({
  company,
  act,
  stage,
  onClose,
  onBuild,
}: SceneProps & {
  stage: OrbitStage;
  onClose: () => void;
  onBuild: (() => void) | undefined;
}) {
  const orbital = company.orbital;
  const look = lookOf(company);
  const { event, people, modules, arriving, trouble, guest } = look;
  const [wants, setWants] = useState<'outside' | 'inside'>(
    people.length > 0 ? 'inside' : 'outside',
  );
  const [near, setNear] = useState<RoomKey | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [plan, setPlan] = useState<ModuleKey | null>(null);
  const [bottom, setBottom] = useState(0);
  /** The guest whose adventure has been read. The review comes some days later. */
  const [read, setRead] = useState<GuestKey | null>(null);
  const room = useStation(stage, look, () => {
    act(seeModule());
    play('win');
  });
  // What happens decides where to look.
  const about = event ?? orbital?.told;
  const { visit } = orbital ?? {};
  const news = visit?.stage === 'told' && read !== visit.guest ? visit : null;
  const scene = about
    ? placeOf(about, modules)
    : (trouble || news) && guest
      ? troubleAt(guest, modules)
      : undefined;
  const outside =
    panel === 'grow' || panel === 'walk' || arriving !== null || scene === null
      ? true
      : scene !== undefined
        ? false
        : wants === 'outside';
  const close = scene ?? (outside ? null : near);
  const talks = orbital?.told ? orbital.told.who[0] : null;
  useEffect(() => {
    if (!room) return;
    room.show(look);
    const plans = panel === 'grow';
    room.aim(
      {
        view: outside ? 'outside' : 'inside',
        near: close ?? null,
        plans,
        chosen: plans ? plan : null,
      },
      bottom,
    );
  });
  useEscape(() => {
    if (panel) setPanel(null);
    else if (near) setNear(null);
    else onClose();
  });
  if (!orbital) return null;
  const broken = orbital.broken[0];
  const letters = lettersOf(company).length;
  const calm =
    !event && !orbital.told && !hasGuestCard(visit ?? null) && news === null && panel === null;

  const card = (): ReactNode => {
    if (arriving) return null;
    if (event) {
      const [a, b] = event.who;
      const words = text.events[event.key];
      const toni = ABOUT_THEM.has(event.key);
      return (
        <Ask
          key={`${event.key} ${String(event.day)}`}
          face={
            toni ? (
              <Face portrait="toni" mood="calm" />
            ) : (
              <Portrait
                person={a}
                mood={event.key === 'birthday' || event.key === 'tomatoes' ? 'happy' : 'worried'}
                suited
              />
            )
          }
          name={toni ? 'Toni' : firstName(a)}
          says={words.says(firstName(a), b ? firstName(b) : '')}
          cover={setBottom}
          onAnswer={(key) => {
            const said = key === '1' ? 1 : 0;
            if (!act(answerEvent(said))) return;
            play('confirm');
            // Somebody has to go outside, so the next question is who.
            const walks =
              event.key === 'telescope' ? said === 0 : EVENTS[event.key].choices[said].well.walk;
            if (walks) setPanel('walk');
          }}
          options={words.answers.map(({ name, price }, i) => {
            const chance = chanceOf(company, event, i === 1 ? 1 : 0);
            return {
              key: String(i),
              name,
              price,
              more: chance < 1 && (
                <Odds
                  chance={chance}
                  words={text.odds(firstName(a), percent(Math.round(chance * 100) / 100))}
                />
              ),
            };
          })}
        />
      );
    }
    if (orbital.told) {
      const { key, choice, well, who } = orbital.told;
      const [a, b] = who;
      const words = text.events[key].answers[choice];
      const say = well ? words.well : (words.badly ?? words.well);
      return (
        <Said
          face={<Portrait person={a} mood={well ? 'happy' : 'worried'} suited />}
          good={well}
          cover={setBottom}
          onClose={() => act(closeEvent())}
        >
          {say(firstName(a), b ? firstName(b) : '')}
        </Said>
      );
    }
    if (hasGuestCard(visit ?? null))
      return <GuestNow company={company} act={act} cover={setBottom} />;
    if (news)
      return <GuestTold visit={news} cover={setBottom} onClose={() => setRead(news.guest)} />;
    if (panel === 'grow')
      return (
        <Grow
          company={company}
          act={act}
          plan={plan}
          onPlan={setPlan}
          cover={setBottom}
          onClose={() => setPanel(null)}
        />
      );
    if (panel === 'walk' && broken)
      return (
        <WhoGoes
          company={company}
          act={act}
          damage={broken}
          cover={setBottom}
          onClose={() => setPanel(null)}
        />
      );
    if (panel === 'letters')
      return <GuestLetters company={company} act={act} onClose={() => setPanel(null)} />;
    if (panel !== null && typeof panel === 'object')
      return (
        <Resident
          company={company}
          act={act}
          person={panel.person}
          cover={setBottom}
          onClose={() => setPanel(null)}
        />
      );
    return null;
  };

  const left = MODULES.filter((key) => !modules.includes(key));
  const builds = orbital.next !== null && onBuild !== undefined;
  const first = broken ? 'walk' : letters > 0 && !visit ? 'letters' : orbital.next ? null : 'grow';
  const buttons: readonly (readonly [Exclude<Panel, object | null>, string])[] = [
    ...(broken && walkers(company).length > 0 ? [['walk', text.repair] as const] : []),
    ...(letters > 0 && !visit ? [['letters', text.letters(letters)] as const] : []),
    ...(left.length > 0 ? [['grow', orbital.next ? text.change : text.grow] as const] : []),
  ];
  return (
    <div className="orbital" data-ready={room !== null || undefined}>
      {room && !outside && !arriving && (
        <Tags
          room={room}
          near={close ?? null}
          people={people.map(({ key }) => key)}
          onPerson={(person) =>
            corpsOf(company).crew.some((one) => one.person === person) &&
            calm &&
            setPanel({ person })
          }
          onRoom={(key) => calm && setNear(near === key ? null : key)}
        />
      )}
      <Gauges company={company} />
      <nav className="orbital-views">
        {calm && !arriving && (
          <fieldset className="orbital-switch land-panel">
            {(['inside', 'outside'] as const).map((one) => (
              <button
                key={one}
                type="button"
                aria-pressed={wants === one}
                onClick={() => {
                  setWants(one);
                  setNear(null);
                }}
              >
                {text[one]}
              </button>
            ))}
          </fieldset>
        )}
        <SideButton onClick={onClose}>{text.leave}</SideButton>
      </nav>
      {arriving && room && (
        <output className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl">
          {text.arrives(text.modules[arriving].name)}
        </output>
      )}
      {room && card()}
      {room && calm && !arriving && talks === null && (
        <footer className="orbital-foot">
          <Toni company={company} />
          <div className="orbital-buttons">
            {near && <SideButton onClick={() => setNear(null)}>{text.back}</SideButton>}
            {buttons.toReversed().map(([key, name]) =>
              key === first ? (
                <MainButton key={key} onClick={() => setPanel(key)}>
                  {name}
                </MainButton>
              ) : (
                <SideButton key={key} onClick={() => setPanel(key)}>
                  {name}
                </SideButton>
              ),
            )}
            {builds &&
              (first === null ? (
                <MainButton onClick={onBuild}>{text.toHall}</MainButton>
              ) : (
                <SideButton onClick={onBuild}>{text.toHall}</SideButton>
              ))}
          </div>
        </footer>
      )}
    </div>
  );
}

/** Whoever comes for a week brings along what they eat. */
const hasVisit = ({ visit }: Pick<Orbital, 'visit'>): boolean =>
  visit !== null && ['up', 'trouble', 'told'].includes(visit.stage);

/** What Toni has to say when nobody asks for anything. */
function Toni({ company }: { company: Company }) {
  const orbital = orbitalOf(company);
  const days = daysLeft(orbital);
  const { food, air } = usageOf(orbital);
  const damage = orbital.broken[0];
  // Whoever comes for a week brings along what they eat.
  const isVisited =
    orbital.visit !== null && ['up', 'trouble', 'told'].includes(orbital.visit.stage);
  const words =
    orbital.residents.length === 0
      ? isVisited
        ? text.visited
        : orbital.modules.includes('living')
          ? text.empty
          : text.nobody
      : days <= STATION.reminds
        ? text.low(days, orbital.food / food < orbital.air / air ? 'food' : 'air')
        : damage
          ? text.broken[damage]
          : orbital.next
            ? text.waits(text.modules[orbital.next].name)
            : text.research(million(researchOf(company)));
  const worried = days <= STATION.reminds || damage !== undefined;
  return (
    <p className="orbital-toni land-panel">
      <span>
        <Face portrait="toni" mood={worried ? 'worried' : 'calm'} />
      </span>
      {words}
    </p>
  );
}

const daysOf = (kilos: number, each: number) => (each > 0 ? Math.floor(kilos / each) : Infinity);

function Gauges({ company }: { company: Company }) {
  const orbital = orbitalOf(company);
  const { food, air } = usageOf(orbital);
  const { makes, needs } = powerOf(orbital);
  const { crew } = corpsOf(company);
  const moods = orbital.residents.map(
    ({ person }) => crew.find((one) => one.person === person)?.mood ?? 0.5,
  );
  const mood = moods.reduce((all, one) => all + one, 0) / Math.max(1, moods.length);
  const [eats, breathes] = [daysOf(orbital.food, food), daysOf(orbital.air, air)];
  // Nobody eats it now, so there are no days to count.
  const stays = orbital.residents.length === 0;
  const rows: readonly (readonly [string, number, string, boolean])[] = [
    [
      text.needs.food,
      Math.min(1, stays ? orbital.food / 400 : eats / 200),
      stays ? kg(orbital.food) : text.days(eats),
      eats <= STATION.reminds,
    ],
    [
      text.needs.air,
      Math.min(1, stays ? orbital.air / 400 : breathes / 200),
      stays ? kg(orbital.air) : text.days(breathes),
      breathes <= STATION.reminds,
    ],
    [text.needs.power, Math.min(1, makes / needs), text.powerOf(makes, needs), makes < needs],
    ...(moods.length > 0
      ? [[text.needs.mood, mood, text.moodWord(mood), mood < 0.35] as const]
      : []),
  ];
  return (
    <section className="orbital-gauges land-panel" aria-label={text.title}>
      <h1 className="text-lg">{text.title}</h1>
      <dl>
        {(stays && hasVisit(orbital) ? rows.slice(2) : rows).map(([name, share, words, low]) => (
          <div key={name} data-low={low || undefined}>
            <dt>{name}</dt>
            <dd>
              <i style={{ width: `${String(Math.max(0.03, share) * 100)}%` }} />
            </dd>
            <dd>{words}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Names over people and rooms. They follow what is drawn, without React. */
function Tags({
  room,
  people,
  near,
  onPerson,
  onRoom,
}: {
  room: StationRoom;
  people: readonly string[];
  near: RoomKey | null;
  onPerson: (person: string) => void;
  onRoom: (key: RoomKey) => void;
}) {
  const tags = useRef(new Map<string, HTMLElement>());
  useEffect(() => {
    let frame = 0;
    const write = () => {
      frame = requestAnimationFrame(write);
      for (const list of [room.people, room.places])
        for (const { key, x, y } of list) {
          const one = tags.current.get(key);
          if (one)
            Object.assign(one.style, {
              left: `${(x * 100).toFixed(2)}%`,
              top: `${(y * 100).toFixed(2)}%`,
            });
        }
    };
    write();
    return () => cancelAnimationFrame(frame);
  }, [room]);
  const keep = (key: string) => (one: HTMLElement | null) => {
    if (one) tags.current.set(key, one);
    else tags.current.delete(key);
  };
  return (
    <div className="orbital-tags" data-near={near ?? undefined}>
      {room.places
        .filter(({ key }) => key !== 'power' && near === null)
        .map(({ key }) => (
          <button
            key={key}
            ref={keep(key)}
            type="button"
            className="orbital-room"
            data-room={key}
            aria-label={text.look(text.modules[key as RoomKey].name)}
            onClick={() => onRoom(key as RoomKey)}
          >
            <span>{text.modules[key as RoomKey].name}</span>
          </button>
        ))}
      {people.map((person) => (
        <button
          key={person}
          ref={keep(person)}
          type="button"
          className="orbital-person"
          aria-label={text.person(nameOf(person))}
          onClick={() => onPerson(person)}
        >
          <span>{nameOf(person)}</span>
        </button>
      ))}
    </div>
  );
}
const nameOf = (key: string): string =>
  text.guests.people[key as keyof typeof text.guests.people]?.short ?? firstName(key);

function Resident({
  company,
  act,
  person,
  cover,
  onClose,
}: SceneProps & { person: string; cover: (pixels: number) => void; onClose: () => void }) {
  const card = useCover(cover);
  const one = corpsOf(company).crew.find((other) => other.person === person);
  const lives = company.orbital?.residents.find((other) => other.person === person);
  if (!one || !lives) return null;
  const mood: Mood = one.mood > 0.6 ? 'happy' : one.mood > 0.35 ? 'calm' : 'worried';
  return (
    <section ref={card} className="orbital-card land-sheet">
      <span className="orbital-card-face">
        <Portrait person={person} mood={mood} suited />
      </span>
      <div className="flex-1">
        <h1 className="text-xl">{firstName(person)}</h1>
        <p className="text-muted">
          {text.since(company.day - lives.since)}, {text.moodWord(one.mood)}
        </p>
        <p className="text-sm text-muted">{text.homeAbout}</p>
      </div>
      <SideButton onClick={() => act(comeHome([person])) && onClose()}>{text.home}</SideButton>
      <MainButton onClick={onClose}>{text.fine}</MainButton>
    </section>
  );
}

/** Whoever has the better hands is not always the one with the better nerves. */
function WhoGoes({
  company,
  act,
  damage,
  cover,
  onClose,
}: SceneProps & { damage: Damage; cover: (pixels: number) => void; onClose: () => void }) {
  const card = useCover(cover);
  const crew = walkers(company);
  const [chosen, setChosen] = useState(
    () => crew.toSorted((a, b) => b.skills.hands - a.skills.hands)[0]?.person ?? '',
  );
  const mate = crew
    .filter((one) => one.person !== chosen)
    .toSorted((a, b) => b.skills.hands - a.skills.hands)[0];
  const { walk } = text;
  return (
    <section ref={card} className="orbital-sheet land-sheet">
      <header>
        <div className="flex-1">
          <h1 className="text-2xl">{walk.who}</h1>
          <p className="text-muted">
            {walk.about[damage]} {walk.site(SITES[damage].way)}.
          </p>
        </div>
        <SideButton onClick={onClose}>{walk.later}</SideButton>
        <MainButton onClick={() => act(beginWalk(damage, chosen)) && play('confirm')}>
          {walk.go(firstName(chosen))}
        </MainButton>
      </header>
      <ul className="orbital-crew">
        {crew.map(({ person, skills, mood }) => (
          <li key={person}>
            <button
              type="button"
              aria-pressed={person === chosen}
              onClick={() => setChosen(person)}
            >
              <span className="orbital-card-face">
                <Portrait person={person} mood={mood > 0.45 ? 'calm' : 'worried'} suited />
              </span>
              <span className="min-w-0 flex-1">
                <b className="title">{firstName(person)}</b>
                <Meter name={walk.hands} value={skills.hands} />
                <Meter name={walk.nerve} value={skills.nerve} />
              </span>
            </button>
          </li>
        ))}
        <li className="orbital-mate">{mate ? walk.watches(firstName(mate.person)) : walk.alone}</li>
      </ul>
    </section>
  );
}
function Meter({ name, value }: { name: string; value: number }) {
  return (
    <span className="orbital-meter">
      {name}
      <span>
        <span className="sr-only">{`${String(Math.round(value))} / 10`}</span>
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} data-on={i < Math.round(value) || undefined} />
        ))}
      </span>
    </span>
  );
}

/** What the next rocket could bring. In the picture it already hangs there, made of light. */
function Grow({
  company,
  act,
  plan,
  onPlan,
  cover,
  onClose,
}: SceneProps & {
  plan: ModuleKey | null;
  onPlan: (key: ModuleKey | null) => void;
  cover: (pixels: number) => void;
  onClose: () => void;
}) {
  const card = useCover(cover);
  const orbital = orbitalOf(company);
  const open = plan !== null && moduleClosed(company, plan) === null;
  return (
    <section ref={card} className="orbital-sheet land-sheet">
      <header>
        <div className="flex-1">
          <h1 className="text-2xl">{text.grow}</h1>
          <p className="text-muted">{text.growAbout}</p>
        </div>
        <SideButton onClick={onClose}>{text.close}</SideButton>
        <MainButton
          disabled={!open}
          onClick={() => {
            if (!act(chooseModule(plan))) return;
            play('sign');
            onClose();
          }}
        >
          {text.choose(plan ? text.modules[plan].name : text.modules.living.name)}
        </MainButton>
      </header>
      <ul className="orbital-modules">
        {MODULES.map((key) => {
          const info = MODULE_INFOS[key];
          const why = moduleClosed(company, key);
          const has = orbital.modules.includes(key);
          const { beds, holds, power, food, mood } = info;
          return (
            <li key={key}>
              <button
                type="button"
                disabled={why !== null}
                aria-pressed={plan === key}
                onClick={() => {
                  onPlan(key);
                  play('tap');
                }}
              >
                <ModuleSign name={key} />
                <b className="title">{text.modules[key].name}</b>
                <span>{text.modules[key].about}</span>
                <small>
                  {has
                    ? text.has
                    : why !== null
                      ? text.later
                      : [
                          power < 0 ? text.gives.makes(-power) : text.gives.takes(power),
                          ...(beds ? [text.gives.beds(beds)] : []),
                          ...(food ? [text.gives.food] : []),
                          ...(mood && !food ? [text.gives.mood] : []),
                          ...(holds && !beds ? [text.gives.holds(kg(holds))] : []),
                        ].join(', ')}
                </small>
                {!has && why === null && (
                  <small className="orbital-price">
                    {orbital.next === key
                      ? text.chosen
                      : text.facts(kg(info.mass), million(info.price), info.days)}
                  </small>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Small drawings of the pieces, as they look on the station. */
function ModuleSign({ name }: { name: ModuleKey }) {
  const pictures: Readonly<Record<ModuleKey, ReactNode>> = {
    living: (
      <>
        <path d="M12 17l6-5h48l6 5v18l-6 5H18l-6-5Z" fill="#f1f0ea" />
        <path d="M15 14.500v23l3 2.500V12Z" fill="#2f7fd0" />
        <g fill="#ffd9a0" stroke="#17171a" strokeWidth="2.500">
          <circle cx="29" cy="26" r="4" />
          <circle cx="42" cy="26" r="4" />
          <circle cx="55" cy="26" r="4" />
        </g>
      </>
    ),
    power: (
      <>
        <path
          d="M40 48V18M44 48V18M40 44l4-6-4-6 4-6-4-6"
          stroke="#a5b3c4"
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M6 20L36 8l3 9L9 29ZM48 13L78 1l3 9-30 12Z"
          fill="#2c4fae"
          stroke="#e4e4e0"
          strokeWidth="1.500"
        />
        <path d="M37 9h11v10H37Z" fill="#f1f0ea" />
      </>
    ),
    greenhouse: (
      <>
        <path d="M27 14h30v26l-4 6H31l-4-6Z" fill="#f1f0ea" />
        <path d="M27 14q15-14 30 0Z" fill="#ff7ad8" />
        <path d="M27 37h30v3H27Z" fill="#3fae6a" />
        <path d="M33 19h7v14h-7ZM44 19h7v14h-7Z" fill="#ff7ad8" stroke="#17171a" strokeWidth="2" />
      </>
    ),
    cupola: (
      <>
        <path d="M30 6h24v7H30Z" fill="#d3d6da" />
        <path d="M22 13h40v8H22Z" fill="#f1f0ea" />
        <path d="M22 21h40L53 42H31Z" fill="#17375e" stroke="#f1f0ea" strokeWidth="3" />
        <path d="M36 21l3 21M48 21l-3 21" stroke="#f1f0ea" strokeWidth="2.500" />
        <path d="M34 26l4 10" stroke="#7fd0f5" strokeWidth="2" />
      </>
    ),
    dock: (
      <>
        <path d="M14 17l5-5h34l5 5v18l-5 5H19l-5-5Z" fill="#f1f0ea" />
        <path d="M18 13v26l3 1V12Z" fill="#ffa51e" />
        <path d="M58 18h7v16h-7Z" fill="#39465c" />
        <path d="M65 16h4v20h-4Z" fill="#a5b3c4" />
        <circle cx="62" cy="12" r="2.500" fill="#43d692" />
        <g fill="#ffd9a0" stroke="#17171a" strokeWidth="2.500">
          <circle cx="31" cy="26" r="4" />
          <circle cx="45" cy="26" r="4" />
        </g>
      </>
    ),
  };
  return (
    <svg viewBox="0 0 84 50" aria-hidden="true">
      {pictures[name]}
    </svg>
  );
}

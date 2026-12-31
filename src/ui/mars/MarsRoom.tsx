import {
  type ComponentType,
  type ReactNode,
  Suspense,
  useEffect,
  useEffectEvent,
  useState,
} from 'react';
import type { MarsKind } from '../../data/company/mars.ts';
import type { Change } from '../../game/company/engine.ts';
import {
  answerLanding,
  answerLetter,
  answerVoyage,
  chooseDriver,
  drawRover,
  driveOrder,
  orderYard,
  readNews,
  readPicture,
  signNames,
  startDrive,
} from '../../game/company/mars/agency.ts';
import type { DriveState } from '../../game/company/mars/drive.ts';
import type { Voyage } from '../../game/company/mars/state.ts';
import { flyVoyage, type VoyageAsk } from '../../game/company/mars/voyage.ts';
import { technologyText } from '../../text/agency.ts';
import { marsRoomText as text } from '../../text/mars-room.ts';
import { Face } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { useEscape } from '../flight/useEscape.ts';
import { million, monthDay } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Answered, Arrive, Told } from './Arrive.tsx';
import { Bench } from './Bench.tsx';
import { CraftList, type RoomTime, Shift, TopLine } from './Beside.tsx';
import { Call } from './Call.tsx';
import { OwnRover } from './draw/Craft.tsx';
import { hex } from './draw/Rover.tsx';
import { Album, Orders, Picture, River, shownDrive, Waiting } from './DriveCards.tsx';
import { Letter } from './Letter.tsx';
import { SkyMap } from './map/SkyMap.tsx';
import { Plate } from './Plate.tsx';
import { Ribbon } from './Ribbon.tsx';
import { isRover, Send } from './Send.tsx';
import { mapOf, type MarsView, radioMinutes } from './view.ts';
import { Yard } from './Yard.tsx';
import '../crew/crew.css';
import '../flight/flight.css';
import './mars-room.css';

/** The films that belong to the room. They are loaded only when one is shown. */
export interface Films {
  readonly Swing: ComponentType<{ voyage: Voyage; choice: string; onDone: () => void }>;
  readonly Orbit: ComponentType<{ voyage: Voyage; onDone: () => void }>;
  readonly Bounce: ComponentType<LandingProps>;
  readonly Crane: ComponentType<LandingProps>;
  readonly Touch: ComponentType<LandingProps>;
  readonly Drive: ComponentType<{ state: DriveState; leg: number | null; onDone: () => void }>;
}
interface LandingProps {
  voyage: Voyage;
  onAnswer: (choice: string) => void;
  onDone: () => void;
}

export type Panel = 'send' | 'bench' | 'yard' | 'letter' | 'plate' | 'album' | null;
/** A film that plays now, with the craft as it was when it began. */
type Film =
  | { readonly key: 'swing'; readonly voyage: Voyage; readonly choice: string }
  | { readonly key: 'land'; readonly voyage: Voyage };
interface Said {
  readonly words: string;
  readonly outcome: 'right' | 'wrong';
}

/** The words for what an answer has brought: the craft before it against the craft after it. */
function saidOf({ plan, choices, name }: Voyage, ask: VoyageAsk, choice: string): Said {
  const before = flyVoyage(plan, choices);
  const after = flyVoyage(plan, [...choices, choice]);
  const fuel = before.fuel - after.fuel;
  const health = before.health - after.health;
  if (after.lost) return { words: text.answered.lost(name), outcome: 'wrong' };
  if (ask === 'storm')
    return {
      words: [
        text.answered.storm(name, fuel, health),
        ...(after.earns > 0 ? [text.answered.pays(million(after.earns))] : []),
      ].join(' '),
      outcome: health > 0.25 ? 'wrong' : 'right',
    };
  if (ask === 'course')
    return { words: text.answered.course(name, fuel), outcome: fuel > 0.35 ? 'wrong' : 'right' };
  const hurt = health > 0.02 || Math.abs(plan.off) > 50;
  return {
    words: text.answered.swing(name, fuel, hurt, health),
    outcome: health > 0.02 ? 'wrong' : 'right',
  };
}

interface RoomProps {
  readonly view: MarsView;
  readonly accent: number;
  readonly money: number;
  readonly time: RoomTime;
  readonly films: Films;
  /** What the rover saw at the end of one order. */
  readonly photo: (state: DriveState, leg: number) => Promise<string | null>;
  readonly act: (change: Change) => boolean;
  /** Why the last action was refused, in words. */
  readonly why: string | null;
  /** Something on the land needs the player, so no day passes. */
  readonly waits: boolean;
  /** The film is over, and the land comes back behind the room. `then` runs while it is dark. */
  readonly onHome: (then: () => void) => void;
  readonly onClose: () => void;
  readonly onBuild: (kind: MarsKind) => void;
  /** To the lab, where the missing idea is found. */
  readonly onLab: () => void;
  /** What is open at once, because the guide on the land has sent the player here. */
  readonly at?: Panel | 'drive';
}

/** The Mars room. The saved state says what is shown; only which card is open belongs to the screen. */
export function MarsRoom(props: RoomProps) {
  return (
    <OwnRover value={props.view.mars.rover ?? null}>
      <Room {...props} />
    </OwnRover>
  );
}

function Room({
  view,
  accent,
  money,
  time,
  films,
  photo,
  act,
  why,
  waits,
  onHome,
  onClose,
  onBuild,
  onLab,
  at = null,
}: RoomProps) {
  const [panel, setPanel] = useState<Panel>(at === 'drive' ? null : at);
  const [film, setFilm] = useState<Film | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const [bottom, setBottom] = useState(0);
  /** The player stands beside the rover. */
  const [there, setThere] = useState(view.drive?.now.unseen === true || at === 'drive');
  const [seen, setSeen] = useState<number | null>(null);
  const { mars, day, call, landing, drive } = view;
  const paint = hex(accent);
  const back = () => setPanel(null);
  const begin = useEffectEvent(() => {
    if (at === 'drive' && !drive) act(startDrive());
  });
  useEffect(() => {
    const timer = setTimeout(() => begin(), 0);
    return () => clearTimeout(timer);
  }, []);
  const take = (leg: number) => (drive ? photo(drive.state, leg) : Promise.resolve(null));
  const asked = call ?? landing ?? mars.told;
  const stays = asked !== null || drive?.now.unseen === true;
  /** Escape closes what lies on top. A question stays until it has its answer. */
  const leave = () => {
    if (film) return;
    if (said) return setSaid(null);
    if (call || landing) return;
    if (mars.told) return void act(readNews());
    if (panel) return back();
    if (there) return onHome(() => setThere(false));
    if (!stays) onClose();
  };
  useEscape(leave);

  if (film) {
    const { voyage } = film;
    const end = () => onHome(() => setFilm(null));
    const answer = (choice: string) => {
      if (!act(answerLanding(voyage.id, choice))) return;
      const { landing: down } = voyage;
      // The film goes on to its end, although the rules may be done with this craft already.
      if (down)
        setFilm({
          key: 'land',
          voyage: { ...voyage, landing: { ...down, choices: [...down.choices, choice] } } as Voyage,
        });
    };
    const by = voyage.landing?.by;
    const Landing = by === 'crane' ? films.Crane : by === 'bounce' ? films.Bounce : films.Touch;
    return (
      <div className="mars-room" data-film>
        <Suspense fallback={<p className="mars-signal-wait">{text.arrive.loading}</p>}>
          {film.key === 'swing' ? (
            <films.Swing voyage={voyage} choice={film.choice} onDone={end} />
          ) : by ? (
            <Landing voyage={voyage} onAnswer={answer} onDone={end} />
          ) : (
            <films.Orbit
              voyage={voyage}
              onDone={() => {
                act(answerLanding(voyage.id, 'go'));
                end();
              }}
            />
          )}
        </Suspense>
      </div>
    );
  }

  if (drive && there && !asked) {
    const { now } = drive;
    const state = shownDrive(now);
    const leg = drive.state.legs.at(-1);
    const came = now.unseen === true;
    const waiting = now.until !== null;
    const last = drive.state.legs.length - 1;
    const shows = came && seen !== last;
    const photos = state.legs.filter(({ found }) => found.length > 0).length;
    if (waiting) {
      return (
        <div className="mars-room">
          <MapWithClock {...{ view, bottom, money, time, waits, onClose: () => onHome(onClose) }} />
          <Waiting
            minutes={radioMinutes(mars, day)}
            days={(now.until ?? day) - day}
            cover={setBottom}
            onBack={onClose}
          />
        </div>
      );
    }
    return (
      <div className="mars-room" data-film>
        <Suspense fallback={<p className="mars-signal-wait">{text.arrive.loading}</p>}>
          <films.Drive
            state={came ? drive.state : state}
            leg={shows ? last : null}
            onDone={() => setSeen(last)}
          />
        </Suspense>
        {!shows && (
          <>
            <River state={came ? drive.state : state} name={now.plan.design.name} />
            <nav className="mars-drive-nav">
              {photos > 0 && (
                <SideButton onClick={() => setPanel('album')}>
                  {text.drive.albumOf(photos)}
                </SideButton>
              )}
              <SideButton onClick={() => onHome(() => setThere(false))}>{text.back}</SideButton>
            </nav>
          </>
        )}
        {panel === 'album' ? (
          <Album state={came ? drive.state : state} photo={take} onClose={back} />
        ) : came && leg && !shows ? (
          <Picture
            key={last}
            photo={() => take(last)}
            found={leg.found}
            trouble={leg.trouble}
            day={drive.state.days}
            end={drive.state.end}
            name={now.plan.design.name}
            cover={setBottom}
            onNext={() => {
              if (!act(readPicture())) return;
              play('confirm');
              if (drive.state.end) onHome(() => setThere(false));
            }}
          />
        ) : (
          !came &&
          state.next && (
            <Orders
              key={state.legs.length}
              question={state.next}
              cover={setBottom}
              onOrder={(key) => {
                if (!act(driveOrder(key))) return;
                play('confirm');
                // The day passes in front of the map, where the order can be seen on its way.
                onHome(() => time.run(true, time.speed));
              }}
            />
          )
        )}
      </div>
    );
  }

  const card = (): ReactNode => {
    if (said) return <Answered {...said} cover={setBottom} onClose={() => setSaid(null)} />;
    if (call) {
      const { voyage, question } = call;
      return (
        <Call
          key={`${String(voyage.id)} ${question.ask}`}
          voyage={voyage}
          question={question}
          accent={paint}
          cover={setBottom}
          onAnswer={(choice) => {
            const words = saidOf(voyage, question.ask, choice);
            if (!act(answerVoyage(voyage.id, choice))) return;
            play('confirm');
            setSaid(words);
            if (question.ask === 'swing')
              setFilm({
                key: 'swing',
                choice,
                voyage: { ...voyage, choices: [...voyage.choices, choice], call: null },
              });
          }}
        />
      );
    }
    if (landing)
      return (
        <Arrive
          key={landing.id}
          voyage={landing}
          accent={paint}
          cover={setBottom}
          onWatch={() => {
            play('confirm');
            setFilm({ key: 'land', voyage: landing });
          }}
        />
      );
    if (mars.told)
      return (
        <Told
          news={mars.told}
          accent={paint}
          twin={view.yard !== null}
          cover={setBottom}
          onClose={() => act(readNews())}
        />
      );
    if (panel === 'send')
      return (
        <Send
          view={view}
          accent={paint}
          cover={setBottom}
          onBuild={onBuild}
          onLab={onLab}
          onClose={back}
        />
      );
    if (panel === 'yard')
      return (
        <Yard
          view={view}
          accent={paint}
          cover={setBottom}
          why={why}
          onOrder={() => act(orderYard()) && play('sign')}
          onDriver={(person) => act(chooseDriver(person)) && play('confirm')}
          onClose={back}
        />
      );
    return null;
  };
  if (panel === 'bench' && !asked)
    return (
      <div className="mars-room">
        <Bench
          design={mars.rover}
          accent={accent}
          why={why}
          onDraw={(design) => {
            if (!act(drawRover(design))) return;
            play('sign');
            back();
          }}
          onClose={back}
        />
      </div>
    );

  const shown = card();
  return (
    <div className="mars-room">
      <MapWithClock {...{ view, bottom, money, time, waits, onClose: stays ? null : onClose }} />
      {!shown && <Shift />}
      {(!shown || call) && <CraftList view={view} accent={paint} />}
      {shown ?? (
        <Foot
          view={view}
          onOpen={setPanel}
          onLab={onLab}
          onDrive={() => {
            if (!drive && !act(startDrive())) return;
            play('confirm');
            setSeen(null);
            setThere(true);
          }}
        />
      )}
      {panel === 'letter' && mars.letter && !shown && (
        <Letter
          answer={mars.letter.answer}
          onAnswer={(answer) => act(answerLetter(answer))}
          onClose={back}
        />
      )}
      {panel === 'plate' && mars.names && !shown && (
        <Plate first={mars.names.first} onSign={(name) => act(signNames(name))} onClose={back} />
      )}
      {panel === 'album' && drive && !shown && (
        <Album state={shownDrive(drive.now)} photo={take} onClose={back} />
      )}
    </div>
  );
}

function MapWithClock({
  view,
  bottom,
  money,
  time,
  waits,
  onClose,
}: {
  view: MarsView;
  bottom: number;
  money: number;
  time: RoomTime;
  waits: boolean;
  onClose: (() => void) | null;
}) {
  return (
    <>
      <SkyMap view={mapOf(view)} day={view.day} bottom={Math.max(96, bottom)} />
      <TopLine day={view.day} money={money} time={time} onClose={onClose} />
      <Ribbon view={view} />
      {waits && onClose && (
        <output className="mars-waits land-sheet">
          {text.waits}
          <SideButton onClick={onClose}>{text.toLand}</SideButton>
        </output>
      )}
    </>
  );
}

/** What Toni says, and the one thing to do next. Everything else is a quiet button beside it. */
function Foot({
  view,
  onOpen,
  onLab,
  onDrive,
}: {
  view: MarsView;
  onOpen: (panel: Panel) => void;
  onLab: () => void;
  onDrive: () => void;
}) {
  const { mars, day, window, yard, drive, jobs, step } = view;
  const { letter, names, voyages, rover, onMars, swung } = mars;
  const ground = onMars.findLast(({ kind }) => isRover(kind));
  const sends = jobs.some(({ state }) => state === 'open');
  /** What the lab has to find out before anything can go. */
  const need = sends ? undefined : jobs.find(({ kind, lacks }) => lacks && kind !== 'asteroid');
  const underway = voyages.filter(({ stage }) => stage !== 'over');
  /** What the golden button does: the same as the guide on the land would say. */
  const main: Panel | 'drive' | 'lab' =
    step === 'letter'
      ? 'letter'
      : step === 'names'
        ? 'plate'
        : step === 'drive' || step === 'order'
          ? 'drive'
          : step === 'draw'
            ? 'bench'
            : step === 'yard' || step === 'driver'
              ? 'yard'
              : drive?.now.until != null || drive?.now.unseen
                ? 'drive'
                : sends
                  ? 'send'
                  : need && need.readyOn == null
                    ? 'lab'
                    : null;
  const all: readonly (readonly [Exclude<Panel, null> | 'drive' | 'lab', string, boolean])[] = [
    ['letter', letter?.answer == null ? text.letter.button : text.letter.old, letter !== undefined],
    ['plate', text.names.button, names !== undefined],
    [
      'drive',
      drive ? text.drive.button : text.drive.begin,
      ground !== undefined && !drive?.now.end,
    ],
    [
      'bench',
      rover ? text.bench.change : text.bench.button,
      view.draws && (!!rover || step === 'draw'),
    ],
    ['yard', text.yard.button, (yard !== null || view.sells) && !ground],
    ['send', text.send.button, jobs.length > 0],
    ['lab', text.send.lab, false],
    ['album', text.drive.album, !!drive?.now.end],
  ];
  // The golden one stands on the right, where the hand goes first.
  const buttons = all
    .filter(([key, , shown]) => shown || key === main)
    .toSorted(([a], [b]) => Number(b === main) - Number(a === main));
  const way = underway.toSorted((a, b) => a.arrives - b.arrives)[0];
  const { toni } = text;
  const says = ((): string => {
    if (main === 'drive') return toni.drive(ground?.name ?? '', !drive?.state.legs.length);
    if (main === 'letter') return toni.letter;
    if (main === 'plate') return toni.names;
    if (main === 'bench') return toni.draw;
    if (main === 'yard') return yard ? toni.driver : toni.yard;
    if (drive?.now.end) return toni.end;
    if (way)
      return way.kind === 'asteroid'
        ? toni.asteroid(way.name)
        : toni.way(way.name, way.arrives - day);
    if (need?.lacks) {
      const what = text.learn(need.lacks, technologyText(need.lacks).name);
      return need.readyOn == null ? toni.learns(what) : toni.learning(what, monthDay(need.readyOn));
    }
    if (swung === undefined && window.opens - day > 60) return toni.first;
    if (window.open) return toni.open(window.closes - day);
    return swung === undefined ? toni.window(window.best - day) : toni.closed(window.best - day);
  })();
  return (
    <footer className="mars-foot">
      <p className="mars-toni land-panel">
        <span className="mars-face">
          <Face portrait="toni" mood={main === 'send' || main === 'drive' ? 'happy' : 'calm'} />
        </span>
        {says}
      </p>
      <div>
        {buttons.toReversed().map(([key, name]) => {
          const Button = key === main ? MainButton : SideButton;
          return (
            <Button
              key={key}
              onClick={() => (key === 'drive' ? onDrive() : key === 'lab' ? onLab() : onOpen(key))}
            >
              {name}
            </Button>
          );
        })}
      </div>
    </footer>
  );
}

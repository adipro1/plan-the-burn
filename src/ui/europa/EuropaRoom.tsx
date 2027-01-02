import { Suspense, useEffect, useRef, useState } from 'react';
import type { Half } from '../../data/company/europa.ts';
import type { Change } from '../../game/company/engine.ts';
import {
  answerMina,
  answerShip,
  drawShip,
  moveShip,
  readShip,
  sendShip,
} from '../../game/company/europa/agency.ts';
import type { LetterKey } from '../../game/company/europa/state.ts';
import { HANDS, type LastHand, WORDS } from '../../game/company/europa/tour.ts';
import type { WayAnswer } from '../../game/company/europa/voyage.ts';
import { europaRoomText as text } from '../../text/europa-room.ts';
import { play } from '../agency/effects.ts';
import { useEscape } from '../flight/useEscape.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import type { RoomTime } from '../mars/Beside.tsx';
import { Album } from './Album.tsx';
import { Ask, Go } from './Ask.tsx';
import { Build } from './Build.tsx';
import type { EuropaFilms } from './films/types.ts';
import { MinaLetter } from './MinaLetter.tsx';
import { Top } from './pieces.tsx';
import { Told } from './Told.tsx';
import { Tour } from './Tour.tsx';
import { type DiveShot, type EuropaView, openDive, shotOf } from './view.ts';
import { Wall } from './Wall.tsx';
import { Way } from './Way.tsx';
import '../crew/crew.css';
import '../flight/flight.css';
import '../mars/mars-room.css';
import './europa-wall.css';
import './europa-room.css';
import './europa-week.css';
import './europa-album.css';
import './europa-tour.css';

/** What lies open because the player wants it. Everything else follows from the saved game. */
export type Panel = 'draw' | 'way' | 'album' | null;
/** A film that plays now, with what it needs from before its answer. */
type Film =
  | { readonly key: 'meet' | 'leave' | 'brake' | 'last' }
  | { readonly key: 'wing' | 'mars' | 'home'; readonly answer: WayAnswer }
  | { readonly key: 'dive'; readonly shot: DiveShot }
  | { readonly key: 'goodbye'; readonly hand: LastHand };

export interface RoomProps {
  readonly view: EuropaView;
  readonly money: number;
  readonly time: RoomTime;
  readonly films: EuropaFilms;
  /** The player stays beside the ship, and the years rush by. */
  readonly doze: boolean;
  readonly onDoze: (doze: boolean) => void;
  readonly act: (change: Change) => boolean;
  /** Why the last action was refused, in words. */
  readonly why: string | null;
  /** Something on the land needs the player, so no day passes. */
  readonly waits: boolean;
  /** The film is over, and the land comes back behind the room. `then` runs while it is dark. */
  readonly onHome: (then: () => void) => void;
  readonly onClose: () => void;
  readonly onMars: () => void;
  readonly onLab: () => void;
  readonly onBuild: (half: Half) => void;
  /** What is open at once, because the guide on the land has sent the player here. */
  readonly at?: 'draw' | 'letter' | 'album' | null;
}

/** The room of the ship. The saved state says what is shown. */
export function EuropaRoom(props: RoomProps) {
  const { view, act, onHome, onClose, onDoze, doze, at = null } = props;
  const { europa, tour, asks, letter } = view;
  const { design, told, stage } = europa;
  const [panel, setPanel] = useState<Panel>(at === 'letter' ? null : at);
  const [film, setFilm] = useState<Film | null>(null);
  const [met, setMet] = useState(false);
  /** The film of the last dive has been shown since the game was loaded. */
  const [dived, setDived] = useState(false);
  const [bottom, setBottom] = useState(0);
  /** A letter that waits for later, or whose answer is still being read. */
  const [later, setLater] = useState<LetterKey | null>(null);
  const [reads, setReads] = useState<LetterKey | null>(null);
  const shown = useFilm(view, film, met, dived);

  const draws = !design || (panel === 'draw' && view.draws);
  // At Jupiter nobody puts a letter before the ship. Its envelope lies there.
  const open = reads ?? (letter !== later && stage !== 'tour' ? letter : null);
  const quiet = !shown && !told && !asks;
  const overlay = quiet && (open !== null || (panel === 'album' && tour !== null));
  // The years wait while somebody reads, and then they go on as before.
  const reading = open !== null && quiet;
  const dozed = useRef(false);
  useEffect(() => {
    if (!reading || !doze) return;
    dozed.current = true;
    onDoze(false);
  }, [reading, doze, onDoze]);
  const closeLetter = () => {
    setLater(letter);
    setReads(null);
    if (dozed.current) onDoze(true);
    dozed.current = false;
  };
  /** Escape closes what lies on top. A question stays until it has its answer. */
  useEscape(() => {
    if (shown) return;
    if (told) return void act(readShip());
    if (asks) return;
    if (open) return closeLetter();
    if (panel && design) return setPanel(null);
    if (doze) return onDoze(false);
    if (!view.waits) onClose();
  });
  if (shown && design)
    return (
      <div className="mars-room eu-room" data-film>
        <Suspense fallback={<p className="mars-signal-wait">{text.loading}</p>}>
          <Playing
            film={shown}
            {...props}
            onFilm={setFilm}
            onEnd={(after) =>
              onHome(() => {
                if (shown.key === 'meet') setMet(true);
                if (shown.key === 'last') setDived(true);
                after?.();
                setFilm(null);
              })
            }
          />
        </Suspense>
      </div>
    );

  const answer = (key: string) => {
    if (!asks || asks === 'go') return;
    const { ask, options } = asks;
    const option = options.find((one) => one.key === key);
    if (!option || !act(answerShip(key))) return;
    play('confirm');
    setBottom(0);
    // What came of it is in the saved game by now, and the film reads it there.
    if (ask === 'wing' || ask === 'mars' || ask === 'earth')
      setFilm({
        key: ask === 'earth' ? 'home' : ask,
        answer: { key, well: true, dives: 0, health: 0 },
      });
    else if (ask === 'brake') setFilm({ key: 'brake' });
  };
  const card = told ? (
    <Told
      key={told}
      view={view}
      told={told}
      cover={setBottom}
      onClose={() => act(readShip()) && play('tap')}
    />
  ) : asks === 'go' ? (
    <Go view={view} cover={setBottom} onGo={() => setFilm({ key: 'leave' })} />
  ) : asks ? (
    <Ask key={asks.ask} view={view} question={asks} cover={setBottom} onAnswer={answer} />
  ) : null;

  const top = (
    <Top
      name={draws ? text.title : (design?.name ?? text.title)}
      money={props.money}
      day={view.day}
      time={stage === 'tour' || stage === 'over' || doze || card ? null : props.time}
      onMars={props.onMars}
      onClose={view.waits || stage === 'tour' ? null : onClose}
    />
  );
  return (
    <div className="mars-room eu-room" data-stage={stage}>
      {draws ? (
        <Wall
          design={design}
          why={props.why}
          onDraw={(next) => {
            if (!act(drawShip(next))) return;
            play('sign');
            setPanel(null);
          }}
          onClose={design ? () => setPanel(null) : onClose}
          back={design !== undefined}
        />
      ) : stage === 'build' && panel !== 'way' && design ? (
        <>
          <Build
            view={view}
            design={design}
            onDraw={() => setPanel('draw')}
            onLab={props.onLab}
            onBuild={props.onBuild}
            onLand={onClose}
            onWay={() => setPanel('way')}
          />
          {top}
        </>
      ) : tour && design ? (
        <>
          <Tour
            view={view}
            tour={tour}
            design={design}
            covered={card !== null || stage === 'over'}
            onMove={(key) => {
              const { next } = tour;
              if (next?.ask === 'button') {
                const hand = HANDS.find((one) => one === key);
                // The signal stops in the film, and only then the chapter is over.
                if (hand) setFilm({ key: 'goodbye', hand });
                return hand !== undefined;
              }
              const shot = shotOf(tour, key);
              if (!act(moveShip(key))) return false;
              if (shot) setFilm({ key: 'dive', shot });
              if (next?.ask === 'power') setFilm({ key: 'last' });
              return true;
            }}
          >
            {card}
            {stage === 'over' && (
              <section className="eu-over">
                <h1>{text.end.title(design.name)}</h1>
                <p>{text.end.about}</p>
                <div>
                  <SideButton onClick={() => setPanel('album')}>{text.end.button}</SideButton>
                  <MainButton onClick={onClose}>{text.close}</MainButton>
                </div>
              </section>
            )}
          </Tour>
          {top}
        </>
      ) : (
        <>
          <Way view={view} doze={doze} bottom={bottom} onDoze={onDoze}>
            {card}
          </Way>
          {stage === 'build' && (
            <footer className="mars-foot eu-plan-foot">
              <div>
                <MainButton onClick={() => setPanel(null)}>{text.build.plan}</MainButton>
              </div>
            </footer>
          )}
          {top}
        </>
      )}
      {letter && !open && quiet && !panel && (
        <button
          type="button"
          className="eu-envelope"
          data-low={stage === 'tour' || undefined}
          onClick={() => setReads(letter)}
        >
          <svg viewBox="0 0 60 42" aria-hidden="true">
            <path d="M2 2h56v38H2z" fill="#fbf8ee" />
            <path
              d="M2 2l28 22L58 2M2 40l21-21M58 40L37 19"
              fill="none"
              stroke="#b9ab8c"
              strokeWidth="2"
            />
            <path d="M44 28q6-6 11-2-2 6-8 5zM44 28l-4-3v6z" fill="#2f7fd0" />
          </svg>
          {text.letter.button}
        </button>
      )}
      {props.waits && !card && !view.waits && !overlay && !draws && (
        <output className="mars-waits land-sheet">
          {text.waits}
          <SideButton onClick={onClose}>{text.toLand}</SideButton>
        </output>
      )}
      {overlay && open && (
        <MinaLetter
          key={open}
          which={open}
          age={view.age}
          onAnswer={(one) => {
            // It stays open until her thanks have been read.
            setReads(open);
            act(answerMina(open, one));
          }}
          onClose={closeLetter}
        />
      )}
      {overlay && !open && tour && (
        <Album
          tour={tour}
          rover={view.way?.answers.mars?.key === 'near' ? view.rover.name : null}
          onClose={() => setPanel(null)}
        />
      )}
    </div>
  );
}

/**
 * The film that has to be shown now: the one that was begun, or one that somebody has left in the
 * middle, because its question still waits in the saved game.
 */
function useFilm(view: EuropaView, film: Film | null, met: boolean, dived: boolean): Film | null {
  const { europa } = view;
  if (film) return film;
  if (europa.call === 'wing' && !met) return { key: 'meet' };
  if (europa.call === 'stutter') return { key: 'brake' };
  if (view.tour?.next?.ask === 'words' && !dived) return { key: 'last' };
  const shot = openDive(europa);
  return shot && { key: 'dive', shot };
}

/** One film. It gets what the rules have decided, and its answers go straight into the saved game. */
function Playing({
  film,
  view,
  films,
  act,
  onFilm,
  onEnd,
}: RoomProps & {
  readonly film: Film;
  readonly onFilm: (film: Film) => void;
  /** `after` runs while it is dark. */
  readonly onEnd: (after?: () => void) => void;
}) {
  const { europa, way, tour, asks } = view;
  const { design, choices, letters } = europa;
  // A film that came from the saved game stays until it is over, also when its question is answered.
  const first = useRef(film);
  useEffect(() => onFilm(first.current), [onFilm]);
  if (!design) return null;
  const end = () => onEnd();
  switch (film.key) {
    case 'meet':
      return <films.Meet design={design} onDone={end} />;
    case 'wing': {
      const answer = way?.answers.wing ?? film.answer;
      return (
        <films.Wing
          design={design}
          answer={answer.key === 'walk' ? 'walk' : 'shake'}
          well={answer.well}
          walker={view.walker}
          onDone={end}
        />
      );
    }
    case 'leave':
      return <films.Leave design={design} onDone={() => onEnd(() => act(sendShip()))} />;
    case 'mars':
      return (
        <films.MarsPass
          design={design}
          near={(way?.answers.mars ?? film.answer).key === 'near'}
          roverSees={view.rover.sees}
          rover={view.rover.name}
          onDone={end}
        />
      );
    case 'home':
      return (
        <films.Home
          design={design}
          lights={letters.lights?.answer ?? null}
          well={(way?.answers.earth ?? film.answer).well}
          agency={view.agency}
          buildings={view.buildings}
          onDone={end}
        />
      );
    case 'brake':
      return (
        <films.Brake
          design={design}
          near={choices[4] === 'near'}
          question={asks !== 'go' && asks?.ask === 'stutter' ? asks : null}
          answer={way?.answers.stutter ?? null}
          onAnswer={(key) => void act(answerShip(key))}
          onDone={end}
        />
      );
    case 'dive': {
      const { shot } = film;
      const question = tour?.next?.ask === 'trouble' ? tour.next : null;
      return (
        <films.Dive
          {...shot}
          design={design}
          question={question}
          dive={question ? null : (tour?.dives[shot.number - 1] ?? null)}
          onAnswer={(key) => void act(moveShip(key))}
          onDone={end}
        />
      );
    }
    case 'last':
      return tour?.last ? (
        <films.LastDive design={design} last={tour.last} health={tour.health} onDone={end} />
      ) : null;
    case 'goodbye': {
      const said = europa.tour?.moves.at(-1);
      return (
        <films.Goodbye
          design={design}
          words={WORDS.find((one) => one === said) ?? 'thanks'}
          hand={film.hand}
          age={view.age}
          onDone={() => onEnd(() => act(moveShip(film.hand)))}
        />
      );
    }
  }
}

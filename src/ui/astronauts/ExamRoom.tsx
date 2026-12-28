import { useEffect, useState } from 'react';
import { type Call, EXAM, EXAMS, type Situation } from '../../data/company/astronauts.ts';
import type { Exam, ExamStep, Offer } from '../../game/company/astronauts/crew.ts';
import { answerExam, closeExam, troubleOf } from '../../game/company/astronauts/train.ts';
import { astronautText, astronauts, firstName } from '../../text/astronauts.ts';
import { MainButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import type { Mood } from '../agency/Face.tsx';
import { tensOf } from '../format.ts';
import type { SceneProps } from './Astronauts.tsx';
import { Cockpit } from './Cockpit.tsx';
import { Note } from './Interview.tsx';
import { Portrait } from './looks.tsx';

const text = astronautText.exam;

/** Seconds to decide: calm for the first one, then less. */
const THINK = [26, 20, 20] as const;
/** How long it can be seen what somebody did, ms. */
const SHOWS = 2600;

const callWords = (trouble: Situation, call: Call): string =>
  (astronautText.calls[trouble] as Partial<Record<Call, string>>)[call] ?? '';
const spent = ({ seconds, end }: ExamStep) => seconds + (end === 'well' ? 0 : EXAM.mistake);

/**
 * The test: three things go wrong, everybody says what they would do, and the player says who does
 * it. Every answer is in the saved state before it can be seen.
 */
export function ExamRoom({ company, exam, act }: SceneProps & { exam: Exam }) {
  const [begun, setBegun] = useState(exam.said.length > 0);
  /** So many answers have been seen. */
  const [seen, setSeen] = useState(exam.said.length);
  /** Seconds that the offer under the hand would take. */
  const [aim, setAim] = useState(0);
  const now = seen < exam.said.length ? exam.said[seen] : undefined;
  useEffect(() => {
    if (!now) return undefined;
    play(now.end === 'well' ? 'right' : now.end === 'half' ? 'half' : 'wrong');
    const timer = setTimeout(() => setSeen(seen + 1), SHOWS);
    return () => clearTimeout(timer);
  }, [now, seen]);
  useEffect(() => {
    if (begun && !now && exam.end === null) play('alarm');
  }, [begun, now, exam.end]);

  const people = (company.astronauts?.crew ?? []).filter(({ status }) => status === 'ready');
  const all = exam.left + exam.said.reduce((sum, one) => sum + spent(one), 0);
  const left =
    all - exam.said.slice(0, seen + (now ? 1 : 0)).reduce((sum, one) => sum + spent(one), 0);
  const trouble = now ? EXAMS[exam.key].steps[now.step] : troubleOf(exam);
  const over = exam.end !== null && !now;
  if (!trouble) return null;
  const offers = begun && !now && !over;
  const choose = (person: string | null) => act(answerExam(person));
  return (
    <section
      className="astro exam"
      aria-label={text.title}
      data-trouble={begun && !over ? trouble : undefined}
      data-end={now?.end}
    >
      <Cockpit
        trouble={begun && !over ? trouble : null}
        left={Math.max(0, left) / all}
        aim={offers ? aim / all : 0}
      />
      {begun && !over && (
        <div key={trouble} className="exam-trouble" role="alert">
          <h1>{astronautText.troubles[trouble]}</h1>
          <p>
            {now?.alone
              ? text.alone(firstName(now.person))
              : now
                ? text.verdict[now.end]
                : text.who}
          </p>
          {offers && (
            <span key={`${String(exam.step)} ${String(exam.said.length)}`} className="exam-fuse">
              <i
                style={{ animationDuration: `${String(THINK[Math.min(2, exam.said.length)])}s` }}
                onAnimationEnd={() => choose(null)}
              />
            </span>
          )}
        </div>
      )}
      <ul className="seats" data-count={people.length}>
        {people.map((one) => {
          const offer = offers
            ? exam.offers.find(({ person }) => person === one.person)
            : undefined;
          const acts = now?.person === one.person;
          const out = offers && !offer;
          const mood: Mood = over
            ? exam.end === 'failed'
              ? 'worried'
              : 'happy'
            : acts
              ? now.end === 'well'
                ? 'happy'
                : now.end === 'half'
                  ? 'calm'
                  : 'worried'
              : offer && offer.stress > 0.32
                ? 'worried'
                : 'calm';
          const words = astronauts[one.person];
          return (
            <li
              key={one.person}
              className="seat"
              data-acts={acts || undefined}
              data-out={out || undefined}
            >
              {acts && now.end !== 'half' && (
                <blockquote>{now.end === 'well' ? words?.praise : words?.slip}</blockquote>
              )}
              {offer && offer.stress > 0.45 && <blockquote>{words?.fear}</blockquote>}
              <span className="seat-back" />
              <span className="seat-face" data-fear={(offer && offer.stress > 0.45) || undefined}>
                <Portrait person={one.person} mood={mood} suited />
              </span>
              {offer ? (
                <OfferCard
                  offer={offer}
                  trouble={trouble}
                  onTake={() => choose(one.person)}
                  onAim={setAim}
                />
              ) : (
                <span className="seat-name">
                  <b>{firstName(one.person)}</b>
                  {out && <span>{text.out}</span>}
                  {acts && (
                    <>
                      <span className="seat-did">{callWords(trouble, now.call)}</span>
                      <em>{text.cost(spent(now))}</em>
                    </>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {!begun && (
        <div className="exam-card land-sheet pops">
          <h1>{text.names[exam.key]}</h1>
          <p>{text.ready}</p>
          <MainButton onClick={() => setBegun(true)}>{text.begin}</MainButton>
        </div>
      )}
      {over && exam.end && <End exam={exam} end={exam.end} act={act} />}
    </section>
  );
}

function OfferCard({
  offer: { person, call, exact, seconds },
  trouble,
  onTake,
  onAim,
}: {
  offer: Offer;
  trouble: Situation;
  onTake: () => void;
  onAim: (seconds: number) => void;
}) {
  const tens = tensOf(exact);
  return (
    <button
      type="button"
      className="offer"
      data-silent
      onClick={onTake}
      onPointerEnter={() => onAim(seconds)}
      onPointerLeave={() => onAim(0)}
      onFocus={() => onAim(seconds)}
      onBlur={() => onAim(0)}
    >
      <b>{firstName(person)}</b>
      <span className="offer-call">{callWords(trouble, call)}</span>
      <span className="offer-odds">
        <span className="sr-only">{text.odds(tens)}</span>
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} data-on={i < tens || undefined} />
        ))}
      </span>
      <span className="offer-time">{text.seconds(seconds)}</span>
    </button>
  );
}

function End({
  exam,
  end,
  act,
}: {
  exam: Exam;
  end: NonNullable<Exam['end']>;
  act: SceneProps['act'];
}) {
  const words = text.ends[end];
  useEffect(() => play(end === 'failed' ? 'half' : 'win'), [end]);
  return (
    <div className="exam-card land-sheet pops" data-end={end}>
      <h1>{words.title}</h1>
      <p>{words.about}</p>
      {exam.seen.length > 0 && (
        <>
          <h2>{text.learned}</h2>
          <ul>
            {exam.seen.map(({ person, what }) => (
              <li key={person} className="exam-seen">
                <span>
                  <Portrait person={person} suited />
                </span>
                <b>{firstName(person)}</b>
                <ul>
                  <Note person={person} what={what} />
                </ul>
              </li>
            ))}
          </ul>
        </>
      )}
      <MainButton onClick={() => act(closeExam)}>{text.again}</MainButton>
    </div>
  );
}

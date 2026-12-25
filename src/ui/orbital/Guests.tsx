import { type ReactNode, useEffect, useState } from 'react';
import { GUEST_INFOS, type GuestKey, VISIT } from '../../data/company/orbital.ts';
import type { Visit } from '../../game/company/orbital/state.ts';
import { bedsOf, lettersOf, onGround, orbitalOf } from '../../game/company/orbital/station.ts';
import {
  answerGuest,
  answerWish,
  closeReview,
  fits,
  peace,
  signClosed,
  signGuest,
  visitChance,
} from '../../game/company/orbital/tourists.ts';
import { firstName } from '../../text/astronauts.ts';
import { orbitalText } from '../../text/orbital.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import type { SceneProps } from '../astronauts/Astronauts.tsx';
import { Portrait } from '../astronauts/looks.tsx';
import { inTen, million } from '../format.ts';
import { Ask, Odds, Said } from './Ask.tsx';
import { GuestFace } from './guestLooks.tsx';

const text = orbitalText.guests;

/** Whether a guest wants something from the player now. */
export const hasGuestCard = (visit: Visit | null): visit is Visit =>
  visit !== null &&
  ((visit.stage === 'signed' && visit.wish === null) ||
    visit.stage === 'trouble' ||
    visit.stage === 'home');

/** The letters of rich people on the table, and then the seats beside one of them. */
export function GuestLetters({ company, act, onClose }: SceneProps & { onClose: () => void }) {
  const letters = lettersOf(company);
  const [guest, setGuest] = useState<GuestKey | null>(null);
  return (
    <div className="scene-dim orbital-desk">
      {guest === null ? (
        <section className="orbital-letters" aria-label={text.title}>
          <header>
            <div className="flex-1">
              <h1 className="text-2xl">{text.title}</h1>
              <p className="text-muted">{text.about}</p>
            </div>
            <SideButton onClick={onClose}>{orbitalText.close}</SideButton>
          </header>
          <ul>
            {letters.map((key, i) => (
              <li key={key} style={{ rotate: `${String([-1.6, 0.9, 2][i] ?? 0)}deg` }}>
                <button
                  type="button"
                  className="orbital-letter"
                  onClick={() => {
                    setGuest(key);
                    play('paper');
                  }}
                >
                  <span className="orbital-stamp">
                    <GuestFace guest={key} />
                  </span>
                  <b>{text.people[key].name}</b>
                  <small>{text.people[key].job}</small>
                  <q>{text.people[key].letter}</q>
                  <em>{text.pay(million(GUEST_INFOS[key].pay))}</em>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <Seats
          company={company}
          act={act}
          guest={guest}
          onBack={() => setGuest(null)}
          onClose={onClose}
        />
      )}
    </div>
  );
}

function Seats({
  company,
  act,
  guest,
  onBack,
  onClose,
}: SceneProps & { guest: GuestKey; onBack: () => void; onClose: () => void }) {
  const [crew, setCrew] = useState<readonly string[]>([]);
  const able = onGround(company);
  const beds = bedsOf(orbitalOf(company)) >= orbitalOf(company).residents.length + 3;
  const calm = crew.length === 2 ? peace(company, guest, crew) : null;
  const toggle = (person: string) => {
    play('tap');
    setCrew(
      crew.includes(person) ? crew.filter((one) => one !== person) : [...crew, person].slice(-2),
    );
  };
  const [a, b] = crew;
  const why = signClosed(company, guest, crew);
  const { name, job, letter } = text.people[guest];
  const { pay } = GUEST_INFOS[guest];
  return (
    <section className="orbital-contract land-sheet" aria-label={name}>
      <div className="orbital-who">
        <GuestFace guest={guest} mood="happy" facing={1} />
        <h1 className="text-xl">{name}</h1>
        <p className="text-muted">{job}</p>
        <q>{letter}</q>
        <b className="orbital-pay">{text.pay(million(pay))}</b>
      </div>
      <div className="orbital-beside">
        <h2 className="text-xl">{!beds || able.length < 2 ? text.notYet : text.seats}</h2>
        {!beds || able.length < 2 ? (
          <p className="mt-2">{beds ? text.noCrew : text.noBeds}</p>
        ) : (
          <ul>
            {able.map(({ person }) => (
              <li key={person}>
                <button
                  type="button"
                  aria-pressed={crew.includes(person)}
                  onClick={() => toggle(person)}
                >
                  <Portrait
                    person={person}
                    suited
                    mood={fits(guest, person) < 0 ? 'worried' : 'calm'}
                  />
                  <b>{firstName(person)}</b>
                  <small data-fits={fits(guest, person)}>
                    {text.fits[String(fits(guest, person))]}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p
          className="orbital-peace"
          data-calm={calm === null ? undefined : calm > 0.6 ? 2 : calm > 0.4 ? 1 : 0}
        >
          {!beds || able.length < 2
            ? ''
            : calm === null
              ? text.pick
              : text.peace[calm > 0.6 ? 2 : calm > 0.4 ? 1 : 0]}
        </p>
        <footer>
          <SideButton onClick={onBack}>{text.back}</SideButton>
          <span className="flex-1 text-right text-sm text-muted">
            {text.advance(million(pay * VISIT.advance))}
          </span>
          <MainButton
            disabled={why !== null}
            onClick={() => {
              if (a === undefined || b === undefined || !act(signGuest(guest, [a, b]))) return;
              play('sign');
              onClose();
            }}
          >
            {text.sign}
          </MainButton>
        </footer>
      </div>
    </section>
  );
}

/** A wish before the flight, trouble above, and what is written afterwards. */
export function GuestNow({
  company,
  act,
  cover,
}: SceneProps & { cover: (pixels: number) => void }) {
  const visit = company.orbital?.visit;
  if (!visit) return null;
  const { guest, stage } = visit;
  const words = text.people[guest];
  if (stage === 'signed')
    return (
      <Ask
        key="wish"
        face={<GuestFace guest={guest} mood="happy" />}
        name={words.name}
        says={words.wish}
        cover={cover}
        onAnswer={(key) => act(answerWish(key === 'yes'))}
        options={[
          {
            key: 'yes',
            name: words.grant,
            price: text.grantCost(million(GUEST_INFOS[guest].wish)),
          },
          { key: 'no', name: text.refuse, price: text.refuseCost },
        ]}
      />
    );
  if (stage === 'trouble') {
    const [a] = visit.crew;
    return (
      <Ask
        key="trouble"
        face={<Portrait person={a} mood="worried" suited />}
        name={firstName(a)}
        says={words.trouble}
        cover={cover}
        onAnswer={(key) => act(answerGuest(key === '1' ? 1 : 0))}
        options={words.answers.map(({ name, risk }, i) => {
          const chance = visitChance(company, i === 1 ? 1 : 0);
          return {
            key: String(i),
            name,
            price: text.risk(risk),
            more: <Odds chance={chance} words={inTen(chance)} />,
          };
        })}
      />
    );
  }
  if (stage === 'home' && visit.end)
    return <Review visit={visit} onClose={() => act(closeReview())} />;
  return null;
}

/** What came of the answer, for as long as the guest is still above. */
export function GuestTold({
  visit,
  cover,
  onClose,
}: {
  visit: Visit;
  cover: (pixels: number) => void;
  onClose: () => void;
}): ReactNode {
  if (!visit.answer) return null;
  const { choice, well } = visit.answer;
  const words = text.people[visit.guest].answers[choice];
  return (
    <Said
      face={<GuestFace guest={visit.guest} mood={well ? 'happy' : 'angry'} />}
      good={well}
      cover={cover}
      onClose={onClose}
    >
      {well ? words.well : words.badly}
    </Said>
  );
}

function Review({ visit, onClose }: { visit: Visit; onClose: () => void }) {
  const { end, guest } = visit;
  useEffect(() => play(end && end.stars > 3 ? 'win' : 'half'), [end]);
  if (!end) return null;
  const { stars, friend, pay } = end;
  const words = text.people[guest];
  const review = words.reviews[friend ? 3 : stars > 3 ? 2 : stars === 3 ? 1 : 0];
  return (
    <div className="scene-dim orbital-desk">
      <section className="orbital-review" aria-label={text.review}>
        <span className="orbital-stamp">
          <GuestFace guest={guest} mood={stars > 3 ? 'happy' : stars === 3 ? 'calm' : 'angry'} />
        </span>
        <p className="orbital-stars">
          <span className="sr-only">{text.stars(stars)}</span>
          {[1, 2, 3, 4, 5].map((one) => (
            <svg
              key={one}
              viewBox="0 0 24 24"
              data-on={one <= stars || undefined}
              aria-hidden="true"
            >
              <path d="M12 1.500l3.200 6.900 7.500.9-5.600 5.100 1.500 7.400-6.600-3.700-6.600 3.700 1.500-7.400L1.300 9.300l7.500-.9Z" />
            </svg>
          ))}
        </p>
        <blockquote>{review}</blockquote>
        <cite>{words.name}</cite>
        {friend && <p className="orbital-friend">{text.friend(words.short)}</p>}
        <footer>
          <span>
            <Pair visit={visit} />
            <b>{text.paid(million(pay))}</b>
          </span>
          <MainButton onClick={onClose}>{text.close}</MainButton>
        </footer>
      </section>
    </div>
  );
}
const Pair = ({ visit: { crew } }: { visit: Visit }) => (
  <span className="orbital-pair">
    {crew.map((person) => (
      <Portrait key={person} person={person} mood="happy" suited />
    ))}
  </span>
);

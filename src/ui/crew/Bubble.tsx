import { useEffect } from 'react';
import { lessonOf } from '../../game/company/guide.ts';
import { TONI } from '../../game/company/crew.ts';
import type { Notice } from '../../game/company/state.ts';
import { alertOf, isRunning, useAgency } from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import type { Occasion } from '../../text/crew.ts';
import { Face } from '../agency/Face.tsx';
import { nameOfPerson, portraitOf } from './person.ts';
import { speechFor, useSpeech } from './speech.ts';

/** At most one line in this time, and how long it stays, ms. */
const REST = 20_000;
const STAYS = 6500;
/** After so long without a word somebody has a thought. */
const LONELY = 32_000;
/** What was worth saying is old news after this. */
const STALE = 25_000;

const OCCASIONS: Readonly<Record<string, Occasion>> = {
  'assembly-started': 'arrived',
  'team-tired': 'tired',
  'flight-success': 'won',
  'flight-partial': 'lost',
  'flight-lost': 'lost',
};
const occasionOf = (notices: readonly Notice[]): Occasion | undefined =>
  notices.map(({ kind }) => OCCASIONS[kind]).findLast((one) => one !== undefined);

/** Whether nobody else needs the player's attention. */
function isFree(): boolean {
  const state = useAgency.getState();
  const { company, screen, placing, result, after } = state;
  if (!company || useLand.getState().mode !== 'land' || document.hidden) return false;
  const lesson = lessonOf(company);
  if (lesson !== null && lesson !== 'rocket') return false;
  return (
    screen === null &&
    placing === null &&
    result === null &&
    after === null &&
    !company.rescue &&
    !company.crew?.moment &&
    !company.crew?.told &&
    alertOf(state) === null &&
    // A goal that is being celebrated has everybody's attention.
    document.querySelector('.journey-moment') === null
  );
}

/** One short line from somebody of the crew, at the edge of the screen. It never waits for anybody. */
export function Bubble() {
  const speech = useSpeech((s) => s.speech);
  useEffect(() => {
    let wanted: { readonly occasion: Occasion; readonly at: number } | null = null;
    let spoken = performance.now() - REST / 2;
    let shown = 0;
    const want = (occasion: Occasion) => (wanted = { occasion, at: performance.now() });
    const stop = useAgency.subscribe(({ company, launchDay }, before) => {
      if (!company || !before.company) return;
      if (launchDay !== null && before.launchDay === null) want('launch');
      if (company === before.company) return;
      const known = before.company.notices.at(-1)?.id ?? 0;
      const occasion = occasionOf(company.notices.filter(({ id }) => id > known));
      if (occasion) want(occasion);
    });
    const timer = setInterval(() => {
      const now = performance.now();
      const state = useAgency.getState();
      if (useSpeech.getState().speech) {
        if (shown === 0) shown = spoken = now;
        if (now - shown > STAYS || !isFree()) {
          useSpeech.setState({ speech: null });
          shown = 0;
        }
        return;
      }
      shown = 0;
      if (!state.company || now - spoken < REST || !isFree()) return;
      if (wanted && now - wanted.at > STALE) wanted = null;
      // Thoughts come only while time runs: whoever is thinking wants quiet.
      if (!wanted && (now - spoken < LONELY || !isRunning(state))) return;
      const busy = state.company.crafts.some(({ stage }) => stage === 'assembly');
      const occasion = wanted?.occasion ?? (busy && Math.random() < 0.5 ? 'building' : 'quiet');
      wanted = null;
      useSpeech.setState({ speech: speechFor(state.company, occasion) });
    }, 400);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, []);
  // Whoever is on the card already says it there.
  if (!speech || speech.person === TONI) return null;
  const { person, words, mood } = speech;
  return (
    <output key={words} className="bubble">
      <span className="bubble-face">
        <Face portrait={portraitOf(person)} mood={mood} />
      </span>
      <span className="bubble-words">
        <b>{nameOfPerson(person)}</b>
        {words}
      </span>
    </output>
  );
}

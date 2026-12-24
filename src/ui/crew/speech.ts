import { create } from 'zustand';
import { natureOf } from '../../game/company/crew.ts';
import { TEAMS } from '../../game/company/people.ts';
import type { Company } from '../../game/company/state.ts';
import { lines, type Occasion } from '../../text/crew.ts';
import type { Mood } from '../agency/Face.tsx';

export interface Speech {
  readonly person: string;
  readonly words: string;
  readonly mood: Mood;
}

const MOODS: Readonly<Record<Occasion, Mood>> = {
  arrived: 'calm',
  building: 'calm',
  launch: 'worried',
  won: 'happy',
  lost: 'worried',
  tired: 'worried',
  quiet: 'calm',
};

/** What is being said now. It goes by itself. */
export const useSpeech = create<{ speech: Speech | null }>()(() => ({ speech: null }));

/** What has been said lately, so that nobody says the same thing again soon. */
const said: string[] = [];
const REMEMBERED = 60;
let last = '';

function remember({ person, words }: Speech): void {
  said.push(words);
  if (said.length > REMEMBERED) said.shift();
  last = person;
}

/** Somebody has something to say. Not the same person twice, if there is somebody else. */
export function speechFor(company: Company, occasion: Occasion): Speech | null {
  // Toni speaks on the card at the top all the time. Nobody is in two places at once.
  const here = TEAMS.flatMap((team) => company.teams[team].leader?.person ?? []);
  const others = here.filter((person) => person !== last);
  const options = (others.length > 0 ? others : here).flatMap((person) =>
    lines[natureOf(person)][occasion]
      .filter((words) => !said.includes(words))
      .map((words) => ({ person, words, mood: MOODS[occasion] })),
  );
  const speech = options[Math.floor(Math.random() * options.length)];
  if (!speech) return null;
  remember(speech);
  return speech;
}

/** Says something at once, such as the answer to a choice. */
export function say(speech: Speech): void {
  remember(speech);
  useSpeech.setState({ speech });
}

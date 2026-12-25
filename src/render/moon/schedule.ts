import {
  type MoonAsk,
  type MoonChoice,
  type MoonFlight,
  type MoonPlan,
  flyMoon,
} from '../../game/company/rocket/moon.ts';

/** The views of a landing, in the order in which they can come. */
export type MoonBeat =
  /** The Earth gets small, the Moon grows, and the engine catches the craft behind it. */
  | 'away'
  | 'near'
  | 'behind'
  | 'orbit'
  /** At the lowest point, just before the engine starts. */
  | 'low'
  | 'brake'
  | 'high'
  | 'stopped'
  | 'look'
  | 'over'
  | 'hover'
  | 'move'
  | 'hold'
  | 'sink'
  /** It stands, or what is left of it. */
  | 'still'
  | 'rover'
  | 'photo'
  | 'gone'
  | 'climb'
  | 'round'
  /** The finale: people outside. */
  | 'ladder'
  | 'two'
  | 'flag'
  | 'stand'
  // The way of three people, there and back.
  | 'meet'
  | 'joined'
  | 'leave'
  | 'small'
  | 'smaller'
  | 'smallest'
  | 'moon'
  | 'lunar'
  | 'above'
  | 'part'
  | 'alone'
  | 'rung'
  | 'step'
  | 'said'
  /** The photo that everybody will know: one of them, the flag, and the Earth. */
  | 'portrait'
  | 'looks'
  | 'ice'
  | 'hole'
  | 'far'
  | 'robot'
  | 'call'
  | 'leaving'
  | 'rise'
  | 'up'
  | 'found'
  | 'homeward'
  | 'growing'
  | 'turned'
  | 'quiet';

export interface Beat {
  readonly key: MoonBeat;
  /** Seconds of the film. */
  readonly start: number;
  readonly lasts: number;
  /** Seconds of the flight at its start and its end. In a real second mostly one second passes. */
  readonly from: number;
  readonly to: number;
  /** Which of the landing places lies below. */
  readonly spot: number;
}
export interface MoonFilm {
  readonly beats: readonly Beat[];
  readonly lasts: number;
  readonly flight: MoonFlight;
  /** Seconds of the film at which the next question is asked, or Infinity. */
  readonly asks: number;
  readonly ask: MoonAsk | null;
  /** Seconds of the film at which it touches the ground, or Infinity. */
  readonly lands: number;
  /** Seconds of the flight at which the engine stopped for good. */
  readonly stops: number;
  /** Who stays above while the others go down, once that is said. */
  readonly stays?: string | null;
}

/** The way there: how long each view lasts, s. */
const WAY = [
  ['away', 8],
  ['near', 8],
  ['behind', 7.5],
  ['orbit', 6.5],
] as const;

/** The film as far as the player has decided. */
export function moonFilm(
  plan: MoonPlan,
  choices: readonly MoonChoice[],
  flight: MoonFlight = flyMoon(plan, choices),
): MoonFilm {
  const { path, parts, next, end } = flight;
  const beats: Beat[] = [];
  let start = 0;
  let spot = 0;
  const add = (key: MoonBeat, lasts: number, from = 0, to = from) => {
    beats.push({ key, start, lasts, from, to, spot });
    start += lasts;
  };
  for (const [key, lasts] of WAY) add(key, lasts);
  if (choices.length > 0) add('low', 4.5);
  const down = end && !flight.parts.some(({ key }) => key === 'climb');
  const last = path.at(-1)?.t ?? 0;
  // The engine stops where the last push ends.
  let stops = Infinity;
  if (down) stops = path.findLast(({ power }) => power > 0)?.t ?? last;
  let lands = Infinity;
  let braked = false;
  parts.forEach(({ key, from, to }, i) => {
    const final = down && i === parts.length - 1;
    if (final && end.outcome === 'lost') {
      // It comes down too fast to watch more of it.
      const seen = Math.min(3.5, to - from);
      if (key === 'over') add('over', 7, Math.max(from, to - 38), to - seen);
      add('gone', seen + 6.5, to - seen, to + 6.5);
      lands = start - 6.5;
      return;
    }
    if (key === 'brake') {
      if (!braked) add('brake', 6.5, from, Math.min(to, from + 6.5));
      // The last seconds before something happens. Without that the film goes straight on.
      const goes = parts[i + 1]?.key;
      if (braked || goes !== 'over') add('high', 4.5, Math.max(from, to - 4.5), to);
      braked = true;
    } else if (key === 'stopped') add('stopped', 3.4, from, Math.min(to, from + 5));
    else if (key === 'look') add('look', 4, from, to);
    else if (key === 'over') add('over', 9, Math.max(from, to - 44), to);
    else if (key === 'hover') add('hover', 3, from, to);
    else if (key === 'hold') add('hold', 4, from, to);
    else if (key === 'move') {
      add('move', 5.5, from, to);
      // The ground around the next place is there from the next view on.
      spot += 1;
    } else if (key === 'climb') {
      add('climb', 7, from, Math.min(to, from + 13));
      add('round', 5);
    } else if (key === 'sink' && !final) add('sink', 5, Math.max(from, to - 9), to);
    else if (key === 'sink') {
      // The last metres, at first quicker than they are, and the contact as it is.
      const quick = Math.max(from, to - 26);
      if (to - quick > 8) add('sink', 6.5, quick, to - 5);
      add('sink', 7.5, Math.max(from, to - 5), Math.max(from, to - 5) + 7.5);
      lands = start - 7.5 + Math.min(5, to - from);
    }
  });
  if (down && end.outcome !== 'lost') {
    add('still', 6, last + 6, last + 12);
    if (end.outcome === 'success' && plan.craft === 'robot') add('rover', 7, last + 40, last + 47);
    add('photo', 5, last + 60, last + 65);
  }
  return {
    beats,
    lasts: start,
    flight,
    asks: next ? start - 0.03 : Infinity,
    ask: next?.ask ?? null,
    lands,
    stops,
  };
}

/** Two people outside, for the finale. */
export function walkFilm(plan: MoonPlan, choices: readonly MoonChoice[]): MoonFilm {
  const film = moonFilm(plan, choices);
  const spot = film.flight.spot;
  let start = 0;
  const beats = (
    [
      ['ladder', 9],
      ['two', 9],
      ['flag', 9],
      ['stand', 8],
    ] as const
  ).map(([key, lasts]): Beat => {
    const beat = { key, start, lasts, from: 0, to: lasts, spot };
    start += lasts;
    return beat;
  });
  return { ...film, beats, lasts: start, asks: Infinity, ask: null, lands: -1 };
}

/** What is on the screen at a second of the film. */
export function beatAt(
  film: MoonFilm,
  seconds: number,
): { readonly beat: Beat; readonly share: number; readonly t: number } {
  const beat = film.beats.findLast(({ start }) => start <= seconds) ?? film.beats[0];
  if (!beat) throw new Error('A film without a view.');
  const share = Math.min(1, Math.max(0, (seconds - beat.start) / beat.lasts));
  return { beat, share, t: beat.from + share * (beat.to - beat.from) };
}

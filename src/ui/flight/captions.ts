import { IGNITION } from '../../render/land/Launcher.ts';
import type { LaunchView } from '../../render/land/LaunchView.ts';
import { isBlast } from '../../render/land/fate.ts';
import { BANG_LATE } from '../../render/land/shots.ts';
import { agencyText } from '../../text/agency.ts';
import { flightText } from '../../text/flight.ts';
import { filmLines } from '../../text/play.ts';
import { landText } from '../../text/land.ts';

const lines = {
  ...landText.captions,
  ...agencyText.captions,
  ...flightText.gone,
  sound: flightText.sound,
  tumble: flightText.tumble,
};
export type Caption = keyof typeof lines;
/** The first flight explains itself. Every later one has something else to say. */
export function captionLine(caption: string | null, flight = 0): string {
  if (caption === null || !(caption in lines)) return '';
  const more = flight > 0 ? filmLines[caption] : undefined;
  return more?.[(flight - 1) % more.length] ?? lines[caption as Caption];
}

/** What is said, from when, and until when. */
export function captionsOf(
  launch: LaunchView,
  outcome: 'success' | 'partial' | 'lost',
): readonly (readonly [Caption, number, number])[] {
  const e = launch.ascent.events;
  const { ending, trouble } = launch.fate;
  const { lossAt, troubleAt } = launch;
  const list: [Caption, number, number][] = [
    ['arms', -7, -3.4],
    ['ignition', IGNITION, -0.1],
    ['liftoff', 0, 4],
    ['land', 9, 18],
    ['along', 35, 48],
    ['air', 55, 68],
    ['hull', 76, 120],
    ['cutoff', e.boosterCutoff, e.separation],
    ['separation', e.separation, e.upperIgnition],
    ['upper', e.upperIgnition, e.upperIgnition + 6],
    ['fairing', e.fairing, e.fairing + 6],
    ['climb', e.fairing + 12, e.fairing + 170],
    ['orbit', e.upperCutoff, e.upperCutoff + 14],
    ['release', e.release, e.release + 6],
  ];
  const last: Caption =
    ending === 'tumble'
      ? 'tumble'
      : outcome === 'success'
        ? 'signal'
        : outcome === 'partial'
          ? 'weak'
          : 'silence';
  list.push([last, e.release + (troubleAt > e.release ? 10.5 : 8), Infinity]);
  // While something is wrong, nobody explains the flight.
  const calm = list.filter(
    ([, from, to]) => trouble === null || to < troubleAt - 1 || from > troubleAt + 4,
  );
  if (lossAt === Infinity || !isBlast(ending)) return calm;
  const gone = calm.filter(([, from]) => from < lossAt);
  gone.push([ending, lossAt + 2, lossAt + 6.5]);
  if (ending === 'fireball') gone.push(['sound', lossAt + BANG_LATE + 0.4, lossAt + BANG_LATE + 3]);
  return gone;
}

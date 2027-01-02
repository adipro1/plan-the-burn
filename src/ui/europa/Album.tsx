import type { TourState } from '../../game/company/europa/tour.ts';
import { europaRoomText } from '../../text/europa-room.ts';
import { MainButton } from '../MainButton.tsx';
import { usePage } from '../mars/pieces.tsx';
import { fatesOf } from './view.ts';
import { Deep, RoverFromAbove, Terrain } from './draw/Terrain.tsx';

const text = europaRoomText.end;

/** Every dive as a picture on a card, and the last one of the radar, which is larger. */
export function Album({
  tour,
  rover,
  onClose,
}: {
  readonly tour: TourState;
  /** Its name, if the ship has gone close enough for a photo of it. */
  readonly rover: string | null;
  readonly onClose: () => void;
}) {
  const page = usePage<HTMLDialogElement>();
  const { dives, last, end } = tour;
  const fates = fatesOf(dives);
  return (
    <dialog
      open
      ref={page}
      tabIndex={-1}
      className="mars-page eu-album-page"
      aria-label={text.album}
    >
      <div className="eu-album">
        <header>
          <h1 className="flex-1 text-2xl">{end ? text.grades[end.grade] : text.album}</h1>
          <MainButton onClick={onClose}>{europaRoomText.fine}</MainButton>
        </header>
        <div className="eu-album-pages">
          {last && (
            <figure className="mars-photo eu-last-photo">
              <span className="mars-photo-picture">
                <Deep sharp={last.sharp} thing marked />
              </span>
              <figcaption>{text.last(last.ice)}</figcaption>
              <p>{text.what}</p>
            </figure>
          )}
          <ul>
            {rover !== null && (
              <li>
                <figure className="mars-photo">
                  <span className="mars-photo-picture">
                    <RoverFromAbove />
                  </span>
                  <figcaption>
                    {text.rover(rover)}
                    <small>{text.still}</small>
                  </figcaption>
                </figure>
              </li>
            )}
            {dives.map(({ place, low, found }, i) => (
              <li key={`${place} ${String(i)}`}>
                <figure className="mars-photo" data-lost={!fates[i]?.safe || undefined}>
                  <span className="mars-photo-picture">
                    <Terrain place={place} />
                  </span>
                  <figcaption>
                    {text.dive(i + 1, europaRoomText.places[place])}
                    {low ? `, ${text.low}` : ''}
                    <small>{fates[i]?.safe ? text.proof(found) : text.lost}</small>
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </dialog>
  );
}

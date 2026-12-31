import { useEffect, useId, useState } from 'react';
import { marsRoomText } from '../../text/mars-room.ts';
import { play } from '../agency/effects.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { usePage } from './pieces.tsx';

const text = marsRoomText.names;
/** ms from one line to the next. */
const EACH = 900;

/**
 * The plate that flies to another world one day. The first name is the player's, and it is written
 * into the save on this computer only. The others are cut below it, line by line.
 */
export function Plate({
  first,
  onSign,
  onClose,
}: {
  readonly first: string | null;
  readonly onSign: (name: string) => void;
  readonly onClose: () => void;
}) {
  const [name, setName] = useState('');
  // Whoever looks at it again finds it finished.
  const [lines, setLines] = useState(first === null ? 0 : text.others.length + 1);
  const page = usePage<HTMLDialogElement>();
  const field = useId();
  const signed = first !== null;
  useEffect(() => {
    if (!signed || lines > text.others.length) return undefined;
    const timer = setTimeout(() => {
      setLines(lines + 1);
      if (lines < text.others.length) play('tick');
    }, EACH);
    return () => clearTimeout(timer);
  }, [signed, lines]);
  const finished = lines > text.others.length;
  return (
    <dialog open ref={page} tabIndex={-1} className="mars-page" aria-label={text.title}>
      <form
        className="mars-plate"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          onSign(name.trim());
          play('sign');
        }}
      >
        <div className="mars-metal">
          <i aria-hidden="true" />
          <i aria-hidden="true" />
          <i aria-hidden="true" />
          <i aria-hidden="true" />
          <p className="mars-plate-head">{text.plate}</p>
          {signed ? (
            <p className="mars-cut" data-first>
              <span>{first}</span>
            </p>
          ) : (
            <input
              data-first
              id={field}
              className="mars-cut"
              aria-label={text.field}
              placeholder={text.field}
              value={name}
              maxLength={22}
              autoComplete="off"
              // The page has one thing to do, and this is it.
              ref={(one) => one?.focus({ preventScroll: true })}
              onChange={(event) => setName(event.target.value)}
            />
          )}
          <ul aria-hidden={!signed}>
            {text.others.map((other, i) => (
              <li key={other} className="mars-cut" data-cut={i < lines || undefined}>
                <span>{other}</span>
              </li>
            ))}
            <li className="mars-more" data-cut={finished || undefined}>
              {text.more}
            </li>
          </ul>
        </div>
        <footer className="land-sheet">
          <div className="flex-1">
            <h1 className="text-xl">{finished ? text.done : text.title}</h1>
            <p className="text-muted">{signed ? text.stays : `${text.about} ${text.stays}`}</p>
          </div>
          {signed ? (
            <MainButton onClick={onClose}>{text.fine}</MainButton>
          ) : (
            <>
              <SideButton onClick={onClose}>{marsRoomText.letter.later}</SideButton>
              <MainButton submit disabled={!name.trim()}>
                {text.engrave}
              </MainButton>
            </>
          )}
        </footer>
      </form>
    </dialog>
  );
}

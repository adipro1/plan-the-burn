import { useState } from 'react';
import type { LetterKey } from '../../game/company/europa/state.ts';
import { europaRoomText } from '../../text/europa-room.ts';
import { play } from '../agency/effects.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { usePage } from '../mars/pieces.tsx';
import { writeAt } from './draw/hand.ts';

const text = europaRoomText.letter;

/** Mina writes again. She is older now, and both answers are a yes. */
export function MinaLetter({
  which,
  age,
  onAnswer,
  onClose,
}: {
  readonly which: LetterKey;
  readonly age: number;
  readonly onAnswer: (answer: 0 | 1) => void;
  readonly onClose: () => void;
}) {
  const page = usePage<HTMLDialogElement>();
  const [said, setSaid] = useState<0 | 1 | null>(null);
  return (
    <dialog
      open
      ref={page}
      tabIndex={-1}
      className="mars-page eu-letter"
      aria-label={text.label(age)}
    >
      <div className="mars-letter">
        <Paper which={which} age={age} />
        {said === null ? (
          <ul>
            {text.answers[which].map(([name, words], i) => (
              <li key={name}>
                <button
                  type="button"
                  className="trouble-choice mars-choice"
                  data-silent
                  onClick={() => {
                    const one = i === 0 ? 0 : 1;
                    onAnswer(one);
                    setSaid(one);
                    play('paper');
                  }}
                >
                  <span className="title text-lg">{name}</span>
                  <span className="trouble-price">{words}</span>
                </button>
              </li>
            ))}
            <li className="mars-later">
              <SideButton onClick={onClose}>{text.later}</SideButton>
            </li>
          </ul>
        ) : (
          <footer className="land-sheet">
            <p className="flex-1 text-lg">{text.thanks[which][said]}</p>
            <MainButton onClick={onClose}>{text.fine}</MainButton>
          </footer>
        )}
      </div>
    </dialog>
  );
}

const pen = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Lined paper instead of squares, a pen instead of crayons, and still a fish somewhere. */
function Paper({ which, age }: { which: LetterKey; age: number }) {
  const lines = text.lines[which];
  const ink = which === 'lights' ? '#2b4f9e' : '#22304c';
  return (
    <svg viewBox="0 0 640 452" role="img" aria-label={lines.join(' ')}>
      <path d="M10 14l620-6 4 436-628 4z" fill="#000" opacity=".4" />
      <path d="M4 4l628 4-4 434-622 4z" fill={which === 'lights' ? '#fbf8ee' : '#f6f3ea'} />
      <g stroke="#b9cfe2" strokeWidth="1.200">
        {Array.from({ length: 11 }, (_, i) => (
          <path key={i} d={`M5 ${String(62 + i * 36)}H629`} />
        ))}
      </g>
      <path d="M64 5v438" stroke="#e79a94" strokeWidth="1.500" />
      <g fill="#20304a" opacity=".55">
        <circle cx="30" cy="90" r="8" />
        <circle cx="30" cy="226" r="8" />
        <circle cx="30" cy="362" r="8" />
      </g>
      <g stroke={ink} strokeWidth="1.500" {...pen}>
        {lines.map((line, i) => (
          <g key={line} transform={`translate(80 ${String(60 + i * 36)}) scale(1.24)`}>
            {writeAt(line, i + 3, age).map(({ path, at }) => (
              <path key={at} d={path} transform={at} />
            ))}
          </g>
        ))}
        <g transform="translate(92 292) rotate(-2) scale(1.55)">
          {writeAt(text.sign(age), 11, age).map(({ path, at }) => (
            <path key={at} d={path} transform={at} />
          ))}
        </g>
      </g>
      {which === 'lights' ? <Town /> : <Moons />}
    </svg>
  );
}

/** The town at night in coloured pencil, and the ship as a star with wings. */
function Town() {
  return (
    <g {...pen}>
      <g stroke="#33518c" strokeWidth="2.600" opacity=".65">
        <path d="M264 298l340-8M262 308l346-8M264 318l342-8M262 328l346-8M266 338l340-8M262 348l346-8M264 358l342-8M262 368l346-8M264 378l342-8M262 388l346-8M264 398l342-8" />
      </g>
      <g strokeWidth="3">
        <path
          d="M286 412v-44l24-18 24 18v44zM346 412v-62h42v62zM400 412v-38l22-18 22 18v38zM456 412v-76l20-20 20 20v76zM508 412v-46h44v46zM562 412v-34l18-14 18 14v34z"
          stroke="#4a3a34"
          fill="#efe2cc"
        />
        <path
          d="M300 378h9v9h-9zM318 378h9v9h-9zM354 360h9v9h-9zM371 360h9v9h-9zM354 380h9v9h-9zM371 380h9v9h-9zM417 384h10v10h-10zM471 346h10v10h-10zM471 368h10v10h-10zM516 376h10v10h-10zM534 376h10v10h-10zM575 388h9v9h-9z"
          stroke="#e39a00"
          fill="#ffd44d"
        />
      </g>
      <g stroke="#e39a00" strokeWidth="2.400" opacity=".8">
        <path d="M312 344v-9M322 347l6-7M302 347l-6-7M367 342v-10M378 344l6-7M476 306v-9M488 309l6-7M464 309l-6-7" />
      </g>
      <g stroke="#e39a00" fill="#ffd44d" strokeWidth="2.600">
        <path d="M384 262l34-7 3 13-34 7zM446 250l34-7 3 13-34 7zM418 258l28-6M424 250l12-8 9 11-4 13-14 2-8-10z" />
      </g>
      {/* The fish came along. */}
      <g stroke="#2f7fd0" strokeWidth="2.800">
        <path d="M236 284q12-14 31-7-5 17-22 14-7-1-9-7zM236 284l-12-10v20z" fill="#a9d4f5" />
      </g>
    </g>
  );
}

/** Jupiter and four moons, drawn with a ruler by somebody who has checked the distances. */
function Moons() {
  return (
    <g {...pen}>
      <g stroke="#9a8a74" strokeWidth="1.500" strokeDasharray="3 6">
        <path d="M330 424A122 122 0 01452 302M400 424A52 52 0 01452 372M368 424A84 84 0 01452 340M296 424a156 156 0 01156-156" />
      </g>
      <circle cx="452" cy="424" r="26" fill="#e9c69a" stroke="#8c5a38" strokeWidth="2.400" />
      <path d="M428 416q24 5 48 0M427 428q25 6 50 0" stroke="#a9633f" strokeWidth="5" />
      <circle cx="401" cy="412" r="6" fill="#f2d34d" stroke="#8c6a1c" strokeWidth="2" />
      <circle cx="384" cy="376" r="9" fill="#eef6fb" stroke="#5f7f9e" strokeWidth="2.200" />
      <path d="M378 372q6 4 12 1M380 381l8-8" stroke="#a9633f" strokeWidth="1.700" />
      <circle cx="352" cy="353" r="11" fill="#b8a68f" stroke="#6b5a46" strokeWidth="2.200" />
      <circle cx="414" cy="273" r="9" fill="#8d8378" stroke="#554c42" strokeWidth="2.200" />
      <path d="M372 360q-22-22-12-44" stroke="#d9532c" strokeWidth="2.400" />
      <path d="M362 360l10 0-1-10" stroke="#d9532c" strokeWidth="2.400" />
      <g stroke="#d9532c" strokeWidth="1.800" transform="translate(326 304) scale(1.150)">
        {writeAt(text.here, 21, 12).map(({ path, at }) => (
          <path key={at} d={path} transform={at} />
        ))}
      </g>
      {/* Seven years old, and still good for a drawing. */}
      <g stroke="#a8662a" strokeWidth="3">
        <path d="M524 394q-14-4-10-18t28-10 24 12-9 16l-3 26h-27z" fill="#f3d9a6" />
        <path d="M534 386l10 12M540 408l8 8" strokeWidth="2.400" />
      </g>
      <g stroke="#2f7fd0" strokeWidth="2.800">
        <path d="M584 420q10-12 26-6-4 14-18 12-6-1-8-6zM584 420l-10-8v16z" fill="#a9d4f5" />
      </g>
    </g>
  );
}

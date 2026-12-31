import { useState } from 'react';
import { marsRoomText } from '../../text/mars-room.ts';
import { play } from '../agency/effects.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { write } from './draw/hand.ts';
import { usePage } from './pieces.tsx';

const text = marsRoomText.letter;

/** A child has written, and asks a good question. Both answers are kind ones. */
export function Letter({
  answer,
  onAnswer,
  onClose,
}: {
  readonly answer: 0 | 1 | null;
  readonly onAnswer: (answer: 0 | 1) => void;
  readonly onClose: () => void;
}) {
  const page = usePage<HTMLDialogElement>();
  const [said, setSaid] = useState(answer);
  return (
    <dialog open ref={page} tabIndex={-1} className="mars-page" aria-label={text.label}>
      <div className="mars-letter">
        <Paper />
        {said === null ? (
          <ul>
            {text.answers.map(([name, words], i) => (
              <li key={name}>
                <button
                  type="button"
                  className="trouble-choice mars-choice"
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
            <p className="flex-1 text-lg">{text.thanks[said]}</p>
            <MainButton onClick={onClose}>{text.fine}</MainButton>
          </footer>
        )}
      </div>
    </dialog>
  );
}

const wax = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Squared paper out of a school book, wax crayons, and a fish that has thought of everything. */
function Paper() {
  return (
    <svg viewBox="0 0 640 452" role="img" aria-label={`${text.lines.join('. ')}`}>
      <defs>
        <pattern id="mars-squares" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0v20" fill="none" stroke="#a9c4dc" strokeWidth="1" />
        </pattern>
        {/* Wax does not reach every hollow of the paper. */}
        <filter id="mars-wax" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".55"
            numOctaves="2"
            seed="7"
            result="grain"
          />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="3.500" result="rough" />
          <feColorMatrix
            in="grain"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -5 0 3.700"
            result="holes"
          />
          <feComposite in="rough" in2="holes" operator="in" />
        </filter>
      </defs>
      <path d="M10 14l620-6 4 436-628 4z" fill="#000" opacity=".4" />
      <path d="M4 4l628 4-4 434-622 4z" fill="#fdfaf1" />
      <path d="M4 4l628 4-4 434-622 4z" fill="url(#mars-squares)" />
      <path d="M320 6l-2 436" stroke="#000" strokeOpacity=".07" strokeWidth="5" />
      <g filter="url(#mars-wax)">
        {/* The red planet, coloured in over the edge. */}
        <g stroke="#d9532c" strokeWidth="11" {...wax}>
          <path d="M34 424q64-62 190-66t226 34 146 34" />
          <path d="M60 428l46-42M92 432l64-58M130 434l72-68M176 434l74-70M224 436l72-66M274 436l70-58M324 436l62-48M376 436l52-36M430 436l40-26M486 436l34-18" />
        </g>
        <path
          d="M150 392q22-12 44 2t-6 22-38-24zM372 408q16-8 32 2t-8 16-24-18z"
          stroke="#8c2f17"
          strokeWidth="7"
          {...wax}
        />
        {/* The Sun has a face, as it should. */}
        <g stroke="#f5b400" strokeWidth="9" {...wax}>
          <circle cx="566" cy="70" r="34" />
          <path d="M548 56l30 26M544 72l22 20M560 46l28 26M516 92l-18 10M508 62l-20-4M528 28l-12-16M572 24l2-18M612 40l14-12M600 104l14 16M560 116l-4 20" />
        </g>
        <path d="M556 64v3M576 63v3M555 78q11 9 22-1" stroke="#7a3b00" strokeWidth="5" {...wax} />
        {/* The fish, with a helmet full of water, and boots. */}
        <g transform="translate(18 8)">
          <g stroke="#2f7fd0" strokeWidth="9" {...wax}>
            <path d="M330 262q50-54 122-34 36 12 50 38-24 34-70 38-62 4-102-42z" />
            <path d="M330 262q-30-34-50-32 10 32-2 66 30-2 52-34z" />
            <path
              d="M352 262l34-30M366 274l50-46M384 284l52-52M404 294l54-54M428 298l48-46"
              strokeWidth="7"
              opacity=".85"
            />
          </g>
          <path d="M398 226q8-26 34-24 4 14-6 24" stroke="#1ea05a" strokeWidth="8" {...wax} />
          <path d="M392 306l-6 34h-20M432 304l2 36h22" stroke="#d9532c" strokeWidth="9" {...wax} />
          <circle cx="478" cy="256" r="6" fill="#16253d" />
          <path d="M486 280q10 4 16-6" stroke="#16253d" strokeWidth="5" {...wax} />
          <circle cx="474" cy="262" r="56" stroke="#7fbfe8" strokeWidth="7" {...wax} />
          <path d="M440 226q10-14 26-16" stroke="#cfeaf8" strokeWidth="7" {...wax} />
          <path d="M508 228q4 3 0 8M516 246q4 3 0 6" stroke="#7fbfe8" strokeWidth="5" {...wax} />
        </g>
        {/* A slice of bread comes flying. */}
        <path
          d="M206 262q-18-4-14-22t28-14 26 14-10 20l-3 32h-26z"
          stroke="#b5762a"
          strokeWidth="8"
          {...wax}
        />
        <path
          transform="translate(26 26)"
          d="M214 246l14 20M212 264l12 16"
          stroke="#e9b866"
          strokeWidth="8"
          {...wax}
        />
        <path
          transform="translate(26 26)"
          d="M168 250h-26M172 268h-38M170 286h-22"
          stroke="#8f9aa8"
          strokeWidth="5"
          {...wax}
        />
        <path
          d="M70 306l4 10 11 1-8 8 3 11-10-6-10 6 3-11-8-8 11-1zM584 196l3 8 9 1-7 6 3 9-8-5-8 5 2-9-7-6 9-1z"
          stroke="#f5b400"
          strokeWidth="5"
          {...wax}
        />
        <g stroke="#26324a" strokeWidth="1.700" {...wax}>
          {text.lines.map((line, i) => (
            <g
              key={line}
              transform={
                i === 4
                  ? 'translate(44 222) rotate(-3) scale(1.75)'
                  : `translate(${String(i % 2 ? 42 : 34)} ${String(50 + i * 42)}) rotate(${String((i % 3) - 1)}) scale(1.8)`
              }
            >
              {write(line, i + 1).map(({ path, at }) => (
                <path key={at} d={path} transform={at} />
              ))}
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}

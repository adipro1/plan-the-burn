import type { MoonMemory } from '../../game/company/rocket/moonwalk.ts';
import { firstName } from '../../text/astronauts.ts';
import { memoryWords, moonwalkText } from '../../text/moonwalk.ts';
import { useCompany } from '../agency/parts.tsx';
import { moonwalkPhoto } from '../flight/moonwalkPhoto.ts';
import '../flight/moonwalk.css';

const text = moonwalkText.wall;

/** The picture that everybody knows, and the stone that everybody may touch. */
export default function MoonwalkWall({ memory }: { memory: MoonMemory }) {
  const picture = moonwalkPhoto(useCompany());
  return (
    <>
      {picture && (
        <li title={text.stayed(firstName(memory.stayed))}>
          <img src={picture} alt="" />
          <p>{text.photo}</p>
          <p className="wall-when">{memoryWords(memory)}</p>
        </li>
      )}
      <li>
        <span className="wall-stone">
          <Stone />
        </span>
        <p>{text.stone}</p>
        <p className="wall-when">{text.stoneAbout}</p>
      </li>
    </>
  );
}

const PITS = [
  [38, 30, 3.4],
  [58, 24, 2.2],
  [66, 38, 3],
  [47, 44, 2],
  [28, 42, 2.4],
  [55, 33, 1.3],
] as const;
/** Grey, with small round holes, and one side that hands have made smooth. */
function Stone() {
  return (
    <svg viewBox="0 0 100 64" aria-hidden="true">
      <ellipse cx="50" cy="57" rx="40" ry="4.500" fill="#0a111d" />
      <path d="M13 47l5-19 17-13 23-5 19 9 11 18-3 14-14 6H24z" fill="#85868a" />
      <path d="M18 28l17-13 23-5 19 9-14 6-22 1z" fill="#c3c3c2" />
      <path d="M77 19l11 18-3 14-14 6-8-32z" fill="#5b5d63" />
      <path d="M18 28l23-2-7 31H24L13 47z" fill="#9b9c9e" />
      {PITS.map(([x, y, r]) => (
        <g key={`${String(x)} ${String(y)}`}>
          <circle cx={x} cy={y} r={r} fill="#4c4e55" />
          <path
            d={`M${String(x - r)} ${String(y)}a${String(r)} ${String(r)} 0 00${String(2 * r)} 0`}
            fill="none"
            stroke="#d8d8d6"
            strokeWidth=".7"
          />
        </g>
      ))}
    </svg>
  );
}

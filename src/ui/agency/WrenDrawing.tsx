import { ENGINES } from '../../data/company/rockets.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';

const text = chapterTwoText.opening.drawing;
const INK = '#1d4a82';
const CHALK = '#dcebfa';
const { mass = 0, nozzle = 0 } = ENGINES['wren'] ?? {};

/** The old drawing from the attic, 640 by 600: the engine of the first own rocket, cut open. */
export function WrenDrawing() {
  return (
    <>
      <path d="M10 16l612-10 14 580-560 12-62-54z" fill="#0b1526" opacity=".35" />
      <path d="M0 6L606-4l24 26 6 572-568 10L4 552z" fill={INK} />
      {/* A corner that was folded too often, and one that a mouse had. */}
      <path d="M606-4l-4 30 28-4z" fill="#8fb4dc" />
      <path d="M68 604l-6-46-58-6z" fill="#8fb4dc" />
      {/* Where it lay folded for sixty years. */}
      <path d="M2 200l630-6M3 402l631-4M214 2l8 600M424 0l6 598" stroke="#173b69" strokeWidth="3" />
      <path
        d="M2 203l630-6M3 405l631-4M217 2l8 600M427 0l6 598"
        stroke="#3a6cae"
        strokeWidth="1.500"
      />
      <g fill="none" stroke={CHALK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <path d="M26 30l572-10 8 546-524 8-52-44z" strokeWidth="1.500" opacity=".5" />
        {/* The middle of everything. */}
        <path d="M300 20v560" strokeWidth="1.300" strokeDasharray="22 6 4 6" opacity=".7" />
        {/* The end of the tank. */}
        <path d="M186 40v66c0 58 228 58 228 0V40" strokeWidth="4" />
        <path d="M200 44v60c0 42 200 42 200 0V44" strokeWidth="1.500" />
        <path d="M186 40l38 10 38-14 38 14 38-14 38 14 38-10" strokeWidth="1.500" />
        <path
          d="M204 72h192M208 90h184M224 108h152M250 124h100"
          strokeWidth="1.200"
          opacity=".65"
        />
        {/* Pipe, valve and its wheel. */}
        <path d="M288 150v30M312 150v30M288 220v24M312 220v24" />
        <path d="M274 180l52 40v-40l-52 40z" strokeWidth="3.500" />
        <path d="M300 200h64M364 182v36" strokeWidth="3.500" />
        {/* The plate with the small holes. */}
        <path d="M240 244h120v16H240z" />
        <path
          d="M256 244v16M271 244v16M286 244v16M314 244v16M329 244v16M344 244v16"
          strokeWidth="1.500"
        />
        {/* Chamber, throat and nozzle. */}
        <path
          d="M250 260v66c0 30 27 34 27 58-7 42-66 66-82 118h210c-16-52-75-76-82-118 0-24 27-28 27-58v-66"
          strokeWidth="4.500"
        />
        <path
          d="M262 262v60c0 28 27 36 27 62-8 42-58 66-76 118M338 262v60c0 28-27 36-27 62 8 42 58 66 76 118"
          strokeWidth="1.300"
          opacity=".7"
        />
        {/* The fire, as a child would draw it. */}
        <g stroke="#ffc65c" strokeWidth="3.500">
          <path d="M282 330c-12-20 8-26 8-46 14 14 26 28 18 46M298 332c-4-10 4-14 4-22" />
          <path d="M226 512c-6 18 8 24 0 44M262 512c-8 20 8 30 0 54M300 512c-8 24 8 34 0 60M338 512c8 20-8 30 0 54M374 512c6 18-8 24 0 44" />
        </g>
        {/* How wide it is. */}
        <path d="M195 510v-22M405 510v-22" strokeWidth="1.300" />
        {/* What belongs to what. */}
        <g strokeWidth="1.800">
          <path d="M400 78l62-10M368 200l92-10M330 306l122-4M352 434l98 14" />
          <path d="M112 330c40-14 74-20 128-12M226 308l16 10-14 12" />
        </g>
        {/* Somebody drew the bird that the engine is named after. */}
        <g transform="translate(92 118) scale(1.250)" strokeWidth="2.600">
          <path d="M-30 6c0-20 18-30 34-26 10-14 30-10 30 4l12 4-12 5c-2 20-18 30-34 28-18-2-30-7-30-15z" />
          <path d="M-28 0l-14-28M-24-6l-10-26M-42-28l8-4M-14 4c10 8 22 6 28-4M-4 21v16M8 21v16M-10 37h10M2 37h10" />
          <circle cx="22" cy="-14" r="1.800" fill={CHALK} />
        </g>
      </g>
      <g fill={CHALK} className="opening-notes">
        <text x="470" y="74">
          {text.tank}
        </text>
        <text x="468" y="196">
          {text.valve}
        </text>
        <text x="460" y="308" fill="#ffc65c">
          {text.fire}
        </text>
        <text x="458" y="456">
          {text.wide(Math.round(nozzle * 100))}
        </text>
        <text x="34" y="362">
          {text.courage[0]}
        </text>
        <text x="34" y="388">
          {text.courage[1]}
        </text>
        <text x="596" y="548" textAnchor="end" className="opening-wren">
          {text.name}
        </text>
        <text x="596" y="506" textAnchor="end">
          {text.mass(mass)}
        </text>
      </g>
    </>
  );
}

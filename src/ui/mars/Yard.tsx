import { useState } from 'react';
import { YARD } from '../../data/company/mars.ts';
import { firstName } from '../../text/astronauts.ts';
import { marsRoomText } from '../../text/mars-room.ts';
import { Portrait } from '../astronauts/looks.tsx';
import { million } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Rover } from './draw/Rover.tsx';
import { Bar, Sheet } from './pieces.tsx';
import type { MarsView } from './view.ts';

const text = marsRoomText.yard;

/** The red sand behind the hermit's house, and whoever learns to drive on it. */
export function Yard({
  view,
  accent,
  cover,
  why,
  onOrder,
  onDriver,
  onClose,
}: {
  readonly view: MarsView;
  readonly accent: string;
  readonly cover: (pixels: number) => void;
  readonly why: string | null;
  readonly onOrder: () => void;
  readonly onDriver: (person: string) => void;
  readonly onClose: () => void;
}) {
  const { yard, day, drivers, mars } = view;
  const { driver } = mars;
  const ready = yard?.step === 0;
  const [chosen, setChosen] = useState(() => driver?.person ?? drivers[0] ?? null);
  const says = !yard
    ? text.offer
    : !ready
      ? `${text.wait(yard.ready - day)} ${text.steps[yard.step - 1]}.`
      : driver
        ? `${text.drives(firstName(driver.person))}, and ${text.level(driver.practice)}.`
        : drivers.length > 0
          ? text.whoAbout
          : text.nobody;
  return (
    <Sheet label={text.title} className="mars-yard" cover={cover}>
      <YardPicture
        step={!yard ? 0 : ready ? 4 : yard.step}
        accent={accent}
        twin={mars.rover ?? null}
      />
      <div className="mars-yard-words">
        <h1 className="text-2xl">{ready && !driver ? text.who : text.title}</h1>
        <p>{says}</p>
        {driver && <Bar name={text.practice} value={driver.practice} />}
        {ready && !driver && drivers.length > 0 && (
          <ul className="mars-drivers">
            {drivers.slice(0, 6).map((person) => (
              <li key={person}>
                <button
                  type="button"
                  aria-pressed={person === chosen}
                  onClick={() => setChosen(person)}
                >
                  <span className="mars-face">
                    <Portrait person={person} mood="calm" />
                  </span>
                  {firstName(person)}
                </button>
              </li>
            ))}
          </ul>
        )}
        {why && <p className="text-danger">{why}</p>}
        <footer>
          <SideButton onClick={onClose}>{marsRoomText.back}</SideButton>
          {!yard && view.sells && (
            <MainButton onClick={onOrder}>{text.order(million(YARD.cost))}</MainButton>
          )}
          {ready && !driver && chosen && (
            <MainButton onClick={() => onDriver(chosen)}>{text.take(firstName(chosen))}</MainButton>
          )}
        </footer>
      </div>
    </Sheet>
  );
}

/** The house, and what has come behind it so far: 0 nothing, 4 everything with the twin on it. */
function YardPicture({
  step,
  accent,
  twin,
}: {
  step: number;
  accent: string;
  twin: Parameters<typeof Rover>[0]['design'] | null;
}) {
  return (
    <svg viewBox="0 0 420 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M0 0h420v260H0z" fill="#9fd0ea" />
      <path d="M0 122q90-40 190-22t230-16v80H0z" fill="#7ba75c" />
      <path d="M0 150h420v110H0z" fill="#93b768" />
      {/* The hermit's house, with one chair. */}
      <path d="M30 88h92v68H30z" fill="#e9dcc3" />
      <path d="M20 92l56-44 56 44-7 8-49-37-49 37z" fill="#7a4a3a" />
      <path d="M44 112h18v44H44z" fill="#5a3a2c" />
      <path d="M80 108h28v22H80z" fill="#ffd98a" stroke="#fff" strokeWidth="3" />
      <path d="M98 58h11V38H98z" fill="#8c5a48" />
      {step < 2 && (
        <path
          d="M168 150v28M168 164h18v14M168 150h-3"
          stroke="#5a3a2c"
          strokeWidth="4"
          fill="none"
        />
      )}
      {step >= 1 && (
        <>
          <path d="M128 176q130-26 292-10v94H88q0-60 40-84z" fill="#b5532f" />
          <path
            d="M150 196q90-16 270-4M120 226q130-18 300-2"
            stroke="#95401f"
            strokeWidth="4"
            fill="none"
          />
        </>
      )}
      {step === 1 && <path d="M240 178q30-40 62 0zM318 176q24-30 48 0z" fill="#c9653b" />}
      {step >= 2 && (
        <g fill="#7d3322">
          <path d="M150 208q10-18 26-8t6 14h-34zM366 246q8-24 32-16t10 22h-44zM214 186q8-10 18-4t2 8h-22zM386 186q8-10 18-4t2 8h-22z" />
        </g>
      )}
      {step >= 1 && (
        <path
          d="M128 172v-22M190 164v-22M256 160v-22M322 160v-22M388 163v-22M128 156l62-8 66-4 66 0 98 6"
          stroke="#6b4a34"
          strokeWidth="4"
          fill="none"
        />
      )}
      {step >= 4 && (
        <g transform="translate(166 86) scale(.36)">
          <Rover
            design={twin ?? { size: 'large', wheels: 'soft', power: 'sun', tools: [] }}
            accent={accent}
          />
        </g>
      )}
    </svg>
  );
}

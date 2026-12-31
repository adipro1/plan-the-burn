import { useId, useState } from 'react';
import { priceOfRover } from '../../game/company/mars/agency.ts';
import {
  checkRover,
  ROVER,
  ROVER_TOOLS,
  type RoverDesign,
  type RoverTool,
} from '../../game/company/mars/rover.ts';
import { marsRoomText } from '../../text/mars-room.ts';
import { play } from '../agency/effects.ts';
import { kg, million } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { hex, Rover } from './draw/Rover.tsx';
import { usePage } from './pieces.tsx';

const text = marsRoomText.bench;
const FIRST: RoverDesign = {
  name: '',
  size: 'large',
  wheels: 'soft',
  power: 'sun',
  tools: ['drill'],
};

/** The rover on the drawing board. Whatever is chosen is on the drawing at once. */
export function Bench({
  design,
  accent,
  why,
  onDraw,
  onClose,
}: {
  readonly design: RoverDesign | undefined;
  readonly accent: number;
  /** Why the last try was refused. */
  readonly why: string | null;
  readonly onDraw: (design: RoverDesign) => void;
  readonly onClose: () => void;
}) {
  const [draft, setDraft] = useState<RoverDesign>(design ?? { ...FIRST, name: text.ideas[0] });
  const [idea, setIdea] = useState(1);
  const page = usePage<HTMLDialogElement>();
  const field = useId();
  const change = (part: Partial<RoverDesign>) => {
    setDraft((before) => {
      const next = { ...before, ...part };
      return { ...next, tools: next.tools.slice(-ROVER.size[next.size].tools) };
    });
  };
  const pick = (part: Partial<RoverDesign>) => {
    change(part);
    play('snap');
  };
  const { size, wheels, power, tools, name } = draft;
  const room = ROVER.size[size].tools;
  const { mass, cost, days } = priceOfRover(draft);
  const toggle = (tool: RoverTool) =>
    // With no room left the oldest one makes way.
    pick({ tools: tools.includes(tool) ? tools.filter((one) => one !== tool) : [...tools, tool] });
  const facts = [
    [text.mass, kg(mass)],
    [text.price, million(cost)],
    [text.build, String(days)],
  ] as const;
  return (
    <dialog open ref={page} tabIndex={-1} className="mars-bench" aria-label={text.title}>
      <div className="mars-bench-board">
        <svg
          viewBox="70 28 650 392"
          role="img"
          aria-label={text.title}
          key={`${size} ${wheels} ${power}`}
        >
          <path
            d="M-400 330l160-34 150 22 170-52 210 60 190-44 170 38 150-24 400 34v80H-400z"
            fill="#5d2b1f"
          />
          <path d="M-400 385h1600v300H-400z" fill="#6e2f1d" />
          <path d="M-400 385q400-9 800 0t800 0v14H-400z" fill="#8f3f26" />
          <g fill="#5a2415">
            <ellipse cx="140" cy="404" rx="26" ry="6" />
            <ellipse cx="640" cy="410" rx="36" ry="7" />
            <ellipse cx="690" cy="392" rx="12" ry="4" />
          </g>
          <Rover design={draft} accent={hex(accent)} />
        </svg>
        <dl>
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd key={value}>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <form
        className="mars-bench-choices land-sheet"
        onSubmit={(event) => {
          event.preventDefault();
          if (checkRover(draft).length > 0) return;
          onDraw({ ...draft, name: name.trim() });
        }}
      >
        <header>
          <h1 className="flex-1 text-2xl">{text.title}</h1>
          <SideButton onClick={onClose}>{marsRoomText.back}</SideButton>
        </header>
        <Group
          title={text.size}
          all={text.sizes}
          chosen={size}
          onPick={(key) => pick({ size: key })}
        />
        <Group
          title={text.wheels}
          all={text.wheelKinds}
          chosen={wheels}
          onPick={(key) => pick({ wheels: key })}
        />
        <Group
          title={text.power}
          all={text.powers}
          chosen={power}
          onPick={(key) => pick({ power: key })}
        />
        <fieldset>
          <legend>
            {text.tools}
            <span>{text.room(room - tools.length)}</span>
          </legend>
          <div className="mars-tools">
            {ROVER_TOOLS.map((tool) => (
              <button
                key={tool}
                type="button"
                className="mars-pick"
                aria-pressed={tools.includes(tool)}
                onClick={() => toggle(tool)}
              >
                <b>{text.toolKinds[tool][0]}</b>
                <small>{text.toolKinds[tool][1]}</small>
              </button>
            ))}
          </div>
        </fieldset>
        <div className="mars-name">
          <label htmlFor={field}>{text.name}</label>
          <span>
            <input
              id={field}
              className="land-field"
              value={name}
              maxLength={16}
              placeholder={text.nameHint}
              autoComplete="off"
              onChange={(event) => change({ name: event.target.value })}
            />
            <SideButton
              onClick={() => {
                change({ name: text.ideas[idea % text.ideas.length] ?? '' });
                setIdea(idea + 1);
              }}
            >
              {text.another}
            </SideButton>
          </span>
        </div>
        {why && <p className="text-danger">{why}</p>}
        <MainButton submit disabled={checkRover(draft).length > 0}>
          {text.done}
        </MainButton>
      </form>
    </dialog>
  );
}

function Group<Key extends string>({
  title,
  all,
  chosen,
  onPick,
}: {
  title: string;
  all: Readonly<Record<Key, readonly [string, string]>>;
  chosen: Key;
  onPick: (key: Key) => void;
}) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="mars-pair">
        {(Object.entries(all) as [Key, readonly [string, string]][]).map(([key, [name, about]]) => (
          <button
            key={key}
            type="button"
            className="mars-pick"
            aria-pressed={key === chosen}
            onClick={() => key !== chosen && onPick(key)}
          >
            <b>{name}</b>
            <small>{about}</small>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

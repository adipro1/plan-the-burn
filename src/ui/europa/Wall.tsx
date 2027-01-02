import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import {
  type Armour,
  ARMOUR,
  checkShip,
  LONGEST_SHIP_NAME,
  ROOM_FOR_TOOLS,
  type ShipDesign,
  type ShipTool,
  TOOL_KEYS,
} from '../../game/company/europa/ship.ts';
import { europaRoomText } from '../../text/europa-room.ts';
import { play } from '../agency/effects.ts';
import { paintEuropa } from '../flight/paintEuropa.ts';
import { kg, million } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Ship, SLOTS, ToolPicture } from './draw/Ship.tsx';
import { billOfShip, promises } from './view.ts';

const text = europaRoomText.wall;
/** The most dives that any drawing promises. */
const MOST = 14;

/** The wall with the blueprint, and the picture of the moon that has hung there since Mars. */
export function Board({
  label,
  opens = false,
  children,
}: {
  readonly label: string;
  /** The picture comes first, and then the paper is unrolled. */
  readonly opens?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <section className="eu-wall" aria-label={label} data-opens={opens || undefined}>
      <div className="eu-sheet">
        <i className="eu-tape" />
        <i className="eu-tape" />
        {children}
      </div>
      <Photo />
    </section>
  );
}

const PHOTO = 520;
/** Painted once, and then it hangs there. */
let photo: HTMLCanvasElement | null = null;

function Photo() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let gone = false;
    const show = (one: HTMLCanvasElement) => {
      const { current } = canvas;
      if (gone || !current) return;
      current.getContext('2d')?.drawImage(one, 0, 0, PHOTO, PHOTO);
      current.parentElement?.setAttribute('data-ready', '');
    };
    const paint = async () => {
      if (!photo) {
        // A small one is there at once. The large one takes its place when it is done.
        for (const size of [120, PHOTO]) {
          const one = document.createElement('canvas');
          one.width = one.height = size;
          await paintEuropa(one, () => gone);
          if (gone) return;
          show(one);
          if (size === PHOTO) photo = one;
        }
      } else show(photo);
    };
    paint().catch(console.error);
    return () => void (gone = true);
  }, []);
  return (
    <figure className="eu-photo">
      <canvas ref={canvas} width={PHOTO} height={PHOTO} />
      <figcaption>{text.photo}</figcaption>
      <i />
    </figure>
  );
}

/** The drawing. Whatever is chosen is on the ship at once, and the two gauges answer. */
export function Wall({
  design,
  why,
  onDraw,
  onClose,
  back,
}: {
  readonly design: ShipDesign | undefined;
  /** Why the last try was refused. */
  readonly why: string | null;
  readonly onDraw: (design: ShipDesign) => void;
  readonly onClose: () => void;
  /** It leads back into the room, and not to the land. */
  readonly back: boolean;
}) {
  const [draft, setDraft] = useState<ShipDesign>(
    design ?? { name: text.ideas[0], armour: 1, tools: [] },
  );
  const [idea, setIdea] = useState(1);
  const field = useId();
  const { name, tools, armour } = draft;
  const change = (part: Partial<ShipDesign>) => setDraft((before) => ({ ...before, ...part }));
  const toggle = (tool: ShipTool) => {
    const on = tools.includes(tool);
    play(on ? 'back' : 'snap');
    // With no place left the oldest one makes way.
    change({
      tools: on ? tools.filter((one) => one !== tool) : [...tools, tool].slice(-ROOM_FOR_TOOLS),
    });
  };
  const { fuel, lasts } = promises(draft);
  const { mass, price, days } = billOfShip(draft);
  const ready = checkShip(draft).length === 0;
  return (
    <Board label={text.label} opens={!design}>
      <form
        className="eu-drawing"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) onDraw({ ...draft, name: name.trim() });
        }}
      >
        <header>
          <h1>{text.title}</h1>
          <SideButton onClick={onClose}>
            {back ? europaRoomText.back : europaRoomText.close}
          </SideButton>
        </header>
        <svg viewBox="-470 -252 940 500" className="eu-plan" data-look="chalk" aria-hidden="true">
          <Measures />
          <Ship
            tools={tools}
            armour={armour}
            tank
            gap={8}
            slots={SLOTS.map((_, i) => (
              <Slot key={i} index={i} tool={tools[i]} />
            ))}
          />
          <g className="eu-echo">
            <path d="M170 124q16 10 32 0M160 136q26 17 52 0M150 148q36 24 72 0" />
          </g>
          <text x="204" y="-142">
            {europaRoomText.radar[0]}
          </text>
        </svg>
        <div className="eu-desk">
          <fieldset className="eu-armour-choice">
            <legend>{text.armour}</legend>
            <input
              type="range"
              min={0}
              max={2}
              step={1}
              value={armour}
              aria-label={text.armour}
              aria-valuetext={text.armours[armour]}
              style={{ '--at': armour / 2 } as React.CSSProperties}
              onChange={(event) => {
                const next = Number(event.target.value);
                if (next === armour || !(next in ARMOUR)) return;
                play('snap');
                change({ armour: next as Armour });
              }}
            />
            <div className="eu-armours" aria-hidden="true">
              {([0, 1, 2] as const).map((one) => (
                <span key={one} data-on={one === armour || undefined}>
                  {text.armours[one]}
                </span>
              ))}
            </div>
            <Pips name={text.lasts} count={lasts} of={MOST} tone="lasts" />
            <Pips name={text.dives} count={fuel} of={MOST} tone="fuel" />
            <p>{text.armourAbout[armour]}</p>
          </fieldset>
          <fieldset className="eu-tools">
            <legend>{text.pick(ROOM_FOR_TOOLS - tools.length)}</legend>
            <div>
              {TOOL_KEYS.map((tool) => {
                const [called, about] = europaRoomText.tools[tool];
                const on = tools.includes(tool);
                return (
                  <button
                    key={tool}
                    type="button"
                    data-silent
                    aria-pressed={on}
                    aria-label={`${on ? text.drop(called) : text.take(called)}. ${about}`}
                    onClick={() => toggle(tool)}
                  >
                    <ToolPicture tool={tool} />
                    <b>{called}</b>
                    <small>{about}</small>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="eu-block">
            <label htmlFor={field}>{text.name}</label>
            <span className="eu-name">
              <input
                id={field}
                value={name}
                maxLength={LONGEST_SHIP_NAME}
                placeholder={text.nameHint}
                autoComplete="off"
                onChange={(event) => change({ name: event.target.value })}
              />
              <button
                type="button"
                className="round-button"
                aria-label={text.another}
                title={text.another}
                onClick={() => {
                  change({ name: text.ideas[idea % text.ideas.length] ?? '' });
                  setIdea(idea + 1);
                }}
              >
                <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
                  <path
                    d="M4 8a6.500 6.500 0 0111-2l2 2M16 12a6.500 6.500 0 01-11 2l-2-2M17 4v4h-4M3 16v-4h4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </span>
            <dl>
              {(
                [
                  [text.mass, kg(mass)],
                  [text.price, million(price)],
                  [text.build, String(days)],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd key={value}>{value}</dd>
                </div>
              ))}
            </dl>
            {why && <p className="text-danger">{why}</p>}
            <MainButton submit disabled={!ready}>
              {text.done}
            </MainButton>
          </div>
        </div>
      </form>
    </Board>
  );
}

/** Thin lines with arrows, as on every good drawing. */
export function Measures() {
  return (
    <g className="eu-measures">
      <path d="M0-246V246M-462-20H462" strokeDasharray="14 5 3 5" />
      <path d="M-424 92v14M424 92v14M-424 99H-110M110 99H424M-417 95l-7 4 7 4M417 95l7 4-7 4" />
    </g>
  );
}

function Slot({ index, tool }: { index: number; tool: ShipTool | undefined }) {
  const at = SLOTS[index];
  if (!at) return null;
  const x = at.x + at.side * 30;
  return (
    <g className="eu-slot" data-full={tool !== undefined || undefined}>
      <circle cx={x} cy={at.y} r="26" />
      <path d={`M${String(x - 7)} ${String(at.y)}h14M${String(x)} ${String(at.y - 7)}v14`} />
      <text
        x={tool === 'compass' ? at.x + at.side * 58 : tool ? x + at.side * 16 : x}
        y={tool === 'compass' ? -92 : -134}
        textAnchor={tool !== 'compass' ? 'middle' : at.side > 0 ? 'start' : 'end'}
      >
        {tool ? europaRoomText.tools[tool][0] : text.empty}
      </text>
    </g>
  );
}

/** One mark for each dive, so that two numbers can be compared at a glance. */
export function Pips({
  name,
  count,
  of,
  tone,
}: {
  readonly name: string;
  readonly count: number;
  readonly of: number;
  readonly tone: 'lasts' | 'fuel';
}) {
  return (
    <div className="eu-pips" data-tone={tone}>
      <span>{name}</span>
      <b>{text.count(count)}</b>
      <i aria-hidden="true">
        {Array.from({ length: of }, (_, i) => (
          <i
            key={i}
            data-on={i < count || undefined}
            style={{ transitionDelay: `${String(i * 18)}ms` }}
          />
        ))}
      </i>
    </div>
  );
}

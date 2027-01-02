import type { ReactNode } from 'react';
import type { Armour, ShipTool } from '../../../game/company/europa/ship.ts';

/**
 * The ship, drawn once for everything: chalk on the blueprint, and in its colours everywhere else.
 * Its middle is at 0, 0, its wings reach 430 to both sides, and the tank hangs below it. The colours
 * come from `data-look` on the svg around it.
 */
export type Look = 'chalk' | 'real';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const PANELS = [0, 1, 2, 3, 4] as const;

/** One wing to the right. `open` is how many of its panels are unfolded. */
function Wing({ open = 5 }: { open?: number }) {
  return (
    <g>
      <path className="eu-metal" d="M36-25h50v10H36z" />
      <path {...line} className="eu-line" d="M44-15L84 12M44-25L84-52" />
      {PANELS.map((i) => (
        <g
          key={i}
          className="eu-panel"
          style={{
            transform: `translateX(${String(84 + Math.min(i, open) * 68)}px) scaleX(${i < open ? '1' : '.12'})`,
          }}
        >
          <path className="eu-cells" d="M2-66h64v92H2z" />
          <path
            {...line}
            className="eu-grid"
            d="M18-66v92M34-66v92M50-66v92M2-43h64M2-20h64M2 3h64"
          />
        </g>
      ))}
    </g>
  );
}

/** Thin as a fishing rod: the radar hangs across the wings. */
function Radar({ x }: { x: number }) {
  return (
    <g transform={`translate(${String(x)} -20)`} className="eu-radar">
      <path {...line} className="eu-rod" d="M0-128V128" />
      <circle r="5" className="eu-metal" />
      <circle cy="-128" r="3" className="eu-metal" />
      <circle cy="128" r="3" className="eu-metal" />
    </g>
  );
}

/** What can be mounted, looking to the right, with its foot at 0, 0. */
export const TOOL_ART: Readonly<Record<ShipTool, ReactNode>> = {
  camera: (
    <>
      <path className="eu-metal" d="M0-9h12V9H0z" />
      <path className="eu-foil" d="M10-17h32v34H10z" />
      <path className="eu-metal" d="M42-13h16v26H42z" />
      <path className="eu-glass" d="M58-10q9 10 0 20z" />
      <path {...line} className="eu-line" d="M18-17v34M34-17v34" />
    </>
  ),
  compass: (
    <>
      <path className="eu-metal" d="M0-6h10V6H0z" />
      <path
        {...line}
        className="eu-line"
        d="M10-5L86-58M10 5L90-51M24-15l10 1M40-26l10 1M56-37l10 1M72-48l9 1"
      />
      <circle cx="92" cy="-58" r="9" className="eu-foil" />
      <circle cx="52" cy="-27" r="6" className="eu-foil" />
    </>
  ),
  heat: (
    <>
      <path className="eu-metal" d="M0-7h16V7H0z" />
      <path className="eu-foil" d="M16-24q30 0 36 24-6 24-36 24z" />
      <path className="eu-glass" d="M52 0q-8-17-20-20 8 20 0 40 12-3 20-20z" />
      <path {...line} className="eu-line" d="M52 0h12M64-4v8" />
    </>
  ),
  dust: (
    <>
      <path className="eu-metal" d="M0-7h12V7H0z" />
      <path className="eu-foil" d="M12-14h16l22-9v46l-22-9H12z" />
      <path className="eu-dark" d="M50-23h6v46h-6z" />
      <path {...line} className="eu-line" d="M50-12h6M50 0h6M50 12h6" />
    </>
  ),
};

/** Where the two tools sit beside the electronics. */
export const SLOTS = [
  { x: 52, y: -98, side: 1 },
  { x: -52, y: -98, side: -1 },
] as const;

export interface ShipProps {
  readonly tools: readonly ShipTool[];
  readonly armour: Armour;
  readonly tank?: boolean;
  /** Pixels between the two halves, as long as they have not met. */
  readonly gap?: number;
  /** Panels of the left wing that are open. */
  readonly stuck?: number;
  /** 0 to 1. What the radiation has done can be seen. */
  readonly health?: number;
  /** Something around the places for the tools, on the drawing. */
  readonly slots?: ReactNode;
}

export function Ship({
  tools,
  armour,
  tank = false,
  gap = 0,
  stuck = 5,
  health = 1,
  slots,
}: ShipProps) {
  return (
    <>
      {tank && (
        <g
          className="eu-half"
          data-half="tank"
          style={{ transform: `translateY(${String(gap)}px)` }}
        >
          <Tank />
        </g>
      )}
      <g
        className="eu-half"
        data-half="ship"
        style={{ transform: `translateY(${String(-gap * 0.35)}px)` }}
      >
        <g transform="scale(-1 1)">
          <Wing open={stuck} />
        </g>
        <Wing />
        <Radar x={186} />
        {stuck === 5 && <Radar x={-186} />}
        {slots}
        {tools.map((tool, i) => {
          const at = SLOTS[i];
          if (!at) return null;
          return (
            <g
              key={tool}
              transform={`translate(${String(at.x)} ${String(at.y)}) scale(${String(at.side)} 1)`}
            >
              <g className="eu-tool" data-tool={tool}>
                {TOOL_ART[tool]}
              </g>
            </g>
          );
        })}
        <path className="eu-white" d="M-32-60h64V44h-64z" />
        <path className="eu-shade" d="M8-60h24V44H8z" />
        <path {...line} className="eu-line" d="M-32-42h64M-32 30h64" />
        <ellipse cx="-13" cy="-6" rx="12" ry="25" className="eu-foil" />
        <ellipse cx="15" cy="-6" rx="12" ry="25" className="eu-foil" />
        <path className="eu-dark" d="M-22 44h12l5 13h-22zM10 44h12l5 13H5z" />
        <path className="eu-metal" d="M-40 44h80v6h-80z" />
        {/* The electronics in their box. The wall around them is the armour. */}
        <path
          className="eu-armour"
          data-armour={armour}
          d="M-34-136h68l14 14v46l-14 14h-68l-14-14v-46z"
        />
        <path className="eu-foil" d="M-34-136h68l14 14v46l-14 14h-68l-14-14v-46z" />
        <path
          className="eu-chips"
          d="M-25-119h18v14h-18zM0-119h25v14H0zM-25-98h30v14h-30zM12-98h13v14H12z"
        />
        {health < 0.75 && <path {...line} className="eu-hurt" d="M-43-84l16-8 7 12 15-9" />}
        {health < 0.5 && (
          <path {...line} className="eu-hurt" d="M44-120l-14 9 8 11-13 12M120-60l14 30 12-8 9 24" />
        )}
        {health < 0.3 && (
          <path {...line} className="eu-hurt" d="M-250-60l12 26 18-8 10 34M-20-132l9 17" />
        )}
        {/* The large dish that talks to home. */}
        <path {...line} className="eu-line" d="M-26-176L0-216 26-176" />
        <circle cy="-216" r="6" className="eu-foil" />
        <path className="eu-white" d="M-82-182Q0-112 82-182q-82 24-164 0z" />
        <path className="eu-shade" d="M10-150q44-7 72-32-32 9-72 12z" />
        <ellipse cy="-182" rx="82" ry="11" className="eu-white" />
        <path className="eu-metal" d="M-12-150h24v14h-24z" />
      </g>
    </>
  );
}

function Tank() {
  return (
    <>
      <path className="eu-dark" d="M-18 196h36l20 42q-38 10-76 0z" />
      <path {...line} className="eu-line" d="M-24 210q24 6 48 0M-32 225q32 8 64 0" />
      <path className="eu-metal" d="M-40 54h80l18 24H-58z" />
      <path
        className="eu-white"
        d="M-70 84q0-8 12-8H58q12 0 12 8v104q0 10-16 12H-54q-16-2-16-12z"
      />
      <path className="eu-shade" d="M18 76h40q12 0 12 8v104q0 10-16 12H18z" />
      <path className="eu-stripe" d="M-70 112h140v20H-70z" />
      <path {...line} className="eu-line" d="M-70 100h140M-70 168h140M-46 76v124M46 76v124" />
      <path className="eu-metal" d="M-86 130h16v40h-16zM70 130h16v40H70z" />
    </>
  );
}

/** A small picture of a tool alone. */
export function ToolPicture({ tool }: { readonly tool: ShipTool | 'radar' }) {
  return (
    <svg viewBox="-6 -40 76 80" aria-hidden="true" className="eu-tool-picture" data-look="real">
      {tool === 'radar' ? (
        <g {...line} className="eu-line">
          <path className="eu-rod" d="M4-20H62" />
          <circle cx="33" cy="-20" r="5" className="eu-metal" />
          <path d="M20-4q13 9 26 0M12 8q21 15 42 0M4 20q29 21 58 0" />
        </g>
      ) : (
        <g transform={tool === 'compass' ? 'translate(0 22) scale(.68)' : ''}>{TOOL_ART[tool]}</g>
      )}
    </svg>
  );
}

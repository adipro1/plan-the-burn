import type { TestKind } from '../../game/company/state.ts';
import type { PartFunction } from './parts.ts';

export interface FaultInfo {
  /** The kind of part that can have it. */
  readonly in: PartFunction | 'body' | 'cargo';
  /** The test that can find it. */
  readonly test: TestKind;
  /** What happens to the mission if it shows in flight. */
  readonly severity: 'lost' | 'partial';
  /** Share of the faults of such a part. The shares of one kind of part add up to 1. */
  readonly share: number;
  /** Chance that it shows in flight if nobody finds it. */
  readonly chance: number;
}

export const FAULTS: Readonly<Record<string, FaultInfo>> = {
  'loose-screws': { in: 'body', test: 'shaking', severity: 'partial', share: 0.65, chance: 0.1 },
  // What no shaking table shows: the cold pulls old metal and old glue apart.
  'cracked-frame': { in: 'body', test: 'vacuum', severity: 'lost', share: 0.35, chance: 0.12 },
  'loose-cable': { in: 'battery', test: 'shaking', severity: 'lost', share: 0.5, chance: 0.12 },
  'cold-battery': { in: 'battery', test: 'vacuum', severity: 'partial', share: 0.5, chance: 0.12 },
  'stuck-panel': { in: 'panel', test: 'shaking', severity: 'partial', share: 0.6, chance: 0.12 },
  'blind-cells': { in: 'panel', test: 'vacuum', severity: 'partial', share: 0.4, chance: 0.12 },
  'loose-plug': { in: 'radio', test: 'shaking', severity: 'lost', share: 0.5, chance: 0.12 },
  'hot-radio': { in: 'radio', test: 'vacuum', severity: 'lost', share: 0.5, chance: 0.12 },
  'shifted-lens': { in: 'camera', test: 'shaking', severity: 'partial', share: 0.5, chance: 0.12 },
  'foggy-lens': { in: 'camera', test: 'vacuum', severity: 'partial', share: 0.5, chance: 0.12 },
  'noisy-receiver': { in: 'receiver', test: 'vacuum', severity: 'partial', share: 1, chance: 0.12 },
  'short-heater': { in: 'cover', test: 'vacuum', severity: 'partial', share: 1, chance: 0.12 },
  'stiff-joint': { in: 'grapple', test: 'vacuum', severity: 'partial', share: 1, chance: 0.14 },
  'frozen-valve': { in: 'engine', test: 'vacuum', severity: 'lost', share: 0.5, chance: 0.12 },
  'cracked-nozzle': { in: 'engine', test: 'firing', severity: 'lost', share: 0.5, chance: 0.14 },
  'leaking-tank': { in: 'tank', test: 'shaking', severity: 'lost', share: 1, chance: 0.12 },
  // The strange things that rich clients send up are not made for it.
  'broken-cargo': { in: 'cargo', test: 'shaking', severity: 'lost', share: 0.5, chance: 0.55 },
  'spoiled-cargo': { in: 'cargo', test: 'vacuum', severity: 'lost', share: 0.5, chance: 0.55 },
  'computer-crash': { in: 'computer', test: 'vacuum', severity: 'lost', share: 1, chance: 0.12 },
  'lost-direction': { in: 'guidance', test: 'shaking', severity: 'partial', share: 1, chance: 0.1 },
};

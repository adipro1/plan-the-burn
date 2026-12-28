import type { RocketGoalKey } from '../../../data/company/rockets.ts';
import type { RocketPlan } from './design.ts';

/**
 * Rockets that work, one for each part of the chapter. The balance table flies them, and the
 * workshop can offer them as drawings to begin with.
 */
export interface SampleRocket {
  readonly key: string;
  readonly plan: RocketPlan;
  /** What it is made for, and with which payload, kg. */
  readonly goal: RocketGoalKey;
  readonly payload: number;
  /** Level of the launch pad that carries it. */
  readonly pad: 1 | 2 | 3;
}

export const SAMPLES: readonly SampleRocket[] = [
  {
    key: 'first-jump',
    goal: 'height',
    payload: 60,
    pad: 1,
    plan: {
      stages: [{ engine: 'wren', count: 1, width: 'slim', tank: 0.8 }],
      booster: null,
      fins: true,
      nose: 'test-nose',
    },
  },
  {
    key: 'edge-of-space',
    goal: 'height',
    payload: 60,
    pad: 1,
    plan: {
      stages: [{ engine: 'wren', count: 2, width: 'slim', tank: 1.8 }],
      booster: null,
      fins: true,
      nose: 'test-nose',
    },
  },
  {
    key: 'nine-small',
    goal: 'low',
    payload: 200,
    pad: 1,
    plan: {
      stages: [
        { engine: 'swift', count: 9, width: 'slim', tank: 8 },
        { engine: 'swift-long', count: 1, width: 'slim', tank: 1.8 },
      ],
      booster: null,
      fins: false,
      nose: 'small-fairing',
    },
  },
  {
    key: 'one-big',
    goal: 'low',
    payload: 500,
    pad: 1,
    plan: {
      stages: [
        { engine: 'heron', count: 1, width: 'medium', tank: 9.5 },
        { engine: 'swift-long', count: 1, width: 'slim', tank: 1.8 },
      ],
      booster: null,
      fins: false,
      nose: 'medium-fairing',
    },
  },
  {
    key: 'one-big-boosted',
    goal: 'low',
    payload: 650,
    pad: 1,
    plan: {
      stages: [
        { engine: 'heron', count: 1, width: 'medium', tank: 9.5 },
        { engine: 'swift-long', count: 1, width: 'slim', tank: 1.8 },
      ],
      booster: { kind: 'small-booster', count: 4 },
      fins: false,
      nose: 'medium-fairing',
    },
  },
  {
    key: 'three-steps',
    goal: 'transfer',
    payload: 140,
    pad: 1,
    plan: {
      stages: [
        { engine: 'heron', count: 1, width: 'medium', tank: 9.5 },
        { engine: 'swift-long', count: 1, width: 'slim', tank: 1.8 },
        { engine: 'plover', count: 1, width: 'slim', tank: 0.8 },
      ],
      booster: { kind: 'small-booster', count: 4 },
      fins: false,
      nose: 'small-fairing',
    },
  },
  {
    key: 'large',
    goal: 'low',
    payload: 3000,
    pad: 2,
    plan: {
      stages: [
        { engine: 'gannet', count: 2, width: 'wide', tank: 15 },
        { engine: 'petrel', count: 1, width: 'medium', tank: 4 },
      ],
      booster: null,
      fins: false,
      nose: 'large-fairing',
    },
  },
  {
    key: 'large-boosted',
    goal: 'low',
    payload: 4500,
    pad: 2,
    plan: {
      stages: [
        { engine: 'gannet', count: 2, width: 'wide', tank: 15 },
        { engine: 'petrel', count: 1, width: 'medium', tank: 4 },
      ],
      booster: { kind: 'large-booster', count: 4 },
      fins: false,
      nose: 'large-fairing',
    },
  },
  // Nine large engines for the way to the Moon.
  {
    key: 'moon-rocket',
    goal: 'low',
    payload: 14_000,
    pad: 3,
    plan: {
      stages: [
        { engine: 'gannet', count: 9, width: 'huge', tank: 24 },
        { engine: 'gannet', count: 1, width: 'wide', tank: 15 },
      ],
      booster: null,
      fins: false,
      nose: 'large-fairing',
    },
  },
];

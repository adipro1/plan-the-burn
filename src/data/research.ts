export type ResearchId = 's1' | 's2' | 'p1' | 'p2' | 'n1' | 'n2' | 'w1';

export interface ResearchNode {
  /** Research points. */
  readonly cost: number;
  readonly requires?: ResearchId;
}

export const RESEARCH: Readonly<Record<ResearchId, ResearchNode>> = {
  s1: { cost: 60 },
  s2: { cost: 120, requires: 's1' },
  p1: { cost: 80 },
  p2: { cost: 140, requires: 'p1' },
  n1: { cost: 70 },
  n2: { cost: 130, requires: 'n1' },
  w1: { cost: 50 },
};

/** The four fields, each from the first step to the last. */
export const FIELDS = {
  structures: ['s1', 's2'],
  propulsion: ['p1', 'p2'],
  navigation: ['n1', 'n2'],
  power: ['w1'],
} as const satisfies Record<string, readonly ResearchId[]>;

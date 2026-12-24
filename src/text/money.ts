/** What Toni and the clients say when money gets short, and what happens to those who wait. */
export const shortText = {
  /** Toni says it early, with the thing that would help. */
  lasts: (days: number) =>
    days < 10 ? 'The money is nearly gone.' : `The money lasts for about ${String(days)} days.`,
  /** M that the satellite which is being made brings. */
  brings: (job: string, amount: string) => `${job} brings ${amount} when it works.`,
  sign: 'Take a job. A part of the pay comes at once.',
  rescue: 'See who can help',

  /** The client pays a part of the bill, so that nobody waits in front of a finished satellite. */
  lentLaunch: (amount: string) =>
    `Money is short. The client pays ${amount} of the launch now, and less later.`,
  lentParts: (amount: string) =>
    `Money is short. The client pays ${amount} of the parts now, and less later.`,

  /** Nothing has happened for a while, although there is something to do. */
  idle: (wages: string) => `Nobody has anything to do. That costs ${wages} a month.`,
  skip: 'Skip ahead',

  /** A late job that goes on without a new date. */
  late: 'Let them wait',
  lateCosts: 'The pay falls a little every month',
  lateSoon: 'The pay falls a little every ten days',

  aunt: {
    take: (amount: string) => `Ask Toni’s aunt, ${amount} now`,
    why: 'She gets a quarter of every pay until she has it back. And cake.',
    owed: (amount: string) => `Toni’s aunt still gets ${amount} back.`,
  },
  bet: {
    take: (job: string, amount: string) => `${job}, ${amount} now`,
    why: (penalty: string) =>
      `A crazy job, and a good part is paid now. If it is lost, you pay ${penalty}.`,
  },
  early: {
    take: (client: string, amount: string) => `Ask ${client} for ${amount} now`,
    why: (costs: string) => `A part of the pay comes early. It costs you ${costs}.`,
  },
} as const;

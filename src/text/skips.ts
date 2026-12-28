/** The button that skips time, and what stands in for an advertisement. */
export const skipText = {
  skip: (days: number) => `Skip ${String(days)} days`,
  running: 'Skipping',
  kept: 'That was short. Skip kept.',
  about: 'Every flight brings a skip back.',
  left: (n: number) => (n === 1 ? '1 skip left' : `${String(n)} skips left`),
  more: (n: number) => `Watch an ad, ${String(n)} skips`,
  moreAbout: (seconds: number) =>
    `Watch ${String(seconds)} seconds of advertising, or fly: every flight brings a skip back.`,
} as const;

export const advertText = {
  title: 'This is where an advertisement would be',
  about: 'A stand-in for the test version. Nothing is loaded and nobody is tracked.',
  corner: 'Stand-in',
  wait: 'Your skips come at the end.',
  done: (kept: number) =>
    `Thank you. ${kept === 2 ? 'Two more are' : `${String(kept)} more are`} yours for later.`,
  close: 'Close without skips',
  take: (n: number) => `Take ${String(n)} skips`,
  poster: {
    label:
      'A poster for the bakery of Toni’s aunt. Cake for every launch, and for every other day.',
    name: ['The bakery of', 'Toni’s aunt'],
    line: ['Cake for every launch.', 'And for the other days.'],
    small: 'Behind the church. Follow your nose.',
  },
} as const;

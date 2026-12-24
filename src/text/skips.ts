/** The button that skips time, and what stands in for an advertisement. */
export const skipText = {
  skip: 'Skip ahead',
  running: 'Skipping',
  about: 'Goes to the next thing that happens. Every flight brings a skip back.',
  left: (n: number) => (n === 1 ? '1 skip left' : `${String(n)} skips left`),
  more: (n: number) => `Get ${String(n)} skips`,
  moreAbout: (seconds: number) =>
    `Watch ${String(seconds)} seconds of advertising, or fly: every flight brings a skip back.`,
} as const;

export const advertText = {
  title: 'This is where an advertisement would be',
  about: 'A stand-in for the test version. Nothing is loaded and nobody is tracked.',
  corner: 'Stand-in',
  left: (seconds: number) =>
    seconds === 1 ? 'One more second' : `${String(seconds)} more seconds`,
  done: 'Thank you. That was all.',
  close: 'Close without skips',
  take: (n: number) => `Take ${String(n)} skips`,
  poster: {
    label: 'A poster: Toni’s aunt’s bakery. Cake for every launch, and for every other day.',
    name: 'Toni’s aunt’s bakery',
    line: ['Cake for every launch.', 'And for the other days.'],
    small: 'Behind the church. Follow your nose.',
  },
} as const;

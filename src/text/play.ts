/** Texts for bills, dates and dangers that are said before they happen, and for later films. */
const list = (parts: readonly string[]) => {
  const names = parts.map((one) => one.toLowerCase().replace('earth', 'Earth'));
  const last = names.at(-1) ?? '';
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${last}` : last;
};

export const playText = {
  /** When a satellite that is ordered now would fly. */
  flies: (day: string) => `Flies about ${day}`,
  spare: (days: number) =>
    days < 0
      ? `${String(-days)} ${days === -1 ? 'day' : 'days'} too late`
      : days === 0
        ? 'just in time'
        : `${String(days)} ${days === 1 ? 'day' : 'days'} to spare`,
  noTest: 'No time for a test.',

  bench: {
    /** What a test may cost on top of its price. */
    risk: (usual: string | null, hard: string) =>
      usual === null
        ? `Harder finds more, but may break a good part. That costs up to ${hard}.`
        : usual === hard
          ? `Old parts that come loose are replaced, for ${hard} at the most.`
          : `Old parts that come loose are replaced: up to ${usual}, harder up to ${hard}.`,
    broken: (parts: readonly string[], price: string) =>
      `Broken by us: ${list(parts)}, ${price} for new.`,
    replaced: (parts: readonly string[], price: string) =>
      `Too old to repair: ${list(parts)}, ${price} for new.`,
    surprise: (chance: string) => `Trouble on the way: ${chance}`,
    untested: 'Nobody has tested it. It will probably call us on the way, and not to say thanks.',
  },
  /** Below the price of the first satellite. */
  frame: (price: string) => `Three parts and the frame, which costs ${price}.`,

  /** Toni’s first answer: the side that the trouble comes from. The parts come later. */
  which: 'Which part?',
  hints: {
    'too-heavy': 'Something lighter would help.',
    'too-heavy-for-seat': 'Something on it has to lose weight.',
    'hall-too-small': 'It is too heavy for our crane. Lighter, or a bigger hall.',
    'too-big': 'Something that folds up smaller would help.',
    'too-warm': 'It should use less power. Every watt ends up as heat.',
    'something-moves': 'Look for whatever has a hinge or a spring.',
    'not-enough-fuel-range': 'More fuel, or less to push.',
    'not-enough-power': 'More Sun, or less hunger.',
    'battery-too-small': 'It has to store more for the night, or use less.',
    'radio-too-weak': 'It has to shout further.',
    'more-sharp': 'Better eyes, or a steadier hand.',
    'more-signal': 'The antenna is too shy.',
    'more-warmth': 'It needs a coat, or a heavy battery to sit on.',
    'more-life': 'The simple brain inside gives up first.',
    'more-hearing': 'It needs better ears, or a steadier head.',
    'over-budget': 'The parts may be fine. Who sells them to us?',
    'second-hand': 'Something here has had an earlier life.',
    missing: 'It is not finished. Something every client asks for is not on it.',
  } as Readonly<Record<string, string>>,

  /** Numbers of a part that can be used as they are. */
  makes: (watts: string) => `makes ${watts} on average`,
  stores: (hours: string) => `lends ${hours} for the night`,

  goal: {
    name: 'The big goal',
    ideas: (known: number, needed: number) =>
      `Needs ${String(needed)} research projects, ${String(known)} done`,
    lab: 'See what is missing',
  },

  untested: 'Nobody had tested it, and the clients have heard. New jobs pay a little less.',

  tax: {
    kind: 'The mayor',
    /** `became`: something that the player can really buy on that day. */
    letter: (day: string, free: string, became: string | null) => ({
      title: 'A letter from the mayor',
      text: `He visits on ${day} and takes a third of everything above ${free}. ${
        became === null
          ? 'Toni has hidden the good biscuits.'
          : `Toni says: “Money that became ${became} cannot be counted.”`
      }`,
    }),
    look: 'See your money',
    paid: (amount: string) => ({
      title: `The mayor has taken ${amount}`,
      text: 'He was very friendly about it. There will be a new roundabout.',
    }),
    gift: (amount: string) => ({
      title: `The mayor has left ${amount}`,
      text: 'He looked into our till, went quiet, and passed his hat around the village.',
    }),
    none: 'The mayor found nothing to count. He had cake.',
    soon: (day: string, amount: string) =>
      `The mayor comes on ${day}. Today he would take ${amount}.`,
    poor: (day: string) => `The mayor comes on ${day}. There is nothing here for him.`,
  },
} as const;

/** What is said in later films, so that nobody hears the same thing on every flight. */
export const filmLines: Readonly<Record<string, readonly string[]>> = {
  arms: ['The tower lets go.', 'The arms swing back. No way home from here.'],
  ignition: ['Nine engines, one opinion.', 'Fire. The good kind.', 'All nine are burning.'],
  liftoff: ['Up.', 'There it goes.', 'Bye.'],
  land: [
    'Everybody on the beach has stopped chewing.',
    'The windows in the village will rattle in nine seconds.',
    'From here it looks slow. It is not.',
  ],
  along: [
    'It is not climbing so much as leaving.',
    'Sideways is the hard part. Up is only the beginning.',
    'Behind it, the coast gets small.',
  ],
  air: [
    'Now the air fights back the most.',
    'This is where the shaking is. Toni holds the table.',
    'Faster than sound. It cannot hear itself any more.',
  ],
  hull: [
    'The blue runs out.',
    'It is noon down there. Up here it is always night.',
    'You can see the bend of the Earth.',
  ],
  cutoff: ['The first stage is empty.', 'Silence, for a breath.'],
  separation: ['Thank you, and goodbye.', 'Now it is a lot lighter.'],
  upper: ['One small engine takes it from here.', 'The second stage wakes up.'],
  fairing: ['The coat comes off.', 'Both halves fall away. Nobody is below.'],
  climb: [
    'It falls around the Earth, a little less every second.',
    'Time for a coffee. It still has to get a lot faster.',
    'Already a continent further. Nobody down there has noticed.',
  ],
  orbit: ['Engine off. Now it only falls, and misses.', 'Quiet. It is up there.'],
  release: ['Off you go.', 'It is on its own now.'],
};

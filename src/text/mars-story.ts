/** How chapter 4 is offered after the Moon, how it begins, and how it ends. */
export const marsStoryText = {
  /** The last page of chapter 3. The evening on the land comes first. */
  invitation: {
    title: 'That red light is Mars',
    text: 'It takes three days to the Moon. This one takes seven months. But tonight, everybody dances.',
    party: 'To the party',
    /** Where chapter 4 cannot be begun. */
    closed: 'Back to your land',
  },
  /** Its name on the land. */
  yard: 'The red yard',
  goals: {
    'to-mars': 'On the way to Mars',
    'mars-scout': 'A scout at Mars',
    'red-yard': 'A yard of red sand',
    'rover-lands': 'Your rover lands',
    'old-river': 'The old river',
  },
  opening: {
    label: 'How chapter 4 begins',
    next: 'Go on',
    skip: 'Skip',
    sky: ['That one does not blink.', 'It is a whole world, and tonight it looks back at us.'],
    calendar: [
      'There is one good day.',
      'Then Mars stands right. Miss it, and the next one is two years away.',
    ],
    /** What Toni has written beside the ring on the calendar. */
    note: ['Go to', 'Mars!'],
    days: (days: number) => `in ${String(days)} days`,
    week: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
    line: 'You build it, you let it go, and one morning there is a picture.',
    begin: 'Open the Mars room',
  },
  end: {
    title: 'Water was here',
    text: (rover: string) =>
      `${rover} has found a stone that only water can make. The water dried up three billion years ago.`,
    caption: 'The stone at the old river',
    days: (days: string) => [days, 'days since the red dot'] as const,
    way: (metres: string) => [metres, 'driven on another world'] as const,
    finds: (count: number) =>
      [String(count), count === 1 ? 'find along the way' : 'finds along the way'] as const,
    craft: (count: number) =>
      [String(count), count === 1 ? 'thing of yours at Mars' : 'things of yours at Mars'] as const,
    button: 'Go on',
    wall: {
      label: 'A new picture on the wall',
      who: 'The lab',
      says: 'There, it may still be there.',
      about: 'Europa, a moon of Jupiter. Ice outside. Perhaps an ocean inside.',
      /** For whoever has answered the child's letter. */
      letter: [
        'Mina, 7, has seen it too. She wants to know how thick the ice is.',
        'Mina, 7, has come to help. She found the longest crack first.',
      ] as const,
      note: 'Europa',
      button: 'How do we get there?',
    },
  },
} as const;

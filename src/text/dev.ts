/** The menu for whoever builds and tests the game. Players never see it. */
export const devText = {
  open: 'Test a chapter',
  title: 'Test a chapter',
  about: 'Your saved games stay as they are. Starting here replaces only the last test game.',
  goOn: 'Go on with the test game',
  where: (name: string, day: string) => `${name}, ${day}`,
  loading: 'One moment',
  failed: 'That did not work. Load the page again.',
  hide: 'Hide this menu',
  back: 'To see it again, put ?dev at the end of the address.',
  spots: {
    field: 'The empty field',
    busy: 'Every building stands',
    trouble: 'The evening before a launch goes wrong',
    'chapter-2-start': 'Start',
    capsule: 'Your rocket on the pad, with a capsule',
    'chapter-3-start': 'Start',
    'before-the-moon-flight': 'The evening before the Moon',
    'chapter-4-start': 'Start',
    'before-the-mars-landing': 'The rover is about to land',
    'on-the-mars-drive': 'The drive along the old river',
  },
} as const;

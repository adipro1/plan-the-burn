/** Texts of the title, the saved games, the settings, and the screens of research and money. */
export const titleText = {
  menu: 'Main menu',
  goOn: 'Continue',
  fresh: 'New game',
  saves: 'Saved games',
  settings: 'Settings',
  back: 'Back',
  loading: 'Sewing it together',
  /** Where a game stands: its name, its day, its money. */
  where: (name: string, day: string) => `${name}, ${day}`,
} as const;

export const savesText = {
  title: 'Saved games',
  full: 'All four places are taken. Delete a game to make room for a new one.',
  empty: 'Empty',
  start: 'New game here',
  open: 'Play',
  rename: 'Rename',
  renameDone: 'Done',
  name: 'New name',
  copy: 'Copy',
  noRoom: 'Every place is taken',
  file: 'Save as a file',
  fromFile: 'From a file',
  earlier: (day: string) => `Go back to ${day}`,
  delete: 'Delete',
  sure: (name: string) => `Delete ${name} for good?`,
  sureBroken: 'Delete it for good?',
  yes: 'Yes, delete it',
  no: 'No, keep it',
  chapterDone: (chapter: string) => `${chapter}, complete`,
  noPatch: 'No patch yet',
  patches: (n: number) => (n === 1 ? '1 patch' : `${String(n)} patches`),
  broken: 'This game cannot be read',
  brokenText: 'The other games are fine.',
  newer: 'Saved by a newer version of the game',
  newerText: 'Load the page again to get that version.',
  unreadable: 'This file is not a saved game.',
  failed: 'The browser has no more room for this.',
  /** How long ago it was played. */
  played: (days: number) =>
    days < 1 ? 'Played today' : days < 2 ? 'Played yesterday' : `Played ${String(days)} days ago`,
} as const;

export const savingText = {
  elsewhere: 'This game is open in another tab',
  elsewhereText: 'Only one of them can save it.',
  here: 'Play here',
  toTitle: 'Main menu',
  full: 'Your browser is full, so the game cannot be saved. Keep it as a file.',
  off: 'Your browser does not allow this page to save. Allow cookies for it, or keep the game as a file.',
  /** Inside the page of somebody else, such as itch.io. */
  inside: 'Your browser does not let the game save inside this page. In its own window it can.',
  insideTitle: 'Saved games are there, too.',
  sign: 'Not saved',
  close: 'Close',
  own: 'Play in its own window',
  blocked: 'Your browser has blocked the window. Allow it, or keep the game as a file.',
  moved: 'The game goes on in its own window',
  movedText: 'It is saved there, so you can close this page.',
  show: 'Show the window',
  stay: 'Play here without saving',
} as const;

export const settingsText = {
  sound: 'Sound',
  picture: 'Picture',
  looks: {
    auto: ['Automatic', 'As beautiful as it can be while it runs smoothly.'],
    smooth: ['Smooth', 'Less detail, for older laptops.'],
    beautiful: ['Beautiful', 'All details, for strong graphics chips.'],
  },
  details: 'Details',
  title: 'Main menu',
  saved: 'The game saves by itself.',
} as const;

export const researchText = {
  /** Under the big patch at the end of the thread. */
  goal: (known: number, needed: number) =>
    `Needs ${String(needed)} research projects, ${String(known)} done`,
  goalDone: 'You know everything you need',
  asks: (scientists: number, days: number, monthly: string) =>
    `${String(scientists)} scientists, ${String(days)} days, ${monthly} a month`,
  few: (n: number) => `Needs ${String(n)} scientists`,
  /** The data of a flight has done a part of the work. */
  begun: (share: string) => `Flight data: ${share} done already`,
  opens: 'Opens',
  others: 'More ideas',
  known: 'Your team knows this',
  hire: 'Find scientists',
  /** The card that tells of a finished project. */
  done: 'Your scientists are done',
  found: (name: string) => `${name} researched`,
  newJobs: (n: number) => (n === 1 ? 'Opens a new kind of job' : 'Opens new kinds of jobs'),
  share: (known: number, needed: number) => `${String(known)} of ${String(needed)}`,
} as const;

export const moneyText = {
  month: 'Each month',
  comes: 'Comes in',
  goes: 'Goes out',
  curve: 'If you do nothing new',
  curveAbout: 'Jobs you finish come on top.',
  now: 'Today',
  empty: (day: string) => `Empty on ${day}`,
  last: 'The last 90 days',
  quiet: 'Nothing was paid yet.',
  label: (day: string, amount: string) => `${day}: ${amount}`,
} as const;

export const workshopExtra = {
  leave: 'Leave',
  done: 'Close the part',
  /** On a card and on the part itself, for whoever does not buy the usual thing. */
  from: (name: string) => `From ${name}`,
} as const;

/** When a screen of the game itself breaks. */
export const mishapText = {
  title: 'Something came loose',
  text: 'Your game is saved. Load the page again to go on.',
  again: 'Load it again',
} as const;

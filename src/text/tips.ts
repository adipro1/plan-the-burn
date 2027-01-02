import type { Tip } from '../game/company/tips.ts';

/** What Toni says once, when something is there for the first time. Two short sentences at most. */
export const tipText = {
  done: 'Got it',
  fresh: 'New',
  tips: {
    lead: 'From now on you decide. Good ideas stand here, and all the rest is in the menu below.',
    time: 'Time stops by itself when somebody needs you. The arrows at the top right make it faster.',
    jobs: 'Clients pay a part now and the rest when it works. Late satellites earn less.',
    craft:
      'Everything you build is in here. A finished satellite can be tested first, or fly at once.',
    build: 'Click a building to make it bigger. For more room you need a neighbour who sells.',
    people:
      'More hands finish sooner, but they want their pay every month. Each team has one person in charge.',
    research: 'New ideas bring better parts, and better parts bring new jobs.',
    store: 'Parts that lie in here need no delivery, so your crew can start sooner.',
    money: 'The crew and the buildings cost money every month, even when nothing flies.',
    workshop:
      'Swap parts until nothing on the left is red. A click on a fitted part shows who makes it.',
    bench: 'A test takes days and money. But down here we can still repair what it finds.',
    rocket:
      'Choose a job, then put the rocket together. At the bottom I tell you what is still missing.',
    europa:
      'Everything about the ship is in this room. It calls when it needs you, so nothing gets lost.',
    mars: 'Here you see where everything is. If something out there needs you, time stops by itself.',
  } as Readonly<Partial<Record<Tip, string>>>,
} as const;

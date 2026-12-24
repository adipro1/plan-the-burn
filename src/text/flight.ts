/** Everything that is said and printed about a flight: trouble, headlines, causes, results. */

import { troubles } from './troubles.ts';
import type { TroubleText } from './troubles.ts';
import { newCaseParts, newCases } from './jobs.ts';
import { betNews, jobNews, news, sideStories } from './paper.ts';
import type { News, NewsKind } from './paper.ts';

export type { NewsKind } from './paper.ts';

export const troubleText = (key: string): TroubleText | undefined => troubles[key];

/** What the crew says after an answer. */
export function verdictText(trouble: string, answer: string, good: boolean): string {
  const text = troubles[trouble];
  const pair = text?.choices[answer];
  return (pair ? pair[good ? 2 : 3] : text?.idle[good ? 0 : 1]) ?? '';
}

/** How people call the satellite of a job. Small jobs are named after what they do. */
const satellites: Readonly<Record<string, string>> = {
  'university-radio': 'radio satellite',
  'weather-camera': 'weather satellite',
  'ship-tracking': 'ship finder',
  'space-junk': 'junk catcher',
  'earth-photos': 'Earth satellite',
  'rescue-job': 'rush job',
  message: 'radio satellite',
  experiment: 'flying experiment',
  load: 'very heavy box',
  photo: 'photo satellite',
  signal: 'listening satellite',
  'space-lighthouse': 'flying lighthouse',
  'choir-radio': 'singing satellite',
  'sourdough-start': 'flying sourdough',
  'seed-bank': 'seed library',
  'crystal-garden': 'crystal garden',
  'chess-link': 'chess satellite',
  'whale-song': 'whale listener',
  'city-lights': 'night eye',
  'ice-report': 'ice watcher',
  'eclipse-hunt': 'shadow hunter',
  'lost-glove': 'glove catcher',
  'time-capsule': 'time capsule',
  cuckoo: 'cuckoo clock',
  snowman: 'snowman',
  sock: 'sock hunter',
  egg: 'flying egg',
  bathtub: 'flying bathtub',
  ring: 'flying ring',
  pizza: 'space pizza',
  piano: 'grand piano',
  goldfish: 'goldfish memorial',
  disco: 'disco ball',
  cheese: 'space cheese',
  gnome: 'travelling gnome',
  statue: 'marble head',
};
export function satelliteName(mission: string): string {
  const [, job = ''] = mission.split('-');
  return satellites[mission] ?? satellites[job] ?? 'satellite';
}

/** The front page for a flight. `turn` picks one, so that they come one after another. */
export function newsText(kind: NewsKind, turn: number, name: string, mission: string): News {
  const list = news[kind];
  const bet = mission.startsWith('bet-') ? betNews[mission.slice(4)] : undefined;
  const failed = kind === 'lost' || kind === 'quiet' || kind === 'asleep';
  // A flight that was saved at the last second is the bigger story.
  const job = kind === 'cargo' || kind === 'photo' ? jobNews[mission] : undefined;
  const own = bet?.[failed ? 1 : 0] ?? job;
  const [head = '', line = ''] = own ?? list[turn % list.length] ?? [];
  const fill = (text: string) =>
    text.replaceAll('NAME', name).replaceAll('THING', satelliteName(mission));
  return [fill(head), fill(line)];
}

/** Two small stories for each issue. They go once round before one is printed again. */
export function sideNews(issue: number): readonly News[] {
  const at = (i: number) => sideStories[(issue * 2 + i) % sideStories.length] ?? ['', ''];
  return [at(0), at(1)];
}

export const flightText = {
  asks: {
    /** The part that it is about, and where a second-hand one comes from. */
    about: (part: string, origin: string) => (origin ? `${part}. ${origin}` : part),
    costs: (money: string) => `Costs ${money}`,
    idle: 'Say nothing and it decides for itself. It is not good at that.',
    timer: 'Time left to decide',
    says: (name: string, share: string) => `${name} says ${share}`,
    sure: 'Certain',
  },
  replay: 'Replay',
  skipReplay: 'Enough',
  noSignal: 'No signal',
  /** What is said when the rocket is gone. */
  gone: {
    fireball: 'We have lost it.',
    breakup: 'It has broken up.',
    burst: 'The engine has burst. There is no sound up here.',
  },
  sound: 'And there is the sound.',
  tumble: 'It tumbles. It will never find us.',
  launch: {
    text: (mission: string) => `Your ${satelliteName(mission)} is on the rocket.`,
  },
  paper: {
    name: 'The Harbour Post',
    motto: 'All the news, and the tides',
    price: 'Free today',
    /** Who took the picture on the front page. */
    photo: {
      beach: 'Photo: our reader on the beach',
      space: (name: string) => `Photo: ${name}, from the rocket`,
      orbit: (what: string, name: string) => `Photo: the ${what} of ${name}`,
    },
    none: 'Our photographer overslept.',
    close: 'Read enough',
  },
  result: {
    titles: {
      success: (mission: string) => `Your ${satelliteName(mission)} works`,
      first: 'Your first satellite is calling',
      partial: (mission: string) => `Your ${satelliteName(mission)} half works`,
      lost: (mission: string) => `Your ${satelliteName(mission)} is lost`,
    },
    orbit: (km: string, speed: string, round: string) =>
      `It flies ${km} up at ${speed} and goes round the Earth once every ${round}.`,
    saved: 'That was close. You made the right call.',
    lucky: 'It sorted itself out. Nobody in mission control had said a word, and people noticed.',
    asleep:
      'It asked for help, and nobody answered. People talk about that. New jobs pay less for a while.',
    pay: 'Paid for this flight',
    none: 'No pay this time. What you got when you signed stays yours.',
    insurance: 'The insurance pays',
    own: (amount: string) => `It stays yours and earns ${amount} a month.`,
    stands: 'It cannot be repaired up there. The client pays a part.',
    learned: {
      right: 'You found out why. That fault gets much rarer, and clients forgive you sooner.',
      wrong: 'Now you know why. That fault gets rarer.',
      skipped: 'Your crew has learned from it. New clients will pay a little less for a while.',
    },
    again: 'The job is still yours. You can try again.',
    home: 'Back to your land',
    goOn: 'Go on',
    /** What helps the next time, with a button that goes there. */
    cures: {
      shaking: 'Shake the next one first',
      build: 'Build a test centre',
      enlarge: 'Enlarge the test centre',
      vacuum: 'Heat and freeze the next one',
      firing: 'Fire the next engine first',
      crew: 'Find people for mission control',
    },
  },
  hunt: {
    title: 'What broke it?',
    text: 'One of these three. The clues are on the table.',
    skip: 'Let the crew find out',
    goOn: 'So that was it',
    strip: 'Last data from the flight',
    shook: 'Shaking',
    clock: { from: 'Lift-off', end: 'Silence', loud: 'Loss' },
    photo: 'Last picture',
    right: 'You got it.',
    wrong: 'Good guess, but no.',
    note: 'Logbook',
    parts: {
      battery: 'Battery',
      cargo: 'The cargo',
      radio: 'Radio',
      computer: 'Computer',
      panels: 'Solar panels',
      steering: 'Steering',
      tank: 'Tank',
      valve: 'Fuel valve',
      nozzle: 'Engine nozzle',
      pipe: 'Fuel pipe',
      fins: 'Fins',
      strut: 'Strut',
      bolt: 'Shell bolt',
      injector: 'Injector',
      ...newCaseParts,
    } as Readonly<Record<string, string>>,
    /**
     * `reading` names the second line of the data. `witness` says what somebody saw, `note` is a
     * line of the logbook that rules one suspect out, and `truth` is told at the end.
     */
    cases: {
      'loose-cable': {
        reading: 'Voltage in the satellite',
        witness:
          'Everything went off at once. Radio, computer, lamps. As if somebody pulled a plug.',
        note: 'Computer and radio had been checked twice. They were fine, and hungry.',
        truth: 'The shaking worked the battery cable loose. Without power nothing else can work.',
      },
      'loose-plug': {
        reading: 'Strength of the radio',
        witness: 'The lamp on its side still blinks, says the telescope. So somebody is at home.',
        note: 'Power is fine. The wings are open. It simply does not say a word.',
        truth:
          'The shaking pulled the plug out of the radio. The rest works. It just cannot tell us.',
      },
      'hot-radio': {
        reading: 'Temperature of the radio',
        witness: 'It talked, and talked, and got slower. Then it stopped in the middle of a word.',
        note: 'Nothing moved during the ride up. The trouble began in full sunlight.',
        truth:
          'The radio cooked itself. Without air nothing blows the heat away, so it has to be led away.',
      },
      'computer-crash': {
        reading: 'Temperature inside',
        witness: 'It answered every question with the number seven. Then it stopped counting.',
        note: 'The radio was loud and clear to the end. What it said made no sense.',
        truth: 'The computer got too hot and crashed. The radio only repeated what it was told.',
      },
      'stuck-panel': {
        reading: 'Charge of the battery',
        witness: 'It looked like a bird with one wing, says the telescope.',
        note: 'Computer awake to the end. The battery was full at lift-off, and empty a day later.',
        truth: 'One solar panel never opened. The battery had to give more than came in.',
      },
      'lost-direction': {
        reading: 'Strength of the radio',
        witness: 'It gets loud, then quiet, then loud again. Like somebody on a merry-go-round.',
        note: 'Wings open, power fine. The signal comes and goes every few seconds.',
        truth: 'It did not know which way was up, so its antenna swept past us like a lighthouse.',
      },
      'broken-cargo': {
        reading: 'Noise in the cargo box',
        witness: 'The satellite is fine! It is just that something inside it goes clink.',
        note: 'Power fine, wings open. The client phoned to ask how it sounds. We did not say.',
        truth: 'The cargo broke while the rocket shook. It was never made for a ride like that.',
      },
      'spoiled-cargo': {
        reading: 'Temperature in the cargo box',
        witness: 'All the lamps are green. The smell would tell another story.',
        note: 'Radio and battery passed every check. It is minus sixty in the shade up there.',
        truth: 'The cargo froze in the shadow of the Earth. Everything around it works perfectly.',
      },
      'frozen-valve': {
        reading: 'Temperature at the engine',
        witness: 'We told it to burn. It said yes. Then nothing came out.',
        note: 'The tank was full, and it still is. The nozzle looks as good as new.',
        truth: 'The fuel valve froze shut. The fuel was there, it just could not get out.',
      },
      'cracked-nozzle': {
        reading: 'Push of the engine',
        witness: 'It burned! For two seconds. And it burned to the side.',
        note: 'Fuel came through the valve just as it should. The tank held.',
        truth: 'The nozzle cracked in the heat of the first burn. The flame went out sideways.',
      },
      'leaking-tank': {
        reading: 'Fuel in the tank',
        witness: 'It wears a little cloud, says the telescope. It should not wear a cloud.',
        note: 'The engine was never told to burn. Valve and nozzle had nothing to do.',
        truth:
          'The tank got a crack during the ride. The fuel was gone before the engine needed it.',
      },
      'cracked-pipe': {
        reading: 'Pressure in engine five',
        witness: 'I saw a thin white line on its side. Then I saw a lot of orange.',
        note: 'It flew dead straight until the end. The computer did all it was told.',
        truth:
          'A fuel pipe had a crack. The pump sucked in air, and fuel met fire in the wrong place.',
      },
      'loose-strut': {
        reading: 'Sideways push on the hull',
        witness: 'It wobbled, like a table with one short leg. And then the leg came off.',
        note: 'All nine engines had full pressure. The computer tried to steer against it.',
        truth: 'One strut inside was loose. Where the air pushes hardest, it gave way.',
      },
      'dead-bolt': {
        reading: 'Push on the shell',
        witness: 'One half flew off as it should. The other half stayed, and then it swung round.',
        note: 'The computer gave the order twice. The engine was already running and fine.',
        truth: 'One bolt of the shell did not fire. The half that hung on hit the satellite.',
      },
      'bad-injector': {
        reading: 'Pressure in the engine',
        witness: 'No sound, of course. It just flickered, and then there was a second Sun.',
        note: 'It happened far above the air, where fins do nothing. The shell was long gone.',
        truth:
          'The injector sprayed the fuel unevenly. The flame began to swing until the engine burst.',
      },
      ...newCases,
    } as Readonly<
      Record<string, { reading: string; witness: string; note: string; truth: string }>
    >,
  },
  chapter: {
    title: 'There it is. All of it.',
    text: (name: string) => `Taken by three satellites of ${name}. You began with an empty field.`,
    caption: 'The Earth, our first picture of it',
    days: (n: number) => [String(n), 'days'] as const,
    flights: (n: number) => [String(n), n === 1 ? 'launch' : 'launches'] as const,
    lost: (n: number) => [String(n), 'lost'] as const,
    jobs: (n: number) => [String(n), n === 1 ? 'job done' : 'jobs done'] as const,
    next: 'Chapter 2 is not built yet. Your agency goes on as long as you like.',
    button: 'Hang it on the wall',
  },
} as const;

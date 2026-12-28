import { newBets, newOrigins } from './jobs.ts';
import type { Nature } from '../data/company/moments.ts';

/** Everything the crew says, the strange clients, and the shop with the strange parts. */

export const surplusText = {
  about: 'Less than half the price, here in four days. Expect surprises.',
  /** Where a second-hand part comes from. One line for each part. */
  origins: {
    ...newOrigins,
    'rod-antenna': 'From a taxi. Still knows the way to the airport.',
    'strong-antenna': 'From a pirate radio station. Slightly nostalgic.',
    'small-battery': 'From a golf cart. It has seen better holes.',
    'large-battery': 'From a submarine. Smells of it.',
    'fixed-panels': 'From a garden centre roof. Some moss included.',
    'folding-panel': 'Was a very modern beach umbrella.',
    'wide-camera': 'From a photo booth. Prints four of everything.',
    'earth-camera': 'From a paparazzo who has found peace.',
    'ship-receiver': 'From a lighthouse. The keeper wants it back.',
    'double-receiver': 'Two baby monitors and a lot of tape.',
    'grapple-arm': 'From a funfair. It has never caught anything.',
    'catch-net': 'From a fishing boat. Mind the herring.',
    'cold-gas-jets': 'From a soda factory. Lemon, by the smell.',
    'small-thruster': 'From a museum. They think it is being cleaned.',
    'small-tank': 'Used to be a beer keg. Mostly rinsed.',
    'large-tank': 'From a dairy. Do not ask about the summer.',
    'reliable-computer': 'From a bank. It still charges fees.',
    'star-tracker': 'From an astrologer. Good with Virgo.',
    'insulating-foil': 'From a kebab shop. A big one.',
    'small-satellite': 'A fridge without a door. Very square.',
    'small-satellite-light': 'Bits of a racing bike. The fast half.',
  } as Readonly<Record<string, string>>,
} as const;

/** Where a second-hand part comes from, or nothing for a part that nobody has a story about. */
export const originText = (part: string): string => surplusText.origins[part] ?? '';

/** The crazy contracts. The catch is said plainly before anybody signs. */
export const betMissions = {
  'bet-ring': {
    name: 'The ring',
    text: 'He wants to propose in orbit. She does not know yet. The wedding is booked.',
    catch: 'Very little time',
  },
  'bet-pizza': {
    name: 'Pizza at 28 000 km/h',
    text: 'One pizza, always hot, round the Earth for ever. Extra cheese.',
    catch: 'The oven eats power day and night',
  },
  'bet-piano': {
    name: 'A grand piano',
    text: 'My next album is called Zero Gravity. Guess the cover.',
    catch: 'As heavy as it gets, and the strings may snap',
  },
  'bet-goldfish': {
    name: 'Farewell, Bubbles',
    text: 'He was only a goldfish to you. Give him the stars.',
    catch: 'The whole country will be watching',
  },
  'bet-disco': {
    name: 'The biggest disco ball',
    text: 'Four thousand mirrors. Every night on Earth becomes a party.',
    catch: 'Heavy, hungry, and made of glass',
  },
  'bet-cheese': {
    name: 'Cheese, aged in space',
    text: 'Three months in orbit give it character. It must not freeze.',
    catch: 'Needs foil, and may still freeze',
  },
  'bet-gnome': {
    name: 'A gnome sees the world',
    text: 'He has been to Rome and Tokyo. We need a photo with the Earth.',
    catch: 'Needs a camera, and he is made of clay',
  },
  'bet-statue': {
    name: 'His own head in marble',
    text: 'People should look up to me. Literally.',
    catch: 'Heavy, and he has very good lawyers',
  },
} as const;
export const betCatch = (mission: string): string =>
  (({ ...betMissions, ...newBets }) as Record<string, { catch: string }>)[mission]?.catch ?? '';

export const betClients = {
  'bet-ring': 'A nervous millionaire',
  'bet-pizza': 'The pizza king',
  'bet-piano': 'A pop star',
  'bet-goldfish': 'A grieving film star',
  'bet-disco': 'A nightclub owner',
  'bet-cheese': 'A cheese dynasty',
  'bet-gnome': 'The gnome society',
  'bet-statue': 'A billionaire',
} as const;

/** One word for how somebody sees the world, for the badge. */
export const natures: Readonly<Record<Nature, string>> = {
  optimist: 'The optimist',
  daredevil: 'The daredevil',
  worrier: 'The worrier',
  perfectionist: 'The perfectionist',
  dreamer: 'The dreamer',
  miser: 'The coin counter',
  grumbler: 'The grumbler',
};

/** What somebody says when they apply for the job. */
export const quotes: Readonly<Record<string, string>> = {
  'mira-okonjo': 'I alphabetise my screws.',
  'tomas-lindqvist': 'Instructions are for the second try.',
  'yuki-haranobe': 'I packed three parachutes. For the bus.',
  'farid-benmansour': 'I never lose receipts. Or arguments.',
  'lupe-carranza': 'Give me a hammer and a deadline.',
  'anselm-grube': 'I was here before the grass.',
  'noa-peretti': 'Do satellites feel lonely up there?',
  'kofi-adomako': 'That bolt costs more than lunch.',
  'sunniva-dahlberg': 'The eyebrows grow back. Mostly.',
  'ravi-chandrasen': 'I had an idea in the bath. Again.',
  'elif-karaduman': 'I found four mistakes in your job ad.',
  'mateo-ibarrola': 'Computers. In my day we shouted.',
  'hana-novotna': 'I have a list of what could explode.',
  'tala-whitcombe': 'I wave at every satellite. Just in case.',
  'ines-falkenrath': 'I tap everything twice. For luck.',
  'dariush-navabi': 'I count the tools. Then the fingers.',
  'petra-oyelaran': 'Peer review? I have no peers.',
  'luca-winterhalter': 'It worked on the napkin.',
  'amina-soltvedt': 'My checklist has a checklist.',
  'otis-marchetti': 'I called Houston once. We still chat.',
};

/** Strengths and weaknesses in a few words. */
export const traitShort: Readonly<Record<string, string>> = {
  careful: 'Fewer hidden faults',
  quick: 'Works fast',
  tireless: 'Hardly ever tired',
  curious: 'Learns quickly',
  organised: 'Great with big teams',
  hasty: 'Overlooks faults',
  slow: 'Takes their time',
  demanding: 'Wears the team out',
  stubborn: 'Learns very little',
  loner: 'Bad with big teams',
};

export const hireText = {
  title: (team: string) => `Who leads ${team.toLowerCase()}?`,
  hire: (name: string) => `Hire ${name}`,
  pay: (amount: string) => `${amount} a month`,
  /** Under the people who apply, so that nobody thinks these two are the only ones there are. */
  next: (days: number) =>
    days === 1 ? 'New people apply tomorrow' : `New people apply in ${String(days)} days`,
  search: (price: string) => `Search again for ${price}`,
  other: 'Look for somebody else',
  keep: (name: string) => `Keep ${name}`,
  instead: (name: string, pay: string) =>
    `Whoever you hire takes over at once. ${name} leaves with everything learnt so far, and one more month of pay: ${pay}.`,
} as const;

/** The scene with two people and a decision. */
export const momentText = {
  now: 'now',
  odds: (tens: number) => `${String(tens)} in 10`,
  later: (days: number) => `You find out in ${String(days)} days`,
  nothing: 'Nothing happens',
  goOn: 'Go on',
  poor: 'Not enough money for this',
  effects: {
    days: (n: number) =>
      n < 0 ? `Ready ${String(-n)} days sooner` : `Ready ${String(n)} days later`,
    works: (n: number) =>
      n < 0 ? `Building ${String(-n)} days sooner` : `Building ${String(n)} days later`,
    faults: (share: string, more: boolean) => `${share} ${more ? 'more' : 'fewer'} hidden faults`,
    fame: (share: string, more: boolean) => `New jobs pay ${share} ${more ? 'more' : 'less'}`,
    research: (share: string, more: boolean) =>
      more ? `Research ${share} further` : `Research ${share} back`,
    tired: (team: string | null, more: boolean, much: boolean) =>
      `${team ?? 'Everybody'} ${much ? 'much ' : ''}${more ? 'more tired' : 'fresher'}`,
    learns: (team: string) => `${team} learns`,
    joins: (team: string) => `One more in ${team.toLowerCase()}`,
  },
} as const;

type Side = readonly [button: string, argument: string, ends: readonly string[]];
/** What happens, and what the two people say. The wild idea comes first. */
export const moments: Readonly<Record<string, { title: string; sides: readonly [Side, Side] }>> = {
  'nose-cone': {
    title: 'Your rocket has been in space',
    sides: [
      [
        'Hang up the nose cone',
        'It has been to space! It still smells of it.',
        ['It hangs over the door. The tall ones duck.'],
      ],
      [
        'Take it apart',
        'I want to know what space did to it.',
        ['Two screws had turned. Nobody had asked them to.'],
      ],
    ],
  },
  beacon: {
    title: 'Your beacon sings, every ninety minutes',
    sides: [
      [
        'Play it to the whole town',
        'Our own song from orbit! Who needs sleep?',
        ['They danced on the pier. At three in the morning, too.'],
      ],
      [
        'Everybody goes home',
        'It goes round without us now. That is the idea.',
        ['We lay in the grass and waited until it came over.'],
      ],
    ],
  },
  norman: {
    title: 'Norman is back from space',
    sides: [
      [
        'Let him sign autographs',
        'He has seen more than all of us. People will pay.',
        ['His hand fell off after the ninth one. He went on.'],
      ],
      [
        'Ask his sensors',
        'He was shaken, roasted and dropped. He must know something.',
        ['He knew a lot. We tightened four things.'],
      ],
    ],
  },
  touch: {
    title: 'You have caught something up there',
    sides: [
      [
        'Tell the newspaper',
        'Our hand, their junk, 28 000 km/h. Front page!',
        ['Page four. But with a drawing.'],
      ],
      [
        'Practise it once more',
        'Come slowly, say hello, do not push. Again.',
        ['We practised with two office chairs. It helps.'],
      ],
    ],
  },
  lamp: {
    title: 'The lamp on your station is still on',
    sides: [
      [
        'Leave it on',
        'From the beach it looks as if somebody were home.',
        ['Half the town waves at it in the evening.'],
      ],
      [
        'Switch it off',
        'Nobody is in there. I grew up with switches.',
        ['It is dark now. We slept very well.'],
      ],
    ],
  },
  chair: {
    title: 'There is room for a chair up there',
    sides: [
      [
        'Build the chair',
        'A window, a door, and nobody to sit down. That is rude.',
        ['The chair is ready. Now somebody has to be brave.'],
      ],
      [
        'First a week off',
        'We have built a house without a street. Enough for now.',
        ['Nobody came in for a week. Only the goat.'],
      ],
    ],
  },
  pink: {
    title: 'A sweet company wants your satellite pink',
    sides: [
      [
        'Paint it pink',
        'Pink is just red with better manners. And they pay!',
        ['It is pink. Very pink.'],
      ],
      [
        'No paint',
        'Paint gets into the hinges. And into my soul.',
        ['Dignity. It weighs nothing.'],
      ],
    ],
  },
  weekend: {
    title: 'Work the whole weekend?',
    sides: [
      [
        'Work through',
        'Sleep is what the bus ride is for. Let us finish it!',
        ['Nobody knows what day it is.'],
      ],
      [
        'Send them home',
        'Tired hands lose screws. I have found one in my soup.',
        ['Everybody slept. One of them at the cinema.'],
      ],
    ],
  },
  goat: {
    title: 'A goat has eaten the antenna cable',
    sides: [
      [
        'Use tape',
        'It only ate the middle. Tape was made for this.',
        ['It holds. The goat looks proud.'],
      ],
      [
        'Order a new one',
        'I will not explain to a client what a goat is.',
        ['New cable, new fence. Same goat.'],
      ],
    ],
  },
  shed: {
    title: 'An engine test behind the shed, at midnight?',
    sides: [
      [
        'Light it',
        'We learn more in ten seconds than in ten meetings.',
        [
          'It roared. We learned so much, and so did the village.',
          'We learned how fast a shed burns.',
        ],
      ],
      ['Go to bed', 'The shed is wood. The engine is fire. Please.', ['The shed says thank you.']],
    ],
  },
  school: {
    title: 'A school wants to visit on launch day',
    sides: [
      [
        'Let them come',
        'Thirty children who will want to be us. Imagine!',
        [
          'One of them asked better questions than the press.',
          'One of them found the big red button.',
        ],
      ],
      [
        'Not that day',
        'Thirty children. Three hundred buttons. No.',
        ['It was quiet. Almost too quiet.'],
      ],
    ],
  },
  cousin: {
    title: 'Toni’s cousin needs a job',
    sides: [
      [
        'Hire him',
        'He once fixed a tractor with a spoon!',
        [
          'He is good. He even brought his own spoon.',
          'He reversed the van into the hall. Friendly fellow.',
        ],
      ],
      [
        'Say no',
        'Who broke the tractor? Did anybody ask that?',
        ['He understands. He is a pilot now. We worry.'],
      ],
    ],
  },
  camera: {
    title: 'A TV crew wants to film in the hall',
    sides: [
      [
        'Let them film',
        'We are going to be famous! I bought a comb.',
        ['Four days of filming. They used eleven seconds.'],
      ],
      [
        'No cameras',
        'They want sparks. Good work does not spark.',
        ['Calm hands. Tight screws. Terrible television.'],
      ],
    ],
  },
  suit: {
    title: 'A man in a very shiny suit offers money',
    sides: [
      [
        'Take it',
        'He said no questions. I love no questions!',
        [
          'The shiny man has moved to an island. For ever.',
          'The shiny man is back. He brought a calculator.',
        ],
      ],
      ['Show him out', 'His business card was still wet.', ['He left. The room is darker now.']],
    ],
  },
  overnight: {
    title: 'Leave the experiment running overnight?',
    sides: [
      [
        'Let it run',
        'Science never sleeps, so why should the oven?',
        ['It worked! It also hums a little now.', 'The lab is fine. The ceiling is not.'],
      ],
      [
        'Switch it off',
        'It hissed at me. Things that hiss get switched off.',
        ['Slow and steady, and nobody hissed.'],
      ],
    ],
  },
  cake: {
    title: 'The baker offers a cake as big as the satellite',
    sides: [
      [
        'Order the cake',
        'We went to space! That deserves a cake.',
        ['There is icing in the filing cabinet.'],
      ],
      [
        'Back to work',
        'Cake is not a line in my budget.',
        ['We went through the data. No crumbs.'],
      ],
    ],
  },
  sea: {
    title: 'Everybody has been staring at the floor since the loss',
    sides: [
      [
        'A day at the sea',
        'The sea fixes everything. Except electronics.',
        ['Sunburnt, sandy and nearly happy again.'],
      ],
      [
        'Study what went wrong',
        'It broke for a reason. I want its name.',
        ['We found the reason. It sat in the last row.'],
      ],
    ],
  },
  sheep: {
    title: 'The neighbour wants to park forty sheep here',
    sides: [
      [
        'Rent out the field',
        'They pay, and they mow the grass. Do you?',
        [
          'Forty sheep, no trouble. Best tenants ever.',
          'There is a sheep in the hall. It has opinions.',
        ],
      ],
      [
        'No sheep',
        'Wool gets into everything. Everything.',
        ['The grass is long. The hall is clean.'],
      ],
    ],
  },
  bank: {
    title: 'A bank wants its name on your roof',
    sides: [
      [
        'Sell the roof',
        'It is a roof. Birds use it for free.',
        ['The sign blinks. All night. Every night.'],
      ],
      [
        'Keep it clean',
        'I did not build this for a bank.',
        ['A clean roof. You can see it from space.'],
      ],
    ],
  },
  screws: {
    title: 'Half the screws are a hair too short',
    sides: [
      [
        'Buy better ones',
        'A hair here is a hole up there.',
        ['They fit so well that I nearly cried.'],
      ],
      [
        'Use them',
        'Short screws hold too. They just complain.',
        ['They are in. We do not talk about it.'],
      ],
    ],
  },
  rival: {
    title: 'A rival wants to steal your engineer',
    sides: [
      [
        'Pay a bonus',
        'Good people do not grow on this field.',
        ['They stay. And now they whistle.'],
      ],
      [
        'Pay nothing',
        'Whoever wants to leave can use the door.',
        [
          'They stayed for the view. And the biscuits.',
          'They stayed. But there is a lot of sighing.',
        ],
      ],
    ],
  },
  fortune: {
    title: 'A fortune teller says the launch day is unlucky',
    sides: [
      [
        'Pay her to look again',
        'I am not superstitious. But I am very careful.',
        ['She looked again. The stars have changed their mind.'],
      ],
      [
        'Ignore her',
        'Her van would not start. Did she see that coming?',
        ['Everybody laughed. A bit too loudly.'],
      ],
    ],
  },
  storm: {
    title: 'A storm is coming and the roof is half done',
    sides: [
      [
        'Race the storm',
        'Hold my coffee. And my ladder.',
        [
          'Roof done, storm late. Somebody is still up there, singing.',
          'We found the roof. It is in the next village.',
        ],
      ],
      [
        'Tie it all down',
        'I have ropes. I have had them ready for years.',
        ['Nothing flew away. That is the whole story.'],
      ],
    ],
  },
  auction: {
    title: 'A closed space agency sells a sealed crate',
    sides: [
      [
        'Bid on it',
        'It rattles! Good things rattle.',
        [
          'Six gyroscopes! A museum paid well for them.',
          'It is full of left gloves. Very good left gloves.',
        ],
      ],
      [
        'Leave it',
        'Sealed crates are sealed for a reason.',
        ['Somebody else has the crate now. Lucky them.'],
      ],
    ],
  },
  shirts: {
    title: 'Toni wants to print two thousand T-shirts',
    sides: [
      [
        'Print them',
        'Everybody loves a T-shirt. Even my dentist wants one.',
        ['Sold out! The dentist bought nine.', 'There is a typo. We are the Space Angency now.'],
      ],
      [
        'No T-shirts',
        'And who counts two thousand T-shirts? I do.',
        ['No T-shirts. Somebody is sulking.'],
      ],
    ],
  },
  student: {
    title: 'A student wants to try her own idea in the lab',
    sides: [
      [
        'Give her two weeks',
        'We were all somebody’s bad idea once.',
        [
          'She was right. About everything. It is annoying.',
          'It was a beautiful theory. It leaked.',
        ],
      ],
      [
        'Not now',
        'The last student is still paying for the window.',
        ['She left a note. It might be useful.'],
      ],
    ],
  },
  kittens: {
    title: 'A cat has had kittens in your satellite',
    sides: [
      [
        'Wait for them',
        'Five of them! One is asleep in the battery box.',
        ['The photo went round the world. Five times.'],
      ],
      [
        'Move them',
        'They are not on the parts list.',
        ['They live in a hat now. All is well.', 'Nobody speaks to me. Not even the cat.'],
      ],
    ],
  },
  coffee: {
    title: 'The coffee machine has died',
    sides: [
      [
        'Buy the Italian one',
        'It has three handles and a soul. We need it.',
        ['It hisses like a rocket. Everybody is awake.'],
      ],
      [
        'Drink tea',
        'Hot leaves are free. They are outside.',
        ['We drank hedge. Morale is what you expect.'],
      ],
    ],
  },
  form: {
    title: 'The launch form has 214 pages',
    sides: [
      [
        'Sign it unread',
        'Page one was fine. The others look similar.',
        ['Nobody has complained. Nobody else read it either.', 'Page 97 had a fee. A large one.'],
      ],
      [
        'Read it all',
        'There is something on page 97. I can feel it.',
        ['214 pages later. I dream in small print.'],
      ],
    ],
  },
  rock: {
    title: 'A man sells a moon rock from his car',
    sides: [
      [
        'Buy it',
        'It looked at me. Rocks do not usually do that.',
        [
          'It is real! He had no idea. We are being very quiet.',
          'It is from a car park. A lovely car park.',
        ],
      ],
      [
        'Drive on',
        'It still had a price tag from a garden shop.',
        ['Our own dust is good enough.'],
      ],
    ],
  },
  film: {
    title: 'A film director wants to blow up a car here',
    sides: [
      [
        'Let him',
        'He pays, and we get to watch. Where is the problem?',
        [
          'Great explosion. He cried. Twelve takes.',
          'The car landed on the hall. Great shot, though.',
        ],
      ],
      [
        'No explosions',
        'We spend our days avoiding this exact thing.',
        ['Nothing exploded today. As it should be.'],
      ],
    ],
  },
  parrot: {
    title: 'A parrot has learned the countdown',
    sides: [
      [
        'Hire the parrot',
        'It counts better than most of us. It even does the pause.',
        [
          'It said “lift-off” on the second. The crowd went wild.',
          'It counts all night. It has started to skip numbers.',
        ],
      ],
      [
        'Find its owner',
        'Birds do not get a headset. That is my line.',
        ['The owner paid a reward. He looked sad about it.'],
      ],
    ],
  },
  vote: {
    title: 'The town wants to vote on a name for your satellite',
    sides: [
      [
        'Let them vote',
        'Democracy! What could possibly go wrong?',
        ['It is called Rocky McRockface. By a landslide.'],
      ],
      [
        'Give it a number',
        'A number has never embarrassed anybody.',
        ['It is number four. It did not mind.'],
      ],
    ],
  },
  gull: {
    title: 'A gull has moved into the tip of your rocket',
    sides: [
      [
        'Use the big horn',
        'One toot. It will not even know what happened.',
        [
          'It flew off, deeply offended. So did the mayor.',
          'It has called its friends. All of them.',
        ],
      ],
      [
        'Wait until it leaves',
        'She was here first. And she has an egg.',
        ['She left on Tuesday. The nation had been watching.'],
      ],
    ],
  },
  welding: {
    title: 'There is a course in underwater welding',
    sides: [
      [
        'Send them all',
        'If you can weld under water, dry is a holiday.',
        ['They can weld anything now. They have welded my locker.'],
      ],
      [
        'Practise at home',
        'I have a bucket. That will have to do.',
        ['Everybody took turns with the bucket. It helped.'],
      ],
    ],
  },
  microwave: {
    title: 'The lab oven has died, but there is a microwave',
    sides: [
      [
        'Use the microwave',
        'It has a button for potatoes. A crystal is nearly a potato.',
        ['The potato button works. Science is stunned.', 'We have learned what sparks look like.'],
      ],
      [
        'Buy a proper oven',
        'I will not write “medium power” into a report.',
        ['It is exact to a tenth of a degree. I sat next to it all day.'],
      ],
    ],
  },
  interview: {
    title: 'A morning show wants you at five o’clock',
    sides: [
      [
        'Get up',
        'Millions of people! Some of them awake!',
        ['Toni waved for eleven minutes. Nobody has slept.'],
      ],
      [
        'Sleep in',
        'Nothing good has ever happened at five.',
        ['They interviewed a chef instead. We slept through it.'],
      ],
    ],
  },
  video: {
    title: 'Somebody wants to buy the video of your accident',
    sides: [
      [
        'Sell it',
        'It is a very good explosion. Why should only we enjoy it?',
        ['It has music now. And forty million views.'],
      ],
      [
        'Write to the clients',
        'They should hear it from us, and not from a trombone.',
        ['They wrote back. One of them sent biscuits.'],
      ],
    ],
  },
  duck: {
    title: 'A duck is breeding in the middle of the building site',
    sides: [
      [
        'Build around her',
        'Seven eggs. I have already picked the names.',
        ['Seven ducklings and a very odd wall. The papers love it.'],
      ],
      [
        'Move the nest',
        'It is a building site. She has no helmet.',
        ['She likes the pond. She has always wanted a pond.', 'She came back. She brought a swan.'],
      ],
    ],
  },
  gloves: {
    title: 'They sent four hundred gloves instead of bolts',
    sides: [
      [
        'Sell the gloves',
        'Winter comes every year. That is a business plan.',
        [
          'Sold out in an hour. It snowed. I had a feeling.',
          'They were all left ones. Sold one to a pianist.',
        ],
      ],
      [
        'Send them back',
        'I want bolts, and I want them counted.',
        ['The bolts came, with an apology and a second check.'],
      ],
    ],
  },
  fair: {
    title: 'The town fair wants to borrow a rocket engine',
    sides: [
      [
        'Lend it to them',
        'They only want to grill with it. How bad can it be?',
        [
          'Four hundred sausages in nine seconds. A record.',
          'The sausages are done. So is the tent.',
        ],
      ],
      [
        'Send Toni instead',
        'He is nearly as loud, and he brings himself back.',
        ['He won a goldfish and gave three speeches.'],
      ],
    ],
  },
  naps: {
    title: 'Everybody is asleep on their feet',
    sides: [
      [
        'Buy a table for ping-pong',
        'Nobody has ever yawned at a ping-pong ball.',
        ['They are awake! Somebody has made a league.', 'It is a very bitter league.'],
      ],
      [
        'Close for two days',
        'People have beds. I have seen some of them.',
        ['It was so quiet that the goat looked in.'],
      ],
    ],
  },
  foil: {
    title: 'A chocolate factory sells its gold foil for nothing',
    sides: [
      [
        'Take the chocolate foil',
        'Gold is gold! And there is still some chocolate on it.',
        ['We saved money. We gained weight.'],
      ],
      [
        'Order the real one',
        'Our satellite is not a coin for a child.',
        ['It fits like a glove. No nuts in it either.'],
      ],
    ],
  },
  ghost: {
    title: 'The night watchman says that the hall is haunted',
    sides: [
      [
        'Sell tickets',
        'A ghost pays no rent. It is time that it did.',
        ['Three tours a night. The ghost is a big hit. So is the noise.'],
      ],
      [
        'Oil the door',
        'Ghosts squeak less with a drop of oil.',
        ['The ghost was a hinge. We found two loose screws as well.'],
      ],
    ],
  },
};

/** When somebody says something. */
export type Occasion = 'arrived' | 'building' | 'launch' | 'won' | 'lost' | 'tired' | 'quiet';

/** Short lines, at most twelve words. The more somebody is like that, the drier. */
export const lines: Readonly<Record<Nature, Readonly<Record<Occasion, readonly string[]>>>> = {
  optimist: {
    arrived: [
      'Parcels! It is like my birthday, but with invoices.',
      'The parts are here. And only one box ticks.',
    ],
    building: [
      'I helped! They asked me to help from further away.',
      'It looks like a satellite already. If you squint.',
    ],
    launch: [
      'I brought sandwiches. Success always makes me hungry.',
      'My aunt is watching. No pressure. It is her money.',
    ],
    won: [
      'It works! I never doubted it. Much.',
      'We are in space! I am telling everybody at the bakery.',
    ],
    lost: [
      'Well. The start was excellent.',
      'We have less satellite now, but far more experience.',
    ],
    tired: [
      'Somebody fell asleep in the packing foam. I covered them up.',
      'The crew yawned in harmony today. Quite moving.',
    ],
    quiet: [
      'I found a coin. We are basically rich.',
      'I have named the clouds. That one is Gary.',
      'What if we built a bigger one? Just asking.',
      'I promised a man something. I forget what. He seemed happy.',
    ],
  },
  daredevil: {
    arrived: [
      'Finally. I already started with the parts we had.',
      'Boxes open. Manual lost. Perfect.',
    ],
    building: ['It fits if you hit it. Everything does.', 'I cut one corner. It was in the way.'],
    launch: ['If it shakes, it is alive.', 'Can we stand closer? No? Fine.'],
    won: ['Told you. Now a faster one.', 'Boring. It just worked.'],
    lost: ['Best fireworks this year.', 'Fine. Next time with more screws.'],
    tired: ['I slept standing up. It saves time.', 'I am not tired. The floor came to me.'],
    quiet: [
      'What does this button do? Never mind. I know now.',
      'I raced the delivery van. I won. It was parked.',
      'I am bored. Hide the welding torch.',
      'The new record around the hall is eleven seconds.',
    ],
  },
  worrier: {
    arrived: ['Everything arrived. Suspicious.', 'I counted the parts. Then I counted them again.'],
    building: [
      'Did you hear that click? I did not like that click.',
      'I tightened it. Then I went back from the bus stop.',
    ],
    launch: [
      'I cannot look. Tell me when it is Thursday.',
      'I wrote a goodbye card for it. Just in case.',
    ],
    won: ['It works. So what are we overlooking?', 'I am happy. This is what it looks like.'],
    lost: ['I knew it. I hate it when I know it.', 'It was number four on my list.'],
    tired: ['I checked the locks in my sleep again.', 'My eyelid is twitching in code.'],
    quiet: [
      'It is quiet. That is how it starts.',
      'A cloud looked at me strangely.',
      'I bought a fire extinguisher for the fire extinguisher.',
      'What if the Moon falls down? Do we have a form?',
    ],
  },
  perfectionist: {
    arrived: [
      'The box was crooked. The parts are fine. I checked both.',
      'I have sorted them by size, and then by mood.',
    ],
    building: [
      'A tenth of a millimetre off. I will be here all night.',
      'Beautiful. Take it apart. Again.',
    ],
    launch: [
      'If it fails, it fails with straight edges.',
      'I polished the side that nobody will ever see.',
    ],
    won: ['Correct.', 'It works. One screw is not quite straight. I know which.'],
    lost: [
      'I would like to see the pieces. In order.',
      'I have written down why. It has chapters.',
    ],
    tired: [
      'I mislabelled a drawer. I need to lie down.',
      'I put a comma in the wrong place. Send me home.',
    ],
    quiet: [
      'I straightened the fence. You are welcome.',
      'There are 1 204 tiles in the hall. One is upside down.',
      'I ironed the flag. And then the flag pole rope.',
      'Somebody put a fork in the spoon drawer. We will talk.',
    ],
  },
  dreamer: {
    arrived: [
      'These parts will see more sunsets than all of us.',
      'I said hello to the battery. It seems nice.',
    ],
    building: [
      'One day this box will fly over my grandmother’s house.',
      'Should it have a name? I think it has one.',
    ],
    launch: ['It goes up, and a small part of us does too.', 'Do you think it is excited?'],
    won: ['Listen. That beep is us.', 'Tonight one of the stars is ours. The wobbly one.'],
    lost: [
      'It is with the shooting stars now. It was one, briefly.',
      'I saved it a chair at lunch.',
    ],
    tired: [
      'I dreamt I was awake. It was very disappointing.',
      'The milk is in the lab. The acid is in the fridge.',
    ],
    quiet: [
      'From up there you cannot see fences.',
      'A bird built a nest in the crane. We have a tenant.',
      'I wonder if Europa has weather. Or gossip.',
      'I drew a window on the wall. Much better view.',
    ],
  },
  miser: {
    arrived: [
      'They charged us for the string. I kept the string.',
      'I weighed the parcel. We paid for eleven grams of air.',
    ],
    building: [
      'We have six screws left over. I sold them.',
      'I turned off the light. You can all see fine.',
    ],
    launch: ['There goes a small house.', 'The countdown is free. Enjoy it.'],
    won: [
      'The money has arrived. I read it twice, slowly.',
      'A success. Let us not celebrate it expensively.',
    ],
    lost: [
      'I need a moment alone with the calculator.',
      'That was not a satellite. That was a bakery. With oven.',
    ],
    tired: [
      'Tired people use twice the coffee. I have a chart.',
      'I counted sheep. We cannot afford any.',
    ],
    quiet: [
      'Somebody used two paper towels. I am watching.',
      'I found a cheaper pencil. It is a twig.',
      'I turned the calendar over. The back is still good.',
      'Biscuits are down eleven percent. Eleven.',
    ],
  },
  grumbler: {
    arrived: [
      'Late, heavy and wrapped in plastic. So, normal.',
      'In my day the parts came by donkey. On time.',
    ],
    building: [
      'They do not make bolts like they used to. This is one.',
      'It would be finished if people stopped asking.',
    ],
    launch: [
      'Loud. Too loud. Everything is loud now.',
      'It will fly. Or it will not. I have seen both.',
    ],
    won: ['Not bad. Do not tell anybody I said that.', 'It works. My knee said it would.'],
    lost: ['I have lost better satellites than that one.', 'We used to lose them higher up.'],
    tired: [
      'My back has resigned. The rest of me is considering it.',
      'I am not old. I am out of coffee.',
    ],
    quiet: [
      'My knee says rain. My knee has a degree.',
      'Somebody moved my chair. Two centimetres.',
      'The grass is growing. Nobody asked it to.',
      'I liked this place when it was a field.',
    ],
  },
};

/** Only somebody without any work says these. */
export const IDLE_LINES: readonly string[] = [
  'I raced the delivery van. I won. It was parked.',
  'I am bored. Hide the welding torch.',
  'The new record around the hall is eleven seconds.',
  'It is quiet. That is how it starts.',
  'I straightened the fence. You are welcome.',
  'I ironed the flag. And then the flag pole rope.',
  'I drew a window on the wall. Much better view.',
];

/** The way out of an empty bank. */
export const rescueText = {
  why: {
    contract: 'One quick job and you can pay again. Nothing is lost.',
    sell: 'Half of what it cost, at once.',
    'let-go': 'Costs fall from now on, and the bank waits a month.',
  },
  best: 'What Toni would do',
  others: 'Other ways, and they hurt',
  hall: 'Without your only hall you cannot build anything.',
  sure: (building: string) => `Really sell the ${building.toLowerCase()}?`,
  yes: (gain: string) => `Sell it for ${gain}`,
  no: 'Keep it',
} as const;

/** A job that has not been done in time. */
export const lateText = {
  title: (client: string) => `${client} is waiting`,
  /** Whoever wants pictures is told about by what they miss, not by the name of the job. */
  text: (job: string, pictures: boolean) =>
    pictures ? 'They expected their pictures by now.' : `“${job}” should be up there by now.`,
  later: (days: number) => `${String(days)} more days`,
  less: (now: string) => `The rest of the pay drops to ${now}`,
  giveUp: 'Give it to somebody else',
  back: (amount: string) => `You pay ${amount} back, and people talk`,
  handBack: 'Hand it back',
  sure: 'Really hand it back?',
  keep: 'Keep it',
} as const;

export const jobsText = {
  signed: (n: number, most: number) => `Your jobs, ${String(n)} of ${String(most)}`,
  extra: 'Does not take a place',
  full: 'Finish one of your three jobs first.',
  crazy: 'Somebody has too much money',
  crazySigned: 'Nothing in advance',

  penalty: (money: string) => `If it is lost, you pay ${money}`,
  noPay: (money: string) => `You pay the client ${money}`,
} as const;

export const crewRefusals = {
  'nothing-to-choose': 'This has been decided already.',
  'no-later-date': 'The client does not agree to another date.',
  'cannot-hand-back': 'This job cannot be handed back.',
  'already-on-rocket': 'The satellite for this job is already on its rocket.',
} as const;

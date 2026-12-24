/** Texts for jobs with a character, the wishes of clients, new parts, things to buy and goals. */

export const jobMissions = {
  'space-lighthouse': {
    name: 'A lighthouse in space',
    text: 'His lighthouse was switched off last spring. He wants the lamp back on, a little higher up.',
  },
  'choir-radio': {
    name: 'The choir goes round',
    text: 'Forty children sing, and one grandmother listens on a kitchen radio from 1962.',
  },
  'sourdough-start': {
    name: 'The sourdough',
    text: 'It is ninety years old and is called Gertrude. The baker wants to know what space does to her.',
  },
  'seed-bank': {
    name: 'The seed library',
    text: 'Four thousand kinds of beans, somewhere no goat can reach.',
  },
  'crystal-garden': {
    name: 'The crystal garden',
    text: 'She grows crystals that need three weeks without a single jolt. Her neighbour has a drum kit.',
  },
  'chess-link': {
    name: 'Chess at sea',
    text: 'Two old captains on two oceans, one game since 1987. Black has lost the post office.',
  },
  'whale-song': {
    name: 'What whales say',
    text: 'Buoys pick up the whales, and a satellite picks up the buoys. Somebody finally listens.',
  },
  'city-lights': {
    name: 'The lights at night',
    text: 'He writes about towns after dark and has only ever seen his own.',
  },
  'ice-report': {
    name: 'The ice report',
    text: 'A glacier is leaving, slowly. Somebody should at least watch it go.',
  },
  'eclipse-hunt': {
    name: 'The shadow of the Moon',
    text: 'It crosses the sea once, for four minutes. The club has booked the ship, the band and you.',
  },
  'lost-glove': {
    name: 'The lost glove',
    text: 'An astronaut dropped it in 1994. The museum has the other one.',
  },
  'time-capsule': {
    name: 'The time capsule',
    text: 'The town packs a box for the year 2200. It holds a letter, a sock and a very good jam.',
  },
} as const;

export const jobClients = {
  'lighthouse-keeper': 'A lighthouse keeper',
  'school-choir': 'The school choir',
  'village-baker': 'The village baker',
  'seed-library': 'The seed library',
  'crystal-grower': 'A crystal grower',
  'two-captains': 'Two old captains',
  'whale-listener': 'A whale listener',
  'night-poet': 'A poet of the night',
  'glacier-watch': 'Glacier Watch',
  'eclipse-club': 'The eclipse club',
  'space-museum': 'The space museum',
  'town-council': 'The town council',
} as const;

/** What the client says about the thing that makes this job different. */
const wishes: Readonly<Record<string, string>> = {
  // Handmade jobs.
  'space-lighthouse': 'It must never go out. Not once. Ships remember such things.',
  'choir-radio': 'Her radio only hears loud voices. And we have a bake sale, not a budget.',
  'sourdough-start': 'Keep her warm. If she is cold, she sulks. If she freezes, she is bread.',
  'seed-bank': 'Warm, dry, and for a hundred years. We only paid for the small seat.',
  'crystal-garden': 'Nothing may move on it. No hinge, no spring, no jet of gas.',
  'chess-link': 'It has to share a box with somebody’s umbrellas. And speak up. We are both deaf.',
  'whale-song': 'They sing very low and very far away. One ear is not enough.',
  'city-lights': 'It has to work in the dark. That is rather the point.',
  'ice-report': 'Sharp enough to count the cracks. And dress it warmly.',
  'eclipse-hunt': 'We want to see the edge of the shadow. The Moon will not wait for you.',
  'lost-glove': 'Catch it gently. It has been waved at for thirty years.',
  'time-capsule': 'It has to last. New parts only. The jam was made for it.',
  'weather-camera': 'A smear is a cloud. We need to see which cloud.',
  'ship-tracking': 'Ships also sail at night. Mostly at night, if they have something to hide.',
  'space-junk': 'It tumbles. Bring something with a good grip.',
  // Crazy ones.
  'bet-cuckoo': 'The whole planet has to hear it. On the hour.',
  'bet-snowman': 'He must stay cold, so no machines that hum near him. And do not let him melt.',
  'bet-sock': 'I want to be able to see the stripes.',
  'bet-egg': 'Nothing heavy near the egg, please.',
  'bet-bathtub': 'The water has to stay warm. I am not an animal.',
  // Small ones.
  'message-kitchen': 'Everybody listens on kitchen radios. Speak up.',
  'message-corner': 'We only got the corner seat on the rocket. It is a very light corner.',
  'message-glovebox': 'It flies in the glove box. That is what the ticket says.',
  'message-winter': 'It is for the far north. Pack it something warm.',
  'message-treasurer': 'Our treasurer has set a limit. He was not in a good mood.',
  'message-cloudy': 'It has to work through a very long night. So do we.',
  'message-forever': 'We will never have money for a second one. It has to last.',
  'message-calm': 'It carries a bowl of water, right to the brim. Do not ask. Nothing may move.',
  'experiment-dozing': 'It is about sleep. Nothing on board may click, swing or puff.',
  'experiment-stove': 'It is an oven in a very cold kitchen. Keep it warm.',
  'experiment-slim': 'Somebody here bought the cheap seat. It has a weight limit.',
  'experiment-chatty': 'It sends a number every second. All of them are important.',
  'experiment-drawer': 'It has to fit into the drawer under somebody else’s satellite.',
  'experiment-grant': 'This is all the money there is. The biscuits are already gone.',
  'experiment-thesis': 'It takes four years to be sure. It has to last as long as we do.',
  'load-shivers': 'Whatever is in the box must not get cold. We cannot say why.',
  'load-shout': 'The box would like to be found again. Give it a loud voice.',
  'load-customs': 'New parts only, says customs. And cheap, says everybody else.',
  'load-shade': 'It flies in the long shadow. The box does not like the Sun.',
  'load-wedge': 'The box is very big. What is left for you is a gap.',
  'photo-sheep': 'We want to count the sheep. From up there. All of them.',
  'photo-luggage': 'It counts as hand luggage. They weigh hand luggage.',
  'photo-suitcase': 'It has to fit into a suitcase. The suitcase stays with it.',
  'photo-frost': 'We want to see the frost before the frost sees us.',
  'photo-postcard': 'We need a hundred pictures a day. Our postman is retired.',
  'photo-pocket': 'Somebody is paying for this out of their own pocket. It is a small pocket.',
  'photo-evening': 'Pictures at dusk, please. The light is kinder to all of us.',
  'photo-album': 'One picture a year, for ten years. No junk, no surprises.',
  'signal-whisper': 'The buoy whispers. It is that kind of buoy.',
  'signal-canoe': 'It shares a rocket with a canoe. The canoe has the bigger half.',
  'signal-lunchbox': 'There is one space left, about the size of a lunch box.',
  'signal-snow': 'The tags sit on reindeer. It should feel at home up there.',
  'signal-club': 'We have voted on a budget. It was a long evening.',
  'signal-fog': 'It has to listen all through the night. That is when they talk.',
  'signal-nerves': 'It listens for earthquakes. If it wobbles, half the coast runs.',
};
/** What only one kind of client would say. */
const own: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  school: {
    'experiment-grant': 'This is the whole prize from the science fair. The biscuits are gone.',
    'experiment-thesis': 'Class one has built it. It has to last until they leave school.',
    'message-treasurer': 'The parents have collected. Not for long, it seems.',
  },
  'radio-club': {
    'message-cloudy': 'It has to work through a very long night. Some of our members do too.',
    'signal-club': 'The club has voted on a budget. It was a long evening.',
  },
  'farm-union': {
    'photo-sheep': 'I want to count my sheep. From up there. All of them.',
    'message-cloudy': 'It has to work through a very long night. So do cows.',
    'experiment-grant': 'This is what the pumpkins brought in. All of it.',
  },
  'shipping-line': {
    'message-cloudy': 'It has to work through a very long night. Our captains do too.',
    'photo-sheep': 'We have lost some containers. We would like to read the numbers on them.',
    'signal-snow': 'The buoys sit in the ice. It should feel at home up there.',
  },
  'mountain-rescue': {
    'message-cloudy': 'People get lost at night. So it has to work all night.',
    'photo-sheep': 'We look for people in red jackets. We want to see the jackets.',
  },
};
/** `key` is a twist, or a job that has a wish of its own. */
export const wishText = (key: string, client = ''): string =>
  own[client]?.[key] ?? wishes[key] ?? '';

/** The three places of the great finale. */
export const legText: Readonly<Record<string, { name: string; text: string }>> = {
  day: {
    name: 'The day side',
    text: 'Forests, towns and seas in full sunlight. Sharp pictures, and a loud radio to send them all.',
  },
  ice: {
    name: 'The poles',
    text: 'Ice at both ends of the Earth. It has to stay warm, and the seat that far north is a small one.',
  },
  night: {
    name: 'The night side',
    text: 'The lights of the towns. It works in the dark, and has to fit in beside the other two.',
  },
};

export const newBets = {
  'bet-cuckoo': {
    name: 'The biggest cuckoo clock',
    text: 'It calls out the hour to the whole planet. Every hour. Every planet.',
    catch: 'Needs a very loud radio, and the bird is fragile',
  },
  'bet-snowman': {
    name: 'A snowman for ever',
    text: 'He melted on us eleven winters in a row. Never again.',
    catch: 'Whatever uses power makes heat, and he may still melt',
  },
  'bet-sock': {
    name: 'The missing sock',
    text: 'It went into the washing machine and never came out. I have a theory. It is up there.',
    catch: 'Needs very sharp eyes and little time',
  },
  'bet-egg': {
    name: 'One egg, unbroken',
    text: 'My brother says it cannot be done. My brother owns a bank. So do I.',
    catch: 'Must be very light, and it is an egg',
  },
  'bet-bathtub': {
    name: 'A bath with a view',
    text: 'Cast iron, lion feet, forty litres. I will not be in it. This time.',
    catch: 'Very heavy, and the water has to stay warm',
  },
} as const;
export const newBetClients = {
  'bet-cuckoo': 'A clockmaker’s heir',
  'bet-snowman': 'Two sisters with a fortune',
  'bet-sock': 'A laundry tycoon',
  'bet-egg': 'A banker with a brother',
  'bet-bathtub': 'A soap baroness',
} as const;

export const newParts = {
  'spring-antenna': {
    name: 'Spring antenna',
    text: 'Weighs next to nothing and jumps out of its tin. Usually.',
  },
  'pouch-battery': {
    name: 'Pouch battery',
    text: 'Thin, light and full of power. It takes everything personally.',
  },
  'long-panels': {
    name: 'Long solar panels',
    text: 'Twice the power, and nothing that moves. As heavy as a door.',
  },
  'twin-computer': {
    name: 'Twin computer',
    text: 'Two old ones that check each other. Lasts for years, and eats for two.',
  },
  'electric-heater': {
    name: 'Electric heater',
    text: 'Keeps everything warm, with the power that the rest would like to have.',
  },
} as const;
export const newOrigins = {
  'spring-antenna': 'From a jack-in-the-box. The head is still on it.',
  'pouch-battery': 'From a singing birthday card. A very big one.',
  'long-panels': 'Two patio doors. One has a cat flap.',
  'twin-computer': 'From a bowling alley. It insists that you owe it shoes.',
  'electric-heater': 'From a car seat. A warm one.',
} as const;

export const newFaults = {
  'cracked-frame': 'The frame cracked in the cold.',
  'blind-cells': 'Half of the solar cells saw nothing.',
  'short-heater': 'The heater did what it wanted.',
} as const;
export const newFound: Readonly<Record<string, string>> = {
  'cracked-frame': 'a crack in the frame',
  'blind-cells': 'solar cells that see nothing',
  'short-heater': 'a heater with a mind of its own',
};

export const newProblems = {
  'no-computer': 'This job needs a proper computer. The simple one inside forgets things.',
  'too-heavy-for-seat': 'The seat on the rocket does not carry this much.',
  'too-big': 'Folded up, it does not fit into the box.',
  'too-warm': 'Everything that uses power makes heat, and this makes too much.',
  'more-sharp': 'The pictures would be too rough for this client.',
  'more-signal': 'They would not hear it. The antenna is too quiet.',
  'more-warmth': 'It would freeze up there. Nothing on it keeps it warm.',
  'more-life': 'The simple computer inside does not last that long.',
  'more-hearing': 'It is too deaf for this. The signals are very faint.',
  'something-moves': 'Something on it moves, and this client cannot have that.',
  'second-hand': 'The client wants new parts only. Somebody has seen the moss.',
  'over-budget': 'The client pays for less than this.',
} as const;
export const newChanges = {
  'add-computer': 'Add a reliable computer or a twin computer.',
  'use-spring-antenna': 'Use the spring antenna.',
  'use-pouch-battery': 'Use the pouch battery.',
  'use-long-panels': 'Use the long solar panels.',
  'use-twin-computer': 'Use the twin computer.',
  'use-electric-heater': 'Add the electric heater.',
  'use-insulating-foil': 'Add insulating foil.',
  'use-earth-camera': 'Use the Earth camera.',
  'use-double-receiver': 'Use the double receiver.',
  'use-reliable-computer': 'Use the reliable computer.',
  'ask-the-lab': 'The lab has to find something better first.',
  'cheaper-suppliers': 'Order from somebody cheaper, or take something off.',
  'new-parts': 'Order new parts instead of second-hand ones.',
} as const;

/** Toni in the workshop: the problem first, and an idea only for whoever asks. */
export const adviceText = {
  ask: 'Any idea?',
  use: (parts: readonly string[]) => {
    const names = parts.map((one) => one.toLowerCase().replace('earth', 'Earth'));
    const last = names.at(-1) ?? '';
    return names.length > 1
      ? `I would try the ${names.slice(0, -1).join(', the ')} and the ${last}.`
      : `I would try the ${last}.`;
  },
  less: 'I would leave something at home. It does not all have to come.',
  cheaper: 'The parts are right. The price is not. Ask somebody cheaper.',
  none: 'Honestly? Not with what we know today. The lab should have a word.',
  startsFrom: 'This is the one we built last time. This client wants something else.',
  wish: (client: string) => `${client} says`,
  gauges: {
    seat: 'Weight, small seat',
    room: 'Space in the box',
    budget: 'Client’s limit',
    watts: 'Heat',
    sharp: 'Sharp pictures',
    signal: 'Loudness',
    warmth: 'Warmth',
    life: 'Years of work',
    hearing: 'Good ears',
    still: 'Nothing moves',
    fresh: 'New parts only',
  },
  yes: 'yes',
  no: 'no',
  hours: (value: string) => `${value} hours in the dark`,
  gives: {
    sharp: 'sharp',
    signal: 'loud',
    warmth: 'warm',
    life: 'lasting',
    hearing: 'good ears',
  },
  room: (n: number) => (n === 1 ? 'takes 1 space' : `takes ${String(n)} spaces`),
  moves: 'It moves in space, so it can get stuck.',
} as const;

export const extrasText = {
  title: 'Nice to have',
  text: 'Nice to have. Some of it even helps.',
  buy: (price: string) => `Buy it for ${price}`,
  yours: 'Yours',
  later: 'More after the next launches.',
  items: {
    coffee: {
      name: 'A real espresso machine',
      text: 'Teams get tired much more slowly. The barista has a degree in physics.',
    },
    scrapyard: {
      name: 'A friend at the scrapyard',
      text: 'She looks at second-hand parts before she sends them. A third fewer surprises.',
    },
    lookout: {
      name: 'Seats for spectators',
      text: 'Folding chairs, lemonade and tickets. Every launch brings a little money.',
    },
    tent: {
      name: 'A clean tent',
      text: 'Inside the hall, white, with slippers. A fifth fewer hidden faults.',
    },
    telescope: {
      name: 'A better telescope',
      text: 'Your crew guesses better in flight, and after a loss it rules out one suspect.',
    },
    simulator: {
      name: 'A flight simulator',
      text: 'Made from an old bus. Four more seconds to decide, and better odds.',
    },
    lawyer: {
      name: 'A lawyer called Ingrid',
      text: 'Lost bets cost half, and nobody pays less than half for a satellite that half works.',
    },
    seat: {
      name: 'A season ticket',
      text: 'A place on every shared rocket. One flies each week instead of every two.',
    },
    statue: {
      name: 'Toni in bronze',
      text: 'New jobs pay a little more for as long as it stands. Toni says it was not his idea.',
    },
  } as Readonly<Record<string, { name: string; text: string }>>,
} as const;

export const wallText = {
  title: 'Patches',
  text: (n: number, all: number) => `${String(n)} of ${String(all)} patches`,
  missing: 'Not yet',
  goals: 'What people will talk about',
  reached: 'Done',
  brings: (money: string) => `Brings ${money}`,
  famous: 'and better jobs for a year',
  onlyFame: 'Better jobs for a year',
  progress: (done: number, needed: number) => `${String(done)} of ${String(needed)}`,
  records: 'Records',
  photos: 'Photo album',
  none: 'Nothing here yet. The wall can wait.',
  record: {
    heaviest: 'Heaviest satellite',
    cheapest: 'Cheapest that worked',
    dearest: 'Best paid flight',
    run: 'Most in a row',
  },
  now: (n: number) => `${String(n)} in a row right now. Do not look at them.`,
  row: (n: number) => (n === 1 ? '1 success' : `${String(n)} successes`),
  stakes: (n: number) =>
    `${String(n)} in a row. The next jobs pay more, and cost more if they go wrong.`,
} as const;

export const goalText: Readonly<Record<string, { name: string; text: string }>> = {
  'three-up': { name: 'Three up', text: 'Three satellites that worked.' },
  detective: { name: 'The detective', text: 'Find out twice what broke it.' },
  'steady-hand': { name: 'Steady hand', text: 'Save three flights with the right answer.' },
  'mad-client': {
    name: 'Somebody has to',
    text: 'Say yes to a crazy client, and get away with it.',
  },
  scrapheap: {
    name: 'Junk in space',
    text: 'A satellite that works, made only of second-hand parts.',
  },
  'small-change': {
    name: 'Small change',
    text: 'A satellite that works and cost under 1.55 M with its launch.',
  },
  strongman: { name: 'The strongman', text: 'Carry 175 kg into orbit.' },
  'photo-album': { name: 'The photo album', text: 'Five jobs with a camera.' },
  'the-whole-earth': { name: 'The whole Earth', text: 'Three satellites that see all of it.' },
  'lucky-seven': { name: 'Lucky seven', text: 'Seven successes in a row.' },
  constellation: { name: 'A sky of your own', text: 'Six satellites of yours at work together.' },
  'mad-clients': { name: 'Friend of the mad', text: 'Four crazy clients, all of them happy.' },
  sewing: { name: 'Sewing club', text: 'Fifteen different patches.' },
  'twenty-five': { name: 'Twenty-five', text: 'Twenty-five satellites that worked.' },
  'above-stations': {
    name: 'Higher than the station',
    text: 'One of your own rockets, 400 km up.',
  },
  'full-wall': { name: 'No room on the wall', text: 'Twenty-eight different patches.' },
};

export const newRefusals = {
  'already-yours': 'You already have this.',
  'not-on-offer': 'Nobody is selling this yet. Launch something first.',
} as const;

export const newMoneyKinds = {
  extras: 'Nice to have',
  goals: 'Admirers',
} as const;

/** More for the puzzle after a loss. */
export const newCaseParts: Readonly<Record<string, string>> = {
  pump: 'Fuel pump',
  camera: 'Camera',
  receiver: 'Receiver',
  arm: 'Gripper',
  heater: 'Heater',
  frame: 'Frame',
};
export const newCases: Readonly<
  Record<string, { reading: string; witness: string; note: string; truth: string }>
> = {
  'cracked-frame': {
    reading: 'Bending of the frame',
    witness: 'It creaked in the shadow. Every time. And then it creaked once more.',
    note: 'Battery full, radio loud. It went quiet right after the coldest hour.',
    truth: 'The frame had a crack. The cold pulled it wider in every night, until it gave way.',
  },
  'blind-cells': {
    reading: 'Power from the Sun',
    witness: 'Both wings wide open, right in the sunshine. And still it was hungry.',
    note: 'The battery took everything that it got. The radio was quiet to save power.',
    truth:
      'Half of the solar cells were dead. The battery had to pay for it, every night, until it could not.',
  },
  'foggy-lens': {
    reading: 'Damp in front of the glass',
    witness: 'It sent a hundred pictures. Every one of them was of soup.',
    note: 'Radio and computer sent everything on time. The soup was very well transmitted.',
    truth:
      'Damp had settled on the lens of the camera. The attempt to clean it up there broke the rest.',
  },
  'shifted-lens': {
    reading: 'Sharpness of the picture',
    witness: 'The first picture was sharp. Then the rocket shook, and then it was art.',
    note: 'The computer counted every dot. The panels gave more power than anybody needed.',
    truth:
      'The shaking pushed the lens out of place. Putting it back up there was one push too many.',
  },
  'cold-battery': {
    reading: 'Temperature of the battery',
    witness: 'It was fine in the sunshine and gone in the shade. Like my aunt at the pool.',
    note: 'The panels worked every single morning. The radio said good night, and never good morning.',
    truth:
      'The battery got too cold in the night and gave less and less. One morning it gave nothing.',
  },
  'loose-screws': {
    reading: 'Rattling in the body',
    witness: 'Something went tick, tick, tick. And then a small shiny thing overtook us.',
    note: 'The computer never slept. The steering did all it was told, with a slight tick.',
    truth:
      'The screws of the frame had shaken loose. One of them found something that it should not have.',
  },
  'noisy-receiver': {
    reading: 'Noise in the receiver',
    witness: 'It heard everything. The ships, the radio, itself. Mostly itself.',
    note: 'The radio on its own was clean and loud. The battery had never been better.',
    truth:
      'The receiver was noisy, and turning it up burned it out. It had been shouting at itself.',
  },
  'stiff-joint': {
    reading: 'Temperature of the joint',
    witness: 'It reached out, very slowly, like for the last biscuit. And there it stayed.',
    note: 'It held its course to the degree. The battery had plenty left for a strong grip.',
    truth: 'The grease in the gripper froze. It got stuck half open, and then it bent.',
  },
  'short-heater': {
    reading: 'Temperature inside',
    witness: 'It was minus sixty outside and plus sixty inside. Somebody had left something on.',
    note: 'The computer asked for it to stop. The battery was the first to give up, and not the last.',
    truth: 'The heater had a short circuit and never switched off. It cooked everything around it.',
  },
  'stuck-fin': {
    reading: 'Push on the fins',
    witness: 'It leaned to one side, and it stayed there. Like my uncle at a wedding.',
    note: 'All the engines were running. The computer gave the right order, and then gave it again.',
    truth: 'Something had jammed a fin. The computer steered, and nothing moved.',
  },
  'burnt-computer': {
    reading: 'Voltage in the computer',
    witness: 'One flash, and then it flew on as if nobody was at home.',
    note: 'Fins and engines were fine. They were waiting for somebody to tell them what to do.',
    truth: 'The lightning went through the flight computer. Without it, the rocket is a firework.',
  },
  'lazy-autopilot': {
    reading: 'How far it had turned',
    witness: 'Straight up, straight up, and then all of the turn at once.',
    note: 'The engines pushed evenly. The fins did just what they were told, far too late.',
    truth: 'The computer woke up late and turned too hard. The air does not like to be surprised.',
  },
  'worn-pump': {
    reading: 'Speed of the fuel pump',
    witness: 'The flame got longer and thinner. Then it went pop.',
    note: 'There was still fuel in the tank. The nozzle was cool until the last second.',
    truth: 'The pump was worn out. It gave too little fuel, and the engine burned itself.',
  },
  'icy-valve': {
    reading: 'Temperature at the valve',
    witness: 'White frost all over it. Then it was not white any more.',
    note: 'The pump had plenty of speed, and nowhere to push the fuel to.',
    truth: 'Ice had shut the fuel valve. The pressure behind it looked for another way out.',
  },
};

type Caption = readonly [title: string, line: string];
/** What is written under the picture that a satellite sends home. */
const captions: Readonly<Record<string, Caption>> = {
  'bet-gnome': [
    'He is there',
    'Rome, Tokyo, and now all of it at once. He does not look impressed.',
  ],
  'bet-ring': [
    'Will you?',
    'He asked her to look up at nine. She brought binoculars and her mother.',
  ],
  'bet-pizza': [
    'Still hot',
    'It goes round every 94 minutes. That is faster than the usual driver.',
  ],
  'bet-piano': ['Zero Gravity', 'The cover. The photographer asked for a smile and got a piano.'],
  'bet-goldfish': ['Bubbles, among the stars', 'The halo was in the contract. Page four.'],
  'bet-disco': [
    'Everybody dance',
    'Four thousand mirrors, all of them on. Astronomers have written to us.',
  ],
  'bet-cheese': ['Day one of ninety', 'It has already more character than most of us.'],
  'bet-statue': ['Looking down on us', 'He says that nothing has changed.'],
  'bet-cuckoo': ['One o’clock', 'It came out on time. In space nobody can ask it to stop.'],
  'bet-snowman': ['Winter, for good', 'Minus sixty in the shade. He has never looked better.'],
  'bet-sock': [
    'There it is',
    'It was up there all along. The tycoon would like an apology from science.',
  ],
  'bet-egg': ['Whole', 'Not one crack. The brother has asked for a better photo.'],
  'bet-bathtub': [
    'The water is lovely',
    'The duck was not on the list. Nobody will say who packed it.',
  ],
  'space-lighthouse': [
    'The lamp is on',
    'He can see it from his kitchen. He still sets the alarm for it.',
  ],
  'sourdough-start': [
    'Gertrude has risen',
    'She has lifted the lid by herself. Nobody was in the room.',
  ],
  'crystal-garden': [
    'Not one jolt',
    'They have grown straight. The neighbour sent an apology and a drum.',
  ],
  'lost-glove': ['Got it', 'It was still waving.'],
  'time-capsule': [
    'Open in 2200',
    'The label says that the jam is strawberry. The mayor says not to say more.',
  ],
  'ice-report': ['White, for now', 'You can count the cracks. Somebody has begun to.'],
  'city-lights': [
    'Everybody is at home',
    'Each dot is a kitchen, says the poet. He has cried on the print.',
  ],
  'eclipse-hunt': [
    'Four minutes',
    'The dark spot on the sea is the Moon in our light. The band kept playing.',
  ],
  'weather-camera': [
    'Cloudy, with some Earth',
    'The weather service has framed it. It will rain on Thursday.',
  ],
};
/** The big goal has three parts, and each looks at another side of the Earth. */
const legs: Readonly<Record<string, readonly Caption[]>> = {
  'earth-photos': [
    ['One third of everything', 'You live somewhere on this picture. So does everybody else.'],
    ['Both ends of it', 'White at the top, white at the bottom. The rest hangs in between.'],
    ['With the lights on', 'This is what it does when it should be asleep.'],
  ],
};
/** Whichever part comes last, the next thing to see is all three together. */
const lastLine = 'That was the missing piece. Now put all three side by side.';
const plain: readonly Caption[] = [
  ['There we all are', 'No borders on it anywhere. We have looked twice.'],
  ['Say cheese', 'Eight billion people, and three of them were ready.'],
  ['It is still round', 'We thought that somebody should check.'],
  ['Sharp enough', 'The client has found the sheep, the boat, or whatever it was.'],
  ['A good side', 'The Earth has several. This is one of them.'],
];
const blurry: readonly Caption[] = [
  ['Well. It is art', 'Something in there is out of focus. The client pays for half a picture.'],
  ['Roughly there', 'If you take your glasses off it gets better. If you wear none, put some on.'],
];
export const photoText = {
  of(
    mission: string,
    half: boolean,
    { craft, leg = 0, last }: { craft: number; leg?: number; last?: boolean },
  ): { title: string; line: string } {
    const list = half ? blurry : plain;
    const [title, line] = (half ? undefined : (legs[mission]?.[leg] ?? captions[mission])) ??
      list[craft % list.length] ?? ['', ''];
    return { title, line: last && !half ? lastLine : line };
  },
  from: (high: string, day: string) => `Taken ${high} up, ${day}`,
  keep: 'Pin it to the wall',
} as const;

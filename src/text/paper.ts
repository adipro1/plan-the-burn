/** The Harbour Post: big stories about flights, and the small ones beside them. */

export type NewsKind =
  | 'first'
  | 'lost'
  | 'quiet'
  | 'saved'
  | 'cargo'
  /** It went well and there is a picture of it. */
  | 'photo'
  /** Something went wrong, and nobody in mission control said a word. */
  | 'asleep';
export type News = readonly [headline: string, line: string];

/** `NAME` is the agency, `THING` the satellite. */
export const news: Readonly<Record<NewsKind, readonly News[]>> = {
  first: [
    [
      'Field reaches space',
      'NAME, until last week a meadow with ambitions, now has a satellite. The cows were not asked.',
    ],
  ],
  lost: [
    ['Fireworks early this year', 'NAME calls it a launch. The harbour gives it nine out of ten.'],
    [
      'It went up. All of it',
      'NAME lost its THING over the bay. Nobody was near. Everybody saw it.',
    ],
    [
      'Rocket comes back in pieces',
      '“Technically it all came down again,” says NAME. Fishermen are asked to look up.',
    ],
    [
      'Sky briefly renovated',
      'The THING of NAME did not reach its orbit. It did reach the front page.',
    ],
    ['Loud, bright, short', 'NAME promises that the next one will be quieter and last longer.'],
    [
      'Wanted: owner of a hot bolt',
      'It landed in a pudding. NAME has offered to replace the pudding.',
    ],
    [
      'Dogs of the harbour file complaint',
      'The THING of NAME burst at supper time. The cats have no comment.',
    ],
    [
      'Second Sun, for four seconds',
      'Tomatoes grew. NAME is sorry about its THING, and glad about the tomatoes.',
    ],
    [
      'Up like a rocket, down like a rocket',
      'NAME has all the parts. It needs a map to find them.',
    ],
    ['Insurance man seen crying', 'He had just met NAME. He had just heard about the THING.'],
  ],
  quiet: [
    ['It is up there. It is not talking', 'The THING of NAME flies perfectly and says nothing.'],
    [
      'Satellite ghosts its owner',
      'NAME has called it all night. Friends advise giving it some space.',
    ],
    [
      'Most expensive silence in town',
      'A new object circles the Earth. It belongs to NAME and does nothing at all.',
    ],
    ['Hello? Hello?', 'NAME waits for a sign from its THING. The phone line stays open.'],
    [
      'Library asks satellite for advice',
      'Nobody has ever been this quiet, says the librarian about the THING of NAME.',
    ],
    ['New star, does not shine', 'NAME knows where its THING is. That is all it knows.'],
    [
      'Rocket perfect, passenger asleep',
      'The THING of NAME arrived on time and in good order, and has not been heard since.',
    ],
    ['Moment of silence goes on', 'NAME began it. Its THING does not seem to want to end it.'],
  ],
  saved: [
    ['Saved by eight seconds', 'NAME keeps its nerve, and its THING.'],
    [
      'Nothing happened, but only just',
      'In mission control somebody has chewed through a pencil. The THING of NAME works.',
    ],
    ['Phew', 'NAME describes the flight as “fine”. Its hands were still shaking.'],
    [
      'Disaster cancelled',
      'The THING of NAME was in trouble and then it was not. The harbour wants its money back.',
    ],
    ['Right button found in time', 'There are three hundred of them. NAME pressed the good one.'],
    [
      'Fire brigade sent home again',
      'It had already brought the big ladder. The THING of NAME is above the ladder now.',
    ],
    [
      'One deep breath over the bay',
      'Everybody held it. NAME let go first, and its THING flew on.',
    ],
    ['Local crew argues with rocket, wins', 'The rocket wanted to fall. NAME had another opinion.'],
  ],
  cargo: [
    [
      'Box flies into space',
      'It weighs more than a piano, and NAME will not say what is in it. It is not a piano.',
    ],
    [
      'Science leaves the building',
      'An experiment now circles the Earth. NAME only did the driving.',
    ],
    [
      'Heaviest parcel in history delivered',
      'NAME has put a box in orbit. Nobody was at home, so it left a note.',
    ],
  ],
  photo: [
    ['There we are', 'The THING of NAME has sent its first picture. The harbour is not on it.'],
    [
      'Everybody smile',
      'Somewhere on this picture are all of us, says NAME. Nobody was told in time.',
    ],
    [
      'Earth still round, picture shows',
      'NAME has checked. The club of the flat Earth asks for a second photo.',
    ],
    ['A very long arm', 'NAME takes a picture of everybody at once. The THING did the holding.'],
  ],
  asleep: [
    [
      'Nobody said a word',
      'The THING of NAME was in trouble and asked for help. Mission control looked at its shoes.',
    ],
    ['Eight long seconds', 'That is how long NAME thought about it. It is still thinking.'],
    ['Is anybody there?', 'The rocket asked. NAME did not answer. The rocket then had an idea.'],
    [
      'Mission control “was listening”',
      'NAME says that it heard everything. It just had nothing to add.',
    ],
  ],
};

/** What the paper makes of a job with a character when it has worked. */
export const jobNews: Readonly<Record<string, News>> = {
  'space-lighthouse': [
    'Lighthouse finds new address',
    'It is 500 kilometres up and still lit. The keeper of the NAME lamp climbs no more stairs.',
  ],
  'choir-radio': [
    'Grandmother turns up the volume',
    'Forty children sang from space for her, says NAME. One was flat. She says which.',
  ],
  'sourdough-start': [
    'Gertrude rises',
    'The ninety-year-old dough has left the Earth with NAME, and has never felt so light.',
  ],
  'seed-bank': [
    'Four thousand beans above our heads',
    'NAME has put them where nothing eats them. The goat was seen looking up.',
  ],
  'crystal-garden': [
    'Something grows where nothing moves',
    'NAME has kept perfectly still for three weeks. The neighbour has sold his drums.',
  ],
  'chess-link': [
    'Bishop takes pawn after eleven years',
    'NAME carries the moves now. Black asks for time to think.',
  ],
  'whale-song': [
    'Whales have been talking about us',
    'NAME listens in from above. So far it is mostly about the noise.',
  ],
  'city-lights': [
    'He has seen every town but ours',
    'It was too dark. NAME asks everybody to leave the porch light on tonight.',
  ],
  'ice-report': [
    'Glacier is leaving, now with witness',
    'NAME sends a picture every day. The glacier sends water.',
  ],
  'eclipse-hunt': [
    'Four minutes of night at noon',
    'NAME caught the shadow of the Moon at sea. The band missed it. It was dark.',
  ],
  'lost-glove': [
    'Pair of gloves complete after decades',
    'NAME caught the left one. The museum says that it smells of nothing at all.',
  ],
  'time-capsule': [
    'See you in 2200',
    'NAME has sent our jam to the future. The mayor would like to have some of it back now.',
  ],
};

/** A crazy contract always makes the front page: once for the triumph, once for the disaster. */
export const betNews: Readonly<Record<string, readonly [won: News, lost: News]>> = {
  ring: [
    ['She said yes', 'She had to use a telescope. NAME was not invited to the wedding.'],
    ['He should have used a waiter', 'The ring is gone. NAME is sure that she likes earrings too.'],
  ],
  pizza: [
    [
      'Pizza delivered in 90 minutes, again and again',
      'NAME has put a pizza in orbit. Tipping is difficult.',
    ],
    ['Pizza will be late', 'NAME lost it on the way up. The customer gets his money back, hot.'],
  ],
  piano: [
    ['Grand piano reaches top of the charts', 'And goes on climbing. NAME did not dent it once.'],
    [
      'Last chord heard for miles',
      'The piano fell for four minutes. Critics call it his best work.',
    ],
  ],
  goldfish: [
    ['Bubbles among the stars', 'A nation weeps. NAME has carried him with great care.'],
    ['Bubbles buried at sea after all', 'It is what a fish would have wanted, says NAME.'],
  ],
  disco: [
    [
      'Harbour dances until sunrise',
      'A disco ball crosses the sky every night. NAME takes requests.',
    ],
    ['Four thousand mirrors, one accident', 'NAME reckons with 28 000 years of bad luck.'],
  ],
  cheese: [
    ['The moon may be, this one is', 'Real cheese now circles the Earth. NAME has kept the rind.'],
    ['Fondue over the bay', 'NAME apologises. The gulls do not.'],
  ],
  gnome: [
    [
      'Gnome sees everything',
      'He sent a picture and no greeting. NAME says he is always like that.',
    ],
    ['Garden in mourning', 'The gnome of the gnome society is in many places now, says NAME.'],
  ],
  statue: [
    [
      'Billionaire finally above everybody',
      'His head weighs more than his satellite, NAME confirms.',
    ],
    ['Billionaire loses his head', 'NAME expects a letter. It has already bought a lawyer.'],
  ],
  cuckoo: [
    [
      'It is one o’clock. Everywhere',
      'The whole planet has heard it from NAME. Half of the planet was asleep.',
    ],
    [
      'Silence at noon',
      'The cuckoo of NAME will not be back. Neighbours have sent flowers and thanks.',
    ],
  ],
  snowman: [
    [
      'He will never melt',
      'The snowman of NAME has eternal winter, the best view and somebody’s carrot.',
    ],
    ['Rain expected, slightly salty', 'NAME confirms that the rain used to have a hat.'],
  ],
  sock: [
    [
      'Sock found',
      'It was in space all along, says NAME, which has a photo. The washing machine has been cleared.',
    ],
    ['Still only one sock', 'NAME looked. The tycoon now suspects the dryer.'],
  ],
  egg: [
    ['Brother eats his words', 'The egg of NAME is up there and whole. It would like to hatch.'],
    ['Omelette', 'NAME has no further comment.'],
  ],
  bathtub: [
    ['Hot tub at 28 000 km/h', 'It has the best view of any bath, says NAME. The duck agrees.'],
    ['Bath time over', 'Somebody has pulled the plug. NAME asks boats to mind the lion feet.'],
  ],
};

/** Small stories beside the big one. None comes twice before all of them have been told. */
export const sideStories: readonly News[] = [
  ['Gull steals sandwich', 'It was the mayor’s. The mayor is taking it well.'],
  ['Harbour cat turns twelve', 'There will be fish. There is always fish.'],
  ['Tide to come in again', 'And, experts say, to go out after that.'],
  ['Lost: one umbrella', 'Blue, last seen travelling east at some speed.'],
  ['Choir seeks tenor', 'Must be able to sing louder than a rocket.'],
  ['Ferry on time', 'Passengers were not prepared for this. Many missed it.'],
  ['Bench painted', 'The sign “wet paint” was put up on Tuesday. The bench was painted on Monday.'],
  ['Goat elected', 'Officially it is a protest vote. The goat has accepted.'],
  ['Weather', 'Some.'],
  ['Man waves at wrong ship', 'It waved back. They are now writing to each other.'],
  ['Clock on town hall is right', 'Twice a day, as agreed.'],
  ['Pothole gets a name', 'It is called Bernard. The street is called something else.'],
  ['Record pumpkin', 'It won first prize and does not fit through the door of the hall.'],
  ['Fog cancelled', 'Nobody could find it.'],
  [
    'For sale: telescope',
    'Shows the neighbours very well. The reason for the sale is the neighbours.',
  ],
  ['Pigeon late again', 'The pigeon club speaks of a bad patch. The pigeon does not speak.'],
  ['Bakery out of rolls', 'A rocket crew was here before you.'],
  ['Lighthouse looking for company', 'The keeper plays cards. The gulls cheat.'],
  ['Found: left shoe', 'Size 43, still warm. We have questions.'],
  ['Marching band turns left', 'The street turned right. They were heard as far as the pier.'],
  ['Fish prices stable', 'The fish are not.'],
  ['Chess club locked out', 'Nobody wanted to make the first move.'],
  ['Dog finds bone', 'The museum would like it back.'],
  ['Free piano', 'Fourth floor. You carry.'],
  ['Mayor opens bridge', 'It was open. She opened it again, with scissors.'],
  ['Sheep on the pier', 'They were on time for the ferry. They had no tickets.'],
  ['Yoga on the beach', 'Low tide only, says the class after last week.'],
  ['Wanted: quiet drummer', 'The flat has thin walls. The landlord has thick eyebrows.'],
  ['Swimming pool leaks', 'Into the sea. The sea has not complained.'],
  ['Jam contest ends in draw', 'The judges are lying down.'],
  ['Crossword was wrong', 'Seven down is not “moon”. We are sorry about the wallpaper.'],
  ['Statue gets scarf', 'Knitted by nobody. Everybody knows who.'],
  ['Owl moves into post office', 'Night deliveries have never been better.'],
  ['School play sold out', 'The tree was outstanding. The tree is my niece.'],
  ['Snail race postponed', 'The final is still going on.'],
  ['Barber retires', 'He says he has seen enough heads. Free combs until noon.'],
  ['Kite stuck on antenna', 'Reception on channel four is now excellent.'],
  ['Night watchman seen', 'By day. He looked surprised as well.'],
  ['Biscuit tin found empty', 'The police have crumbs and a suspect with a moustache of sugar.'],
  ['Anchor for sale', 'Slightly used. The boat is no longer here.'],
  ['Twins open two bakeries', 'Side by side. Mother goes shopping in the next town.'],
  ['New bus stop', 'The bus will follow.'],
  ['Man finishes jigsaw', 'One piece is missing. He is asking the dog politely.'],
  ['Museum buys nothing', 'It hangs in room three. Entry is free.'],
  ['Bee lands on mayor', 'Both held still. The speech was the shortest in years.'],
  ['Fishing contest', 'Nobody caught anything. The fish call it a success.'],
  ['Library fine paid', 'After 41 years. He says that the ending was not worth it.'],
  ['Trumpet player moves house', 'To applause.'],
];

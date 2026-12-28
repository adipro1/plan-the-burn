import type {
  Call,
  ExamKey,
  Flaw,
  Question,
  Situation,
  Skill,
  Station,
  Strength,
} from '../data/company/astronauts.ts';

/** The people who want to fly, in their own words. */

export interface AstronautText {
  readonly name: string;
  readonly job: string;
  /** The letter, one paragraph each. */
  readonly letter: readonly string[];
  /** The first thing they say in the interview. */
  readonly open: string;
  readonly answers: Readonly<Record<Question, string>>;
  /** What the player notes down when the last answer leaves something open. */
  readonly riddle: string;
  /** How it sounds when it comes out. */
  readonly secret: string;
  /** The same in a few words, for the file. */
  readonly known: string;
  readonly yes: string;
  /** Not chosen, or sent home. */
  readonly no: string;
  /** A card that comes back some weeks later. */
  readonly thanks: string;
  readonly training: readonly [string, string];
  readonly tired: string;
  readonly hurt: string;
  readonly praise: string;
  readonly slip: string;
  readonly fear: string;
  /** Says aloud that this is a bad idea. */
  readonly warns: string;
  readonly launch: string;
  readonly space: string;
  readonly home: string;
  /** About somebody they get on with, and somebody they do not. */
  readonly friend: (name: string) => string;
  readonly quarrel: (name: string) => string;
  /** Somebody did not come back. */
  readonly loss: (name: string) => string;
}

export const astronauts: Readonly<Record<string, AstronautText>> = {
  ines: {
    name: 'Inês Figueira',
    job: 'Ferry captain',
    letter: [
      'I drive the ferry between the harbour and the islands. Eleven years, 40 000 crossings, two scratches. One was a swan.',
      'I would like to go somewhere without a timetable.',
    ],
    open: 'Wind is west, four. Good day for talking. Not too much of it.',
    answers: {
      why: 'I can put 900 tonnes next to a wall in a storm. I want to know what else I can park.',
      red: 'Look at it. Breathe out. Do one thing. Most people do three.',
      wrong:
        'Last winter. The engine was ill for a week and I told nobody. I wanted to fix it alone.',
      home: 'A cat, a timetable and a bucket. The bucket is a long story.',
    },
    riddle: 'What is the bucket for?',
    secret: 'I am seasick. Every day, for eleven years. Nobody on board knows. Now you do.',
    known: 'Seasick for eleven years',
    yes: 'Good. I will tell the ferry. She will not take it well.',
    no: 'Understood. The 16:40 leaves with or without me. With me, then.',
    thanks: 'Got your letter. Pinned it up in the wheelhouse, next to the tides.',
    training: [
      'Round and round. Like the harbour in August.',
      'Nine good ones. The tenth was pretty.',
    ],
    tired: 'Low tide. Give me a quiet week.',
    hurt: 'I slipped. On dry land. Do not tell the fishermen.',
    praise: 'Not a scratch. Not even a swan.',
    slip: 'That one was mine. I know why. It will not happen twice.',
    fear: 'The barometer is falling. Mine, I mean.',
    warns: 'I would not leave the harbour in this. I am saying it once, and I am saying it loud.',
    launch: 'Casting off.',
    space: 'No wind. No swell. I do not trust it, but I like it.',
    home: 'Moored. Everybody off, please. Mind the step.',
    friend: (name) => `${name} can be quiet without it being a silence.`,
    quarrel: (name) => `${name} would talk to a lighthouse. And wait for the answer.`,
    loss: (name) =>
      `The ferry had her flag at half mast for ${name}. The passengers took off their hats. Nobody had asked them.`,
  },
  bogdan: {
    name: 'Bogdan Ilić',
    job: 'Tram driver, line 7',
    letter: [
      'Dear Madam or Sir, I am 52 and drive line 7. In 28 years I was late twice. One of them was a wedding, and I had brought the bride.',
      'My wife says I look out of the window too much. I would like a better window.',
    ],
    open: 'I came an hour early. I have been round the building four times. It is a good building.',
    answers: {
      why: 'I can do the same thing two thousand times and like it. I hear that is most of the job.',
      red: 'I check it. Then I check it again. A red lamp likes to be looked at properly.',
      wrong: 'The new ticket machine. Everybody understood it in a day. I needed until Easter.',
      home: 'My Vesna. She laid out my good shirt and asked about the doctor. I said, later.',
    },
    riddle: 'What did the doctor say?',
    secret:
      'The heart knocks a little. The doctor wrote it down, and I left the page at home. I am sorry. I wanted the window.',
    known: 'His heart skips now and then',
    yes: 'Vesna! I have to sit down. No, not the heart. Joy.',
    no: 'Then I still have a good shirt and a free afternoon. Thank you for the coffee.',
    thanks:
      'Vesna has framed your letter. It hangs where the clock was. Now I am late, a little, and I do not mind.',
    training: [
      'Twelve rounds and always the same stop. I feel at home.',
      'They changed two buttons. Please never do that to me again.',
    ],
    tired: 'I am fine. But my legs are taking the early tram home.',
    hurt: 'Only the back. It has 28 years of line 7 in it.',
    praise: 'On time! Vesna will want this in writing.',
    slip: 'I was still at step four. The young ones were at nine.',
    fear: 'My hands are quiet. The rest of me is walking up and down.',
    warns:
      'With a light like this I would not take the tram out. And the tram has a road under it.',
    launch: 'Doors are closing. Please hold on.',
    space: 'Vesna, there is a window. There is a window, and it does not stop.',
    home: 'Last stop. I would like to stay seated for a moment.',
    friend: (name) => `${name} let me finish a story. Even the long one with the bridge.`,
    quarrel: (name) => `${name} drums on the table while I read. With all ten fingers.`,
    loss: (name) => `I keep a seat free for ${name}. In the canteen. It is silly. I do it anyway.`,
  },
  wanjiru: {
    name: 'Wanjiru Kamau',
    job: 'Medicine pilot',
    letter: [
      'I fly vaccines to places without a runway. Riverbeds, football pitches, once a wedding. They kept dancing.',
      'I have landed on everything you can land on down here. What else have you got?',
    ],
    open: 'Nice field. Bit short. I would get in, though.',
    answers: {
      why: 'When it gets loud I get cheerful. My mother calls it a condition.',
      red: 'I have already done something. You were still asking.',
      wrong: 'The tower said wait. I went. I was right, but they were not wrong.',
      home: 'Nobody waits for me. I talk to the plane. This one, I mean. The new one.',
    },
    riddle: 'What happened to the old plane?',
    secret:
      'The old plane did not have an engine failure. I had a pilot failure. I wrote the report myself. Since then I hold my breath whenever an engine coughs.',
    known: 'Crashed once, and blamed the engine',
    yes: 'Yes! When? Now? I have my bag in the car.',
    no: 'Your loss. No, mine. But a bit yours.',
    thanks: 'Flew over your hall today. Did you see me wave? With the wing?',
    training: [
      'Can it go faster? I am asking for a friend. I am the friend.',
      'They took the handle away from me. I had plans for that handle.',
    ],
    tired: 'I put salt in my tea and drank it. That is how I am.',
    hurt: 'It is a sprain. I have flown with worse. They took my shoes so I stay here.',
    praise: 'Again! Again! Please, again!',
    slip: 'Ha. All right. That is not how that works.',
    fear: 'I am very calm. Look how calm. Do not look at the hand.',
    warns: 'I land on football pitches, and I am telling you no. Think about that.',
    launch: 'Oh, she is angry! Good girl!',
    space: 'I turned off the radio for a minute. Do not be cross. It was for the view.',
    home: 'Down. Who is dancing?',
    friend: (name) => `${name} asked me if we could do it again. Finally somebody.`,
    quarrel: (name) => `${name} says wait. ${name} always says wait.`,
    loss: (name) => `I flew a round over the field for ${name}. Low. Without permission. Fine me.`,
  },
  emil: {
    name: 'Emil Sørby',
    job: 'Dentist',
    letter: [
      'For 16 years I have worked with small tools in dark, wet places, while the other person holds my arm. I am told this is useful in space.',
      'My patients say I have a kind voice. They say it afterwards, and a little crooked.',
    ],
    open: 'Good morning. Sit back. This will not hurt at all.',
    answers: {
      why: 'My hands do not shake. The rest of me may, but it is kept well away from the work.',
      red: 'I say something nice to everybody first. Frightened people bite.',
      wrong:
        'I told a man it would only pinch. It did not only pinch. I do that. I say it is fine.',
      home: 'Two daughters. When they scrape a knee, my husband does it. We have an agreement.',
    },
    riddle: 'Why does his husband do the knees?',
    secret:
      'It was only a scratch on her finger. Then the floor came. A dentist who faints at blood. With teeth I look at the ceiling.',
    known: 'Faints when he sees blood',
    yes: 'Oh. Oh, how lovely. I have to cancel about 900 appointments.',
    no: 'Quite all right. While you are here, that one at the back needs looking at.',
    thanks: 'What a kind letter. I read it to a patient. He could not say anything, but he nodded.',
    training: [
      'Changed a pump in gloves, upside down. Easier than wisdom teeth.',
      'Everybody was very nervous, so I told them about flossing. It helped.',
    ],
    tired: 'I am a hundred per cent. No. Forty. I should stop doing that.',
    hurt: 'It is nothing. That was one of my nothings. It is a rib.',
    praise: 'Beautiful. You may rinse.',
    slip: 'I said it was fine. It was not fine. I heard myself.',
    fear: 'Everything is all right. I use this voice when it is not.',
    warns: 'I always say it will be fine. Listen to me now. It will not be fine.',
    launch: 'You may feel some pressure.',
    space: 'It is so clean. The girls would not believe how clean it is.',
    home: 'All done. That was not so bad, was it? It was terrible.',
    friend: (name) => `${name} laughed so much at lunch. I saw every tooth. Excellent teeth.`,
    quarrel: (name) => `${name} asked if I ever say what I think. I said everything was fine.`,
    loss: (name) =>
      `The girls drew ${name} on the Moon, waving. I did not correct it. It is on our fridge.`,
  },
  soledad: {
    name: 'Soledad Quispe',
    job: 'Mountain rescuer',
    letter: [
      'I bring people down from mountains. I live at 4100 metres. You have less air than you think you need, and it is enough.',
      'I have been as high as you can walk. I would like to see what comes after.',
    ],
    open: 'You have a lot of air here. It makes me sleepy.',
    answers: {
      why: 'I can walk for nineteen hours and carry somebody for the last six. It is not a talent. It is a habit.',
      red: 'Then it is real. I am better when it is real.',
      wrong:
        'I went back for a rucksack. In a storm. It was not even a good rucksack. I go back. I always go back.',
      home: 'My sister. And I write to somebody, every October. He does not answer.',
    },
    riddle: 'Who does she write to in October?',
    secret:
      'His name was Julio. I could carry one of two. I write to him in October and take it up there. You should know that before you give me people to look after.',
    known: 'Once had to leave somebody behind',
    yes: 'All right. I will take care of them. That is what you are asking, no?',
    no: 'The mountain is still there. It is good at that.',
    thanks: 'Thank you for writing by hand. I carried it up. The view was for both of us.',
    training: [
      'They asked if I was dizzy. I asked when it starts.',
      'I pulled the dummy out first. Nobody had said that the dummy was in the exercise.',
    ],
    tired: 'I am walking slower. When I notice it, it has been true for a while.',
    hurt: 'The knee. It has come down more often than it has gone up.',
    praise: 'Everybody is here. I counted twice. Then it was good.',
    slip: 'I went back. You said not to, and I went back.',
    fear: 'I am afraid. That is only information.',
    warns: 'I have seen this weather before. Two went up. I am telling you, turn round.',
    launch: 'One step. The next step. The next.',
    space: 'I found my mountain. It is so small. I put my thumb on it, to keep it warm.',
    home: 'All down. All of us. I would like to hear all the names, please.',
    friend: (name) =>
      `${name} walked home with me. We did not say anything the whole way. It was nice.`,
    quarrel: (name) =>
      `I told ${name} to turn round, and ${name} wanted to look at one more thing.`,
    loss: (name) => `I write two letters in October now. ${name} would laugh at my spelling.`,
  },
  kenji: {
    name: 'Kenji Arakawa',
    job: 'Piano tuner',
    letter: [
      'Every machine has a note. When it is ill, the note is wrong. I tune 230 strings before breakfast, so a rocket does not frighten me.',
      'Please excuse the coffee stain. It is an A flat.',
    ],
    open: 'Your fridge is about to die. Two weeks. I heard it from the corridor.',
    answers: {
      why: 'I heard your last launch on the radio. The third engine was a little flat. I could not sleep.',
      red: 'I finish the string I am on. I put the key down, softly. Then the lamp. My hands do not hurry.',
      wrong:
        'A brass band moved in downstairs. I lasted one evening. Then I lived in the garage for a month.',
      home: 'A piano, and a chair to the right of it. Guests always sit on the right. I ask them to.',
    },
    riddle: 'Why always on the right?',
    secret:
      'My left ear does not work. It never did. So I hear everything, but I do not know where it comes from. A piano stands still. Smoke alarms do not.',
    known: 'Deaf in one ear',
    yes: 'Thank you. May I start with the fridge?',
    no: 'I understand. Two weeks. Please think of the milk.',
    thanks: 'Thank you. Your pen scratches at the letter k. I liked it. How is the fridge?',
    training: [
      'It hums in B. By Thursday it hummed in C. I have told the mechanics.',
      'Underwater everything is one half-tone lower. It is wonderful.',
    ],
    tired: 'I tuned the coffee machine last night. I should sleep.',
    hurt: 'Only the wrist. For a week I will conduct.',
    praise: 'That was in tune. All of it.',
    slip: 'I heard it. I just did not know from where.',
    fear: 'It is very loud in here. I think that is me.',
    warns:
      'There is a second note under the first one. It should not be there. Please do not start this.',
    launch: 'So loud. But every engine is on the note.',
    space: 'I finally know what silence sounds like. It is an F.',
    home: 'Birds. Somebody left the birds on. How nice.',
    friend: (name) => `${name} closes doors quietly. You notice such people.`,
    quarrel: (name) => `${name} hums. Not songs. Just hums.`,
    loss: (name) =>
      `${name} walked in three-four time. I still hear it in the corridor, around nine.`,
  },
  priya: {
    name: 'Priya Venkatraman',
    job: 'Volcanologist',
    letter: [
      'I have stood on nine volcanoes while they were busy. It is like visiting a very old relative. You bring a gift and you know where the door is.',
      'Is it true that you might go to the Moon? It is all old lava. Sorry. I am calm.',
    ],
    open: 'Your hill is basalt! Did you know that your hill is basalt?',
    answers: {
      why: 'I do numbers in my head. How high, how hot, how long until we run. I have always been right about when to run.',
      red: 'I want to know how it works. I pick up new things quickly. Usually while they are on fire.',
      wrong:
        'They said ten more minutes. I heard twenty. My boots melted. I stay too long, everywhere. I was a very late baby.',
      home: 'My parents, and my shelves. The floor had to be made stronger, for the shelves.',
    },
    riddle: 'What is on those shelves?',
    secret:
      'All right. They are stones. There are 41 in my locker here and one in each sock. I take one from everywhere. I cannot leave without one. I have tried.',
    known: 'Always has a stone in her pocket',
    yes: 'I am going to be so sensible. Starting tomorrow.',
    no: 'Oh. Can I keep a piece of your hill?',
    thanks: 'I enclose a small stone. It is not a bribe. It is a very good stone, though.',
    training: [
      'It makes you as heavy as a cow. I worked it out. A small cow.',
      'I asked eleven questions. They have asked me to stop at eleven.',
    ],
    tired: 'I fell asleep on a rock. It was a good rock.',
    hurt: 'I wanted to see what is behind it. There was a step behind it.',
    praise: 'Yes! And did you see why it worked?',
    slip: 'I was looking at something. I am sorry. It was really interesting.',
    fear: 'My heart is doing 148. That is a lot. That is a very good heart, though.',
    warns: 'You know I never say stop. Stop. This one is really going to blow.',
    launch: 'I am sitting on a volcano! Finally, on top!',
    space: 'You can see which mountains are still growing. Look at them. They have no idea.',
    home: 'It smells of ground. Oh, I missed you, ground.',
    friend: (name) => `${name} carried my bag. It was heavy. ${name} did not ask why.`,
    quarrel: (name) => `${name} counts the minutes when I look at things. Out loud.`,
    loss: (name) =>
      `I put a stone on the headland for ${name}. It is my best one. It is from Iceland.`,
  },
  callum: {
    name: 'Callum Reid',
    job: 'Stunt cyclist',
    letter: [
      'I jump over buses on a bicycle. Eleven buses so far. The left leg is carbon since I was nine. It is the good one. It never gets cold.',
      'I heard that a rocket has no brakes either.',
    ],
    open: 'Do you want to see me come in again? I can do it better.',
    answers: {
      why: 'Before a jump everybody is quiet and I am so awake. I would like to be that awake for a week.',
      red: 'I am quick. You have about a second over bus six, and I once used it to wave.',
      wrong:
        'There were supposed to be ten buses. A girl shouted eleven. I like it when they shout.',
      home: 'My gran. She has seen every jump. She only does not come to the ones over water.',
    },
    riddle: 'Why not over water?',
    secret:
      'I cannot swim. There. I have jumped over a river, and I was so scared that they called it my best. I hold on to the ladder and make jokes.',
    known: 'Cannot swim',
    yes: 'Gran is going to scream. Wait, I will ring her. You have to hear this.',
    no: 'Fair enough. Can I at least jump over the hall?',
    thanks: 'Twelve buses! I dedicated the last one to you. The landing we do not mention.',
    training: [
      'They gave me a certificate. I asked for a crowd.',
      'I did it with one hand. Nobody asked me to. Nobody said well done, either.',
    ],
    tired: 'I slept in the lift. Three floors. Best sleep of the week.',
    hurt: 'The real leg this time. The good one is fine.',
    praise: 'Did you film that? Please say you filmed that.',
    slip: 'It would have looked brilliant, though.',
    fear: 'I am joking a lot, am I not? That is not a good sign.',
    warns: 'Eleven buses, all right. This is twelve. I am out, and I am never out.',
    launch: 'Gran, look! No hands!',
    space: 'I did 31 somersaults. My coffee did four.',
    home: 'I can hear Gran from here. She is over there. Behind the 4000 people.',
    friend: (name) => `${name} said it was stupid and then held the ramp.`,
    quarrel: (name) => `${name} looks at me as if I had scratched the paint.`,
    loss: (name) => `I did a jump for ${name}. Nobody there. No camera. I did not know I could.`,
  },
  zofia: {
    name: 'Zofia Wrońska',
    job: 'Submarine cook',
    letter: [
      'I cooked for 60 men under water, for months, without a window. Nobody hit anybody. This was the soup.',
      'You will find people who can fly. You will not find one who can make them sit down and eat.',
    ],
    open: 'You are too thin. When did you last eat? Sit.',
    answers: {
      why: 'I have lived 90 days in a tube. Other people see walls. I see a kitchen with a lot of storage.',
      red: 'Everybody gets something to do and something to drink. Then they stop shouting. It always works.',
      wrong: 'I sent a captain to bed at nine. He was the captain. I would do it again.',
      home: 'Nobody can read my handwriting. That is on purpose. I write every evening.',
    },
    riddle: 'What does she write every evening?',
    secret:
      'It is a novel. A love story in a rocket. All of you are in it. I have changed the names. Not very much. Chapter nine you may not read.',
    known: 'Writes a novel about all of you',
    yes: 'Good. Who is cooking until now? Nobody? I thought so.',
    no: 'Then I leave you the soup. The pot I want back.',
    thanks: 'You wrote that you eat well. You lie badly. The recipe is on the back.',
    training: [
      'They spin you after breakfast. Who had this idea? Send him to me.',
      'In the water it is like home. Only wetter.',
    ],
    tired: 'I put sugar in the soup. I have never put sugar in the soup.',
    hurt: 'Burned my hand. On the simulator, not on the stove. The shame.',
    praise: 'Good. Second helping for everybody.',
    slip: 'I told everyone what to do and forgot to do my own thing.',
    fear: 'I am peeling potatoes in my head. I am at 40.',
    warns: 'On the boat, when the cook says no, the boat stays up. I am the cook. No.',
    launch: 'Everything is tied down? The spoons too?',
    space: 'The soup is a ball. I have waited 48 years for a surprise in the kitchen.',
    home: 'Now real bread. No talking until everyone has bread.',
    friend: (name) => `${name} did the washing up. Without being told. I nearly cried.`,
    quarrel: (name) => `${name} eats standing. Like a horse.`,
    loss: (name) => `I still cook for one more. ${name} liked it too salty. I leave it too salty.`,
  },
  obinna: {
    name: 'Obinna Eze',
    job: 'Maths teacher',
    letter: [
      'My class of 31 has voted that I must apply. It was 30 to 1. I was the one.',
      'They now say that I always tell them to try difficult things. I hate it when they listen.',
    ],
    open: 'Hello! Thank you! What a door! Is it true that it is a hangar door? Tell me everything!',
    answers: {
      why: 'I like it when a hard thing suddenly becomes easy. I do it in my head on the bus. People move away a little.',
      red: 'I talk. Calmly, one sentence at a time. If 31 children can hear me, so can Mission Control.',
      wrong:
        'Parents’ evening. I explained triangles until the lights went out. They have a timer. They installed it because of me.',
      home: 'The class. They may already have a small party planned. With a banner. Never mind.',
    },
    riddle: 'What is on the banner?',
    secret:
      'I told them I had been taken. Before I had been taken! They were so happy! There are 31 children at the gate with a banner, and it is spelled wrong, and I love it.',
    known: 'Told his class too early',
    yes: 'Oh, thank goodness. I mean, what a surprise!',
    no: 'I see. May I ask you a favour? Could you tell them?',
    thanks: 'I have read your letter to the class. They gave it a B plus. They are strict.',
    training: [
      'I worked out how fast it turns. Then I was sick. The two are connected.',
      'I explained the pump to the pump man. He has asked for my number. To block it, I think.',
    ],
    tired: 'I have stopped talking. My friends are worried.',
    hurt: 'I walked into a door while explaining a door.',
    praise: 'Full marks! And we showed our working!',
    slip: 'I was still in my second sentence. There were going to be nine.',
    fear: 'Seven times eight is 56. Seven times nine is 63. I am all right. Seven times ten.',
    warns: 'I have done this sum three times. It says no. I would love to be bad at sums today.',
    launch: 'Class, this is what we call a slope!',
    space: 'I dropped a pencil. It did not. I have a whole year of lessons out of one pencil.',
    home: 'They spelled it right this time! Look! Look at the banner!',
    friend: (name) => `${name} asked me a question and then really listened. For the whole answer!`,
    quarrel: (name) => `${name} put cotton wool in one ear. I was only at the introduction.`,
    loss: (name) =>
      `The children asked if ${name} was scared. I said yes, and brave, and that these are the same thing.`,
  },
  maren: {
    name: 'Maren Holt',
    job: 'Underwater welder',
    letter: [
      'I weld pipes at the bottom of the sea. It is cold and dark and something always touches you. Pays well.',
      'I read what you pay. I am writing anyway. So you can tell I mean it.',
    ],
    open: 'Can we skip the part where I say something nice about the building?',
    answers: {
      why: 'I am good in water. Everybody tells me space is like water. If they are lying, I will find out who.',
      red: 'Hands first. You have eight seconds when a hose goes. I needed five.',
      wrong: 'I threw a spanner. Not at him. Near him. I counted to ten afterwards. Wrong order.',
      home: 'My brother. He sorts my wires for me and writes the names on them. I just like it tidy.',
    },
    riddle: 'Why does her brother name the wires?',
    secret:
      'Red and green. They are the same to me. Same brown. On the platform the wires had names on them. Your lamps do not have names on them.',
    known: 'Cannot tell red from green',
    yes: 'Fine. Good. Stop looking at me, I am not smiling.',
    no: 'You could have written that. I took a train.',
    thanks: 'Nobody writes letters. You did. So, thanks. That is the whole card.',
    training: [
      'It is a pool. It has a floor. You can see the floor. Lovely.',
      'The machine beeped at me. I beeped back.',
    ],
    tired: 'Do not talk to me before Thursday.',
    hurt: 'I hit it. It hit back. We are fine now.',
    praise: 'Five seconds. Told you.',
    slip: 'Who labels these things? Who? I want a name.',
    fear: 'I am not angry. This is just what it looks like.',
    warns: 'Listen. I like money and I like danger. I am not getting into that.',
    launch: 'Come on, then. Come on!',
    space: 'It is not like water. It is better. Nothing touches you.',
    home: 'Somebody hugged me. I let them. Do not make it a thing.',
    friend: (name) => `${name} is all right. That is all you get.`,
    quarrel: (name) => `I counted to ten because of ${name}. Then to four hundred.`,
    loss: (name) => `I welded ${name} a plate. Straightest seam I ever did. I did not want help.`,
  },
  tariq: {
    name: 'Tariq Nasser',
    job: 'Air traffic controller',
    letter: [
      'In nine years I have brought 400 000 planes down safely. I know every pilot by voice and not one by face.',
      'I am always the one who says goodbye to them. I should like to hear it once from the other side.',
    ],
    open: 'Good morning. You are number one for landing. Forgive me. For sitting.',
    answers: {
      why: 'When eleven people are frightened at the same time, I talk more slowly. That is all I do. It works.',
      red: 'I check, I confirm, I check what I have confirmed. Then I say it aloud. Then I do it.',
      wrong: 'I once stood at a buffet for so long that it closed. I like to know all the options.',
      home: 'My parents live far away. It is two days by train. A wonderful train.',
    },
    riddle: 'Two days by train?',
    secret:
      'I have never been in a plane. Not one. I am afraid of flying. I thought, if I start with a rocket, the rest will be easy.',
    known: 'Afraid of flying',
    yes: 'Say again? Please say again. Thank you. I wanted to hear it twice.',
    no: 'Understood. Have a pleasant day. Goodbye. I say that very often.',
    thanks: 'Message received and understood. I have read it back to myself twice.',
    training: [
      'They asked if I was ready. I had a few questions. It is now tomorrow.',
      'I closed my eyes and listened to the tower in my head. She was very kind.',
    ],
    tired: 'I said good night to the lift. It answered. We should all go to bed.',
    hurt: 'A small collision. In the corridor. With right of way.',
    praise: 'Confirmed. I repeat: confirmed. I am going to say it once more.',
    slip: 'I had it. I was about to say it. I was so close to saying it.',
    fear: 'Continue. Continue. I am telling myself, not you.',
    warns: 'Negative. I have said that word perhaps five times in nine years. Negative.',
    launch: 'Cleared for take-off. That is me. I am cleared. Oh dear.',
    space: 'I can see all of them. All the planes. They look so well.',
    home: 'On the ground. I would like to stay on this frequency for a while.',
    friend: (name) => `${name} waited while I read the menu. The entire menu.`,
    quarrel: (name) => `${name} does it before I have said go. I have a go. I am holding it.`,
    loss: (name) => `I say good night to ${name} on the old frequency. It is allowed. I checked.`,
  },
  odile: {
    name: 'Odile Marchand',
    job: 'Glacier researcher',
    letter: [
      'I am 61. For 35 winters I have drilled holes into ice and read what the snow wrote down. It is the longest book there is.',
      'You will get letters from young people. They have time. I have a reason.',
    ],
    open: 'You kept my letter. People throw away so much paper these days.',
    answers: {
      why: 'If you spill 800 000 years on the floor, nobody can drill them again. So I do things slowly, and once.',
      red: 'I have spent four months in a hut with three men and one stove. A lamp does not impress me.',
      wrong:
        'I walk to the ice with the students. At noon they are still walking and I am having a picnic. I say it is for the view.',
      home: 'My garden, and small yellow notes. On the kettle, on the door. I write myself notes now.',
    },
    riddle: 'What are the notes for?',
    secret:
      'The doctors gave me two or three clear years. Then I will begin to lose things. Words first. I would like to put something so large in there that it goes last.',
    known: 'Is slowly losing her memory',
    yes: 'Thank you. I shall write it down at once.',
    no: 'Do not look like that, dear. I asked, and it was a lovely day out.',
    thanks: 'Your letter lies on the kettle, where I find it every morning. It is new every time.',
    training: [
      'In the machine I weigh as much as my piano. We had a good talk, it and I.',
      'The young man showed me the button three times. I remembered it twice. That is not bad.',
    ],
    tired: 'I am having a picnic. Here, on the stairs.',
    hurt: 'The hip. It is older than your entire company, dear.',
    praise: 'Now that was worth writing down.',
    slip: 'It was on the tip of my hand. Give me the note, please.',
    fear: 'Oh, I am afraid. At my age one does it sitting down.',
    warns:
      'I have listened to ice for 35 years. This is the sound just before. Everybody off, now.',
    launch: 'So this is what they were in such a hurry for.',
    space: 'All my winters, in one small white cap. I am not going to need a note for this.',
    home: 'I still have it. All of it. Quick, somebody ask me something.',
    friend: (name) => `${name} read me my notes in a funny voice. I laughed until I had to sit.`,
    quarrel: (name) =>
      `${name} said hurry up. I wrote it down, so that I can be cross again tomorrow.`,
    loss: (name) => `I wrote ${name} on a yellow note. It is over my bed. That one stays.`,
  },
  davi: {
    name: 'Davi Monteiro',
    job: 'Goalkeeper, second division',
    letter: [
      'I have stood in goal for twelve years. You wait for 89 minutes, and then you have half a second.',
      'They tell me that being an astronaut is the same, but the ball is more expensive.',
    ],
    open: 'Hi. Sorry. Is this chair all right? I can take the other one. Sorry.',
    answers: {
      why: 'I have never got tired in the 90th minute. That is when they shoot. You can ask anybody.',
      red: 'My hands are there before I am. Then I look at what they are holding.',
      wrong:
        'Sunday, 63rd minute, low, left. I have seen it every night since. They say let it go. I did let it go. That is the problem.',
      home: 'My mum. She has every match on tape. Every one except the last one of 2019. We do not talk about it.',
    },
    riddle: 'What happened in the last match of 2019?',
    secret:
      'The last match of 2019. I let that one in. For money. My mum needed the operation. A reporter has found out, and you should hear it from me.',
    known: 'Once let a goal in for money',
    yes: 'Me? Are you sure? You can still think about it. No? Me!',
    no: 'I knew it. It was the chair. No, it is all right. Thank you for looking.',
    thanks: 'You wrote that it was not the chair. I sleep better now. We won on Sunday, 1 to 0.',
    training: [
      'I caught the wrench they dropped. And the other one. They have stopped dropping things.',
      'I made one mistake on Monday. Today is Friday. I am still at Monday.',
    ],
    tired: 'Extra time. I can do extra time. Penalties, I am not sure.',
    hurt: 'Finger. The one for the left corner.',
    praise: 'Held it! Did you see? I held it!',
    slip: 'My fault. All of it. Also the thing with the printer last week.',
    fear: 'I am bouncing a little. I always bounce. It is a lot today.',
    warns: 'I know I say sorry for everything. I am not sorry now. We should not do this.',
    launch: 'Whistle. Here we go. Here we go.',
    space: 'Mum, I am holding the whole ball.',
    home: 'Did I do all right? Was it all right? They are cheering. Is that for us?',
    friend: (name) => `${name} said good save. Just like that, in the corridor. I wrote it down.`,
    quarrel: (name) => `${name} stops to think, and I am already on the floor with the ball.`,
    loss: (name) => `I keep thinking that I should have caught it. ${name} would tell me to stop.`,
  },
};

const SKILL_NAMES: Readonly<Record<Skill, string>> = {
  pilot: 'Flying',
  hands: 'Hands',
  science: 'Science',
  nerve: 'Nerve',
};

export const astronautText = {
  skills: SKILL_NAMES,
  strengths: {
    steady: 'Steady hands',
    careful: 'Checks twice',
    quick: 'Very fast',
    tireless: 'Never tired',
    learner: 'Learns quickly',
    swimmer: 'At home in water',
    brave: 'Calm when it burns',
    peacemaker: 'Good for the crew',
    cabin: 'Fine in small spaces',
    lander: 'Can park anything',
    listener: 'Hears what is wrong',
    head: 'Works it out in the head',
    voice: 'A voice that calms',
  } satisfies Record<Strength, string>,
  flaws: {
    alone: 'Never asks for help',
    slow: 'Slow with new things',
    'own-way': 'Does not wait for orders',
    'white-lies': 'Says it is fine when it is not',
    'goes-back': 'Always goes back once more',
    noise: 'Cannot stand noise',
    stays: 'Stays too long',
    'show-off': 'Needs an audience',
    bossy: 'Gives everybody orders',
    talks: 'Talks a lot',
    temper: 'Short fuse',
    hesitates: 'Wants to know all options',
    tires: 'Tires quickly',
    'self-blame': 'Broods over every mistake',
  } satisfies Record<Flaw, string>,

  letters: {
    title: (kept: number) =>
      kept === 9 ? '4000 letters. Toni kept nine.' : `Toni has kept ${String(kept)} more letters.`,
    invited: (now: number, most: number) => `${String(now)} of ${String(most)} invited`,
    invite: 'Invite',
    back: 'Put it back',
    cancel: 'Cancel the visit',
    full: 'Five chairs, five visitors.',
    meet: 'Let them in',
    least: (n: number) => `Invite at least ${String(n)}`,
    age: (years: number) => `${String(years)} years old`,
    chair: 'Free chair',
    pick: (name: string) => `Letter from ${name}`,
  },
  interview: {
    title: (now: number, all: number) => `Visitor ${String(now)} of ${String(all)}`,
    left: (questions: number) =>
      questions === 2 ? 'You have time for two questions.' : 'One more question.',
    over: 'The coffee is empty.',
    next: 'Next, please',
    decide: 'Now decide',
    notes: 'Your notes',
    file: 'File',
    questions: {
      why: 'Why you?',
      red: 'A red lamp comes on. What do you do?',
      wrong: 'When were you last wrong?',
      home: 'Who waits for you at home?',
    } satisfies Record<Question, string>,
  },
  choice: {
    title: 'Three of them will fly',
    left: (n: number) =>
      n === 0 ? 'That is your crew.' : n === 1 ? 'One more place.' : `${String(n)} places.`,
    take: 'These three',
    pick: (name: string) => `Take ${name}`,
    drop: (name: string) => `Leave ${name} out`,
  },
  others: {
    title: 'And the others?',
    about: 'They are waiting for the post.',
    ways: {
      hand: {
        name: 'Write to each of them',
        about: 'Four evenings with a pen. People talk about it.',
      },
      launch: { name: 'Invite them to the first launch', about: 'Good seats, and lunch.' },
      print: { name: 'Send the printed card', about: '"We regret." The usual.' },
    },
    better: 'New jobs pay more',
    worse: 'New jobs pay less',
    tiring: 'the team gets tired',
    welcome: 'Your crew',
    start: 'Welcome them',
  },
  thanks: (name: string) => `${name} wrote back`,

  stations: {
    centrifuge: { name: 'Centrifuge', about: 'Spins until you weigh as much as a cow.' },
    pool: { name: 'Pool', about: 'Repairs under water, in thick gloves.' },
    simulator: { name: 'Simulator', about: 'Fly, crash, coffee, again.' },
    rest: { name: 'Rest', about: 'Sofa, sleep and bad jokes.' },
  } satisfies Record<Station, { name: string; about: string }>,
  training: {
    title: 'Training',
    close: 'Close',
    week: (n: number) => `Week ${String(n)}`,
    test: 'Test in the simulator',
    testIn: (days: number) =>
      days === 1 ? 'Next test tomorrow' : `Next test in ${String(days)} days`,
    drag: 'Put everybody where they should train.',
    tired: 'Tired',
    fresh: 'Fresh',
    hurt: (days: number) => `At home for ${String(days)} days`,
    grounded: 'Does not fly any more',
    above: 'Lives in your station',
    place: (name: string, room: string) => `${name}: ${room}`,
    passed: (n: number) => (n === 1 ? '1 test passed' : `${String(n)} tests passed`),
    flown: (n: number) => (n === 1 ? '1 flight' : `${String(n)} flights`),
    friends: (name: string) => `Friends with ${name}`,
    enemies: (name: string) => `Not talking to ${name}`,
    building: (days: number) => `The training centre is ready in ${String(days)} days.`,
  },
  centre: {
    name: 'Training centre',
    about: 'Where people learn to be heavy, weightless and calm.',
    build: 'Build it',
    price: (money: string, days: number) => `${money}, ${String(days)} days`,
  },
  secret: {
    title: (name: string) => `${name} wants to tell you something`,
    stay: 'Thank you for telling me',
    stayAbout: 'You train for it together.',
    leave: 'Then you cannot fly',
    leaveAbout: 'The others will not like it.',
  },

  exam: {
    title: 'Test in the simulator',
    begin: 'Close the hatch',
    ready: 'Nobody can get hurt in here. Only proud.',
    who: 'Who takes it?',
    left: 'Time left',
    odds: (tens: number) => `${String(tens)} in 10`,
    seconds: (s: number) => `${String(s)} s`,
    out: 'Has tried',
    cost: (s: number) => `${String(s)} seconds`,
    verdict: {
      well: 'That worked',
      half: 'It holds, but it took long',
      badly: 'That did not work',
    },
    alone: (name: string) => `Nobody waited for you. ${name} acted.`,
    names: {
      smoke: 'Smoke in the cabin',
      spin: 'An engine that will not stop',
      leak: 'A hole somewhere',
      sea: 'A rough way home',
    } satisfies Record<ExamKey, string>,
    ends: {
      passed: { title: 'Passed', about: 'The instructor is looking for something harder.' },
      close: {
        title: 'Passed, just',
        about: 'The clock said three seconds. The instructor said nothing.',
      },
      failed: { title: 'Everybody is wet', about: 'It was only the sprinkler. This time.' },
    },
    learned: 'What you have seen',
    again: 'Open the hatch',
    drilled: (what: string) => `Has practised: ${what}`,
  },
  /** What has gone wrong, in the words of the speaker in the cabin. */
  troubles: {
    launch: 'It shakes. More than in the film.',
    engine: 'An engine does not switch off.',
    spin: 'You are turning. Faster and faster.',
    smoke: 'Smoke. From behind one of the panels.',
    leak: 'It hisses. The air is getting thin.',
    dark: 'The power is gone. It is dark and very quiet.',
    weightless: 'Up is gone. So is breakfast.',
    injury: 'A deep cut. The blood floats about in balls.',
    dock: 'The other ship arrives a bit crooked.',
    outside: 'The glove is caught. Outside.',
    return: 'Too steep. The window turns orange.',
    splash: 'Down. Upside down. The hatch is wet.',
    moon: 'There is a boulder where you wanted to land.',
  } satisfies Record<Situation, string>,
  short: {
    launch: 'launch',
    engine: 'engine trouble',
    spin: 'spinning',
    smoke: 'smoke',
    leak: 'a leak',
    dark: 'no power',
    weightless: 'weightlessness',
    injury: 'an injury',
    dock: 'docking',
    outside: 'work outside',
    return: 'the way down',
    splash: 'splashdown',
    moon: 'landing',
  } satisfies Record<Situation, string>,
  /** What somebody offers to do. */
  calls: {
    launch: { book: 'Read out the numbers', bold: 'Sing', help: 'Talk to the ground' },
    engine: {
      book: 'Page 12, engine will not stop',
      hand: 'Turn the valve by hand',
      ear: 'Listen which valve is stuck',
      head: 'Work out when the tank is empty',
      bold: 'Pull the big plug',
      help: 'Ask Mission Control',
    },
    spin: {
      book: 'Page 30, thrusters one by one',
      hand: 'Steer against it',
      head: 'Count the turns and push once',
      bold: 'Full thrust the other way',
      help: 'Let the ground count along',
    },
    smoke: {
      book: 'Masks, then the list',
      hand: 'Open the panels, one by one',
      ear: 'Listen for the one that crackles',
      bold: 'Empty the extinguisher into all of it',
      help: 'Ask the ground what burned first',
    },
    leak: {
      book: 'Close the hatches, one by one',
      hand: 'Feel along the wall',
      ear: 'Follow the hiss',
      bold: 'A hand on it, and tape',
      help: 'Ask who drilled where',
    },
    dark: {
      book: 'Torch, and the long list',
      hand: 'Change the fuse in the dark',
      head: 'Work out what drew too much',
      bold: 'Everything off and on again',
    },
    weightless: {
      book: 'Bag, belt, eyes on one point',
      hand: 'Catch what flies about',
      bold: 'Somersault. Get it over with',
      help: 'Ask the doctor on the radio',
    },
    injury: {
      book: 'The first-aid list, page 1',
      hand: 'Stitch it, now',
      bold: 'Tape. A lot of tape',
      help: 'Let the doctor on the radio lead',
    },
    dock: {
      book: 'Stop, go back, begin again',
      hand: 'Bring it in by hand',
      head: 'Work out one last push',
      bold: 'Go in crooked and hope',
      help: 'Let the ground call the metres',
    },
    outside: {
      book: 'Do not pull. Go through the list',
      hand: 'Turn the wrist, slowly',
      bold: 'One good pull',
      help: 'Ask how the glove is made',
    },
    return: {
      book: 'Page 61, too steep',
      hand: 'Lift the nose by hand',
      head: 'Work out the new angle',
      bold: 'Roll over and hold on',
      help: 'Ask before the radio goes',
    },
    splash: {
      book: 'Belts, air bag, hatch, in this order',
      hand: 'Blow up the air bags by hand',
      bold: 'Open it and swim',
      help: 'Ask the boat how far it is',
    },
    moon: {
      book: 'Go up again and round once more',
      hand: 'Slide past it by hand',
      head: 'Work out how much is left',
      bold: 'Land beside it',
      help: 'Ask what the photos show',
    },
  } satisfies Record<Situation, Partial<Record<Call, string>>>,

  lost: {
    /** On the stone on the headland. Name, and the years. */
    title: (name: string) => name,
    stone: 'There is a stone on the headland now. Somebody brings flowers every morning.',
    close: 'Find out why',
    why: 'We know why now',
    /** What it was, and what would have helped. By the key of the cause. */
    causes: {
      alone: [
        'The rocket broke, and nothing could pull the capsule away.',
        'Build an escape rocket.',
      ],
      late: [
        'The escape rocket lit a second too late.',
        'Try it on the pad before anybody sits in it.',
      ],
      hole: [
        'A block of the heat shield was missing.',
        'Build a thicker shield, and send Norman first.',
      ],
      burnt: ['The heat shield was too thin.', 'Build a thicker one, and send Norman first.'],
      fell: ['The only parachute stayed tied up.', 'Pack a second one.'],
      air: ['Something took longer, and the air ran out.', 'Take more days of air along.'],
      spacewalk: [
        'Outside, something went wrong that nobody could mend.',
        'Send whoever is rested, and has practised in the pool.',
      ],
      moon: [
        'The lander did not come up again.',
        'Practise the landing, and turn back while there is time.',
      ],
    } as Readonly<Record<string, readonly [string, string]>>,
    other: [
      'It came down harder than anybody can stand.',
      'Practise the way home once more.',
    ] as const,
    helps: 'What helps',
    until: (day: string) => `Nobody flies before ${day}. Rockets without people may.`,
    leave: 'Back to the land',
  },
  hurt: (name: string) => `${name} is hurt and comes home. It will take a while.`,

  mortal: {
    name: 'Astronauts can die',
    about: 'Never without a warning. Off: they are hurt and stop flying.',
  },
  refusals: {
    'astronaut-no-choice': 'There are no letters on the table.',
    'astronaut-chairs-full': 'Five chairs, five visitors.',
    'astronaut-nobody-invited': 'Invite three at least.',
    'astronaut-asked-enough': 'The coffee is empty.',
    'astronaut-three': 'Choose three.',
    'astronaut-no-centre': 'There is no training centre yet.',
    'astronaut-away': 'Not here at the moment.',
    'astronaut-no-test': 'The simulator is still being mopped.',
    'astronaut-too-few': 'Somebody has to sit in it.',
    'astronaut-no-secret': 'Nobody has anything to tell you.',
    'astronaut-silence': 'Nobody flies for a while. It is too quiet here.',
    'astronaut-cause-open': 'Nobody flies until we know why.',
    'nothing-to-answer': 'There is nothing to decide now.',
  } as Readonly<Record<string, string>>,
  notices: {
    'astronaut-tired': 'needs a week off.',
    'astronaut-hurt': 'got hurt in training.',
    'astronaut-back': 'is back.',
    'astronaut-secret': 'wants to tell you something.',
    'astronaut-friends': 'have become friends.',
    'astronaut-quarrel': 'do not talk any more.',
    'astronaut-letter': 'wrote back.',
    'astronaut-centre': 'The training centre is ready.',
  } as Readonly<Record<string, string>>,
} as const;

/** The first name, which is what everybody uses. */
export const firstName = (person: string): string =>
  astronauts[person]?.name.split(' ')[0] ?? person;
export const nameOfAstronaut = (person: string): string => astronauts[person]?.name ?? person;

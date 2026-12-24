/** Everything that is said about trouble in flight, and what is heard after an answer. */

/** The name of an answer, its price, and what is heard when it works and when it does not. */
type Answer = readonly [name: string, price: string, good: string, bad: string];
export interface TroubleText {
  readonly says: string;
  /** What the readings show this time. It is the clue that makes one answer better. */
  readonly signs: readonly [string, string];
  readonly choices: Readonly<Record<string, Answer>>;
  /** What is heard if nobody has decided. */
  readonly idle: readonly [good: string, bad: string];
}

export const troubles: Readonly<Record<string, TroubleText>> = {
  'engine-pressure': {
    says: 'Engine five is losing pressure!',
    signs: ['It drops fast, and it is getting hot.', 'It drops slowly, and it stays cool.'],
    choices: {
      shut: [
        'Shut engine five down',
        'The other eight have to do it. If they cannot, we lose it all.',
        'Eight engines are enough. It climbs.',
        'Too late.',
      ],
      push: [
        'Push on',
        'Costs nothing. If it goes wrong, it blows up.',
        'It coughs, but it holds.',
        'It does not hold.',
      ],
      throttle: [
        'Throttle all of them back',
        'Nearly safe, but a rough ride. The satellite will be damaged.',
        'It climbs slowly and shakes like an old bus.',
        'Too late.',
      ],
    },
    idle: [
      'It coughs, but it holds. No thanks to us.',
      'Nobody said anything. Now it is too late.',
    ],
  },
  balloons: {
    says: 'Balloons! A whole wedding of balloons, right above us!',
    signs: ['They drift slowly to the left.', 'They are spreading out in all directions.'],
    choices: {
      climb: [
        'Steer around them',
        'A sharp turn, low and slow. It may not like that.',
        'Past them. Somebody is waving from a boat.',
        'The turn was too sharp.',
      ],
      hold: [
        'Straight through',
        'They are only balloons. With strings.',
        'Pop, pop, pop. That was all.',
        'One of the strings has caught a fin.',
      ],
      slow: [
        'Ease off and let them pass',
        'Nearly safe. We hang in the heat, and the satellite cooks a little.',
        'Gone. It smells of burnt rubber, and so does the satellite.',
        'It hung there for too long.',
      ],
    },
    idle: ['We flew through. Nobody had said we should.', 'We were all watching the balloons.'],
  },
  'late-autopilot': {
    says: 'It should be turning by now. It is not turning!',
    signs: [
      'The controls answer. The autopilot does not.',
      'The autopilot is only slow to wake up.',
    ],
    choices: {
      hand: [
        'Steer it by hand',
        'I have done this once. In a simulator. I crashed.',
        'It turns! I would like to sit down now.',
        'That was the wrong stick.',
      ],
      reset: [
        'Restart the autopilot',
        'Two seconds without anybody at the wheel.',
        'It is awake, and pretends that nothing happened.',
        'Two seconds were too long.',
      ],
      follow: [
        'Let it go straight up',
        'Nearly safe, but the orbit will be a bad one.',
        'It got there. The scenic way.',
        'Straight up, and then straight down.',
      ],
    },
    idle: [
      'It has turned by itself. We should send flowers.',
      'It never turned, and nobody turned it.',
    ],
  },
  shaking: {
    says: 'The whole rocket is shaking. More than it should!',
    signs: ['It gets worse every second.', 'It is as bad as it gets, and we are nearly through.'],
    choices: {
      soften: [
        'Ease off for a moment',
        'Eats into the spare fuel. If a strut goes first, it breaks up.',
        'Smooth again. That was close.',
        'A strut has gone.',
      ],
      push: [
        'Push through',
        'It is over sooner, one way or the other.',
        'Through! It is calm on the other side.',
        'A strut has gone.',
      ],
      crawl: [
        'Creep through it',
        'Nearly safe for the rocket. The satellite gets shaken to bits, a few of them.',
        'The rocket is fine. Something in the satellite is not.',
        'A strut has gone.',
      ],
    },
    idle: ['It has stopped by itself. That was not our doing.', 'It did not stop by itself.'],
  },
  flapping: {
    says: 'A cover plate has come loose. It is flapping like a flag!',
    signs: ['It hangs on two bolts, right beside a fin.', 'It hangs on one last bolt.'],
    choices: {
      roll: [
        'Roll it out of the wind',
        'The other side then takes the wind. All of it.',
        'It lies flat. As if nothing had happened.',
        'It wrapped itself around the fin.',
      ],
      blow: [
        'Speed up and tear it off',
        'It has to fly away from us. Not into us.',
        'Gone! It fell into the sea like a playing card.',
        'It flew off, and took the fin along.',
      ],
      crawl: [
        'Slow down until the air is thin',
        'Nearly safe. The satellite rattles along for a while.',
        'It still hangs there, waving. Something in the satellite is loose.',
        'It hit the fin after all.',
      ],
    },
    idle: [
      'It has fallen off by itself, on the good side.',
      'It flapped, and flapped, and then it hit us.',
    ],
  },
  lightning: {
    says: 'Lightning! It went straight through us!',
    signs: ['Half of the lamps are red.', 'The lamps flicker, but they are green.'],
    choices: {
      spare: [
        'Switch to the spare computer',
        'It is older than me. It has never flown.',
        'The old one takes over. It even beeps politely.',
        'The spare one was plugged into the same socket.',
      ],
      trust: [
        'Trust the one that flies',
        'It says it is fine. It also says it is Tuesday.',
        'It shook its head, and flew on.',
        'It was not fine.',
      ],
      blind: [
        'Lock everything and fly straight',
        'Nearly safe, but it will not be the orbit that we wanted.',
        'Up, blind and proud. The orbit is a potato.',
        'Straight was the wrong direction.',
      ],
    },
    idle: [
      'It sorted itself out. We were still blinking.',
      'It waited for us. We were still blinking.',
    ],
  },
  'stuck-shell': {
    says: 'One half of the shell does not let go!',
    signs: ['One bolt did not get the signal.', 'One bolt fired, but only half of it.'],
    choices: {
      fire: [
        'Fire the bolts again',
        'If only one of them works, the shell hits the satellite.',
        'Gone. Goodbye, shell.',
        'It let go on one side only. That was our satellite.',
      ],
      swing: [
        'Swing it off',
        'Turns the whole stage. If it is too hard, the shell comes back at us.',
        'It slides off like snow from a roof.',
        'It came back at us.',
      ],
      push: [
        'Push the satellite out',
        'Nearly safe. It will scrape along the shell.',
        'It is out, with a scratch from top to toe.',
        'It got stuck halfway.',
      ],
    },
    idle: [
      'It has changed its mind and lets go.',
      'It scraped along the whole satellite. We watched.',
    ],
  },
  'rough-engine': {
    says: 'The upper engine is running rough. I do not like that sound.',
    signs: ['There is dirt in the fuel line.', 'It is only cold. It gets smoother.'],
    choices: {
      restart: [
        'Stop it and start again',
        'Clears the fuel line. A hard start can burst it.',
        'It purrs.',
        'A hard start. It burst.',
      ],
      push: [
        'Let it run',
        'Three more minutes like this. If it gives up, it bursts.',
        'It grumbles all the way, but it gets there.',
        'It gave up.',
      ],
      gentle: [
        'Run it gently',
        'Nearly safe. But the satellite sits next to the heat for longer.',
        'It holds. The satellite got warmer than it likes.',
        'It gave up.',
      ],
    },
    idle: ['It has calmed down. I have not.', 'It grumbled, we said nothing, it burst.'],
  },
  thirst: {
    says: 'It drinks too much fuel. We will run dry!',
    signs: ['The pump is losing speed as well.', 'The pump is fine. Only the mixture is wrong.'],
    choices: {
      lean: [
        'Give it less fuel',
        'Burns hotter. If it burns too hot, it bursts.',
        'Thin and hot, and it is enough!',
        'Too hot.',
      ],
      swap: [
        'Switch to the second pump',
        'One second without pressure. That is a long one.',
        'It hiccupped, and drinks like a gentleman.',
        'It coughed once, and that was all.',
      ],
      low: [
        'Stop early, lower down',
        'Nearly safe. A low orbit brings less data and less money.',
        'A bit low, but it is up there.',
        'Too low. It is coming back.',
      ],
    },
    idle: ['The last drop was just enough. We did not help.', 'It ran dry while we did the sums.'],
  },
  frost: {
    says: 'There is ice on the fuel valve. It moves like an old man.',
    signs: ['The ice is thin. You can see the metal.', 'The ice is as thick as my thumb.'],
    choices: {
      heat: [
        'Turn the heater up',
        'Ice, fuel and heat, all in one small place.',
        'It drips, and it moves.',
        'It got hot in the wrong place.',
      ],
      hammer: [
        'Open and shut it, hard',
        'Shakes the ice off, or breaks the valve.',
        'Crack! That was only the ice.',
        'Crack. That was the valve.',
      ],
      coast: [
        'Stop, and drift on from here',
        'Nearly safe, but not where the client wanted it.',
        'It drifts into an orbit. Just not into ours.',
        'It drifted the wrong way.',
      ],
    },
    idle: ['The Sun has melted it. The Sun does its job.', 'It froze shut. So did we.'],
  },

  gauge: {
    says: 'Engine seven reads 4000 degrees. Or its gauge is drunk.',
    signs: ['Its neighbours are cool.', 'Its neighbours are getting warmer too.'],
    choices: {
      trust: [
        'Do not trust the gauge',
        'If it is right after all, the heat gets to the satellite.',
        'It was the gauge. Eight others agree.',
        'It was not the gauge. The satellite has a sunburn.',
      ],
      shut: [
        'Shut engine seven down',
        'A hard jolt for the satellite, and maybe for nothing.',
        'Down it goes, softly.',
        'That jolt has hurt the satellite.',
      ],
    },
    idle: ['Back to normal. We only stared at it.', 'It was hot. We watched it getting hotter.'],
  },
  gust: {
    says: 'A side wind is hitting us. It pulls at the panels!',
    signs: ['It blows steadily from one side.', 'It comes in short, hard punches.'],
    choices: {
      lean: [
        'Lean into the wind',
        'If it stops all at once, we fall over the other way.',
        'We lean on it like on a wall. It holds.',
        'It stopped all at once. Something bent.',
      ],
      straight: [
        'Keep it straight',
        'Every gust then goes right through the frame.',
        'It pushed, and we did not.',
        'It pushed, and a panel gave in.',
      ],
    },
    idle: ['The wind got bored.', 'The wind decided for us. A panel is bent.'],
  },
  knock: {
    says: 'Something in there goes knock. Knock. Knock.',
    signs: ['Always the same, like a clock.', 'It gets louder.'],
    choices: {
      ignore: [
        'Ignore it',
        'It may only be a cable. Or it may be the thing with the cable.',
        'It has stopped knocking. Nobody opened the door.',
        'It was the thing with the cable.',
      ],
      ease: [
        'Ask for a softer ride',
        'The rocket people charge for that. Of course they do.',
        'Soft as a pram. No more knocking.',
        'Softer, but it had already come off.',
      ],
    },
    idle: ['It has stopped. We were holding our breath.', 'It knocked until something fell off.'],
  },
  blackout: {
    says: 'We have lost the picture. Nothing. Not a number.',
    signs: ['It went away slowly, in the hot gas.', 'It went off with a click.'],
    choices: {
      wait: [
        'Sit tight',
        'It may only be the hot gas behind the rocket. Or not.',
        'There it is again. It was only the hot gas.',
        'It never came back. The spare one had to be woken much too late.',
      ],
      switch: [
        'Switch to the spare antenna',
        'Takes power from the satellite in the middle of the climb.',
        'The spare one works. I love the spare one.',
        'We are back, but the satellite did not like the jolt.',
      ],
    },
    idle: [
      'There it is again. We had not touched anything.',
      'Silence met silence. The radio is damaged.',
    ],
  },
  passenger: {
    says: 'There is a feather on the instruments. Whose feather is that?',
    signs: ['It lies loose on top.', 'It is stuck in the grease.'],
    choices: {
      wash: [
        'Blow it off with cold gas',
        'If it sticks, it melts into the glue. For ever.',
        'Off it goes. It is in orbit now, too.',
        'It has moved. Into the wrong gap.',
      ],
      leave: [
        'Leave it there',
        'It is a feather. What could a feather do?',
        'It did nothing. It is a feather.',
        'It covered exactly the hole that matters.',
      ],
    },
    idle: ['It flew off. Birds.', 'It has crept into the electronics. Slowly. We saw it.'],
  },
  slosh: {
    says: 'We swing from side to side, like soup in a bowl.',
    signs: ['Each swing is smaller than the last.', 'Each swing is bigger than the last.'],
    choices: {
      let: [
        'Let it swing',
        'Mostly it dies down by itself. Mostly.',
        'It has died down. Good nerves.',
        'It did not die down. Something came off its hook.',
      ],
      steer: [
        'Steer against it',
        'If the rhythm is wrong, it rattles the satellite.',
        'Caught it. Nicely done.',
        'Wrong rhythm. That rattled the satellite.',
      ],
    },
    idle: ['It has died down by itself.', 'It swung until something broke. We swung along.'],
  },
  'golf-cart': {
    says: 'The battery is dipping. It has never dipped before.',
    signs: ['It dips deeper each time.', 'It dips whenever the heater runs, and comes back.'],
    choices: {
      sleep: [
        'Send everything to sleep',
        'Saves the battery. Not everybody wakes up again.',
        'All asleep, and all awake again. Good children.',
        'One of them did not wake up.',
      ],
      ride: [
        'Leave it on',
        'It has to last until the panels see the Sun.',
        'It lasted! I shall write to the maker.',
        'It lasted almost. Almost is not much.',
      ],
    },
    idle: [
      'It has recovered. All by itself, poor thing.',
      'It dipped, and dipped, and half of it is gone.',
    ],
  },
  'late-call': {
    says: 'It should have called by now.',
    signs: ['We hear a faint hum where it should be.', 'We hear nothing. Not even a hum.'],
    choices: {
      wait: [
        'Give it a moment',
        'It may only be looking for us. The battery is running, though.',
        'There it is! It was only looking the wrong way.',
        'It called at last, half asleep and half empty.',
      ],
      restart: [
        'Restart it',
        'Wakes up whatever sleeps. It can also forget half of what it knows.',
        'It is awake, and a little grumpy.',
        'It is awake, but it has forgotten a few things.',
      ],
    },
    idle: [
      'There it is! It did not need us.',
      'It called. Nobody picked up. It is offended, and half empty.',
    ],
  },
  'wrong-number': {
    says: 'Somebody answers. He is called Kevin and he sells windows.',
    signs: ['Behind him I can hear our beep.', 'Behind him I can only hear windows.'],
    choices: {
      talk: [
        'Keep Kevin on the line',
        'Maybe he gets out of the way. Maybe he gets a customer.',
        'Kevin moved over. He wishes us luck. We have a new window.',
        'Kevin talked until the battery was low.',
      ],
      channel: [
        'Change the channel',
        'The satellite has to change with us, at the same second.',
        'There it is, loud and clear, and no Kevin.',
        'It changed to another one. We hear it only now and then.',
      ],
    },
    idle: ['Kevin hung up.', 'Kevin has sold us four windows. The radio ran hot.'],
  },
  'black-photo': {
    says: 'The first photo is black. All of it.',
    signs: [
      'The clock says that it is night down there.',
      'The clock says that it is noon down there.',
    ],
    choices: {
      dawn: [
        'Wait for the morning',
        'If it is the cap and not the night, the Sun bakes it on.',
        'Good morning! It was only dark.',
        'It was the cap. Now it is a baked cap.',
      ],
      cap: [
        'Fire the lens cap again',
        'A small bang, right in front of the glass.',
        'The cap waves goodbye. I can see an island!',
        'The cap is off, and there is a scratch in every picture.',
      ],
    },
    idle: [
      'It got light. It does that every day.',
      'We looked at a black picture until the cap had melted.',
    ],
  },
  'two-lamps': {
    says: 'One lamp says that the wing is open. The other says it is not.',
    signs: ['The power says it is open.', 'The power says it is not quite open.'],
    choices: {
      believe: [
        'Believe the good lamp',
        'If it lies, the wing swings about until it bends.',
        'It is open. The other lamp needed a slap.',
        'It was not locked. Now it is bent.',
      ],
      nudge: [
        'Give it a little nudge',
        'If it was open already, that is a nudge too many.',
        'Click! Two green lamps.',
        'That was one nudge too many.',
      ],
    },
    idle: [
      'Both lamps are green now. They have talked.',
      'The wing has made up its own mind. It is bent.',
    ],
  },
  echo: {
    says: 'We hear everything twice. We hear everything twice.',
    signs: ['The second voice is weaker.', 'The second voice is as loud as the first.'],
    choices: {
      half: [
        'Switch one receiver path off',
        'It has to be the right one.',
        'Only one voice left. The nicer one.',
        'That was the good one.',
      ],
      both: [
        'Restart both together',
        'If one of them wakes up first, they will never agree again.',
        'In step! They sing together now.',
        'They argue. We hear every second word.',
      ],
    },
    idle: ['They have sorted it out. They have sorted it out.', 'Now we hear nothing twice.'],
  },

  'no-answer': {
    says: 'It does not answer. I call and call.',
    signs: ['It twitches when I call.', 'It does not even twitch.'],
    choices: {
      restart: [
        'The risky restart',
        'Everything off, everything on. It may never come back on.',
        'It is back! It is really back!',
        'It went off. It did not come on.',
      ],
      orbit: [
        'Try again next time round',
        'Its battery has to last. At best, half of it will work.',
        'A whisper. Half of it is alive.',
        'It comes round. It says nothing.',
      ],
    },
    idle: ['It has called! Do not ask me why.', 'It waited for one word from us.'],
  },
  'cold-lamp': {
    says: 'Its lamp goes on and off. On and off. Off.',
    signs: ['It goes on whenever it turns.', 'It goes on whenever it feels like it.'],
    choices: {
      roll: [
        'Roll it over, fast',
        'The loose end may fall back into place. Or fall out.',
        'The lamp is on, and it stays on!',
        'It fell out.',
      ],
      sip: [
        'Use only a sip of power',
        'Half of it will never be switched on again.',
        'It lives on sips. It can still do half the work.',
        'Not even a sip.',
      ],
    },
    idle: ['It is on. It is on!', 'Off.'],
  },
  parrot: {
    says: 'It answers. It says exactly what I say.',
    signs: ['With a little delay, as if it was thinking.', 'At once, like a wall.'],
    choices: {
      wipe: [
        'Wipe its memory',
        'It then knows nothing. Not even how to listen.',
        'It says hello! And it means it.',
        'It has forgotten how to listen.',
      ],
      simple: [
        'Teach it three simple words',
        'Yes, no and beep. The rest is lost.',
        'Yes. No. Beep. That will do for half the job.',
        'It said no. For ever.',
      ],
    },
    idle: ['It stopped by itself and asked for work.', 'We said nothing. It said nothing.'],
  },
  'hot-radio': {
    says: 'The radio is getting hot. Very hot.',
    signs: ['Only on the side in the Sun.', 'On every side.'],
    choices: {
      shade: [
        'Turn it into its own shadow',
        'It cannot talk to us while it turns. If it is too slow, the radio melts.',
        'It is cooling down. Somebody buy this satellite a hat.',
        'It has gone quiet in the middle of a word.',
      ],
      whisper: [
        'Let it whisper',
        'Less power, less heat. We only get a part of the data.',
        'It whispers. That will have to do.',
        'It has gone quiet in the middle of a word.',
      ],
    },
    idle: [
      'It has cooled down by itself. Phew.',
      'It told us how hot it was, right up to the end.',
    ],
  },
  slower: {
    says: 'It talks slower. And slower. And... slower.',
    signs: ['Only the long words.', 'Every single word.'],
    choices: {
      short: [
        'Only short words from now on',
        'It keeps cool, but we get half of the data.',
        'Yes. Good. Cold. Works.',
        'It could not finish its last one.',
      ],
      off: [
        'Radio off for an hour',
        'It cools down completely. It may also stay off.',
        'It is back, and it talks like an auctioneer!',
        'The hour is over. It is still quiet.',
      ],
    },
    idle: ['It has found its breath again.', 'We let it finish. It never did.'],
  },
  'cold-engine': {
    says: 'Its own engine does not start!',
    signs: ['It is cold, but the valve clicks.', 'It is cold, and nothing clicks.'],
    choices: {
      warm: [
        'Warm it up and try again',
        'Uses the last of the battery. If it fails, it stays dark.',
        'It burns! Up it goes!',
        'The battery is empty. The engine is not even warm.',
      ],
      drift: [
        'Work from where it is',
        'The wrong orbit. The client pays for half, if it works there at all.',
        'Too low, but it works.',
        'Too low. It hears nothing down there, and we do not hear it.',
      ],
    },
    idle: ['It has started by itself!', 'It drifts, and nobody has told it where.'],
  },
  'little-cloud': {
    says: 'It is wearing a little cloud. That is our fuel!',
    signs: ['The cloud is small. Most of it is still in the tank.', 'It is a big cloud.'],
    choices: {
      now: [
        'Burn it now, before it is gone',
        'A cloud of fuel, and we light a match.',
        'It burns the right way! Up it goes!',
        'It burned. Just not where it should.',
      ],
      close: [
        'Close every valve',
        'What is left has to do. Half of the job, at best.',
        'It has stopped. We have a thimble left.',
        'It pushed itself into a spin.',
      ],
    },
    idle: [
      'The hole has frozen shut. That happens. Never.',
      'It was a lovely cloud. It was all we had.',
    ],
  },
  creak: {
    says: 'The frame creaks. In space. Where nobody can hear it.',
    signs: ['It creaks in the cold, and stops in the Sun.', 'It creaks everywhere.'],
    choices: {
      still: [
        'Do not move it any more',
        'It can only do its work in one direction. That is half of it.',
        'It holds still, and it holds together.',
        'It did not hold together.',
      ],
      turn: [
        'Turn it slowly, like a roast',
        'Warm on all sides, if the crack can stand the turning.',
        'Evenly done on all sides. Silence!',
        'The crack did not like the turning.',
      ],
    },
    idle: [
      'It has stopped creaking. Please do not breathe.',
      'It creaked. We listened. It snapped.',
    ],
  },
  clink: {
    says: 'The cargo goes clink. It did not go clink on the ground.',
    signs: ['One clink. One piece, I think.', 'Many clinks. Many pieces.'],
    choices: {
      gentle: [
        'Catch it with one soft turn',
        'The turn has to be exactly right. It is made of what it is made of.',
        'It lies soft again. Not another sound.',
        'Clink. Clink clink. Clink.',
      ],
      tell: [
        'Call the client right now',
        'An honest call. At best you get half of the pay.',
        'The client laughed! Then the client cried. Then half was paid.',
        'The client wanted to hear it. That was a mistake.',
      ],
    },
    idle: [
      'No more clinking. I do not want to know.',
      'It clinked itself to sand while we looked at each other.',
    ],
  },
  'client-calls': {
    says: 'The client is on the phone and asks how it looks. It looks bad.',
    signs: ['Bad, but from the left it is fine.', 'Bad from every side.'],
    choices: {
      fix: [
        'Say “wonderful” and fix it',
        'Overtime for everybody. If it fails, everything comes out.',
        'It is wonderful now. Nobody lied for long.',
        'It was not wonderful, and now everybody knows.',
      ],
      art: [
        'Say that it is meant to be so',
        'Half the pay, if the client believes it.',
        'The client says it is braver like this.',
        'The client knows what it is meant to be.',
      ],
    },
    idle: [
      'The client hung up happy. We had not said a word.',
      'Nobody picked up the phone. The client saw it on the news.',
    ],
  },
  shiver: {
    says: 'It is getting too cold for the cargo. Much too cold.',
    signs: ['The Sun comes up in four minutes.', 'The Sun comes up in half an hour.'],
    choices: {
      sun: [
        'Turn the cargo to the Sun',
        'From ice to frying pan. It has to stand that.',
        'Thawed, and still itself!',
        'It did not stand that.',
      ],
      blanket: [
        'All the power to the cargo',
        'The rest of the satellite sleeps. We only do half of the job.',
        'The cargo is warm. The rest is asleep.',
        'The power went out first.',
      ],
    },
    idle: ['It has got through the night. It is tougher than us.', 'Frozen. We had our coats on.'],
  },

  'stuck-wing': {
    says: 'One wing is stuck. It only gets half its power.',
    signs: ['The hinge is full of frost.', 'The hinge is clean. It is jammed.'],
    choices: {
      sun: [
        'Warm the hinge in the Sun',
        'Harmless, but it takes a team and a night.',
        'It moves! It is open!',
        'Warm, but stuck. It will have to live with one wing.',
      ],
      spin: [
        'Spin it loose',
        'The brave one. If it spins too hard, it never stops.',
        'Off it swings! Both wings are out!',
        'The wing is out. But now nothing stops the spin.',
      ],
      leave: [
        'Fly with one wing',
        'Certain, and only half as good.',
        'One wing it is.',
        'One wing it is.',
      ],
    },
    idle: [
      'It stays stuck. Nobody has even tried.',
      'It opened by itself, too fast, and tore off.',
    ],
  },
  'half-open': {
    says: 'The wing has stopped halfway. It looks as if it is waving.',
    signs: ['The motor is still humming.', 'The motor has given up.'],
    choices: {
      again: [
        'Try the motor again and again',
        'Harmless and slow. Somebody has to press the button all night.',
        'At the four hundredth try! It is open!',
        'Four hundred tries. It is still waving.',
      ],
      thump: [
        'Swing it open with a jolt',
        'The brave one. The jolt goes through the whole satellite.',
        'One jolt, and it stands like a flag.',
        'The jolt went through the whole satellite.',
      ],
      leave: ['Wave back', 'Certain, and only half as good.', 'We waved.', 'We waved.'],
    },
    idle: ['It is still waving. Nobody waved back.', 'It waved itself off.'],
  },
  'dim-cells': {
    says: 'Half of the solar cells see nothing. Broad daylight!',
    signs: ['One whole row is out.', 'Single cells are out, all over the place.'],
    choices: {
      bypass: [
        'Go around the dead cells',
        'The brave one. With one wrong wire everything is dead.',
        'Around them, and the lamps are bright!',
        'That was the wrong wire.',
      ],
      bake: [
        'Bake them in full Sun',
        'Harmless, but it costs a night of overtime.',
        'They have woken up. One after the other!',
        'Warm and blind. We have half the power.',
      ],
      less: [
        'Do half of the work',
        'Certain. Half the power, half the pay.',
        'Half of it runs. It hums.',
        'Half of it runs. It hums.',
      ],
    },
    idle: ['It works half days now.', 'It tried to do everything, and then nothing.'],
  },
  'thin-soup': {
    says: 'The battery fills up like a bath under a dripping tap.',
    signs: [
      'It fills faster when it faces the Sun head on.',
      'It drips the same, however it turns.',
    ],
    choices: {
      chase: [
        'Follow the Sun all day',
        'The brave one. A satellite that turns all day can lose its way.',
        'Like a sunflower! It is full!',
        'Like a sunflower in a storm.',
      ],
      nap: [
        'Send it to sleep every noon',
        'Harmless. Somebody has to write a timetable.',
        'With a nap it can do everything. Like me.',
        'It naps, and it is still tired. Half of the work.',
      ],
    },
    idle: ['It drips on. It is enough for half.', 'It ran dry. Nobody had turned off anything.'],
  },
  spinning: {
    says: 'It is turning. It does not know which way is up.',
    signs: ['It turns slowly and evenly.', 'It turns in all directions at once.'],
    choices: {
      magnets: [
        'Brake with the magnets',
        'Harmless and slow. Somebody has to watch it for a week.',
        'Slower. Slower. It stands still!',
        'Slower, but it still turns. We hear it half the time.',
      ],
      kick: [
        'One kick the other way',
        'The brave one. With the wrong kick it spins twice as fast.',
        'It stands still. What a kick!',
        'Wrong way. It spins twice as fast.',
      ],
    },
    idle: [
      'It keeps turning. We hear it half the time.',
      'It turned, and turned, and nobody said stop.',
    ],
  },
  'wrong-star': {
    says: 'It steers by the brightest star. That is a lighthouse in Portugal.',
    signs: ['It knows two other stars by name.', 'It has never heard of any other star.'],
    choices: {
      show: [
        'Turn it round to the real one',
        'The brave one. On the way there it sees nothing at all.',
        'That one! Yes! It has got it!',
        'It got lost on the way.',
      ],
      sun: [
        'Teach it to use the Sun',
        'Harmless. Somebody has to write it all down, though.',
        'You cannot miss the Sun. It did not.',
        'By night it has no idea. That is half the time.',
      ],
      leave: [
        'Let it follow the lighthouse',
        'Certain, and it looks the right way half of the time.',
        'It loves that lighthouse. Fine.',
        'It loves that lighthouse. Fine.',
      ],
    },
    idle: ['It follows the lighthouse. Half the time that is right.', 'Now it follows a ferry.'],
  },
  blurry: {
    says: 'The first photo is a grey smear.',
    signs: ['The smear looks wet.', 'The smear has edges.'],
    choices: {
      bake: [
        'Bake the lens in the Sun',
        'Harmless, but it costs a week. Drives out fog, if it is fog.',
        'Clear as glass. I can see the harbour!',
        'It is a warm smear now.',
      ],
      refocus: [
        'Turn the focus by feel',
        'The brave one. Turn it too far, and it jams, and drags the power down.',
        'Sharp! Do not touch anything!',
        'It is stuck, and it is eating the battery.',
      ],
      art: [
        'Sell it as art',
        'Certain. The client pays half.',
        'Somebody has already asked for a print.',
        'Somebody has already asked for a print.',
      ],
    },
    idle: [
      'It stays a smear. Nobody touched it.',
      'It searched for the focus until the battery was flat.',
    ],
  },
  'own-foot': {
    says: 'A perfect picture! Of its own foot.',
    signs: ['The camera hangs down a little.', 'The camera hangs down a lot.'],
    choices: {
      tap: [
        'Knock the camera back up',
        'The brave one. Next to the camera sits the battery cable.',
        'Tap! Hello, Earth!',
        'That was the battery cable.',
      ],
      tilt: [
        'Tilt the whole satellite',
        'Harmless. Everything has to be worked out again, and that costs.',
        'It flies like a drunk duck, and sees everything.',
        'Now the camera sees the Earth, and the panels see the ground.',
      ],
      crop: [
        'Cut the foot out',
        'Certain. There is half an Earth above it.',
        'Half an Earth, and no foot.',
        'Half an Earth, and no foot.',
      ],
    },
    idle: [
      'We have four hundred pictures of a foot, and some Earth.',
      'The camera kept falling, and took a cable along.',
    ],
  },
  cold: {
    says: 'The battery is freezing. Each night it gets weaker.',
    signs: [
      'The Sun reaches it, if it turns round.',
      'The Sun does not reach it. Its door is in the way.',
    ],
    choices: {
      sun: [
        'Turn its back to the Sun',
        'Harmless, but it needs a new timetable for everything.',
        'It is thawing. So am I.',
        'Too late. It will sleep through the nights.',
      ],
      heater: [
        'Heat it with its own power',
        'The brave one. It uses what it wants to save.',
        'It works. It is cosy in there.',
        'The heat ate all there was.',
      ],
      nights: [
        'Let it sleep at night',
        'Certain. It works by day, and that is half of the time.',
        'Good night, little one.',
        'Good night, little one.',
      ],
    },
    idle: [
      'It sleeps through the nights now. It asked nobody.',
      'It fell asleep, and it was cold, and that was that.',
    ],
  },
  'long-night': {
    says: 'It is dark, and its battery says goodnight. The night has just begun.',
    signs: ['It wakes up if you use it hard.', 'It gets tired if you use it at all.'],
    choices: {
      drain: [
        'Run it empty, then fill it up',
        'The brave one. Sometimes that wakes a battery up. Sometimes it does not.',
        'Empty, full, and like new!',
        'Empty. And empty it stays.',
      ],
      nap: [
        'Switch off all but the clock',
        'Harmless, but every morning somebody has to wake it up.',
        'It made it through the night, and the next one too.',
        'It makes it through the night. It needs the day to recover.',
      ],
    },
    idle: ['It got through. Half of it did.', 'Goodnight, it said.'],
  },
  rattle: {
    says: 'Something in there is loose. It hears itself rattle.',
    signs: ['It rattles right beside its own hole.', 'It rattles all over the place.'],
    choices: {
      shake: [
        'Give it a good shake',
        'The brave one. It falls back into place, or something else falls out.',
        'Click. It is back in place!',
        'Click. That was something else.',
      ],
      leave: [
        'Leave it alone',
        'Certain, and only half as good.',
        'It rattles, but it works.',
        'It rattles, but it works.',
      ],
    },
    idle: ['It rattles on. Half of it works.', 'It rattled its way into the electronics.'],
  },
  'free-screw': {
    says: 'There is a screw floating inside. I can see it. It can see us.',
    signs: ['It floats slowly, right past the magnet.', 'It bounces off everything.'],
    choices: {
      catch: [
        'Catch it with the magnet',
        'The brave one. The magnet also pulls at everything else.',
        'Got it! I shall frame it.',
        'It flew. Straight into the switchboard.',
      ],
      spin: [
        'Spin it into a corner',
        'Harmless, if somebody keeps watching it.',
        'It sits in the corner and is ashamed.',
        'It sits in the corner, on top of something important.',
      ],
    },
    idle: [
      'It has landed on something. Half of it still works.',
      'It has found two wires at once.',
    ],
  },
  static: {
    says: 'We listen for the ground, and we only hear ourselves.',
    signs: ['It is one steady tone.', 'It is noise, on every channel.'],
    choices: {
      filter: [
        'Write a filter for it',
        'Harmless. It takes one clever person and a lot of biscuits.',
        'Silence. And then: beep, says the ground.',
        'Better. We hear every second word.',
      ],
      loud: [
        'Turn everything else off',
        'The brave one. Whoever is off has to come on again.',
        'Now I can hear them! All of them!',
        'It is very quiet now. Too quiet.',
      ],
      sell: [
        'Sell it as sleeping noise',
        'Certain. The client gets half of the data, and we get half.',
        'People love it. They sleep like stones.',
        'People love it. They sleep like stones.',
      ],
    },
    idle: ['It is noisy. Somebody is in there, though.', 'It listened to itself until it ran hot.'],
  },
  'stiff-arm': {
    says: 'The joint has frozen. It reaches out, and there it stays.',
    signs: ['It moves a tiny bit when I push.', 'It does not move at all.'],
    choices: {
      force: [
        'Full power on the joint',
        'The brave one. If it does not turn, the satellite turns instead.',
        'It broke free! And it has grabbed something!',
        'The joint stayed. The satellite turned.',
      ],
      thaw: [
        'Thaw it out in the Sun',
        'Harmless, but it takes days, and days cost money.',
        'First one finger, then the next. It moves!',
        'Two fingers move. That is half a hand.',
      ],
      hug: [
        'Fly up and just bump into it',
        'Certain. It is not elegant, and it is half of the job.',
        'Bump. It drifts lower. Slowly.',
        'Bump. It drifts lower. Slowly.',
      ],
    },
    idle: [
      'It bumped into things for a while. That was half the job.',
      'It waved at the junk, and the junk hit it.',
    ],
  },
  toast: {
    says: 'Do you smell toast? No? The heater does.',
    signs: ['The cable is warm, but whole.', 'The cable is black.'],
    choices: {
      cut: [
        'Cut the heater off',
        'The brave one. The same cable feeds the computer.',
        'Off, and everything else is on. Phew.',
        'That was the same cable.',
      ],
      low: [
        'Turn it down and watch it',
        'Harmless, but somebody has to look at it all the time.',
        'Warm, not brown. It holds.',
        'It works for half an hour, and rests for half an hour.',
      ],
    },
    idle: [
      'It has burnt out. The rest is only a little singed.',
      'It was toast. Now all of it is.',
    ],
  },
  sauna: {
    says: 'The heater does not switch off. It is a sauna in there.',
    signs: ['The switch clicks, but late.', 'The switch does not click at all.'],
    choices: {
      window: [
        'Turn its warm side to the cold',
        'The brave one. If it turns too far, the panels see no Sun.',
        'Ahh. That is better.',
        'It turned too far, and it could not turn back.',
      ],
      blink: [
        'Switch the whole thing on and off',
        'Harmless. All day, all night, by hand.',
        'It got the message. Off is off!',
        'It works in the breaks. That is half of the time.',
      ],
      leave: [
        'Only work when it is cool',
        'Certain. By night, that is. Half of the time.',
        'It works at night. Like a baker.',
        'It works at night. Like a baker.',
      ],
    },
    idle: [
      'It works when it is not too hot. That is seldom.',
      'It cooked itself, slowly, and we sent no towel.',
    ],
  },
};

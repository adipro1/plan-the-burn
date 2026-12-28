# Chapter 2: your own rocket

The plan for step 4 of the [ROADMAP](ROADMAP.md). The rules of the whole chapter are in the game, up to the docking. All prices are in millions of credits (M) and are starting values that testing will change.

**In one sentence:** you stop renting a seat, build rockets that first blow up and then don't, and end with a small robot station that two of your own launches put together.

Not in this chapter: astronauts and anything about them (chapter 3; a test dummy rides along at most), and landing or reusing rockets (chapter 3).

## The first hour

| Minute   | What happens                                                                                                                                                                                           | What is new                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| 0        | The rocket company raises its price and is late. Toni lays an old drawing on the table: a small engine called Wren. Build a launch pad (3 M, there on the first day for most).                         | Launch pad                   |
| 5        | While the builders work, you put a test rocket together: one engine, one tank, a nose, fins. The workshop says at once how high it flies.                                                              | Rocket workshop              |
| 10       | First flight of your own, to 26 km. Without fins it tips over after a few seconds, and everybody sees why. It comes back on a parachute.                                                               | A flight that can fail early |
| 18       | The second rocket is finished, and Toni asks: to the pad, or to the stand first? The engines roar there, or one blows up and costs only an engine.                                                     | Test stand                   |
| 22       | Second flight with two engines and a longer tank: 255 km, past the edge of space. The first job for a test rocket pays for it.                                                                         | Height as a goal             |
| 25 to 45 | The lab works on the pumped engine and on rocket stages. Meanwhile you fly satellite jobs as before, on rented seats, and enlarge the hall.                                                            | Two technologies             |
| 45       | The first rocket for orbit: nine small engines or one big one. This is a real choice, see below. Between a third and two thirds of such first flights work without tests, about four fifths with them. | Stages, steering, chance     |
| 60       | Your own rocket puts your own satellite into orbit. Party on the beach. From now on the rented seat is only the plan B.                                                                                |                              |

The first test flight is quiet, like the first satellite: no hidden faults. A wrong design still fails, because that is the lesson.

## The rockets

Every number comes from a calculated flight with weight, thrust, air and the turn of the Earth. `node scripts/rockets.ts` prints this table and compares the same calculation with real rockets: it finds 360 kg for Electron (promised 300), 439 for Falcon 1 (420) and 1472 for Vega (1430).

| Rocket                         | Price | To 200 km | To 600 km | Far transfer orbit | First flight, untested to tested |
| ------------------------------ | ----- | --------- | --------- | ------------------ | -------------------------------- |
| Test rocket, 1 Wren            | 0.4 M | 26 km up  |           |                    | 82 to 92%, then 93 to 97%        |
| Test rocket, 2 Wrens           | 0.5 M | 255 km up |           |                    | 75 to 88%, then 90 to 96%        |
| Nine Swifts, small upper stage | 2.2 M | 275 kg    | 233 kg    |                    | 45 to 71%, then 75 to 88%        |
| One Heron, small upper stage   | 2.5 M | 586 kg    | 516 kg    | 83 kg              | 36 to 65%, then 68 to 85%        |
| The same with 4 boosters       | 3.2 M | 756 kg    | 672 kg    | 150 kg             | 28 to 58%, then 62 to 81%        |
| Large: 2 Gannets, 1 Petrel     | 7.1 M | 3570 kg   | 3220 kg   | 530 kg             | 24 to 55%, then 59 to 79%        |
| Large with 4 large boosters    | 9.3 M | 4980 kg   | 4510 kg   | 1610 kg            | 18 to 48%, then 53 to 76%        |

The far transfer orbit reaches up to 35,786 km. From there a satellite climbs with its own engine to the place where it stands still above one spot on Earth.

**Choices that matter, and come from the physics:**

- Nine small engines can lose one and still arrive, if the payload is light. One big engine carries twice as much, and there is no spare one.
- A slim upper stage on a wider first stage is worth more than a big one. Everything that goes all the way up counts double.
- Boosters are cheap strength, but the rocket gets fast in thick air, and nobody can switch them off.
- Pressed engines (Wren, Tern, Plover) are simple and cheap and need heavy tanks. Pumped ones are the opposite.
- Less on board is always a way to a better chance.

**How a flight fails:** too weak to leave, tips over without fins or steering, breaks in thick air, falls back because the propellant ends, or a part fails. Every one has a cause and one change that helps.

## Hidden faults and the test stand

Same model as for satellites: hidden faults, found by shaking, by vacuum and heat, or by firing. What a fault does to the flight is not a throw of the dice. It goes into the calculation.

- **The stand fires the whole first stage:** all engines of the finished rocket together, from the second rocket on. It costs 0.06 M and 6% of the price of the engines, about 0.07 M for two Wrens, and 6 days. It finds 65% of the faults of engines and tank.
- **Harder than in flight:** possible once after a normal firing. It finds 92%, but in 6 of 100 tries it breaks a good engine.
- **Explosion:** the engine is gone, 10 more days, the price of the engine and 0.1 M to mend the stand. It still beats losing the rocket.
- **What Toni advises:** the stand first if the chance is below 80%, or below 90% when a client pays, and if a firing adds at least 4 points. The other way is always open.
- **What it is worth,** from `node scripts/chapter-two.ts 30 stand`: for the weather job 11% of the flights fail instead of 18%, for the same money and 6 more days. Above 400 km it is 11% instead of 23%, and cheaper. For the small test rocket it does not pay.
- Every firing makes this type of engine better for good. An explosion teaches most.

## What opens when

| Order | Technology                                                            | Needs first                   | Opens                                                                         | Building                                     |
| ----- | --------------------------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------- |
| 1     | None                                                                  | The end of chapter 1          | Wren, slim tanks, fins, test nose                                             | Launch pad, 3 M                              |
| 2     | Rocket engine                                                         | Small thrusters, light frame  | Swift, Heron, medium tanks                                                    | Hall level 2, 5 M                            |
| 3     | Rocket stages                                                         | Light frame                   | Second and third stage, Swift long, Tern, small boosters, fairings            |                                              |
| 4     | Precise burns                                                         | Star tracker, small thrusters | Plover, meeting another craft: rescue, space junk, docking                    | Test centre level 3                          |
| 5     | Radiators                                                             | Insulating foil               | Cooled engines Gannet and Petrel, wide tanks, large boosters and fairing      | Launch pad level 2, 10 M; hall level 3, 10 M |
| Free  | Relay satellites, weather radar, sun-tracking panels, long-life parts | One each from chapter 1       | Better pay for satellites and a longer life for the telescope and the station | Ground station                               |

The large rocket weighs 8.5 t empty, more than hall level 2 can lift (5 t). It needs hall level 3 (10 M, 60 days) and pad level 2 (10 M, 60 days).

The test centre helps rockets, too: level 2 finds 40% of the faults that shaking or vacuum would show while a rocket is built, level 3 (8 M) finds 80%.

## Jobs

| Job                               | Payload and goal                                              | Rocket that fits       | Pays                | Costs about                      | Opens after                   |
| --------------------------------- | ------------------------------------------------------------- | ---------------------- | ------------------- | -------------------------------- | ----------------------------- |
| **Weather balloon with ambition** | 60 kg of instruments above 100 km                             | Two Wrens              | 4 M                 | 1 M                              | First test flight             |
| **A seat for a stranger**         | 1 to 3 satellites of 60 to 90 kg                              | Whatever has room left | 1.2 M a seat        | Nearly nothing if you fly anyway | First orbit                   |
| **There and back**                | Capsule of 180 kg, 200 km, lands under a parachute            | Nine Swifts            | 14 M                | 6.5 M                            | First orbit                   |
| **Weather over the poles**        | 160 kg, 600 km over the poles                                 | Nine Swifts            | 13 M                | 6 M                              | Weather radar                 |
| **The lost satellite**            | 400 kg tug, 550 km, pushes it back up                         | One Heron              | 16 M                | 7.5 M                            | Precise burns                 |
| **Sweeping**                      | 350 kg with net or arm, 620 km, brings one piece of junk down | One Heron              | 15 M                | 7 M                              | Precise burns                 |
| **The eye**                       | Telescope in 3 pieces of 450 kg, 600 km                       | One Heron, three times | 38 M in three parts | 20 M                             | Rescue or sweeping            |
| **The far watcher**               | 140 kg, far transfer orbit                                    | Heron with boosters    | 18 M                | 8.5 M                            | Relay satellites              |
| **Finale: the station**           | 3000 kg, 400 km, then a second craft of 400 kg that docks     | Large, then one Heron  | 26 M                | 19 M                             | Rescue or sweeping, radiators |

- **The first orbit** has a job of its own: a beacon of 60 kg for the harbour radio, 7 M. Whoever flies an own satellite first needs no beacon.
- **What the crew builds besides the rocket** (capsule, tug, station) costs 3 to 6 M and 25 to 50 days. The client pays 30% when that begins. After a loss, and for the next client, it costs 40% of the money and the days. Nobody pays an advance twice.
- **Again:** capsule, weather, lost satellite, sweeping and far watcher come back for about half the pay, and for a little less each time, but always for more than they cost.
- **After a loss** everybody looks twice: 40% fewer hidden faults in the next rocket for the same job, and fewer still after two or three losses in a row. So nobody is stuck.
- **Half a success** pays half and counts as done.
- **Own satellites** ride on the own rocket with their real mass, up to 700 km. If the rocket is lost, so are they. Their troubles in space are the usual ones, and the crew answers them alone. The rented seat stays as plan B for 1.5 M, as soon as an own rocket has reached orbit.
- **Seats:** four strangers ask for each flight into orbit, and three fit. They pay at once and can get off again while the rocket is in the hall. A full rocket is good for the good name. Strangers fill what is left under the fairing. Their weight counts, so a greedy rocket flies lower. A lost rocket costs all of them a refund and your good name.
- **There and back:** the capsule may not come in too steep (too hot, too hard) or too flat (it skips off). A dummy sits inside, for the pictures and for chapter 3.
- **The finale** is one evening of play: the largest rocket so far, a quiet round in orbit, the second launch, and the last ten metres at walking pace. When both lights turn green, the title of chapter 3 is on the patch.

A typical job of chapter 2 pays 15 M and costs 7.5 M, as in [SPEC](SPEC.md). The own rocket is a third of that.

## Screens

| Screen          | Its one job                              | Comes from                                                                                      |
| --------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Rocket workshop | Build it, and see how high and how much  | New. Stages from the ground up, one gauge for payload, one for thrust, the climb as a thin line |
| Test stand      | Fire an engine and hold your breath      | New, a place on the land beside the pad                                                         |
| Launch pad      | Go or no-go                              | The launch of chapter 1 with your rocket and more ways to end                                   |
| Seats           | Who rides along                          | A list in the jobs screen                                                                       |
| Coming home     | The capsule, from the glow to the splash | New flight scene                                                                                |
| Meeting         | The last metres to another craft         | New flight scene, used by rescue, junk, telescope and station                                   |
| Cause           | What broke, and the one change           | The search for the cause from chapter 1                                                         |

Order of work: workshop and test rocket first, then the stand, then orbit and seats. Adi tries it after each of the three. The capsule, the meeting and the finale follow.

## What is ready

- Parts and faults: `src/data/company/rockets.ts` (8 engines, 3 widths, 2 boosters, 4 noses).
- The climb: `src/sim/rocketAscent.ts`, with `rocketSearch.ts` for the best way up, `rocketPath.ts` for the picture at any moment and `rocketEquation.ts`. One preview takes about 2 ms.
- Plans, checks, advice, faults and stand: `src/game/company/rocket/`. `agency.ts` joins them with money, calendar and people, `firing.ts` knows when the stand is worth it.
- What leads through it: `guide.ts`, `skips.ts`, Toni's card (`StandChoice.tsx`) and the marks in the workshop that show how well an engine is known: new, known, trusted.
- Orbit: jobs in `ROCKET_JOBS`, strangers in `seats.ts`, `answerPhase` in `agency.ts` for the way home (`home.ts`) and for meeting another craft (`meet.ts`).
- Automatic players: `npm run chapter-two` plays the whole chapter. Careful ones use the stand and listen to the crew, curious ones try every job, reckless ones do not test anything. `STORY=1` in front of it tells one game day by day.

**The way through the chapter** is in `src/game/company/way.ts`: weather job, first orbit, capsule, rescue or sweeping, station, docking. It knows the ideas and the buildings that each step needs, and which job brings the money for them. Toni always names one next step.

**How long it takes,** from `npm run chapter-two`, middle game of 14 to 16, in days: careful players 630 on easy, 700 on normal, 720 on hard; curious ones about 920, 930 and 1020; reckless ones about 990, 990 and 930. Nobody is stuck, and about 30 M are left at the end (40 M for reckless ones on easy).

**The great days** (first in space, first orbit, capsule home, first meeting, station, docking) have fireworks on the land and a word from two people of the crew within a week. The docking ends the chapter.

Still missing: rivals.

**What is simplified:** the climb stays in one plane, wind is a fixed gust, the search is good but not perfect, and stages do not bend. Side by side with real rockets it is between 12% too strict and 29% too generous.

## Open questions

| Question                                                   | Recommendation                                                                                                              |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Hall level 3 and pad level 2 cost 75 M together. Who pays? | Decided: they cost 10 M each.                                                                                               |
| Where is the stand?                                        | Decided: it comes with the launch pad and fires the whole first stage.                                                      |
| Relay satellite or station at the end?                     | Station, as agreed. The relay satellite becomes a normal job. SPEC, section 9, then needs a change.                         |
| How often may the first rockets fail?                      | As in the table. Whoever tests wins four of five. If Adi finds it too hard, lower the number of faults and not the physics. |
| Can the rented rocket still be used?                       | Decided: yes, for 1.5 M once an own rocket has reached orbit.                                                               |
| Heat shield for the capsule?                               | A simple cork shield that comes with the job. The real heat shield stays a technology of chapter 4.                         |
| Names of the engines?                                      | Birds of the coast, small to large: Wren, Swift, Tern, Plover, Petrel, Heron, Gannet.                                       |
| Rivals already in this chapter?                            | Only in the news and on the seats at first. Real rivals later, one new thing at a time.                                     |

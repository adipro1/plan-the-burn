# Roadmap

One step at a time. Each step ends with something Adi tries, and the next one starts only with Adi's OK. A step also has to be measured on Adi's laptop before it counts as finished. What the game should become is in [SPEC.md](SPEC.md).

**Now:** steps 2 to 5 are built and on the test link: chapter 1, chapter 2 (own rockets, up to a small station) and chapter 3 (people in space, up to the Moon). Adi asked on 2026-12-24 for chapters 2 and 3 without a pause between them. Chapter 1: "it was really fun", and smooth on Adi's laptop. Chapters 2 and 3 still wait for Adi's verdict and for a measurement there; the sound of all of them waits for somebody's ears.

Adi agreed on 2026-12-31 to the plan for chapter 5 and to the rest of step 6. Chapter 4 can be played from the first scout to the stone at the old river. It waits for Adi's verdict and for a measurement on the laptop. See [CHAPTER4](CHAPTER4.md).

Adi asked on 2027-01-02 for the whole of step 7 at once, without a trial first. Chapter 5 can be played from the letter to the end of the story. It waits for Adi's verdict, for a measurement on the laptop and for somebody's ears. See [CHAPTER5](CHAPTER5.md).

| Step              | What gets built                                                                                             | We go on when                                                | Size       |
| ----------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------- |
| **1 Look test**   | Your land with two buildings, and one live launch                                                           | It's smooth on Adi's laptop and Adi likes the look           | Small      |
| 2 Rough game      | Contract, design, parts, assembly, test, launch and pay, with plain graphics                                | You want to play a second round without being asked          | Medium     |
| 3 First version   | Chapter 1 complete with final look, sound and saving                                                        | Three people who don't know it play for an hour without help | Large      |
| 4 Your own rocket | Chapter 2: workshop, launch pad and test stand, capsule, seats for sale, station with docking as the finale | Your first own launch feels like a triumph                   | Large      |
| 5 The Moon        | Chapter 3: astronauts, reusable rockets, landing and investors                                              | People hold their breath during the landing                  | Large      |
| 6 Mars            | Chapter 4: scouts, planet swings, landing, rover                                                            | Choosing a route is interesting, not confusing               | Very large |
| 7 Europa          | Chapter 5: the big ship, the long way past the planets, the dives                                           | Someone finishes the whole game                              | Very large |
| 8 Release         | Balance over the full game, polish, name check                                                              | Adi decides to publish                                       | Medium     |

## Step 1: Look test

The question: do realistic and smooth go together on a laptop with Intel Iris Xe graphics?

- The land with an assembly hall and an office, at any time of day.
- One live launch of a rented rocket with a small satellite, from the countdown to the first signal.
- A smoothness readout that Adi can copy and send back.

If it isn't smooth, we use a stylised look, as in an architect's model.

## Step 2: Rough game

The question: is it fun to build a satellite, launch it and plan the next one?

- Chapter 1 from the empty field to three working satellites that photograph the Earth.
- Every screen for it: jobs, spacecraft, crew, research, parts, building and money, with one suggested next step.

New since the first version:

- A title with four places for saved games.
- A workshop where satellites are built by hand, shaken and heated.
- Trouble in flight with seconds to decide, explosions, and the search for the cause after a loss.
- Crazy bets, a crew that disagrees, extras to buy, and a wall with patches, records and goals.
- A new look for everything, visitors and a party on the land, weather and seasons.
- Recorded sound and music.

Left for step 3: burns set by hand, finished models for the new buildings, the relaxed setting, and playing with people who don't know the game.

## Biggest risks

| Risk                                     | What we do about it                                                                                                                                                 |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Realistic 3D is too heavy for the laptop | The look test comes first. If it fails, we use a stylised look                                                                                                      |
| Managing feels like work                 | The rough game is judged on fun before any polish                                                                                                                   |
| The whole game is too big                | Every step is a complete game by itself. If needed, these go first: rivals, the workshop                                                                            |
| Losing a mission is frustrating          | Clear causes, partial successes, insurance and the relaxed setting                                                                                                  |
| It resembles other games                 | Mars Horizon also has an agency, a base and rocket building, but turn-based missions. Ours stands out through real routes and designs that decide how a flight goes |

## Before: the older game

"Plan the Burn" was built in phases. Its spec is in the git history (`git show 316e0b8:docs/SPEC.md`), and the game itself stays playable as `old.html`. Its later phases (5 to 9) were replaced by the steps above.

- Phase 0, Foundation: approved.
- Phase 1, Physics: approved.
- Phase 2, First playable flight: approved.
- Phase 3, The first 90 seconds: approved.
- Phase 4, Your space agency: built. The new design came before a separate OK.

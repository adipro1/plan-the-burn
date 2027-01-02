# Chapter 5: Europa

Agreed by Adi: the first plan on 2026-12-31, the refined one on 2027-01-02, with "build chapter 5 now". Two decisions of that day: everybody reaches the ending, but the proof can be weak. And the last radar picture shows one tiny thing that nobody can explain. Nobody says that it is alive, and the credits say that it is invented.

**In one sentence:** you build the biggest ship of the game, send it past Mars and your own land to Jupiter, and dive past the ice moon Europa again and again until the radar finds the ocean.

What must be felt: one ship, very far away, that is getting tired, and that you have known since it was a drawing. And the end of a long road that began on an empty field.

## The order

| Part        | What the player does                                                                                                                        | Goal of the chapter |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Opening     | The picture of the white moon from the end of Mars, and Mina's letter. She wrote as a child, and she is older now.                          |                     |
| 1 The ship  | Draws it on the wall: a name, the armour, two of four tools. The radar is always on board.                                                  |                     |
| 2 In space  | Two launches, the tank and the ship. They meet at the own station. One wing jams, and the player frees it.                                  | `ship-built`        |
| 3 The start | Leaves on the good day, or a few days late for some fuel.                                                                                   |                     |
| 4 The way   | 4.7 years in about eight minutes. Past the old rover on Mars, then past the own town at night, which switches on its lights. Then the cold. | `past-home`         |
| 5 Arrival   | The engine wakes after years and brakes at Jupiter.                                                                                         | `at-jupiter`        |
| 6 The dives | Chooses a place and a height, or a quiet week, or sends everything home.                                                                    | `strong-signs`      |
| 7 Last dive | The lowest of all. The radar draws the ice line by line, until there is no more ice.                                                        | `ocean`             |
| 8 Goodbye   | The ship flies into Ganymede, so that it can never dirty Europa's ocean. Mina says what its last words are.                                 |                     |
| End         | The land at night, with everybody. Jupiter stands over the first hall. Then the whole way from the field to Europa, and the game goes on.   |                     |

## The heart: one more dive?

What the ship finds counts only once it has been sent home. Until then a failing computer can lose it. So between two dives there is one week and one of three things to do with it: **send** what it has found, let the ship **recover**, or **aim** for a lower dive. A low dive finds more and costs more health. The same place again finds less than a new one.

With enough proof the last dive opens. Nobody has to take it at once: more dives make the answer more certain and the ship more tired.

## Rules

Every number is in `src/data/company/europa.ts` and `src/game/company/europa/`.

- **Nobody gets stuck.** The ship is never lost on the way, and it always has at least six dives. A bad answer costs fuel, health or finds, and the card says how much before the player picks.
- **Three endings, one story.** The proof is a trace, strong or certain. All three see the ocean in the last picture, and say honestly how sure they are.
- **The way is calculated** in `src/sim/europa/way.ts`: past Mars, past the Earth, then Jupiter. The film of the town at night is over the player's own land.
- **One cheat.** The planets really stand right for this way only now and then. In the game Jupiter is put in the right place for every good day, which comes every 780 days.
- **A call takes up to 50 minutes each way.** The dives wait for the answer, and the game says so.
- **Sitting beside the ship.** During the way and between the dives the player can stay beside it while the days rush by. News from the land waits until they get up. Only the ship, money trouble, launches and a craft at Mars may disturb.
- **Money.** The jobs pay for the two halves, and proof that comes home pays as well.

## How it plays, from automatic players

Measured with `npm run chapter-five` and 100 dice for each ship, 2027-01-02:

| Player                                 | Proof certain | Proof strong | Proof a trace |
| -------------------------------------- | ------------- | ------------ | ------------- |
| Thinks about what to do with each week | 60 to 82 %    | 16 to 37 %   | 1 to 4 %      |
| Always sends everything home at once   | 0 to 28 %     | 72 to 94 %   | 0 to 7 %      |
| Presses anything                       | 5 to 20 %     | 32 to 57 %   | 25 to 60 %    |

About five to eight dives. Nobody got stuck. From the start of the chapter to the end: about nine years in the game.

## What is invented

The tiny thing in the last picture, the weeks between the dives (the real probe has 49 passes over four years), and the live questions during a dive. The ice, the places on Europa, the radiation, the radar and the end at Ganymede follow what is known about the real Europa Clipper and Juice probes.

## Not done yet

- Not measured on Adi's laptop. Everything was looked at without a real graphics chip.
- Nobody has heard the sounds with their own ears.
- Titan and the edge of the solar system can follow as chapters of their own. They are ideas and not agreed, so the game does not promise them.

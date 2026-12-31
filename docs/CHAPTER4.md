# Chapter 4: Mars

Agreed by Adi: the plan on 2026-12-30 (the landing first, with live decisions), the rest on 2026-12-31. Adi asked that every part is fun, clean and smooth, and that players see what is still to come.

**In one sentence:** you send scouts to Mars, wait for the planets to line up, bring a rover down through thin air, and drive it along an old river until a stone shows that water once flowed there.

What must be felt: it is far away. A thing you built is alone out there, it listens to you, and one morning there is a new picture.

## The order

| Part         | What the player does                                                                                                                                  | Goal of the chapter                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Opening      | A red dot over the land, and a calendar with one day marked. The Mars room opens.                                                                     |                                                     |
| 1 Scouts     | Sends an orbiter, a small lander, or both, in the first window. They fly on the player's own rockets.                                                 | `to-mars`: a craft has swung past the Earth to Mars |
| 2 The voyage | Watches them crawl over the map of the planets. Each calls twice at most: the swing past the Earth, and a solar storm or a wrong course.              |                                                     |
| Arrival      | The orbiter brakes and sends the first picture. The lander bounces down on airbags.                                                                   | `mars-scout`: a scout works at Mars                 |
| 3 Asteroid   | If the player likes: a year there and back, a touch of five seconds. It pays, and the team learns.                                                    |                                                     |
| 4 The rover  | Size, wheels, power, tools and a name. The hermit sells the ground behind his house, and it becomes a yard of red sand. An astronaut learns to drive. | `red-yard`: the twin drives                         |
| 5 Landing    | Seven minutes, with live decisions (the trial of 2026-12-30). A small rover bounces like the scout.                                                   | `rover-lands`                                       |
| 6 The drive  | One order a day, five stops along the old river, the picture the next morning. Ends at the stone.                                                     | `old-river`                                         |
| End          | The stone says that the water is long gone. A scientist pins up a picture of a white, cracked moon: "There, it may still be there."                   |                                                     |

## Rules

**The calendar.** The planets' real rhythm: a best day every 780 days. One cheat: the first best day is 330 days after the chapter began. A craft can leave from 130 days before a best day to 40 days after it. Whoever is early waits on a wide loop and swings past the Earth around the best day, as the real ESCAPADE probes did in 2026. After the best day every day costs fuel. The trip takes about 210 days. At the fast speed the time between two windows takes under three minutes.

**The voyage** is calculated in `src/sim/mars/voyage.ts`: flat orbits, a swing past the Earth that really bends the way, and the fuel that a late start or a bad swing costs.

- _Swing_: how low past the Earth? Low gives more speed for free, but a small steering error costs more. This teaches the idea for chapter 5.
- _Storm_: the radiation bar appears for the first time. Put the craft to sleep and drift off course, or stay awake and take the dose. The first craft of all always meets the storm.
- _Course_: correct now with a rough measurement, or wait for a better one and pay more.
- Every answer shows what it costs. A craft gets lost only after two bad answers. What is left of fuel and health counts at the arrival.

**What the scouts are good for.** The orbiter photographs the places (the signs about them are right more often) and passes on the pictures of the drive, which makes it quicker. The lander measures air and wind (the sign about the air is nearly always right, and the wind is known). With both, a careful player lands well in about 9 of 10 on the plain. Without them it is a gamble, and Toni says so.

**A loss is not the end.** The twin in the yard can fly in the next window for less money and fewer days. A rover that lands badly still drives, with worse health.

**The drive never loses the rover.** Stuck in sand, a broken wheel, a dust storm: they cost days and finds. The end always comes; how much was found is what differs.

**Radio.** Nobody could answer during a landing: the signal takes minutes. The game waits, and says that it does. On the drive it is honest: one order a day.

**Money.** Clients pay a good part when the building begins, a part at the start and the rest when it arrives. Nobody may be stuck, and nobody should swim in money: `npm run chapter-four`.

**What is kept for chapter 5** (`company.mars`): names, places and health of orbiter and rover (`onMars`), the child's letter and the answer, the names that people send after the landing with the player's own name first, and the picture of Europa on the wall.

**Left out:** people on Mars, a Venus flyby, a weather station of its own (the small lander does the weather).

## Where things are

| What                                      | Where                                                                         |
| ----------------------------------------- | ----------------------------------------------------------------------------- |
| State, kept in the save                   | `src/game/company/mars/state.ts` (`company.mars`)                             |
| Windows, jobs, calls, arrival, yard, save | `src/game/company/mars/*.ts`, numbers in `src/data/company/mars.ts`           |
| The way through the planets               | `src/sim/mars/voyage.ts`                                                      |
| Fall through the air                      | `src/sim/mars/entry.ts`, `src/game/company/rocket/mars.ts`                    |
| Small landing, asteroid, rover, drive     | `bounce.ts`, `asteroid.ts`, `rover.ts`, `drive.ts` in `src/game/company/mars` |
| The Mars room and its cards               | `src/ui/mars`                                                                 |
| Scenes                                    | `src/render/mars`                                                             |
| Words                                     | `src/text/mars*.ts`                                                           |

The landing trial stays on `mars.html`, for measuring on Adi's laptop.

## Numbers from the trial

A careful player gets a good landing in about 4 of 5 on the plain, and in about 2 of 3 in the dunes and at the river, without scouts being counted. `npm run mars` prints them.

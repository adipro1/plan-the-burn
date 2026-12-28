# Chapter 3: people in space

The plan for step 5 of the [ROADMAP](ROADMAP.md), agreed by Adi on 2026-12-24: all nine parts and the Moon as the finale. Prices are in millions of credits (M) and are starting values.

**In one sentence:** you choose the people who trust you with their lives, bring them home from space, teach your rockets to land, and stand on the Moon at the end.

What must be felt: these are persons, not numbers. The player knows their names, their jokes and their fears before they ever sit on a rocket.

## The order

| Part | What the player does                                                                                                                                                                        | What is new                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| 1    | 9 of 4000 letters are on the table. Talk with candidates (two questions each), take 3. Everyone has two strengths, a flaw and something they hide.                                          | Astronauts                                          |
| 2    | Build the training centre (12 M, 60 days) on its own plot. Centrifuge, pool, simulator. Plan the weeks: who trains what, until who is tired. A test in the simulator shows how each reacts. | Training as a choice                                |
| 3    | Crew capsule in the workshop: seats, days of air, heat shield, escape rocket, extra parachute. Norman the dummy flies first, and the escape rocket is tried on the pad.                     | Building for people: safety against weight          |
| 4    | First human in space: choose who. Crowds, the voice from the capsule, one call that depends on who sits there and what they trained, splashdown, parade.                                    | The first great moment                              |
| 5    | Rockets that land: legs, fins and spare propellant. First tries fall over and burn, without anybody on board. A booster that comes back flies again for a tenth of its price.               | Cheap launches, the reason why the Moon is possible |
| 9    | Robot Moon lander: the way to the Moon, brake into its orbit, choose a landing place from photos (flat and boring, or rough and with ice), the last kilometre.                              | The Moon                                            |
| End  | Two launches: lander and crew ship meet in orbit round the Earth, three days out, two people go down, walk, plant the flag, choose what they say, come home.                                | The finale                                          |
| 6    | Spacewalks: repair by hand outside. Which risk is worth it, when to call them back.                                                                                                         | People do what robots can't                         |
| 7    | The robot station of chapter 2 grows: living module, power, cupola. A crew of two lives and works there, has moods, breaks and fixes things.                                                | A place that always needs you                       |
| 8    | Tourists: rich and difficult guests who pay a lot for a week above.                                                                                                                         | Money with nerves                                   |

Parts 1 to 5, 9 and the finale come first. Parts 6 to 8 open after the first human in space and are not needed for the Moon, but they pay for it.

## Danger

- Nobody dies by dice alone. A death needs a warning that Toni or the astronaut said aloud, and a player who went on.
- Escape rocket, spare parachute and training turn most accidents into a scare: hurt, grounded for a while, or proud.
- When it happens, the game is quiet: no money sum, a memorial on the headland, the crew talks about them for months, flights stop until the cause is found.
- One switch in the settings, "Astronauts can die" (on as delivered). Off means: they are hurt and stop flying. The rules read it from the saved agency, so it can be changed at any time.

## Rules

- Astronauts live in `company.astronauts` (missing means none): name, portrait, nature, two strengths, flaw, secret, skills (pilot, hands, science, nerve: 0 to 10), tiredness, health, mood, flights, status.
- Skill never replaces the calculated flight. It decides which calls are offered, how much time there is, and how exactly something is done.
- Money: people pay badly at first and glory pays well. A crewed flight costs about 8 M with a new rocket and 3 M with one that landed. Investors offer a large sum for a promise (SPEC section 4.4).
- Weights: one-person capsule 1200 kg, for three 2600 kg, both to 200 km. The Moon needs the large rocket twice (lander and ship, each with a transfer stage, 14 t per flight into an orbit round the Earth), so launch pad 3 (60 M in the old table) is too much: 24 M.
- Everything that is not finished stays behind `OPEN_CHAPTERS`.

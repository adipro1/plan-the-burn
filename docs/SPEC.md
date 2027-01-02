# Spec: the space agency game

Name: **Mission Horizon** (Adi, 2026-12-28). It is kept in one constant (`NEW_NAME` in `src/text/land.ts`). A legal check is still missing.

This is the compact version of the game design document that Adi agreed to on 2026-12-23. It replaces the older spec, "Plan the Burn", which is kept in the git history: `git show 316e0b8:docs/SPEC.md`. The order of work is in [ROADMAP.md](ROADMAP.md), technical choices are in [DECISIONS.md](DECISIONS.md).

## 1. The game

You start a private space company today with a small piece of land and 8 million credits. Over about 25 hours of play you grow it into an organisation that can send a spacecraft to Europa. You design every spacecraft yourself, your people build it, and you direct its flight.

Three rules decide everything:

1. **Design and agency come first.** Flights are short highlights, and they have to be the most beautiful moments in the game.
2. **It never stutters on Adi's laptop** (Intel Iris Xe graphics). Whatever isn't smooth there gets simplified or cut.
3. **One new thing at a time.** A new system appears only when the player needs it.

The first version is chapter 1. It ends with the first three satellites. Its big moment is a launch on a rented rocket and the first signal from your own satellite. Your own rocket follows in chapter 2, the first astronauts and the first landing on the Moon in chapter 3.

**Left out on purpose:** steering by hand, free placement of buildings, ordinary loans, a live parts market, phones, multiplayer and online accounts.

## 2. Core loop

Contract, design, parts, assembly, tests, launch, flight, result and pay. A first small satellite takes about 15 minutes from contract to launch, and about 5 with a saved design.

One calendar runs through all of it. You can pause or fast-forward, and time stops by itself when something needs you. Several missions, building works and research projects run at the same time.

### The first 30 minutes

| Minute   | What happens                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------------- |
| 0        | Empty land in morning light. You name your agency and place an assembly hall.                            |
| 2        | Toni, who founded the agency with you, brings the first job: a small radio satellite for a university.   |
| 4        | You choose who builds it, then drag an antenna, a battery and solar panels onto it.                      |
| 6        | The parts arrive, and your team assembles the satellite.                                                 |
| 8        | Launch on a rented rocket. The satellite separates, there is silence, and then its first signal arrives. |
| 10 to 30 | The money comes in and the next jobs are on the table. The other areas open one after another.           |

This first flight never fails and has no trouble on the way. After it, every flight can.

## 3. Land and buildings

Two prepared plots at the start: one for the hall, one more to choose for. The other ten belong to neighbours, who sell one after the other. Each asks for more money than the one before and wants to see something first: good flights, technologies, larger buildings, a later chapter. In chapter 1 four or five plots are usual, so nobody can build everything. Each building has three levels, and each level looks clearly bigger and does something for the whole agency, such as two satellites at once or cheaper tests. Level 2 needs two good flights, level 3 belongs to chapter 2.

The first neighbour, the shepherd, wants two good flights and 1.2 M, so the office comes before the lab. Toni points out a larger building when it would help right now and leaves enough money, at most one at a time and only for some weeks after a flight.

**Time skips:** three at the start, one more after every flight. A skip goes to the end of the wait, 60 days at the most. News waits until it is over. Only something that needs the player ends it earlier, and within four days of its start the skip then comes back. Without a skip left, and only before a wait of 15 days or more, an advertisement brings three and uses the first at once. For now the advertisement is a stand-in.

Costs are in millions of credits (M). All numbers in this spec are starting values that testing will change.

| Building        | What it does                     | Level 1                | Level 2              | Level 3                  |
| --------------- | -------------------------------- | ---------------------- | -------------------- | ------------------------ |
| Office          | Room for staff                   | 12 people, 0.5 M       | 40 people, 2 M       | 150 people, 10 M         |
| Assembly hall   | Largest spacecraft you can build | 0.5 t, 1.5 M           | 5 t, 6 M             | 30 t, 35 M               |
| Research lab    | Projects at the same time        | 1, 0.6 M               | 2, 2 M               | 3, 25 M                  |
| Test centre     | Tests you can run                | Shaking, 0.7 M         | Vacuum and heat, 1.8 M | Full engine firing, 15 M |
| Warehouse       | Parts you can store              | 10, 0.4 M              | 30, 1.8 M            | 80, 5 M                  |
| Mission control | Missions flying at the same time | 3, 0.7 M               | 8, 2.8 M             | 15, 20 M                 |
| Ground station  | How far you can receive data     | High Earth orbits, 3 M | Moon and Mars, 15 M  | Jupiter and beyond, 40 M |
| Launch pad      | Your own launches                | Small rocket, 10 M     | Medium rocket, 40 M  | Heavy rocket, 60 M       |

Buildings also cost upkeep every month. Without a launch pad you rent a place on another company's rocket. Without a ground station you rent antenna time.

## 4. Money

**Income:** contracts, your own satellites (such as selling weather images), and later investors. Contracts pay 30% at the start and the rest on success. Milestone missions pay in stages while you build.

**Costs:** parts, launches, tests, salaries, upkeep, research, buildings and land. A slim bar always shows your money and what you gain or lose each month.

Example: a small satellite contract pays 5 M. Parts cost 1.3 M, the rented launch 0.8 M, tests 0.2 M and operations 0.2 M. That leaves 2.5 M for salaries and growth.

| Chapter               | Typical contract pays | It costs you | Fixed costs a month | Milestone costs | Milestone pays |
| --------------------- | --------------------- | ------------ | ------------------- | --------------- | -------------- |
| 1 Earth orbit         | 5 M                   | 2.5 M        | 0.3 M               | 5 M             | 17 M           |
| 2 Higher orbits       | 15 M                  | 7.5 M        | 1.0 M               | 22 M            | 52 M           |
| 3 Moon                | 36 M                  | 18 M         | 2.6 M               | 70 M            | 140 M          |
| 4 Mars and neighbours | 80 M                  | 42 M         | 5.2 M               | 180 M           | 320 M          |
| 5 Jupiter and beyond  | 140 M                 | 75 M         | 9.0 M               | 400 M           | 680 M          |

A simple simulation without real player choices found these numbers plausible. It also showed that strong players get very rich from chapter 4 on, which needs balancing.

**Extras** are bought once and change a rule: a coffee cart, a clean tent, a telescope, an old bus as a simulator, a lookout for visitors, and more. None is needed, and nobody can afford them all early.

**When the money runs out** you choose a rescue: a rush job, a loan from Toni's aunt (a quarter of every pay goes back to her), a crazy bet with a good part paid now, or a client who pays early. Selling a building and letting people go are the last ways. A client also lends what is missing for parts or a launch, so nobody waits in front of a finished satellite. The game never ends because of money.

**Investors** appear in chapter 3. They pay a large sum once and set a demand, such as reaching the Moon within three years. If you miss it, they take a share of your contract income.

## 5. Parts and suppliers

About 70 parts in the full game. Prices don't jump around. Every single part of a satellite can come from another supplier.

| Supplier                                              | Price       | Delivery             | Reliability           |
| ----------------------------------------------------- | ----------- | -------------------- | --------------------- |
| Second-hand                                           | 55% cheaper | Very fast            | Very poor             |
| Budget                                                | 32% cheaper | Slow                 | Lower                 |
| Standard                                              | Normal      | Normal               | Normal                |
| Premium                                               | 50% dearer  | Fast                 | Higher                |
| Own workshop, inside the assembly hall from chapter 3 | 30% cheaper | Depends on your team | Grows with experience |

- Each supplier has a character, and now and then one makes an offer or delivers late.
- Unused parts go to the warehouse and sell for 60% of their price.
- Two parts can be compared side by side. The better value is marked, with one sentence on what it changes for the current design.

## 6. People

You choose five named leaders and set the size of the team behind each. A leader has a face, one strength and one weakness, and gets better with every mission.

| Leader                     | What a good leader and a bigger team change     |
| -------------------------- | ----------------------------------------------- |
| Engineering                | Fewer hidden faults, quicker new designs        |
| Assembly                   | Shorter building time                           |
| Research                   | Faster projects                                 |
| Mission operations         | Better options in key calls, more precise burns |
| Management, from chapter 2 | Lower fixed costs, better contracts             |

Leaders cost 0.015 to 0.04 M a month and team members 0.008 M. Too much work at once makes a team tired, which causes faults. One line in the office says so. There are no mood bars.

## 7. Building spacecraft and rockets

You build with your hands in a 3D workshop. A part is dragged from the tray onto the satellite and snaps into the place where it fits. The satellite you see is the one that flies.

**Every job has a wish** that the last design cannot meet, such as a sharper picture, less weight or a tight budget. There are always at least two ways to do it. Toni names the problem first, and tells the solution only when asked.

| Body            | What it can carry                                                  | What makes it special              |
| --------------- | ------------------------------------------------------------------ | ---------------------------------- |
| Small satellite | 1 small engine, 1 tank, 2 instruments                              | Cheap, shares a ride               |
| Large satellite | 1 to 2 engines, 2 tanks, 4 instruments or antennas, large panels   | Lots of power for paying customers |
| Space probe     | 1 to 2 engines, 4 tanks, 6 instruments, large dish                 | Long life, far from Earth          |
| Lander          | 1 to 4 engines, 4 tanks, legs, 3 instruments, room for a rover     | Engines must beat gravity          |
| Rover           | Wheels, power, 3 instruments                                       | Rides inside a lander              |
| Rocket          | 2 to 3 stages, 1 to 9 engines a stage, up to 4 boosters, nose cone | Lifts only what its numbers allow  |

Five numbers are introduced one by one. Each is a bar with a mark for what the mission needs.

| Number     | Question it answers                         | Appears                        |
| ---------- | ------------------------------------------- | ------------------------------ |
| Weight     | Can the rocket lift it?                     | First mission                  |
| Cost       | Does it fit the budget?                     | First mission                  |
| Fuel range | Can it get there?                           | First satellite with an engine |
| Power      | Does everything run, even far from the Sun? | Chapter 2                      |
| Radio link | How quickly does the data get home?         | Chapter 2                      |

Heat protection and radiation appear only on missions that need them. If a design can't work, the game says why in one sentence and suggests one change.

Designs can be saved, copied and reused. One that has flown successfully is more reliable, so there is a real choice between proven and new.

**From design to launch:** order what's missing from the warehouse, the team assembles it in the hall where you can watch, you decide which tests to run, and the finished spacecraft goes to your launch pad or the rented rocket.

**Tests.** Every new design has a few hidden faults. A test costs roughly 5% of the spacecraft's price and one to three weeks. You run the shaking test yourself with a lever and watch what falls off. It finds some of the faults, and you then repair them. A harder test finds more, but can break a good part. The chance of success is shown as a range, which tests make narrower and usually better. Starting values for a normal design: about 75% without tests, 90% with all of them, up to 95% for a proven design.

## 8. Research

40 technologies: eight branches with one step per chapter. Each unlocks something you can see, such as a part, a building level or a mission.

| Branch          | Chapter 1            | Chapter 2           | Chapter 3                     | Chapter 4              | Chapter 5                |
| --------------- | -------------------- | ------------------- | ----------------------------- | ---------------------- | ------------------------ |
| Propulsion      | Small thrusters      | Rocket engine       | Landing engine, reusable rockets | Engine that starts after months in space | Ion engine               |
| Structures      | Light frame          | Rocket stages       | Landing legs                  | Folding rover bay      | Heavy light-weight tanks |
| Navigation      | Star tracker         | Precise burns       | Landing radar                 | Planet flybys          | Self-steering probes     |
| Communication   | Better antenna       | Relay satellites    | Large dish                    | Deep-space link        | Laser link               |
| Power           | Folding solar panels | Sun-tracking panels | Batteries for the lunar night | High-efficiency panels | Nuclear battery          |
| Science         | Earth camera         | Weather radar       | Moonquake sensor              | Rover laboratory       | Ice radar                |
| Heat protection | Insulating foil      | Radiators           | Heaters for the lunar night   | Heat shield            | Shield for fast arrivals |
| Deep space      | Reliable electronics | Long-life parts     | Self-repairing software       | Hibernation            | Radiation vault          |

- A project needs scientists, money each month and time: 2 to 4 months in chapter 1, up to 24 in chapter 5.
- Mission data helps. A Moon orbiter's measurements shorten the landing radar project, for example.
- One to three projects run at once, depending on the lab.
- About 25 of the 40 lead to Europa. The rest support a style of play, such as cheap launches or strong science.

## 9. Missions and progression

Five chapters each end with one milestone. Within a chapter you choose freely among handmade missions and small contracts. In-game years are an expectation, not a limit.

| Chapter               | Milestone                                                                          | Handmade missions to choose from                                                                      | What's new                                     | Time                       |
| --------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------- | -------------------------- |
| 1 Earth orbit         | Three working satellites that photograph Earth                                     | University radio, weather camera, ship tracking, removing space junk                                  | Land, builder, staff, tests                    | About 3 h, 2 years         |
| 2 Your own rocket     | Your own space station: its modules find each other in orbit and dock              | First launch of your own rocket, a capsule that comes home, seats sold to others, station modules     | Rocket workshop, launch pad, test stand, rivals | About 4 h, 3 years         |
| 3 The Moon            | Your astronauts on the Moon                                                        | First astronaut in orbit, crew for the station, Moon orbiter, landing without a crew                  | Astronauts, reusable rockets, investors        | About 5 h, 4 years         |
| 4 Mars                | Your rover finds a stone that needed water                                         | Orbiter, small lander, asteroid visit, a rover you draw, a drive along an old river                   | Launch windows, planet swings, choices by radio | About 6 h, 4 years         |
| 5 Europa              | A sign of the ocean under the ice                                                  | The biggest ship, a swing over your own town, deep dives past Europa                                  | Years-long journeys, radiation                 | About 7 h, 9 years or more |

**Chapter 2** ends the time of rented rockets. In the workshop you design your own, from stages, engines and tanks. You try the engines on the test stand and fly from your own launch pad. On top goes more than satellites: a capsule that comes home by parachute, places that you sell to others, and the parts of a station run by robots. Nobody is on board yet.

**Chapter 3** begins with your first astronauts. Everything about people in space belongs here and to later chapters. Rockets that land again make the many flights to the Moon affordable.

**Chapter 4** happens in a room of its own, with a map on which the planets really move. The way to Mars opens every 26 months. Scouts go first, and what they find makes the landing easier. Then a rover that you draw lands with your answers, and drives along an old river, order by order. See [CHAPTER4](CHAPTER4.md).

**Chapter 5** is Europa, and it is the end of the journey that the game promises. You draw the biggest ship and build it from two halves in space. It passes Mars and your own land at night, and takes 4.7 years to Jupiter. Then it dives past the ice moon, and between two dives you choose what to do with one quiet week. Everybody reaches the ending, but how sure the answer is depends on the player. See [CHAPTER5](CHAPTER5.md). Titan and the edge of the solar system are ideas for later chapters. Players are not told about them, because nothing is decided.

**The roadmap screen** shows the whole journey from your field to the finale in one picture. A gold thread is sewn from chapter to chapter as goals are reached. The chapter you play shows its goals and how many are left until the next one, and its one gold button leads to the same next step that Toni suggests. Every later chapter already shows the three best things it brings. A small label at the top of the land always says which of the five chapters this is, and opens this map. Whoever starts a new game sees all five patches first, and the end of every chapter shows a picture of the next one.

**A success is told twice at most:** in the newspaper and on the result, or on one card. If it was a goal, its patch lies on that card and flies into the label. Whatever has become possible is announced once, one thing after the other.

**Contracts and deadlines.** Every mission shows its goal, pay, deadline, minimum equipment and suggested staff before you accept. Small contracts are put together from tested building blocks. Missing a deadline lowers the pay. Only missions tied to a launch window can truly be missed, and then the next window comes.

**Crazy bets.** Rich people send pianos, goldfish and cheese to space. They pay about twice as much, but nothing in advance, and a loss costs money and your good name.

**After the milestone** of chapter 1 the game goes on: every success in a row makes the next job better paid and dearer to lose.

**The wall** collects a sewn patch for every kind of job, the pictures and records, and goals to reach.

**The crew** disagrees now and then, and you decide who is right. The real chances are shown first.

**Rivals.** Three agencies appear in chapter 2. They win some contracts and sometimes reach a milestone first, which costs you the bonus for being first but never the mission itself.

## 10. Flying a mission

Launch, landing and success should make a player call a friend over, so they get the most care. Nothing is a prerecorded film: the picture shows your real design on the path the game calculated.

The launch hour, the weather and the cameras are different from flight to flight.

| Moment                               | What you see                                                          | What you decide                        |
| ------------------------------------ | --------------------------------------------------------------------- | -------------------------------------- |
| Launch, 60 to 90 seconds             | Countdown, fire and smoke, the sky turning black, stages falling away | Go or no-go, then up to one key call   |
| Journey                              | The orbit or the solar system with your path                          | Which route, and fine-tuning the burns |
| Arrival or landing, 60 to 90 seconds | The surface coming closer, dust, silence, then the first picture      | One or two key calls                   |
| Success                              | First signal, your team's reaction, what it changed                   | What to do with the money and data     |

Routine launches can be skipped. First times always get the full show.

**Routes.** In chapter 1 you set burns by hand, by pulling the path as in the older game. Later the navigation team offers up to three routes, and you can fine-tune the one you choose. Example for Jupiter:

| Route                                        | Travel time     | Fuel needed                               |
| -------------------------------------------- | --------------- | ----------------------------------------- |
| Direct                                       | About 2.7 years | Very high: 6.3 km/s from low Earth orbit  |
| Past Mars and Earth, as Europa Clipper flies | About 5.5 years | Much lower, because the planets add speed |

**Trouble in flight.** Now and then something goes wrong. The flight waits, and you have 14 seconds to choose. Trouble comes from your real satellite, its hidden faults, its suppliers and the rented rocket. None comes back before all that fit have been seen. Example: an engine runs hot 40 seconds after launch.

- Throttle down: safer, but you end up in a lower orbit and need more fuel later.
- Keep going: full orbit, with a 15% risk of losing the engine.
- Switch to the backup sensor: only if you ran the engine test. It shows that the engine is fine.

The crew says how good it thinks each answer is, and it guesses better with people in mission control. Saying nothing is always the worst choice. The dice are thrown and saved before lift-off, so loading again never changes them.

**When something fails.** A lost spacecraft is really lost. It is told as a story: the front page of the local paper, then four clues on a table and three suspects. Whoever finds the cause learns the most from it. You keep part of the research, and that fault becomes less likely. Insurance is optional and pays back 60% of the cost. A partly successful mission pays about a quarter to two thirds.

### What's real and what's simplified

| Real                                                                           | Simplified                                 |
| ------------------------------------------------------------------------------ | ------------------------------------------ |
| Distances, travel times and launch windows, such as Mars about every 26 months | All planets move in one flat plane         |
| Fuel use, engine power and weight                                              | One body pulls at a time                   |
| Burns take time and are never perfect                                          | The autopilot steers launches and landings |
| Less sunlight and slower radio far away                                        | Radiation and heat are one number each     |

Polar orbits are their own mission type with a higher fuel need, because a flat model can't show them being steered.

## 11. Screens

The game opens with its sewn patch over the land: continue, new game, saved games, settings. In the game the land is the centre. Clicking a building flies the camera to it and opens its screen. Name and money are at the top left, date and speed at the top right, and the areas are big buttons at the bottom. They appear one by one.

| Screen                | Opened from                   | Its one job                    |
| --------------------- | ----------------------------- | ------------------------------ |
| Land                  | Start                         | See everything, build, upgrade |
| Jobs                  | Dock                          | Choose what's next             |
| Crew                  | Office                        | Leaders and team sizes         |
| Extras and the wall   | Dock, after the second flight | Things to buy, things achieved |
| Money                 | Money in the top bar          | Where it comes from and goes   |
| Workshop              | Assembly hall                 | Build a satellite and test it  |
| Parts                 | Warehouse                     | Compare, buy and sell          |
| Research              | Lab                           | Start projects                 |
| Flight                | Mission control or launch pad | Direct a mission               |
| Result                | After each mission            | What happened and why          |

- Each screen has one gold button. Details open on request.
- A building you don't own yet has no screen, so the first hour has only a few.
- Toni suggests one next step, and nothing more.
- The game needs a computer. On a phone, it says so politely.

## 12. Look and sound

- **Land.** An aerial shot of a real space centre, seen at an angle, with limited turning and zooming. Light changes over the day, and trucks and people move about. Buildings visibly grow, and an unfinished spacecraft can be seen through the open hall door.
- **Spacecraft.** Real engineering: foil, metal, wiring and shadows. The older game's models and materials are the starting point.
- **Space.** Earth stays as it is in the older game. The Moon, Mars and Jupiter use real NASA pictures where they're free to use.
- **Interface.** Night-blue panels over a sunny land, one typeface (Archivo), and gold only for the next action. The rules are in [PLAY.md](PLAY.md). No glowing frames, no decorative numbers and no invented readings.
- **Sound.** Real recordings and sampled instruments, no synthetic sounds. Surf and distant work on the land, a launch you can feel, and real silence in space with only the radio and quiet music. One tune runs through everything. See [SOUND.md](SOUND.md).

## 13. Smooth first

- Target: 60 pictures a second at 1920 × 1080 on Adi's laptop, and never below 45 in a launch.
- Detail drops automatically before it stutters. A setting lets players choose "Smooth" or "Beautiful" instead.
- Expensive light and shadows on the land are calculated in advance rather than while playing.
- When nothing moves, nothing is redrawn.
- Every step is measured on that laptop before it counts as finished.

The older game still lags a bit there, and the cause isn't known yet. The look test starts by measuring it.

## 14. Saving and difficulty

Four places for saved games, and the game saves all the time. Closing the browser in mid-flight loses nothing. A game can be renamed, copied, saved as a file and read from one, because clearing browser data would otherwise delete it. Each place also keeps an earlier state, for when a save breaks.

One choice at the start for now. The relaxed setting for decisions is not built yet:

| Choice     | Options                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| Decisions  | Strict (recommended): what happens, happens. Relaxed: you can go back to just before a launch.                           |
| Difficulty | Easy: 12 M to start, long deadlines, more reliable parts. Normal: 8 M. Hard: 7 M, short deadlines, less reliable parts. |

The physics never changes. Normal is balanced first. Replays differ through the leaders on offer, the contracts and which research you skip.

## 15. Technical plan

The game stays in the browser with the tools it already uses, and no new paid software is expected. Rules and calculations stay separate from the graphics, which keeps a later download version possible.

| Part of the older game                         | What happens to it                                            |
| ---------------------------------------------- | ------------------------------------------------------------- |
| Flight calculations and their tests            | Kept, then extended with the Sun, planets, launch and landing |
| Earth, stars, light and spacecraft materials   | Kept                                                          |
| 3D parts and the assembly hall                 | Kept, and rebuilt to fit the new bodies                       |
| Pulling the path to plan a burn                | Kept for chapter 1                                            |
| One part per place builder                     | Replaced by guided building                                   |
| Headquarters with job list and research points | Replaced by the land, the calendar and research projects      |
| Single flights with free retries               | Replaced by many missions on one calendar                     |
| Opening flight, launch film and phone version  | Leave the game; the older version stays saved on GitHub       |
| Test saves                                     | Won't carry over                                              |

What has to be built new:

- **One clock for everything.** All events, such as deliveries, salaries and arrivals, sit in one calendar. The game jumps from event to event, so fast-forwarding stays exact and quick.
- **The agency model:** money, people, buildings, stock, contracts and research, without any graphics. It can then play thousands of games automatically to test the balance.
- **The route finder.** It searches possible routes in the background, so the picture doesn't freeze.
- **Missions, parts and technologies as plain data lists,** so chapters can be added without rewriting the game.
- **Loading by chapter,** so Jupiter isn't downloaded before you need it.

### Physics reference results

These still hold for the kept flight calculations and are checked by automated tests in `tests/`. If a result is off, find out why. Never adjust the test to pass. `npm run physics` prints them next to the calculated values, and the details of the model are in section 5 of the older spec.

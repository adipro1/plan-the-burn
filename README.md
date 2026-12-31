# Mission Horizon

**You get an empty field by the sea. Turn it into a space agency.**

Build satellites by hand, launch them, blow some up, and find out why. Then design your own rockets, send people to the Moon, and look towards Mars.

<a href="https://adipro1.github.io/plan-the-burn/"><img src="docs/pictures/launch-moon-mars.webp" alt="A rocket lifts off, another one explodes, two astronauts walk on the Moon, and a rover sinks to the ground of Mars on ropes" width="100%"></a>

### [▶ Play it now in your browser](https://adipro1.github.io/plan-the-burn/)

No download and no account. You need a computer, not a phone. Turn the sound on.

## From an empty field to this

![The agency in chapter 3: halls, a research lab, a tower, and a Moon rocket waiting by the sea](docs/pictures/land.jpg)

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/pictures/workshop.jpg" alt="A satellite in the workshop, with its parts below">
<br><b>Build it by hand</b><br>
Pick every part yourself. Then shake it until the weak one falls off, before space does it for you.
</td>
<td width="50%" valign="top">
<img src="docs/pictures/question.jpg" alt="Three answers to a question during a launch, with nine seconds left">
<br><b>Nine seconds to decide</b><br>
A whole wedding of balloons, right above your rocket. Steer around them, or straight through?
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/pictures/rocket.jpg" alt="An own rocket in the tall hall, with its stages named">
<br><b>Design your own rockets</b><br>
Stages, engines, boosters. Teach the first stage to come home and land.
</td>
<td width="50%" valign="top">
<img src="docs/pictures/station.jpg" alt="A space station with a pink greenhouse above the Earth">
<br><b>Run a space station</b><br>
Bring up new rooms, a greenhouse and paying guests. Then go outside and fix the leak.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/pictures/window.jpg" alt="Two astronauts look at the Moon through a round window">
<br><b>Choose who flies</b><br>
They write you letters and have their own fears. You are the one who has to bring them home.
</td>
<td width="50%" valign="top">
<img src="docs/pictures/moon.jpg" alt="An astronaut beside the flag of the agency on the Moon">
<br><b>Stand on the Moon</b><br>
With the flag of your own agency in the ground, and the Earth in the sky.
</td>
</tr>
</table>

**Next stop: Mars.** The rover comes down on ropes from a flying crane, and you make the calls. The chapter is still being built, but you can [try the landing now](https://adipro1.github.io/plan-the-burn/mars.html).

[![A rover hangs on ropes below a flying crane, above the red sand of Mars](docs/pictures/mars.jpg)](https://adipro1.github.io/plan-the-burn/mars.html)

Every picture here is from the game itself.

## Where to play

| Page                                                                 | What it is                                                        |
| -------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [**The game**](https://adipro1.github.io/plan-the-burn/)             | The newest test version. It needs a computer, not a phone         |
| [Landing on Mars](https://adipro1.github.io/plan-the-burn/mars.html) | A trial for chapter 4, on a page of its own                       |
| [The older game](https://adipro1.github.io/plan-the-burn/old.html)   | "Plan the Burn", the first idea. Kept, but no longer worked on    |
| [itch.io](https://plan-the-burn.itch.io/mission-horizon)             | The page for players. It changes only when Adi uploads a new file |

The game saves by itself in your browser. "Save as a file" in the game keeps a copy.

## How far it is

| Chapter           | What happens                                      | State                               |
| ----------------- | ------------------------------------------------- | ----------------------------------- |
| 1 The empty field | First buildings, and satellites you build by hand | Can be played                       |
| 2 Your own rocket | Own rockets, orbit, and a small station           | Can be played                       |
| 3 People in space | Astronauts, rockets that land, people on the Moon | Can be played                       |
| 4 Mars            | Scouts, the landing, and a rover                  | Being built. Trial landing is ready |
| 5 Europa          | The moon of Jupiter with an ocean under its ice   | Planned                             |

More in the [roadmap](docs/ROADMAP.md).

## What is where

You never need to open most of this. To read about the game, open [docs](docs/README.md).

| Folder                 | What is in it                                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| [docs](docs/README.md) | **Everything to read:** the plan, the chapters, the decisions, the saved versions         |
| [src](src)             | The game itself: its rules, pictures, buttons and words                                   |
| [public](public)       | Finished pictures, 3D models and sounds that the game loads                               |
| [tests](tests)         | Automatic checks, and [saved games](tests/saves/README.md) to jump to any chapter         |
| [land](land)           | Tools that make the land, the buildings and the rocket                                    |
| [film](film)           | Tools for the older game's launch film, and for the [short videos](film/shorts/README.md) |
| [scripts](scripts)     | Small helpers, such as the one that makes the file for itch.io                            |
| [.github](.github)     | The robot that puts each new version on the test link                                     |

The single files below the folders are settings and start pages. They have to stay where they are:

- `index.html`, `mars.html` and `old.html` are the three pages under "Where to play".
- Names that end in `-lab.html` are small test pages for one scene each. Players never see them.
- `CLAUDE.md` holds the rules that Claude follows in this project.
- All others are settings for the tools.

## Three GitHub words

- **Commit:** one saved step, with a sentence that says what changed.
- **Branch:** a copy to work on, so that nothing half-finished disturbs the game. `main` is the good version, the one you see here. Names that start with `claude/` are work in progress.
- **Pull request:** the question "may this work go into `main`?"

To run the game on your own computer or to change it, see [For developers](docs/FOR-DEVELOPERS.md).

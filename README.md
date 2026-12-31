# Mission Horizon

A browser game about building your own space agency, from an empty field to other worlds.

[![The title of the game: an empty field by the sea, with a launch pad on the island behind it](docs/pictures/title.jpg)](https://adipro1.github.io/plan-the-burn/)

## Play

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

- `index.html`, `mars.html` and `old.html` are the three pages from the table at the top.
- Names that end in `-lab.html` are small test pages for one scene each. Players never see them.
- `CLAUDE.md` holds the rules that Claude follows in this project.
- All others are settings for the tools.

## Three GitHub words

- **Commit:** one saved step, with a sentence that says what changed.
- **Branch:** a copy to work on, so that nothing half-finished disturbs the game. `main` is the good version, the one you see here. Names that start with `claude/` are work in progress.
- **Pull request:** the question "may this work go into `main`?"

To run the game on your own computer or to change it, see [For developers](docs/FOR-DEVELOPERS.md).

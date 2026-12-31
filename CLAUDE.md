# Mission Horizon (the older game is "Plan the Burn")

The name is Mission Horizon everywhere (Adi, 2026-12-31). Three things keep an old name on purpose: the older game itself, the keys in the browser's storage (`field-to-orbit`, `plan-the-burn`), because players would lose their saved games, and the address of the repository until chapter 4 is finished. Renaming the repository also changes the test link, so the links in the docs, `test-link.yml` and `src/data/credits.ts` change with it.

A browser game about building a private space agency, from an empty field to Europa. Docs: [SPEC](docs/SPEC.md), [PLAY](docs/PLAY.md) (how it should feel and look), [SOUND](docs/SOUND.md), [ROADMAP](docs/ROADMAP.md), [DECISIONS](docs/DECISIONS.md).

Now: chapters 1, 2 ([CHAPTER2](docs/CHAPTER2.md)), 3 ([CHAPTER3](docs/CHAPTER3.md)) and 4 ([CHAPTER4](docs/CHAPTER4.md)) are playable from the empty field to a stone at an old river on Mars. 2, 3 and 4 wait for Adi's verdict and for a measurement on the laptop. `index.html` is the new game, `old.html` the older one. Chapter 5 ([CHAPTER5](docs/CHAPTER5.md)) is planned; nothing of it starts before Adi has tried chapter 4.

## Commands

- `npm install` once, then `npx playwright install chromium` once for the browser test
- `npm run dev` starts the game for development
- `npm run check` runs everything: formatting, lint and import check, types, unit tests, build, browser test
- `npm test`, `npm run lint`, `npm run typecheck`, `npm run test:browser` run one part
- `npm run physics` prints the physics results next to the reference values
- `npm run balance` checks the jobs of the older game
- Without Playwright's own browser: `CHROMIUM_PATH=/path/to/chromium npm run test:browser`. Set `PORT` when 4173 is taken. Build first, because these tests run the built game
- `npm run chapter-one` plays chapter 1 of the new game automatically and prints the balance
- `npm run chapter-two` goes on from there: launch pad, own rockets, orbit, and the station at the end of chapter 2
- `npm run chapter-three` goes on through chapter 3: letters, training centre, rockets that land, the robot and the people on the Moon, the own station and its guests. Chapter 3 is open to everybody
- `npm run chapter-four` goes on through chapter 4: scouts, the rover, the landing and the drive
- `npm run mars` prints how the trial landings on Mars end. The trial itself is `mars.html`, not part of the itch.io file
- `?dev` at the end of the game's address adds a menu to the title that starts any chapter from `tests/saves`. It never touches saved games
- `npm run itch` makes `itch/mission-horizon-itch.zip`, the file for itch.io, without the older game
- `npm run format` fixes formatting
- Remaking the land files and the test pages for single scenes: see [FOR-DEVELOPERS](docs/FOR-DEVELOPERS.md)

## Architecture rules

1. `sim` and `game` import nothing from `render`, `ui` or `state`. `sim`, `game`, `data` and `text` use no packages and no browser features. `sim` uses no `Date` or `Math.random`. Lint enforces this.
2. The flight is a function of plan, craft, seed and simulation time. Real time only decides how far simulation time advances per frame.
3. Per-frame values never go through React state. The scene reads them directly; telemetry text updates about 10 times a second.
4. Predictions take under 8 ms on a laptop.
5. Floating origin around the camera focus and a suitable depth-buffer strategy. No jitter at any zoom, from metres to 400000 km.
6. Time acceleration in a flight 1× to 100000× in steps of ten, plus Skip to next event. It drops before burns, gravity hand-offs and failures, and is limited to 100× during burns.
7. Saves use localStorage with a version number, validation and migrations. A broken save never crashes the game. A refresh mid-flight resumes it.
8. 3D flight assets load separately from the management screens, and later chapters only when needed.
9. Smooth first: 60 pictures a second at 1920 × 1080 on a laptop with Intel Iris Xe graphics, never below 45 in a launch. What isn't smooth there gets simplified or cut.

Engine units are km, kg and s. The land and the launch are drawn in metres. All player-facing text lives in `src/text`. Computers only: a phone gets a polite message. Ask before adding a runtime dependency.

## Working with Adi

- Adi is new to code: plain language, exact steps, explain a technical word once.
- Decide technical questions and note them in DECISIONS. Ask, with a recommendation, about game feel, cost or what players see.
- One step of the ROADMAP at a time. Never start the next without Adi's OK.
- Look at the running game with screenshots before saying something works. A step is finished only when it was measured on Adi's laptop. Say when you disagree with the spec, and update the docs when it changes.
- Never fake flight paths, telemetry or buttons. Never weaken or delete a test to make it pass.
- Never publish the game, make a repository public, buy or sign up for anything without asking. Adi has agreed to two things so far: this repository is public and the test link is online.
- The repository is public: no private details in files or commit messages, such as email addresses.

## Saving to GitHub

- Small commits in plain English, pushed straight away. Never commit secrets.
- The newest work is on `claude/project-thread-pt2vd0`. It holds everything of the branches before it, so merge it before you push from another one. Every push there updates the test link, https://adipro1.github.io/plan-the-burn/, if lint, types, unit tests and build pass. Unfinished commits start with `WIP`.
- `main` always passes `npm run check`. A push to it updates the test link too. On Adi's OK: merge into `main` and add a line to [VERSIONS](docs/VERSIONS.md).
- Keep the overview: one branch per piece of work. Once it is in `main`, ask Adi whether the branch may go.
- The front page ([README](README.md)) and [docs/README](docs/README.md) are for Adi, so in plain language. Update them when a chapter's state, a folder or a page in `docs` changes. Technical things go into FOR-DEVELOPERS.
- Never force-push, delete branches or rewrite history without asking. Report and fix failed pushes first.
- "Go back" means: list the saved versions in plain language, restore the chosen one, keep the current state.

## End of a step

Report what works now (three sentences at most), exact steps to try it, two or three questions to watch, what is not good yet, what comes next, and the GitHub link. Then stop and wait.

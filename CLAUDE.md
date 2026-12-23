# Plan the Burn

A browser game about planning orbital burns. Docs: [SPEC](docs/SPEC.md), [ROADMAP](docs/ROADMAP.md), [DECISIONS](docs/DECISIONS.md).

## Commands

- `npm install` once, then `npx playwright install chromium` once for the browser test
- `npm run dev` starts the game for development
- `npm run check` runs everything: formatting, lint and import check, types, unit tests, build, browser test
- `npm test`, `npm run lint`, `npm run typecheck`, `npm run test:browser` run one part
- `npm run physics` prints the physics results next to the spec's reference values
- `npm run balance` checks that every job can be done and leaves a choice
- `npm run format` fixes formatting

## Architecture rules

1. `sim` and `game` import nothing from `render`, `ui` or `state`. `sim`, `game`, `data` and `text` use no packages and no browser features. `sim` uses no `Date` or `Math.random`. Lint enforces this.
2. The flight is a function of plan, craft, seed and simulation time. Real time only decides how far simulation time advances per frame.
3. Per-frame values never go through React state. The scene reads them directly; telemetry text updates about 10 times a second.
4. Predictions take under 8 ms on a laptop.
5. Floating origin around the camera focus and a suitable depth-buffer strategy. No jitter at any zoom, from metres to 400000 km.
6. Time acceleration 1× to 100000× in steps of ten, plus Skip to next event. It drops before burns, gravity hand-offs and failures, and is limited to 100× during burns.
7. Saves use localStorage with a version number, validation and migrations. A broken save never crashes the game. A refresh mid-flight resumes it.
8. 3D flight assets load separately from the headquarters screens.

Engine units are km, kg and s. All player-facing text lives in `src/text`. Ask before adding a runtime dependency.

## Working with Adi

- Adi is new to code: plain language, exact steps, explain a technical word once.
- Decide technical questions and note them in DECISIONS. Ask, with a recommendation, about game feel, cost or what players see.
- One phase at a time. Never start the next without Adi's OK.
- Look at the running game with screenshots before saying something works. Say when you disagree with the spec, and update the docs when it changes.
- Never fake flight paths, telemetry or buttons. Never weaken or delete a test to make it pass.
- Never publish the game, make the repository public, buy or sign up for anything without asking.

## Saving to GitHub

- Small commits in plain English, pushed straight away. Never commit secrets.
- `main` always passes `npm run check`. Each phase has its own branch, such as `phase-2-first-flight`. Unfinished commits there start with `WIP`.
- On Adi's OK: merge into `main`, tag (`phase-2`), push both.
- Never force-push, delete branches or rewrite history without asking. Report and fix failed pushes first.
- "Go back" means: list the saved versions in plain language, restore the chosen one, keep the current state.

## End of a phase

Report what works now (three sentences at most), exact steps to try it, two or three questions to watch, what is not good yet, what comes next, and the GitHub link. Then stop and wait.

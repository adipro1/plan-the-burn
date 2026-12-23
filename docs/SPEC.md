# SUPERPROMPT: Plan the Burn

Working title: **Plan the Burn** (keep the name in one constant, it may change).

You are the lead developer, game designer and physics engineer of this project. Read this whole file before doing anything. It replaces every earlier spec.

**How to start:** do Phase 0 only, then stop and report. Section 14 says how to work with me.

---

## 1. The game in one paragraph

A browser game about flying spacecraft the way real flight controllers do: you **plan burns on an orbit, commit, watch reality drift from the plan, and learn why**. It opens straight into a flight, with no install, sign-up or menu. A complete beginner should reach orbit within minutes, then find a small space agency growing around that success: contracts, budgets, research, and eventually the Moon.

**First player to please:** someone who likes space videos and has never played a space sim.

**What must be special, in this order:**
1. **Instant.** Open the link and you are flying. This is the lead edge. When priorities clash, it wins.
2. **It explains why.** After every flight the game shows what happened and what would have changed the outcome, using real re-simulations.
3. **Your choices matter.** Craft, contract and research decisions visibly change flights.
4. **Real history.** Each mission connects to something that really happened.

Browser games with rockets and manoeuvre nodes already exist. "It runs in a browser" is therefore not enough: the first 90 seconds and the debrief are what set this apart. Put the most care there.

**Test for every feature:** does it help the player plan, understand or care about a burn? If not, leave it out.

## 2. Core loop

1. **Choose** a contract: objective, payload, budget cap, reward.
2. **Design** a craft inside that budget. Δv, thrust and reliability update instantly.
3. **Plan** burns on the orbit. The predicted path updates while dragging.
4. **Commit and fly.** Execution is imperfect and parts can fail. The player can plan corrections at any time.
5. **Debrief.** What happened, why, and one thing to try.
6. **Research**, then take on something harder.

Retrying is free and instant, back to step 2 or 3 with everything kept. It only lowers the score.

## 3. Scope of version 1

**In:** 3 story missions, 5 contracts, vehicle lab, flight view, debrief, headquarters, 7-node research tree, local saves, launch cinematic, Mission 1 on phones.

**Out (do not build, do not leave stubs in the interface):** accounts, cloud saves, multiplayer, leaderboards, payments, landings, atmospheric flight, playable launch, docking, plane changes, planets beyond the Moon, a separate solar system explorer, sandbox mode, historical challenge mode, full mobile support, AI features.

**Prepare for, without building:**
- Missions are pure data files, so historical challenges and extra campaigns can be added without engine changes.
- All player-facing text lives in one English strings module, so German can be added later.

The earlier "simulation lab" and "mission control" screens are one screen here: the flight view.

## 4. The first 90 seconds

Build this exactly, then tune it by watching people play.

| Moment | What the player sees |
|---|---|
| Page opens | Earth fills the screen. Title, one button: **Launch**. Nothing else competes for attention. |
| Launch | A cinematic of 8–10 seconds: lift-off, sky darkening, booster falling away. Skippable at any moment. Flight assets load behind it. |
| Arrival | Time is paused. The predicted path is a curve that runs into Earth. Flight director: "Booster's gone. You're at 229 km, and you'll fall back before you make it round. Let's fix that." |
| First plan | One burn is already placed at the top of the arc with zero strength. The player drags **one** control. The path lifts off the planet live and closes into an orbit. This is the magic moment, so make it feel superb. |
| Commit | One button. The burn runs, the orbit closes, the team reacts. |
| Debrief | Short. One idea: "You didn't go higher. You went sideways fast enough to keep missing the ground." |
| Reward | Only now: "Name your agency." Then headquarters appears for the first time.  |

Returning players skip all of this and land in headquarters.

**Targets**
- A new player commits their first burn within 90 seconds of the page opening, without help.
- Initial download before the Launch button works: 2 MB compressed or less. Everything needed for Mission 1: 8 MB or less.
- 60 fps on an ordinary laptop with integrated graphics, 30 fps or more on a mid-range phone.
- No sound before the first click.

## 5. Physics

Use kilometres, kilograms and seconds everywhere in the engine, in double precision. Thrust in part data is in newtons, so convert it explicitly. Never let rendering scale leak into physics.

### 5.1 Model

- **Planar.** All motion is in one plane. Rendering is fully 3D.
- **One body pulls at a time** (patched conics). Inside the Moon's sphere of influence only the Moon acts, otherwise only Earth. State vectors are converted at the crossing.
- **Coasting is analytic.** Propagate with a universal-variable Kepler solver (elliptic, near-parabolic and hyperbolic), with safeguarded Newton iteration and a bisection fallback. This makes time acceleration exact at any speed.
- **Burns are numerical.** RK4 with a fixed 0.25 s step, shortened for the last step. Thrust acts, propellant drains, mass falls.
- **Moon:** circular orbit, prescribed angle `phase0 + 2πt / T`.
- **Re-entry:** below 100 km altitude at Earth the flight ends. Below 0 km at the Moon is an impact.
- There is no drag, no Sun and no launch simulation. Say so in the game on a short "What's simplified" page.

| Constant | Value |
|---|---|
| μ Earth | 398600.4418 km³/s² |
| Earth radius | 6378.137 km |
| μ Moon | 4902.800 km³/s² |
| Moon radius | 1737.4 km |
| Earth–Moon distance | 384400 km |
| Moon period | 27.321661 days |
| Sphere of influence | a·(μ_Moon/μ_Earth)^(2/5) ≈ 66183 km |
| g₀ | 9.80665 m/s² |

Rocket equation: Δv = Isp · g₀ · ln(m₀ / m₁).

### 5.2 Burns

A burn node has a time, a Δv and an angle relative to the current direction of travel (0° prograde, 180° retrograde, ±90° radial).

- The node time is the **middle** of the burn. Ignition is at node time minus half the nominal burn duration.
- Thrust direction follows the direction of travel during the burn, offset by the node angle.
- The engine cuts off when the delivered Δv reaches the target or propellant runs out.
- Predictions simulate the **finite** burn with rated thrust, never an instant kick. Planned and flown paths must use the same code, differing only in the errors in 5.3.
- Up to 5 nodes. Overlapping burns and nodes in the past are refused with a clear reason.

### 5.3 Why the flight differs from the plan

One seeded random generator per attempt. Store the seed so every flight can be replayed exactly.

Each burn draws one pointing error and one cutoff error from normal distributions, clamped at 2.5σ:

| Guidance | Pointing σ | Cutoff σ |
|---|---|---|
| Basic | 1.0° | 1.0 % |
| Mid | 0.4° | 0.4 % |
| Advanced | 0.1° | 0.1 % |

In low orbit these are minor. On the way to the Moon they are huge, which is the point: Moon flights **need a correction burn**, and better guidance makes it cheaper. In my prototype (60 simulated flights per level, corrected 8 hours after departure) the median correction was about 70 m/s with basic, 30 m/s with mid and 10 m/s with advanced guidance.

### 5.4 Part failures

Failures must feel fair: risk visible beforehand, and always a decision afterwards.

- Every part has a reliability. The vehicle lab shows the craft's combined chance of a trouble-free flight and names the weakest part.
- At most one failure per flight, decided from the seed. None in Mission 1, and none until Mission 2 is completed.
- On failure, time pauses, the responsible team member explains it in two sentences, and the prediction updates.

| Failure | Effect | The player's decision |
|---|---|---|
| Engine cut-out | Burn stops at 30–80 % of its Δv | Restart is possible after 60 s: re-plan from the new orbit |
| Thrust loss | Thrust falls to 60 % for the rest of the flight | Longer burns: start earlier, or split them |
| Guidance drift | Errors triple | Wait 90 minutes to recalibrate, or burn now and accept the risk |
| Propellant leak | Propellant escapes slowly | Isolate now and lose 8 % for certain, or finish the burn first and risk up to 20 % |

Recovering from a failure and completing the mission earns a visible bonus.

### 5.5 Reference results

These come from an independent prototype. Turn them into automated tests. If yours disagree beyond the tolerance, find out why and tell me. Do not adjust the test to pass.

| Case | Expected | Tolerance |
|---|---|---|
| Circular orbit, 400 km | v = 7.6686 km/s, period 92.560 min | 0.01 % |
| Same orbit, coasted 30 days | radius unchanged | 1 m |
| Kepler solver forwards then backwards, elliptic and hyperbolic | returns to the start | 1 m |
| 300 → 800 km transfer, instant burns | 138.16 + 135.68 m/s, coast 2869.5 s | 0.1 % |
| 300 km → 42164.17 km radius, instant burns | 2425.7 + 1466.8 m/s | 0.1 % |
| Mission 1 start, 185 m/s at the top | perigee ≈ 190 km, apogee ≈ 250 km | 3 km |
| Mission 1 start, 210 m/s at the top | perigee ≈ 250 km, apogee ≈ 275 km | 3 km |
| Mission 2, Light/A/S/Basic/Battery (loaded mass 2305 kg) | available Δv = 267.0 m/s | 0.1 |
| Moon flight below | closest approach ≈ 1000 km, burn 144.0 s, 1377 kg used, arrival at the sphere of influence after ≈ 4.02 days | 100 km, 0.5 s, 1 kg, 0.05 d |

*Moon flight:* circular 300 km orbit, craft at angle 0 at t = 0, both craft and Moon moving counter-clockwise, Moon phase0 = 2.0 rad. Craft 2190 kg loaded, 1500 kg propellant, 30000 N, Isp 320 s. One prograde burn of 3110 m/s with node time 5438.03 s, no errors.

Two further tests: a flight gives identical results at every time-acceleration level, and the same seed gives the same flight.

**Expect extreme sensitivity on Moon flights.** In that example 1 m/s more moves the closest approach from about 1000 to about 4100 km, while 1 s of timing moves it by about 10 km. So the planner needs fine controls: 0.1 m/s and 1 s steps, plus a **Refine** button that searches near the player's plan (±5 % Δv, ±120 s) for the target. Refine only works once the player's own plan already reaches the Moon's sphere of influence.

## 6. Parts

Five slots, one part each. The contract supplies the payload. Cost is in credits (M). "Unlock" names the research node.

| Frame | Mass kg | Max loaded mass kg | Cost | Reliability | Unlock |
|---|---|---|---|---|---|
| Light | 100 | 3000 | 2 | – | start |
| Standard | 220 | 8000 | 5 | – | S1 |
| Composite | 130 | 8000 | 12 | – | S2 |

| Engine | Mass kg | Thrust N | Isp s | Cost | Reliability | Unlock |
|---|---|---|---|---|---|---|
| A, simple | 40 | 5000 | 300 | 4 | 0.97 | start |
| B, powerful | 90 | 30000 | 320 | 10 | 0.95 | P1 |
| C, efficient | 70 | 10000 | 345 | 16 | 0.92 | P2 |

| Tank | Empty mass kg | Propellant kg | Cost | Reliability | Unlock |
|---|---|---|---|---|---|
| S | 30 | 200 | 2 | 0.99 | start |
| M | 60 | 600 | 4 | 0.99 | start |
| L | 130 | 1500 | 7 | 0.99 | S1 |
| XL | 320 | 4000 | 12 | 0.98 | S2 |

| Guidance | Mass kg | Cost | Reliability | Unlock |
|---|---|---|---|---|
| Basic | 15 | 3 | 0.97 | start |
| Mid | 25 | 8 | 0.98 | N1 |
| Advanced | 45 | 16 | 0.99 | N2 |

| Power | Mass kg | Endurance | Cost | Reliability | Unlock |
|---|---|---|---|---|---|
| Battery | 20 | 12 hours | 2 | – | start |
| Solar | 45 | unlimited | 7 | – | W1 |

When endurance runs out, contact is lost and the flight ends. The vehicle lab warns when the mission is likely to take longer than the battery lasts.

Give parts short invented names. No real manufacturers or agencies.

**The vehicle lab must show:** available Δv against the mission's typical need as one clear bar, loaded mass against the frame limit, cost against the budget cap, burn time for the main burn, and flight reliability. When something doesn't fit, say what to change in one sentence. The rocket equation opens on demand with the player's own numbers in it.

## 7. Missions and contracts

All start in a circular 300 km orbit unless stated. "Need" is the typical Δv including burn losses.

### Story

**M1, First Orbit.** Start on a falling arc: highest point 250 km, lowest −400 km, 5 minutes before the top. Payload 500 kg, cap 15, need 203 m/s. Pre-built craft: Light/A/S/Basic/Battery. Success: perigee ≥ 180 km and apogee ≤ 400 km. Best accuracy: 250 × 250 km.
*Teaches:* orbit is sideways speed.

**M2, Higher Ground.** Reach 800 × 800 km, ±25 km. Payload 1900 kg, cap 24, need 274 m/s.
*Teaches:* two burns on opposite sides of the orbit, and Δv. The M1 craft has 267 m/s here, just too little, so this is the first design decision. The M tank solves it.

**M3, Around the Moon.** Pass the Moon at 100–3000 km altitude. Payload 300 kg, cap 42, need about 3170 m/s plus correction. Moon phase0 = 2.0 rad. Needs L or XL tank and solar power, so research S1 and W1 first.
*Teaches:* leading a moving target, and mid-course correction. Engine A works, with a burn of nearly 14 minutes. Engine B does it in under 3. Make the moment the Moon's gravity takes over feel big: camera, sound, silence, one line of radio.

### Contracts

Each has **standard** and **ambitious** terms, chosen before design. Ambitious pays 1.5× research points for a lower cap and half the tolerance.

| Contract | Objective | Payload kg | Need m/s | Cap standard / ambitious |
|---|---|---|---|---|
| C1 Clean Sweep | From 600 km circular, lower perigee to ≤ 60 km so an old satellite burns up | 2000 | 157 | 22 / 16 |
| C2 Long Look | Reach 300 × 3000 km, ±100 km | 500 | 625 | 22 / 16 |
| C3 Weather Eye | Reach 1200 × 1200 km, ±40 km | 1500 | 473 | 24 / 16 |
| C4 Fixed Star | Reach geostationary altitude, 35786 km circular, ±500 km | 400 | 3893 | 45 / 35 |
| C5 Lunar Post | Enter lunar orbit: lowest point ≥ 100 km, highest ≤ 12000 km | 300 | 3540 | 46 / 34 |

For C1 and C5 only the budget changes on ambitious terms. C5 opens after M3. C1–C3 open after M1, C4 after M2.

### History

Each mission's debrief ends with a short "How it was really done" (for example Sputnik 1 for M1, Syncom 3 for C4, Luna 10 for C5). Look up every historical claim, store its source link in the mission data, and leave out anything you cannot verify. No agency logos, and no suggestion of endorsement.

## 8. Scoring, budget and research

**Budget** is a cap per contract, not a bank account. It cannot be exceeded, and unspent money raises the score. Nobody can go bankrupt.

**Score out of 100**, for completed missions:
- Accuracy 40
- Propellant 25: reference Δv compared with Δv used
- Budget 20: share of the cap left unspent, full marks for the cheapest workable craft
- Attempts 15: first try 15, second 10, third 5, then 0
- Recovery bonus +10 after a part failure, total capped at 100

**Research points** = base × (0.6 + 0.4 × score/100). Bases: M1 60, M2 90, M3 200, C1 50, C2 60, C3 70, C4 120, C5 160. Replaying pays only the improvement over the previous best.

| Node | Cost | Unlocks | Requires |
|---|---|---|---|
| S1 Structures | 60 | Standard frame, L tank | – |
| S2 Structures | 120 | Composite frame, XL tank | S1 |
| P1 Propulsion | 80 | Engine B | – |
| P2 Propulsion | 140 | Engine C | P1 |
| N1 Navigation | 70 | Mid guidance | – |
| N2 Navigation | 130 | Advanced guidance | N1 |
| W1 Power | 50 | Solar | – |

Before M3 a player can earn 198 to 330 points from M1, M2 and C1–C3 on standard terms, and M3 needs 110. So nobody can buy everything. **Research can be reassigned freely at headquarters between flights**, because otherwise a player who spends early points on navigation and propulsion could lock themselves out of the Moon. Reassigning also invites experimenting. Keep both properties when tuning.

**Balance check:** write a script, `npm run balance`, that tries every part combination against every contract. It must confirm that each contract's standard terms allow at least two different craft, that ambitious terms allow at least one, that M2 cannot be flown with the M1 craft, and that a player with the lowest possible passing scores can still afford the research M3 needs. Run it whenever parts, missions or rewards change. It should also report how often a craft with 10 % spare Δv can recover from each failure type. I have not tested failure recovery, so tune those numbers if some failures are nearly always fatal.

## 9. The debrief

This is the second most important screen after the first 90 seconds.

Classify the cause from the flight record, in this order: part failure, ran out of propellant, the plan itself missed the target, or execution error. Then show:

1. **What happened**, in one sentence with one number.
2. **Why**, with planned and flown paths overlaid and the moment they separated marked.
3. **What would have changed it.** Re-simulate the same flight with one change, for example no guidance error, the burn 90 seconds earlier, or the next tank size. Show the result as a ghost path. Offer at most two of these.
4. **One suggestion** and one button: Fly again. The previous plan is kept.

Every explanation must come from a real re-simulation. Never show a generic tip that ignores the actual flight. A successful flight gets the same treatment, focused on what would have scored higher.

## 10. The team

Four people speak through short text radio calls. No voice acting in version 1.

| Role | Name | Voice |
|---|---|---|
| Flight director | Marlow | Calm, few words, trusts you |
| Flight dynamics | Reyes | Loves geometry, talks in shapes and timing |
| Propulsion | Brandt | Blunt, protective of the engine |
| Guidance | Lindqvist | Precise, slightly dry |

Rules: two sentences at most. Each person speaks only about their own field, which is how the player learns who to listen to. Plain words first, with the technical term after them. Never more than one message at a time, never block the controls, never repeat a line within a flight. Humour is allowed when it is dry and rare. Never mock the player.

## 11. Look and feel

**Direction: modern flight software.** Quiet, exact and expensive-looking. The planet is the only spectacle and the interface stays out of its way.

- **Colour:** neutral near-black `#0B0C0E`, warm off-white text `#E8E6E1`, secondary text `#8F9297`, one warm accent `#FF8A3D`. The accent means **"your plan"** and the main action, nothing else. Red appears only for danger or failure.
- **Paths:** planned = dashed accent. Flown = solid off-white. Target = thin grey. Never rely on colour alone.
- **Type:** IBM Plex Sans for text, IBM Plex Mono with tabular figures for numbers. Self-hosted and subset.
- **Layout:** the 3D view fills the screen. Telemetry sits along one edge, the burn timeline along the bottom, radio in one corner. All panels can be hidden with one key.
- **Show few numbers:** altitude, speed, highest point, lowest point, Δv left, next event. Everything else is one click away.
- **Motion:** purposeful and short. Respect reduced-motion settings.
- **Avoid:** glowing cyan, navy gradients, glass panels, card grids, fake sci-fi readouts, decorative numbers, pills everywhere, emoji.

**Earth** should look convincing: day and night sides, city lights, clouds, thin atmosphere at the edge. Use public-domain NASA imagery (Blue Marble, Black Marble, CGI Moon Kit) resized and compressed, with a credits page. If you cannot download a file, tell me exactly which one to fetch and where to put it.

**Camera:** smooth zoom from the craft to the whole Earth–Moon system. Double-click focuses. The craft becomes an icon when it is too small to see.

**Phone, Mission 1 only:** portrait, 3D view on top, one large control in a bottom sheet, touch targets of at least 44 px. After the debrief: say that the coming missions need a bigger screen, with share and copy-link buttons. Say honestly that progress stays on this device, and never suggest that it moves to a computer.

**Accessibility:** everything works by keyboard, visible focus, readable contrast, text that scales.

## 12. Technical architecture

**Stack:** Vite, React, TypeScript (strict), Three.js with React Three Fiber and Drei, Zustand, Tailwind CSS, Vitest, Playwright. A static site with no backend.

Vite instead of the Next.js in the earlier spec: nothing here needs a server, and a smaller, simpler build serves "instant" better.

Latest versions in December 2026 were Vite 8.4, React 19.3, Three 0.188, React Three Fiber 9.8, Drei 10.7, Zustand 5.1, Tailwind 4.3, TypeScript 7.1 and Vitest 5.1. Check peer dependencies before installing, since React Three Fiber 9.8 requires React below 19.4. Read current documentation rather than relying on memory. Ask before adding any other runtime dependency.

```text
src/
  sim/        pure TypeScript: no React, Three.js, DOM, Date or Math.random
    kepler, bodies, burn, frames, predict, flight, events, rng, elements
  game/       missions, scoring, failures, debrief, economy, research, save
  data/       bodies, parts, contracts, research, all as typed data
  text/       every player-facing string
  render/     3D scene, reads simulation state and never changes it
  ui/         screens and components
  state/      Zustand stores
scripts/      balance
docs/         SPEC.md, ROADMAP.md, DECISIONS.md
```

Rules:
1. `sim` and `game` import nothing from `render`, `ui` or `state`. Enforce this with an automated check.
2. The flight is a function of plan, craft, seed and simulation time. Real time only decides how far simulation time advances per frame.
3. Per-frame values never go through React state. The scene reads them directly, and telemetry text updates about 10 times a second.
4. Predictions must feel instant while dragging: under 8 ms on a laptop. My prototype took about 1–2 ms.
5. Handle the scale range (metres to 400000 km) with a floating origin around the camera focus and a suitable depth-buffer strategy. No jitter or flickering at any zoom level.
6. Time acceleration: 1×, 10×, 100×, 1000×, 10000×, 100000×, plus **Skip to next event**. It drops automatically before burns, gravity hand-offs and failures, and is limited to 100× during burns.
7. Saves use localStorage with a version number, validation on load, and migrations. A broken save never crashes the game. Test that a refresh mid-flight resumes that flight.
8. Load the 3D flight assets separately from the headquarters screens.

## 13. Phases

Work through one phase at a time. A phase is finished when its checks pass **and** I have said OK.

**Phase 0, Foundation.**
Check that Node, npm, git and the GitHub CLI (`gh`) are ready, and guide me if not. Create the GitHub repository as described in section 14. Set up the project, folder structure, tests, linting and the import check. Save this file as `docs/SPEC.md`, create `docs/ROADMAP.md` from this section and an empty `docs/DECISIONS.md`. Write a `CLAUDE.md` under 60 lines containing only commands, the rules from section 12, the way of working from section 14, and links to the docs.
*Done when:* the app starts and shows an empty page with the right background and fonts, one command runs every check, and the first commit is visible on GitHub.

**Phase 1, Physics.**
Everything in section 5 except failures, with no graphics at all.
*Done when:* every test in 5.5 passes, and you have shown me the results as a readable table.

**Phase 2, First playable flight.**
Mission 1 from arrival to result with plain graphics: planner, live prediction, commit, time acceleration, success or failure.
*Done when:* a browser test completes the mission.
*I check:* **is dragging the burn and watching the orbit close already fun?** If not, we improve this before anything else. Polish will not rescue it.

**Phase 3, The first 90 seconds.**
Section 4 complete: real Earth, launch cinematic, team, first debrief, phone version, loading targets. Then help me put a private preview online.
*I check:* I give the link to three people who don't play space games and watch without helping. We fix what confuses them.

_Changed on 2026-12-22 by Adi: the agency (Phase 7) moved into Phase 4. The current order is in [ROADMAP.md](ROADMAP.md)._

**Phase 4, Vehicle lab and Mission 2.**
Parts, live performance, multi-burn planning, `npm run balance`.
*I check:* did I understand why my first craft couldn't do it?

**Phase 5, Things go wrong.**
Guidance errors, corrections, failures, the full debrief with ghost paths.
*I check:* after failing, do I know why, and do I want to try again?

**Phase 6, The Moon.**
Gravity hand-off in the interface, long time acceleration, camera across the full scale, Refine, Mission 3.
*I check:* does arriving at the Moon give me goosebumps?

**Phase 7, The agency.**
Headquarters, contracts with standard and ambitious terms, research, scoring, saves, history texts.
*I check:* play from the start to the Moon in one go.

**Phase 8, Polish.**
Sound, transitions, accessibility, performance, copy, a second round of testing with new people.

**Phase 9, Release.**
Name and domain, credits, "What's simplified" page, share image, privacy-friendly basic statistics only if I agree, public launch. Free hosting plans often forbid commercial use, so check the terms with me before we add paid content.

## 14. How to work with me

I have no experience with this kind of code. You write all of it.

**Always**
- Explain in plain language. When a technical word is necessary, explain it once.
- Give me exact steps: which command, which link to open, what I should see.
- Decide technical questions yourself and note them in `docs/DECISIONS.md` with one line of reasoning. Ask me about anything that changes how the game feels, what it costs or what players see, with a recommendation.
- Work in small steps, run the checks, and save progress to GitHub as described below.
- Look at the running game yourself with screenshots before telling me something works.
- Tell me when you disagree with this spec. It is a strong starting point, not a law. Update the docs when we change something.

**Never**
- Fake anything. No scripted flight paths, invented telemetry or buttons that do nothing. The launch cinematic is the one exception, because it is clearly a film.
- Start the next phase without my OK.
- Weaken or delete a test to make it pass.
- Put the game online, make the repository public, buy or sign up for anything without asking me first. Pushing to our private repository is always fine.
- Report something as finished when you have not checked it.

**Saving progress to GitHub**
- In Phase 0, create a new **private** repository called `plan-the-burn` on my GitHub account (`adipro1`) and connect this folder to it. If I am not logged in, walk me through `gh auth login`. I do the login myself. If a repository with that name already exists, ask me and never overwrite it.
- Before the first commit, add a `.gitignore` that covers `node_modules`, build output and `.env` files. Never commit passwords, keys or tokens.
- Commit after every small step that works, with a short message in plain English, and **push straight after each commit**. Never leave more than about 30 minutes of work unpushed.
- `main` always holds a version that passes all checks. Build each phase on its own branch, such as `phase-2-first-flight`, and push that branch as you go. Unfinished work may be pushed there if the commit message starts with `WIP`.
- When I say OK to a phase, merge it into `main`, tag it (`phase-2`), and push both.
- Never force-push, delete branches or rewrite history without asking me. If a push fails, tell me and fix it before continuing.
- If I say "go back", show me the saved versions in plain language and restore the one I pick without losing the current state.

**End every phase with this report**
1. What works now, in three sentences or fewer.
2. How to try it: exact steps.
3. What I should pay attention to: two or three questions.
4. What is not good yet, honestly.
5. What comes next.
6. The link to the saved version on GitHub.

Then stop and wait.

---

**Start now with Phase 0.** First tell me in a few sentences how you understand the game, and name anything in this document that looks wrong or contradictory to you. Then begin.

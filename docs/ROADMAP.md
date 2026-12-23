# Roadmap

One phase at a time. A phase is finished when its checks pass **and** Adi has said OK.
The full description is in [SPEC.md](SPEC.md), section 13.

**Now:** Phase 4 is built and waits for its OK. Phases 0 to 3 are approved. Adi changed the order after Phase 3: the agency came forward, so phases 4 to 7 differ from the spec.

## Phase 0: Foundation

Check that Node, npm, git and the GitHub CLI (`gh`) are ready, and guide me if not. Create the GitHub repository as described in section 14. Set up the project, folder structure, tests, linting and the import check. Save this file as `docs/SPEC.md`, create `docs/ROADMAP.md` from this section and an empty `docs/DECISIONS.md`. Write a `CLAUDE.md` under 60 lines containing only commands, the rules from section 12, the way of working from section 14, and links to the docs.

_Done when:_ the app starts and shows an empty page with the right background and fonts, one command runs every check, and the first commit is visible on GitHub.

## Phase 1: Physics

Everything in section 5 except failures, with no graphics at all.

_Done when:_ every test in 5.5 passes, and you have shown me the results as a readable table.

## Phase 2: First playable flight

Mission 1 from arrival to result with plain graphics: planner, live prediction, commit, time acceleration, success or failure.

_Done when:_ a browser test completes the mission.

_I check:_ **is dragging the burn and watching the orbit close already fun?** If not, we improve this before anything else. Polish will not rescue it.

## Phase 3: The first 90 seconds

Section 4 complete: real Earth, launch cinematic, team, first debrief, phone version, loading targets. Then help me put a private preview online.

_I check:_ I give the link to three people who don't play space games and watch without helping. We fix what confuses them.

## Phase 4: Your space agency

Headquarters, contracts with standard and ambitious terms, budgets, research, scoring, saves, history texts, the 3D workshop, planning with several burns, corrections in flight, Mission 2, `npm run balance`.

_I check:_ does it feel like running my own agency and building my own spacecraft? Did I understand why my first craft couldn't do Mission 2?

## Phase 5: Things go wrong

Part failures and reliability, the full debrief with ghost paths.

_I check:_ after failing, do I know why, and do I want to try again?

## Phase 6: The Moon

Gravity hand-off in the interface, long time acceleration, camera across the full scale, Refine, Mission 3.

_I check:_ does arriving at the Moon give me goosebumps?

## Phase 7: The whole way

What came forward into Phase 4 is played as one piece and balanced again with failures and the Moon.

_I check:_ play from the start to the Moon in one go.

## Phase 8: Polish

Sound, transitions, accessibility, performance, copy, a second round of testing with new people.

## Phase 9: Release

Name and domain, credits, "What's simplified" page, share image, privacy-friendly basic statistics only if I agree, public launch. Free hosting plans often forbid commercial use, so check the terms with me before we add paid content.

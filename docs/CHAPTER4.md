# Chapter 4: Mars

Only part 1 is built. Adi tries it first, and the other parts start only with Adi's OK.

1. **The landing, as a trial** (`mars.html`, 2026-12-30). One film of about two minutes that waits for the player: where to land, when the parachute opens, one surprise, whether to take the place, and down on ropes from a flying crane.
2. Launch windows, two scouts, and the way to Mars.
3. The rover on the ground, and what it finds.

## The landing

- Everything is calculated from hidden dice and the calls (`src/game/company/rocket/mars.ts`, `src/sim/mars/entry.ts`). The film shows pieces of that flight. Long parts are shown faster than they are.
- Three places: the plain is safe with little to find, the dunes are steep and windy, the old river has the most to find and the most stones.
- Four surprises, one in each landing: twisted lines, a shield that stays on, radar and camera that disagree, a rover that swings. Each has one sign that is usually right.
- Early or late with the parachute: early gives time but pulls hard and lets the wind carry it far. Late is precise, but dangerous in thin air.
- A radio call takes many minutes in reality, so nobody could answer. The page says so.
- How landings end: `npm run mars`. A careful player gets a good landing in about 4 of 5 on the plain, and in about 2 of 3 in the dunes and at the river.

## Open

- Smoothness on Adi's laptop is not measured. The page has "Copy the numbers" at the end of each landing.
- Whether one landing in three may go wrong for a careful player is for Adi to say.

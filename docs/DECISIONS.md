# Decisions

Technical choices, newest last, one line of reasoning each.

| Date       | Decision                                                                               | Why                                                                                                             |
| ---------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 2026-12-22 | Oxlint checks the code instead of ESLint                                               | ESLint's TypeScript plugin does not support TypeScript 7 yet. Oxlint does not depend on the TypeScript version. |
| 2026-12-22 | The import check lives in the lint rules, and a unit test proves it catches violations | A rule nobody has seen fail cannot be trusted.                                                                  |
| 2026-12-22 | `sim`, `game`, `data` and `text` are type-checked without browser types                | Using the page, storage or timers there becomes an error. Saves will receive their storage from outside.        |
| 2026-12-22 | Imports name the file with its `.ts` ending                                            | Node can then run scripts such as the balance check directly, with no extra tool.                               |
| 2026-12-22 | We make our own font subset with `scripts/subset-fonts.sh`                             | Ready-made Latin subsets leave out Δ, σ, ≤ and ≥, which the game needs.                                         |
| 2026-12-22 | GitHub does not run the checks yet; we run `npm run check` before every push           | Keeps the setup small. Worth adding once there is more to test.                                                 |
| 2026-12-22 | Browser tests run against the built game, not the development server                   | They then test what players will actually download.                                                             |

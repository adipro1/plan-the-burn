# Decisions

Technical choices, newest last, one line of reasoning each.

| Date       | Decision                                                                                                  | Why                                                                                                                      |
| ---------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-22 | Oxlint checks the code instead of ESLint                                                                  | ESLint's TypeScript plugin does not support TypeScript 7 yet. Oxlint does not depend on the TypeScript version.          |
| 2026-12-22 | The import check lives in the lint rules, and a unit test proves it catches violations                    | A rule nobody has seen fail cannot be trusted.                                                                           |
| 2026-12-22 | `sim`, `game`, `data` and `text` are type-checked without browser types                                   | Using the page, storage or timers there becomes an error. Saves will receive their storage from outside.                 |
| 2026-12-22 | Imports name the file with its `.ts` ending                                                               | Node can then run scripts such as the balance check directly, with no extra tool.                                        |
| 2026-12-22 | We make our own font subset with `scripts/subset-fonts.sh`                                                | Ready-made Latin subsets leave out Δ, σ, ≤ and ≥, which the game needs.                                                  |
| 2026-12-22 | GitHub does not run the checks yet; we run `npm run check` before every push                              | Keeps the setup small. Worth adding once there is more to test.                                                          |
| 2026-12-22 | Browser tests run against the built game, not the development server                                      | They then test what players will actually download.                                                                      |
| 2026-12-22 | A flight is calculated as exact pieces, and the state at any moment is read from them                     | Time acceleration then cannot change a flight, because it only decides which moment is shown.                            |
| 2026-12-22 | One function, `simulate`, makes both the prediction and the real flight                                   | They can only differ by the guidance errors, as the spec asks.                                                           |
| 2026-12-22 | Burn angle +90° always means away from the body                                                           | It stays the same for the player whichever way round the orbit goes.                                                     |
| 2026-12-22 | Ignition is planned from the craft's real mass at that moment, and a late burn waits for the previous one | Errors in one burn slightly change the length of the next.                                                               |
| 2026-12-22 | The Moon's 4.02 days in the reference results counts from the burn, not from t = 0                        | The craft waits 5438 s first. Counted from t = 0 the result is 4.083 days; an independent integration agrees within 4 s. |

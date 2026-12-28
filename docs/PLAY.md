# How it should feel

Adi's verdict on the rough game (2026-12-23): the interface looks bad, above all its colors; the
game feels like learning software; building satellites is not intuitive. Wanted: a proper, cool,
fun and sophisticated game. Whoever plays learns on the side, by finding out why the rocket blew up.

## The loop

Take a job (or a crazy bet) → build the satellite with your own hands → shake it and heat it until
the weak part breaks off → launch, with a crowd on the beach → something goes wrong and you have
seconds to decide → party or fireball → find the cause → a bigger land, a better crew, bigger jobs.

## Rules for everything new

- **Show, don't tell.** A picture, a movement or a sound before a sentence. A sentence before two.
- **One thing at a time.** One gold button on the screen. Seven words in a title, about 20 in a text.
- **Every click answers at once:** something moves and something sounds.
- **Honest.** Flight paths, numbers and causes come from `sim` and `game`. A decision really changes
  the odds. The dice lie in the save, so loading again never changes them.
- **The first flight is safe.** The tutorial stays as calm and short as it is.
- **Failure is a story, not a punishment.** It looks spectacular, it is told with humor, it teaches
  one thing, and it gives something back.
- **Tone:** dry, warm, a little cheeky. People, not a manual. No jokes about people being hurt:
  there is never anybody on board or near the pad.
- **Smooth first:** 60 pictures a second on a laptop with Intel Iris Xe graphics. Many things are
  one instanced mesh. Nothing new is loaded or compiled in the middle of a launch.

## The look

Night-blue instruments over a sunny land, and gold foil for the one thing to do next.

| Token       | Value     | Use                                                 |
| ----------- | --------- | --------------------------------------------------- |
| `--night`   | `#0f1c30` | panels                                              |
| `--night-2` | `#1a2c47` | things on panels: cards, wells, buttons             |
| `--night-3` | `#294263` | hover, lines, empty part of a gauge                 |
| `--white`   | `#f4f7fb` | text                                                |
| `--mist`    | `#a3b5cc` | second text                                         |
| `--foil`    | `#ffb71b` | the ONE main button, the chosen thing               |
| `--sky`     | `#5cc0ff` | your satellites, links, places where something fits |
| `--go`      | `#43d692` | good result, enough                                 |
| `--alarm`   | `#ff6251` | danger, too much                                    |

Type: Archivo. Titles are wide and heavy, text is normal width, numbers line up. Sentence case,
never all capitals. Panels float over the land with 16 px around them and round corners: 14 px for a
panel, 10 px for a card, 8 px for a button. No arrows or dots between words, no gradients as
decoration, no glow except where something is really lit.

Every job has a **mission patch**, sewn like the ones on a flight suit. It stands for the job
everywhere: in the list, in the workshop, on the rocket, on the wall afterwards.

The **crew** speaks to the player: a face, a name and one short line.

## Who builds what

| Part                                         | Folder                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------- |
| Workshop: build, shake, heat                 | `src/render/workshop`, `src/ui/workshop`                                  |
| Flight: decisions, explosions, replay, cause | `src/game/company/flight*.ts`, `src/render/land/Launch*`, `src/ui/flight` |
| Bets and crew                                | `src/game/company/crew*.ts`, `bets*.ts`, `src/ui/crew`                    |
| Living base: crowd, party, growth            | `src/render/land/Life*.ts`                                                |
| Look, dock, panels, patches                  | `src/ui/agency`, `src/ui/styles.css`                                      |

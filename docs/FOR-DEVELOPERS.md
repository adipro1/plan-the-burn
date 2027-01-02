# For developers

## Run it on your own computer

1. Install [Node.js](https://nodejs.org) 22.18 or newer.
2. In the project folder, run `npm install` once.
3. Run `npm run dev` and open the link it prints. Add `old.html` to the link for the older game, `mars.html` for the landing on Mars. With `?dev` at the end, the title gets a menu that starts any chapter.

`npm run check` runs every check. The browser test needs `npx playwright install chromium` once. All other commands are in [CLAUDE.md](../CLAUDE.md).

"Details" in the game's settings shows how smoothly it runs, and "Copy the numbers" copies the numbers.

## Test pages for single scenes

They work only with `npm run dev`, by adding the name to the link, and are not part of the built game.

| Page                    | Scene                                    |
| ----------------------- | ---------------------------------------- |
| `labs/rocket.html`      | Own rockets                              |
| `labs/home.html`        | The capsule's way home                   |
| `labs/meet.html`        | Two craft meet in orbit                  |
| `labs/comeback.html`    | First stages that come back              |
| `labs/crew.html`        | The screens of the astronauts            |
| `labs/training.html`    | The training centre                      |
| `labs/crew-flight.html` | Flights with people                      |
| `labs/moon.html`        | The robot's landing on the Moon          |
| `labs/moonwalk.html`    | People on the Moon                       |
| `labs/orbital.html`     | The own station                          |
| `labs/mars-films.html`  | The films on the way to Mars             |
| `labs/mars-room.html`   | The room where the Mars craft are built  |
| `labs/mars-drive.html`  | A drive of the rover                     |
| `labs/europa-ice.html`  | The dives past Europa and the goodbye    |
| `labs/europa-way.html`  | The films on the way to Jupiter          |
| `labs/europa-room.html` | The room of the ship                     |
| `labs/mars-touch.html`  | The yard for the rover, and the asteroid |

## The pictures on the front page

They lie in `docs/pictures` and come from the running game: the screens from the saved games in `tests/saves`, the Moon, Mars and the station from the test pages (`window.lab.go`), and the launch from `film/shorts/stage.html`. The moving one is filmed at 2560 × 1440, 30 pictures a second, and packed as an AVIF of 1600 × 900, which stays much sharper than WebP or GIF.

## The test link

`.github/workflows/test-link.yml` builds the game after a push to `main`, and publishes it if lint, types, unit tests and build pass.

## Remake the land files

Only needed after changing a script in `land/`. The finished files are in `public/land`. The scripts use Blender as a Python package, which needs Python 3.13.

```sh
python3.13 -m venv ~/land-tools
. ~/land-tools/bin/activate
pip install bpy==5.3.1 numpy pillow scipy
mkdir -p /tmp/land-previews

# The ground, the island and where the plants stand. Previews go to the first folder.
python land/ground.py /tmp/land-previews public/land

# The workshop room. The first file is a picture of the launch pad, seen through its window
python land/workshop.py launch-pad.jpg public/land

# The tall hall for own rockets, about ten minutes
python land/rocket_hall.py public/land 2400 64

# The close-up pictures of grass, meadow, gravel and asphalt
python land/ground_tiles.py /tmp/land-previews public/land

# Trees and hedges: grow and photograph them, join the pictures, then plant them
python land/trees.py grow /tmp/land-previews
python land/trees.py sheet /tmp/land-previews public/land
python land/trees.py place /tmp/land-previews/plants.bin public/land/trees.bin

# Smoke, fine structure and clouds
python land/textures.py public/land
python land/clouds.py public/land

# Buildings, pad and rocket. The number is the width of the picture.
for name in hall office yard deck booster; do python land/buildings.py $name public/land 2048; done
python land/buildings.py fairing public/land 1024
python land/buildings.py tower public/land
python land/buildings.py movers public/land

# Upper stage and satellite, from the models of the older game's film
python film/game_upper.py public/land/upper.glb public/land/satellite.glb

# Last of all, make the files small: pictures as AVIF, then the ground and the models.
# The game reads only these. Pack only what was made anew, because packing twice loses quality.
python land/pictures.py public/land
node scripts/pack-ground.mjs
node scripts/pack-models.mjs public/land/hall.glb public/land/hall.model
```

One part of `ground.py` can be made alone by adding its name: `near`, `far`, `mesh` or `plants`. For `textures.py` the names are `smoke` and `details`.

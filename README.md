# Field to Orbit

A browser game about building your own space agency: start with an empty field, design spacecraft, and direct their flights. The name is a proposal.

It is at its second step, the **rough game**: the first chapter can be played from an empty field to three satellites that photograph the Earth. You build, sign jobs, design satellites, order parts, test, launch and get paid. New buildings still look plain.

[Spec](docs/SPEC.md) · [Roadmap](docs/ROADMAP.md) · [Decisions](docs/DECISIONS.md)

## Try it

Open https://adipro1.github.io/plan-the-burn/ on a computer. The first load is close to 20 MB.

- Drag to look around, scroll to go closer, click a building to visit it.
- "Go to the launch pad" starts the launch.
- "Smoothness and detail" shows how smoothly it runs, and "Copy the numbers" copies the numbers.

The older game, Plan the Burn, is at https://adipro1.github.io/plan-the-burn/old.html.

## Run it on your own computer

1. Install [Node.js](https://nodejs.org) 22.18 or newer.
2. In this folder, run `npm install` once.
3. Run `npm run dev` and open the link it prints. Add `old.html` to the link for the older game.

`npm run check` runs every check. The browser test needs `npx playwright install chromium` once.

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
```

One part of `ground.py` can be made alone by adding its name: `near`, `far`, `mesh` or `plants`. For `textures.py` the names are `smoke` and `details`.

"""Makes the close-up pictures of the ground: grass, meadow, gravel and asphalt.

python3 ground_tiles.py <scratch folder> <out folder> [grass meadow gravel asphalt]

Each is a square seen from straight above that repeats without a seam. The first three are real
blades and stones, scattered in Blender and lit by a soft sky. Colour is in RGB, the clear part
holds the height, so that grass can grow into gravel instead of fading over it. Everything comes
from random numbers and simple shapes, so there is nothing to credit.
"""
import os
import sys

sys.path[:0] = ['/tmp/film/py']
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

SCRATCH, OUT = sys.argv[1], sys.argv[2]
SIZE = 1024


def noise(size, seed, first, slope=1.0):
    """Seamless noise, 0 mean and about -1 to 1. `first` is the number of waves across."""
    rng = np.random.default_rng(seed)
    f = np.hypot(np.fft.fftfreq(size)[:, None], np.fft.rfftfreq(size)[None, :]) * size
    f[0, 0] = 1
    shape = np.where(f < first, (f / first) ** 2, (f / first) ** -slope) / f
    shape[0, 0] = 0
    out = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((size, size))) * shape, (size, size))
    return out / (2.2 * out.std())


def at(grid, x, y, wide):
    n = grid.shape[0]
    return grid[(y / wide * n).astype(int) % n, (x / wide * n).astype(int) % n]


def mix(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


def wrap(x, y, wide, edge, *more):
    """Repeats what is near an edge on the other side, so that the picture has no seam."""
    parts = []
    for ox in (-wide, 0, wide):
        for oy in (-wide, 0, wide):
            keep = (x + ox > -edge) & (x + ox < wide + edge) & (y + oy > -edge) & (y + oy < wide + edge)
            parts.append([x[keep] + ox, y[keep] + oy, *[m[keep] for m in more]])
    return [np.concatenate(p) for p in zip(*parts)]


def blades(x, y, long, broad, lean, turn, color, steps=3):
    """Bent blades that get narrower towards the tip."""
    n = len(x)
    t = np.linspace(0, 1, steps + 1)
    bend = lean[:, None] * (0.35 * t + 0.65 * t * t)
    out = np.sin(bend) * t * long[:, None]
    up = np.cos(bend) * t * long[:, None]
    half = broad[:, None] * 0.5 * (1 - 0.85 * t**1.5)
    dx, dy = np.cos(turn)[:, None], np.sin(turn)[:, None]
    px, py = x[:, None] + out * dx, y[:, None] + out * dy
    left = np.stack([px - half * dy, py + half * dx, up], -1)
    right = np.stack([px + half * dy, py - half * dx, up + half * 0.5], -1)
    points = np.stack([left, right], 2).reshape(-1, 3)
    one = np.array([[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(steps)])
    faces = (one[None] + (np.arange(n) * (2 * steps + 2))[:, None, None]).reshape(-1, 4)
    shade = (0.45 + 0.55 * t)[None, :, None, None]
    tint = np.broadcast_to(color[:, None, None, :] * shade, (n, steps + 1, 2, 3)).reshape(-1, 3)
    return points, faces, tint


def build(name, points, faces, colors, through=0.0):
    import bpy

    mesh = bpy.data.meshes.new(name)
    corners = faces.shape[1]
    mesh.vertices.add(len(points))
    mesh.vertices.foreach_set('co', points.astype(np.float32).ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set('vertex_index', faces.astype(np.int32).ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set('loop_start', np.arange(0, faces.size, corners, dtype=np.int32))
    layer = mesh.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT')
    layer.data.foreach_set('color', np.c_[colors, np.ones(len(colors))].astype(np.float32).ravel())
    mesh.update(calc_edges=True)
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    tint = nodes.new('ShaderNodeAttribute')
    tint.attribute_name = 'tint'
    dull = nodes.new('ShaderNodeBsdfDiffuse')
    end = nodes.new('ShaderNodeOutputMaterial')
    links.new(tint.outputs['Color'], dull.inputs['Color'])
    if through:
        glow, both = nodes.new('ShaderNodeBsdfTranslucent'), nodes.new('ShaderNodeMixShader')
        both.inputs[0].default_value = through
        links.new(tint.outputs['Color'], glow.inputs['Color'])
        links.new(dull.outputs[0], both.inputs[1])
        links.new(glow.outputs[0], both.inputs[2])
        links.new(both.outputs[0], end.inputs[0])
    else:
        links.new(dull.outputs[0], end.inputs[0])
    mesh.materials.append(material)
    return thing


def soil(wide, seed, tone, rough, cells=512):
    """The bare earth below: a bumpy sheet, a bit wider than the picture."""
    grain, lumps = noise(cells, seed, 60, 0.4), noise(cells, seed + 1, 9, 0.9)
    k = np.arange(-24, cells + 25)
    gx, gy = np.meshgrid(k * wide / cells, k * wide / cells)
    a, b = grain[k % cells][:, k % cells], lumps[k % cells][:, k % cells]
    n = len(k)
    points = np.stack([gx, gy, rough * (0.4 * a + 0.6 * b) - rough], -1).reshape(-1, 3)
    i = (np.arange(n - 1)[:, None] * n + np.arange(n - 1)[None]).ravel()
    colors = np.asarray(tone) * (1 + 0.25 * a + 0.2 * b).reshape(-1, 1).clip(0.3)
    return points, np.stack([i, i + 1, i + n + 1, i + n], -1), colors


def start():
    import bpy

    bpy.ops.wm.read_factory_settings(use_empty=True)


def photo(name, wide, top, samples=32):
    """Looks straight down on the square. Gives linear colour and height from 0 to 1."""
    import bpy

    scene = bpy.context.scene
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    camera.data.type, camera.data.ortho_scale = 'ORTHO', wide
    camera.location = (wide / 2, wide / 2, 20)
    scene.collection.objects.link(camera)
    scene.camera = camera
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle = 2.6, 0.6
    sun.rotation_euler = (0.35, 0.25, 0)
    scene.collection.objects.link(sun)
    world = bpy.data.worlds.new('world')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.9, 1, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising = samples, False
    scene.cycles.max_bounces = 5
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.image_settings.file_format = 'OPEN_EXR'

    def shoot(path):
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        image = bpy.data.images.load(path)
        data = np.empty(SIZE * SIZE * 4, np.float32)
        image.pixels.foreach_get(data)
        # Blender counts lines from below, and y points up there: z in the game is the same way.
        return data.reshape(SIZE, SIZE, 4)

    color = shoot(f'{SCRATCH}/{name}.exr')[..., :3]
    flat = bpy.data.materials.new('height')
    flat.use_nodes = True
    nodes, links = flat.node_tree.nodes, flat.node_tree.links
    nodes.clear()
    where, split = nodes.new('ShaderNodeNewGeometry'), nodes.new('ShaderNodeSeparateXYZ')
    lamp, end = nodes.new('ShaderNodeEmission'), nodes.new('ShaderNodeOutputMaterial')
    links.new(where.outputs['Position'], split.inputs[0])
    links.new(split.outputs[2], lamp.inputs[0])
    links.new(lamp.outputs[0], end.inputs[0])
    bpy.context.view_layer.material_override = flat
    scene.cycles.samples = 8
    height = shoot(f'{SCRATCH}/{name}-height.exr')[..., 0]
    return color, np.clip(height / top, 0, 1)


def keep(name, color, height, quality=80):
    """Saves with the mean colour brought to a middle grey, because the big map gives the tint."""
    mean = color.reshape(-1, 3).mean(0)
    print(name, 'mean', mean)
    # Large differences would show as a pattern where the picture repeats.
    wide = np.stack([gaussian_filter(color[..., i], SIZE / 10, mode='wrap') for i in range(3)], -1)
    color = color / wide * 0.25
    srgb = np.where(color < 0.0031308, color * 12.92, 1.055 * np.clip(color, 0, 1) ** (1 / 2.4) - 0.055)
    data = (np.clip(np.dstack([srgb, height]), 0, 1) * 255 + 0.5).astype(np.uint8)
    image = Image.fromarray(data, 'RGBA')
    path = f'{OUT}/ground-{name}.webp'
    image.save(path, quality=quality, method=6, exact=True, alpha_quality=50)
    image.convert('RGB').save(f'{SCRATCH}/{name}.png')
    image.getchannel('A').save(f'{SCRATCH}/{name}-height.png')
    print(path, os.path.getsize(path) // 1024, 'KB', flush=True)


FRESH, DEEP = np.array([0.10, 0.165, 0.030]), np.array([0.050, 0.100, 0.018])
STRAW, BROWN = np.array([0.36, 0.29, 0.13]), np.array([0.17, 0.11, 0.055])


def grass():
    """5 m of meadow, one blade at a time."""
    start()
    wide, rng = 5.0, np.random.default_rng(1)
    thick, dry = noise(256, 3, 5, 0.8), noise(256, 4, 7, 0.8)
    # Blades grow in tufts and lean outwards.
    tufts = 8600
    tx, ty = rng.uniform(0, wide, (2, tufts))
    big = np.clip(0.75 + 0.45 * at(thick, tx, ty, wide) + rng.normal(0, 0.2, tufts), 0.25, 1.6)
    who = np.repeat(np.arange(tufts), rng.integers(9, 24, tufts))
    n = len(who)
    turn, away = rng.uniform(0, 6.283, n), rng.exponential(0.022, n)
    x, y = tx[who] + away * np.cos(turn), ty[who] + away * np.sin(turn)
    turn += rng.normal(0, 0.7, n)
    long = big[who] * rng.uniform(0.07, 0.20, n)
    lean = np.clip(rng.normal(0.95, 0.4, n), 0.1, 1.9)
    old = rng.random(n) < np.clip(0.16 + 0.22 * at(dry, x, y, wide), 0.03, 0.6)
    color = mix(DEEP, FRESH, np.clip(rng.normal(0.55, 0.3, n) + 0.2 * at(thick, x, y, wide), 0, 1.3))
    color = np.where(old[:, None], mix(BROWN, STRAW, rng.random(n) ** 0.7), color)
    x, y, *rest = wrap(x, y, wide, 0.35, long, rng.uniform(0.004, 0.0085, n), lean, turn, color)
    build('blades', *blades(x, y, *rest), through=0.35)
    # Clover and other small leaves close to the ground.
    n = 42000
    x, y = rng.uniform(0, wide, (2, n))
    ok = at(noise(256, 8, 6, 0.6), x, y, wide) > -0.1
    x, y = x[ok], y[ok]
    n = len(x)
    color = mix(DEEP, FRESH * 1.1, rng.random(n))
    x, y, *rest = wrap(x, y, wide, 0.1, rng.uniform(0.012, 0.03, n), rng.uniform(0.010, 0.022, n), rng.uniform(1.3, 1.6, n), rng.uniform(0, 6.283, n), color)
    points, faces, tint = blades(x, y, *rest, steps=2)
    points[:, 2] += np.repeat(rng.uniform(0.004, 0.05, len(x)), 6)
    build('leaves', points, faces, tint, through=0.2)
    build('soil', *soil(wide, 21, [0.050, 0.050, 0.022], 0.015))
    keep('grass', *photo('grass', wide, 0.16))


def meadow():
    """40 m of the same meadow for looking from farther away: tufts, bare spots, flowers."""
    start()
    wide, rng = 40.0, np.random.default_rng(2)
    thick, dry, kind = noise(512, 31, 9, 0.7), noise(512, 32, 12, 0.7), noise(512, 33, 16, 0.6)
    tufts = 80000
    tx, ty = rng.uniform(0, wide, (2, tufts))
    big = 0.75 + 0.55 * at(thick, tx, ty, wide) + rng.normal(0, 0.25, tufts)
    ok = big > 0.22
    tx, ty, big = tx[ok], ty[ok], np.minimum(big[ok], 1.9)
    who = np.repeat(np.arange(len(tx)), 13)
    n = len(who)
    turn = rng.uniform(0, 6.283, n)
    x, y = tx[who] + 0.05 * np.cos(turn), ty[who] + 0.05 * np.sin(turn)
    old = np.clip(0.22 + 0.42 * at(dry, tx, ty, wide) + rng.normal(0, 0.18, len(tx)), 0, 0.95)[who]
    leaf = np.clip(0.5 + 0.7 * at(kind, tx, ty, wide) + rng.normal(0, 0.2, len(tx)), 0, 1.4)[who]
    color = mix(mix(DEEP, FRESH, leaf), STRAW * 0.8, np.clip(old + rng.normal(0, 0.12, n), 0, 1))
    args = [big[who] * rng.uniform(0.18, 0.42, n), rng.uniform(0.018, 0.04, n), np.clip(rng.normal(1.0, 0.35, n), 0.2, 1.8), turn, color]
    x, y, *rest = wrap(x, y, wide, 0.8, *args)
    build('tufts', *blades(x, y, *rest, steps=2), through=0.3)
    # Daisies, in groups.
    n = 9000
    x, y = rng.uniform(0, wide, (2, n))
    ok = at(noise(512, 35, 14, 0.8), x, y, wide) > 0.55
    x, y = x[ok], y[ok]
    n = len(x)
    points, faces, tint = blades(x, y, np.full(n, 0.045), np.full(n, 0.05), np.full(n, 1.55), rng.uniform(0, 6.283, n), np.tile([0.7, 0.68, 0.55], (n, 1)), steps=1)
    points[:, 2] += 0.42
    build('daisies', points, faces, tint)
    build('soil', *soil(wide, 41, [0.050, 0.060, 0.020], 0.05, 1024))
    keep('meadow', *photo('meadow', wide, 0.5), quality=84)


def gravel():
    """4 m of a gravel yard: stones of all sizes pressed into sandy earth."""
    import bpy  # noqa: F401  (bmesh comes with it)
    import bmesh

    start()
    wide, rng = 4.0, np.random.default_rng(3)
    ball = bmesh.new()
    bmesh.ops.create_icosphere(ball, subdivisions=2, radius=1)
    shape = np.array([v.co for v in ball.verts])
    sides = np.array([[v.index for v in f.verts] for f in ball.faces])
    # A few kinds of broken stone.
    kinds = []
    for _ in range(24):
        s = shape.copy()
        for _ in range(9):
            way = rng.normal(size=3)
            way /= np.linalg.norm(way)
            reach = rng.uniform(0.5, 0.85)
            over = np.maximum(s @ way - reach, 0)
            s -= over[:, None] * way
        kinds.append(s * rng.uniform([0.7, 0.7, 0.45], [1.2, 1.0, 0.75]))
    kinds = np.array(kinds)
    where = noise(256, 51, 5, 0.8)
    n = 52000
    x, y = rng.uniform(0, wide, (2, n))
    size = np.clip(0.0055 * np.exp(rng.normal(0, 0.55, n)), 0.003, 0.034)
    ok = rng.random(n) < 0.72 + 0.5 * at(where, x, y, wide)
    x, y, size = x[ok], y[ok], size[ok]
    n = len(x)
    tones = np.array([[0.36, 0.33, 0.28], [0.26, 0.245, 0.22], [0.44, 0.41, 0.35], [0.14, 0.135, 0.13], [0.32, 0.26, 0.19], [0.50, 0.48, 0.44]])
    color = tones[rng.choice(6, n, p=[0.32, 0.26, 0.16, 0.1, 0.1, 0.06])] * rng.uniform(0.8, 1.2, (n, 1))
    x, y, size, turn, kind, color = wrap(x, y, wide, 0.05, size, rng.uniform(0, 6.283, n), rng.integers(0, 24, n), color)
    n, m = len(x), len(shape)
    s = kinds[kind] * size[:, None, None]
    c, d = np.cos(turn)[:, None], np.sin(turn)[:, None]
    points = np.stack([x[:, None] + s[..., 0] * c - s[..., 1] * d, y[:, None] + s[..., 0] * d + s[..., 1] * c, s[..., 2] + size[:, None] * 0.25], -1)
    faces = (sides[None] + (np.arange(n) * m)[:, None, None]).reshape(-1, 3)
    build('stones', points.reshape(-1, 3), faces, np.repeat(color, m, 0))
    build('soil', *soil(wide, 61, [0.27, 0.225, 0.165], 0.006, 1024))
    keep('gravel', *photo('gravel', wide, 0.03))


def asphalt():
    """3 m of tar with small stones. The clear part is a second, larger picture: cracks and stains."""
    wide, rng = 3.0, np.random.default_rng(4)
    n = 120000
    places, size = rng.uniform(0, wide, (n, 2)), np.clip(rng.normal(0.0042, 0.0014, n), 0.0015, 0.008)
    tone = np.clip(rng.normal(0.115, 0.045, n), 0.03, 0.34)
    warm = rng.uniform(-0.06, 0.10, n)
    fine = 2
    s = (np.arange(SIZE * fine) + 0.5) * wide / (SIZE * fine)
    gx, gy = np.meshgrid(s, s)
    away, who = cKDTree(places, boxsize=wide).query(np.c_[gx.ravel(), gy.ravel()], workers=-1)
    stone = np.clip((size[who] - away) / 0.0012, 0, 1)
    # Stones that have come loose leave small dark holes.
    hole = rng.random(n)[who] < 0.05
    light = 0.047 * (1 - stone) + stone * tone[who] * (1 - 0.35 * (away / size[who]) ** 2)
    light = np.where(hole, 0.02 + 0.012 * (1 - stone), light)
    color = light[:, None] * (1 + warm[who][:, None] * stone[:, None] * np.array([1, 0.35, -0.6]))
    color = color.reshape(SIZE, fine, SIZE, fine, 3).mean((1, 3))
    # The larger picture covers 24 m.
    k = np.arange(SIZE) / SIZE * 24
    gx, gy = np.meshgrid(k, k)
    bend, bend2 = noise(SIZE, 71, 12, 0.9), noise(SIZE, 72, 12, 0.9)
    gx, gy = (gx + 0.45 * bend) % 24, (gy + 0.45 * bend2) % 24
    line = np.zeros((SIZE, SIZE))
    for count, where, seed in ((26, noise(SIZE, 73, 4, 0.8) - 0.0, 1), (420, noise(SIZE, 74, 5, 0.8) - 0.62, 2)):
        spots = np.random.default_rng(seed).uniform(0, 24, (count, 2))
        d, _ = cKDTree(spots, boxsize=24).query(np.c_[gx.ravel(), gy.ravel()], k=2, workers=-1)
        gap = (d[:, 1] - d[:, 0]).reshape(SIZE, SIZE)
        line = np.maximum(line, np.clip((0.045 - gap) / 0.03, 0, 1) * np.clip(where / 0.2, 0, 1))
    stains = 0.62 + 0.13 * noise(SIZE, 75, 7, 0.9) + 0.06 * noise(SIZE, 76, 60, 0.5)
    drops = noise(SIZE, 77, 26, 0.4)
    stains -= 0.16 * np.clip((drops - 0.85) / 0.25, 0, 1)
    keep('asphalt', color, np.clip(stains, 0.3, 0.95) * (1 - 0.85 * line))


for part in sys.argv[3:] or ['grass', 'meadow', 'gravel', 'asphalt']:
    globals()[part]()

"""Grows the plants of the island leaf by leaf and photographs them from all sides.

python3 trees.py grow <scratch> [names]     makes the plants and takes the pictures (some minutes)
python3 trees.py sheet <scratch> <out>      joins them into trees.webp and trees-color.webp
python3 trees.py place <before> <after>     gives each plant that ground.py placed its picture

The game draws each plant as one flat card that shows the nearest of these pictures. Every plant
has 12 pictures around it at 4 heights of the camera.
"""
import math
import sys

sys.path[:0] = ['/tmp/film/py']
import numpy as np
from scipy.spatial import cKDTree

AROUND = 12
RISE = (4, 20, 38, 60)  # degrees above level ground
TILE = 224
# name: high (m), half width of a picture (m), pixels of a picture
KINDS = {
    'round': (7.8, 4.7, TILE),
    'loose': (9.0, 5.0, TILE),
    'wide': (8.0, 5.4, TILE),
    'cedar': (11.2, 6.0, TILE),
    'spruce': (11.4, 6.1, TILE),
    'hedge': (1.7, 1.65, TILE // 2),
    'flowers': (1.65, 1.65, TILE // 2),
}


class Shape:
    """Triangles with a colour each."""

    def __init__(self):
        self.places, self.colors = [], []

    def cards(self, at, along, across, color, bend=0.18):
        """Leaves: four corners, pointed at both ends, folded a little along the middle."""
        n = np.cross(along, across)
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        fold = n * np.linalg.norm(across, axis=1, keepdims=True) * bend
        a, b = at - along, at + along
        c, d = at + across + fold, at - across + fold
        self.places.append(np.stack([a, c, b, a, b, d], 1).reshape(-1, 3))
        self.colors.append(np.repeat(color, 2, 0))

    def tubes(self, a, b, ra, rb, color, sides=5):
        way = b - a
        way = way / (np.linalg.norm(way, axis=1, keepdims=True) + 1e-9)
        side = np.cross(way, np.where(abs(way[:, 2:3]) < 0.9, [[0, 0, 1.0]], [[1.0, 0, 0]]))
        side /= np.linalg.norm(side, axis=1, keepdims=True)
        other = np.cross(way, side)
        turn = np.arange(sides + 1) / sides * 2 * np.pi
        ring = side[:, None] * np.cos(turn)[None, :, None] + other[:, None] * np.sin(turn)[None, :, None]
        low, high = a[:, None] + ring * ra[:, None, None], b[:, None] + ring * rb[:, None, None]
        quads = np.stack([low[:, :-1], low[:, 1:], high[:, 1:], low[:, :-1], high[:, 1:], high[:, :-1]], 2)
        self.places.append(quads.reshape(-1, 3))
        shade = color * (0.92 + 0.16 * RNG.random((len(a), 1)))
        self.colors.append(np.repeat(shade, sides * 2, 0))

    def join(self):
        return np.concatenate(self.places), np.concatenate(self.colors)


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


def anywhere(n):
    return unit(RNG.normal(size=(n, 3)))


def leaf_colors(n, color, spread=0.22, yellow=0.12):
    c = np.array(color) * (1 + spread * RNG.normal(size=(n, 1)).clip(-2, 2))
    c[:, 0] *= 1 + yellow * RNG.normal(size=n)
    return c.clip(0.004, 1)


def leafy(high, lobes, trunk, leaves, size, color, bark, hang=0.0, points=2600, tufts=1000):
    """Grows a tree towards points in its crown, as real twigs grow towards light."""
    crown = []
    weight = np.array([a * b * c for *_, a, b, c in lobes])
    for (x, y, z, a, b, c), w in zip(lobes, weight / weight.sum()):
        p = anywhere(int(points * w)) * RNG.random((int(points * w), 1)) ** (1 / 2.2)
        crown.append(p * [a, b, c] + [x, y, z])
    goals = np.concatenate(crown)
    step = 0.17
    nodes = [np.array([0.0, 0, -0.4])]
    parent = [-1]
    lean = np.array([0.0, 0, 1])
    while nodes[-1][2] < trunk:
        lean = unit(lean + RNG.normal(size=3) * [0.05, 0.05, 0])
        nodes.append(nodes[-1] + lean * step)
        parent.append(len(nodes) - 2)
    for _ in range(140):
        tree = cKDTree(np.array(nodes))
        far, near = tree.query(goals)
        goals, near = goals[far > 0.3], near[far > 0.3]
        if len(goals) < 20:
            break
        where = np.array(nodes)
        pull = np.zeros_like(where)
        np.add.at(pull, near, unit(goals - where[near]))
        grown = np.unique(near)
        new = where[grown] + unit(unit(pull[grown]) + RNG.normal(size=(len(grown), 3)) * 0.18 + [0, 0, 0.12]) * step
        before = len(nodes)
        nodes.extend(new)
        parent.extend(grown)
        if len(nodes) == before:
            break
    where, parent = np.array(nodes), np.array(parent)
    # Each branch is as thick as all twigs that hang on it together.
    load = np.full(len(where), 0.007**2.25)
    for i in range(len(where) - 1, 0, -1):
        load[parent[i]] += load[i]
    thick = load ** (1 / 2.25)
    thick *= min(1.0, 0.021 * high / thick[0])
    thick = np.maximum(thick, 0.006)
    shape = Shape()
    i = np.arange(1, len(where))
    shape.tubes(where[parent[i]], where[i], thick[parent[i]], thick[i], np.array(bark))
    twigs = np.flatnonzero((thick < 0.03) & (where[:, 2] > trunk))
    # Most leaves sit in tufts, with darker gaps between them.
    tuft = RNG.choice(twigs, tufts)
    loose = RNG.random(leaves) < 0.22
    at = where[np.where(loose, RNG.choice(twigs, leaves), RNG.choice(tuft, leaves))]
    at = at + RNG.normal(size=(leaves, 3)) * np.where(loose, 0.13, 0.2)[:, None] * [1, 1, 0.75]
    middle = where[twigs].mean(0)
    out = unit(at - middle)
    normal = unit(0.75 * anywhere(leaves) + 0.55 * out + [0, 0, 0.75])
    along = unit(np.cross(normal, anywhere(leaves)) - [0, 0, hang])
    across = np.cross(normal, along)
    s = size * (0.7 + 0.6 * RNG.random((leaves, 1)))
    shape.cards(at, along * s, across * s * 0.42, leaf_colors(leaves, color))
    return shape.join()


def needles(high, wide, whorls, color, bark, droop, ragged, power=0.85):
    """A conifer: whorls of branches, each with side twigs full of short needles."""
    shape = Shape()
    z = np.linspace(-0.3, high * 0.985, 40)
    trunk = np.c_[0.03 * np.sin(z * 0.9), 0.03 * np.cos(z * 0.7), z]
    r = 0.017 * high * (1 - z.clip(0) / high) ** 0.9 + 0.01
    shape.tubes(trunk[:-1], trunk[1:], r[:-1], r[1:], np.array(bark), 7)
    starts, ends, tips = [], [], []
    for w in range(whorls):
        t = (w + RNG.random() * 0.7) / whorls
        z0 = high * (0.07 + 0.92 * t)
        count = int(round(7 - 2.5 * t))
        first = RNG.random() * 7
        for k in range(count):
            a = first + (k + 0.5 * RNG.random()) / count * 2 * math.pi
            length = (wide * (1 - t) ** power + 0.09) * (1 + ragged * (RNG.random() - 0.55))
            out = np.array([math.cos(a), math.sin(a), 0])
            n = max(4, int(length / 0.12))
            s = np.linspace(0, 1, n + 1)
            fall = -droop * (1 - t) * length * s**1.4 + 0.22 * length * s**3 + 0.45 * t * length * s
            line = out * (s * length)[:, None] + np.c_[0 * s, 0 * s, z0 + fall]
            shape.tubes(line[:-1], line[1:], 0.012 + 0.02 * (1 - s[:-1]) * (1 - t), 0.010 + 0.02 * (1 - s[1:]) * (1 - t), np.array(bark), 3)
            side = np.array([-out[1], out[0], 0])
            for j in range(1, n + 1):
                for turn in (-1, 1, 0):
                    reach = (0.12 + 0.36 * min(1, length) * (1 - s[j]) ** 0.7) * (0.7 + 0.6 * RNG.random())
                    if turn == 0:
                        way = out * 0.5 + [0, 0, -0.85]
                        reach *= 0.55
                    else:
                        way = side * turn + out * 0.75 + [0, 0, -0.32 + 0.3 * RNG.random()]
                    starts.append(line[j])
                    ends.append(line[j] + unit(np.array(way)) * reach)
            tips.append(line[-1])
    a, b = np.array(starts), np.array(ends)
    long = np.linalg.norm(b - a, axis=1)
    many = np.maximum(3, (long / 0.026).astype(int))
    which = np.repeat(np.arange(len(a)), many)
    share = RNG.random(len(which))[:, None]
    way = unit(b - a)[which]
    at = a[which] + (b - a)[which] * share
    along = unit(way * 0.9 + anywhere(len(which)) * 0.85)
    across = unit(np.cross(along, anywhere(len(which))))
    s = 0.06 + 0.045 * RNG.random((len(which), 1))
    c = leaf_colors(len(which), color, 0.2, 0.08)
    c *= 0.75 + 0.6 * share  # fresh tips are lighter
    shape.cards(at + along * s * 0.6, along * s, across * s * 0.3, c)
    return shape.join()


def hedge(high, flowers):
    """A dense bush with a rough outline. The flowering one has some muted heads, not a blue ball."""
    shape = Shape()
    n = 24000
    out = anywhere(n)
    out[:, 2] = abs(out[:, 2]) * 1.1 - 0.12
    out = unit(out)
    bumps = sum(0.055 * np.sin(out @ (k * d) * 3 + k) for k, d in zip((1.5, 2.3, 3.4, 4.8), anywhere(4)))
    deep = 1 - 0.34 * RNG.random(n) ** 2.2
    at = out * [1.3, 1.22, high * 0.86] * ((0.95 + bumps) * deep)[:, None] + [0, 0, 0.12]
    at += RNG.normal(size=(n, 3)) * 0.03
    normal = unit(out + 0.8 * anywhere(n) + [0, 0, 0.35])
    along = unit(np.cross(normal, anywhere(n)))
    s = (0.040 if not flowers else 0.055) * (0.7 + 0.6 * RNG.random((n, 1)))
    color = (0.050, 0.098, 0.022) if not flowers else (0.058, 0.115, 0.024)
    shape.cards(at, along * s, np.cross(normal, along) * s * 0.5, leaf_colors(n, color))
    if flowers:
        for _ in range(46):
            k = RNG.integers(n)
            if at[k, 2] < 0.35:
                continue
            m = 70
            d = unit(anywhere(m) + out[k] * 0.9)
            tone = [(0.12, 0.15, 0.31), (0.18, 0.15, 0.30), (0.24, 0.26, 0.31), (0.14, 0.19, 0.30)][RNG.integers(4)]
            p = at[k] + out[k] * 0.05 + d * (0.05 + 0.03 * RNG.random())
            u = unit(np.cross(d, anywhere(m)))
            shape.cards(p, u * 0.026, np.cross(d, u) * 0.022, leaf_colors(m, tone, 0.12, 0.05), 0)
    return shape.join()


GREY, BROWN = (0.12, 0.105, 0.085), (0.085, 0.055, 0.036)
GROW = {
    'round': lambda: leafy(7.8, [(0, 0, 4.4, 2.9, 2.8, 2.9), (1.6, 0.6, 2.9, 2.2, 2.0, 1.7), (-1.5, 0.9, 3.2, 2.2, 2.0, 1.9), (0.1, -1.7, 3.0, 2.1, 1.9, 1.8), (-0.5, 0.3, 6.0, 1.8, 1.8, 1.6)], 0.9, 62000, 0.060, (0.046, 0.092, 0.020), GREY),
    'loose': lambda: leafy(9.0, [(0, 0, 4.9, 2.0, 2.0, 3.6), (1.8, 0.4, 3.4, 1.9, 1.7, 1.9), (-1.7, 0.9, 4.2, 1.8, 1.7, 1.8), (0.4, -1.9, 3.0, 1.8, 1.7, 1.7), (0.5, 1.7, 5.6, 1.5, 1.4, 1.5), (-0.7, -0.8, 6.9, 1.4, 1.4, 1.5)], 0.9, 54000, 0.060, (0.070, 0.118, 0.027), GREY, 0.3, 2500),
    'wide': lambda: leafy(8.0, [(2.1, 0.3, 3.5, 2.3, 2.1, 2.1), (-2.0, 0.8, 3.8, 2.3, 2.1, 2.2), (0.2, -2.2, 3.2, 2.2, 2.0, 2.0), (0, 2.1, 3.9, 2.1, 2.0, 2.1), (0.2, 0, 5.4, 2.4, 2.4, 2.1)], 0.9, 66000, 0.066, (0.060, 0.108, 0.024), BROWN),
    'cedar': lambda: needles(11.2, 2.35, 46, (0.034, 0.066, 0.020), BROWN, 0.35, 0.45),
    'spruce': lambda: needles(11.4, 2.9, 36, (0.040, 0.070, 0.026), BROWN, 0.55, 0.75, 0.95),
    'hedge': lambda: hedge(1.7, False),
    'flowers': lambda: hedge(1.65, True),
}


def views():
    """Right, up and towards the camera for each picture. z points up."""
    out = []
    for rise in RISE:
        e = math.radians(rise)
        for k in range(AROUND):
            a = k / AROUND * 2 * math.pi
            n = np.array([math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)])
            right = np.array([-math.sin(a), math.cos(a), 0])
            out.append(np.array([right, np.cross(n, right), n]))
    return out


def grow(name, scratch):
    import bpy
    from mathutils import Matrix, Vector
    high, half, tile = KINDS[name]
    places, colors = GROW[name]()
    top = places[:, 2].max()
    print(name, len(colors), 'triangles, top', round(float(top), 2), 'wide', round(float(np.hypot(*places[:, :2].T).max()), 2), flush=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    mesh = bpy.data.meshes.new(name)
    n = len(places)
    mesh.vertices.add(n)
    mesh.vertices.foreach_set('co', places.astype('f4').ravel())
    mesh.loops.add(n)
    mesh.loops.foreach_set('vertex_index', np.arange(n, dtype='i4'))
    mesh.polygons.add(n // 3)
    mesh.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype='i4'))
    mesh.update(calc_edges=True)
    layer = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    layer.data.foreach_set('color', np.c_[np.repeat(colors, 3, 0), np.ones(n)].astype('f4').ravel())
    material = bpy.data.materials.new('m')
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    shine, out = nodes.new('ShaderNodeEmission'), nodes.new('ShaderNodeOutputMaterial')
    links.new(shine.outputs[0], out.inputs[0])
    color = nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Color'
    seen = nodes.new('ShaderNodeAmbientOcclusion')
    seen.samples = 6
    seen.inputs['Distance'].default_value = high * 0.3
    where = nodes.new('ShaderNodeNewGeometry')
    mesh.materials.append(material)
    middle = high / 2 if tile == TILE else high * 0.45
    for k, basis in enumerate(views()):
        o = bpy.data.objects.new(f'{name} {k}', mesh)
        turn = Matrix([list(r) for r in basis]).to_4x4()
        spot = Vector(((k % AROUND + 0.5) * 2 * half, -(k // AROUND + 0.5) * 2 * half, 0))
        o.matrix_world = Matrix.Translation(spot) @ turn @ Matrix.Translation((0, 0, -middle))
        scene.collection.objects.link(o)
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = AROUND * 2 * half
    camera.data.clip_end = 400
    camera.location = (AROUND * half, -len(RISE) * half, 100)
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.world = bpy.data.worlds.new('w')
    r = scene.render
    r.engine = 'CYCLES'
    r.resolution_x, r.resolution_y = AROUND * tile, len(RISE) * tile
    r.film_transparent = True
    r.threads_mode, r.threads = 'FIXED', 3
    r.image_settings.file_format = 'OPEN_EXR'
    r.image_settings.color_depth = '32'
    r.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Raw'
    scene.cycles.use_denoising = False
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.max_bounces = 0
    scene.cycles.filter_width = 1.1
    for what, plug, samples in (
        ('color', color.outputs['Color'], 24),
        ('open', seen.outputs['AO'], 24),
        ('normal', where.outputs['Normal'], 24),
        ('place', where.outputs['Position'], 24),
    ):
        links.new(plug, shine.inputs['Color'])
        scene.cycles.samples = samples
        r.filepath = f'{scratch}/{name}-{what}.exr'
        bpy.ops.render.render(write_still=True)
        picture = bpy.data.images.load(r.filepath)
        w, h = picture.size
        data = np.empty(w * h * 4, 'f4')
        picture.pixels.foreach_get(data)
        np.save(f'{scratch}/{name}-{what}.npy', data.reshape(h, w, 4)[::-1])
        print(' ', what, flush=True)


def spread(values, cover):
    """Fills the empty places with the colours next to them, so that no dark rim shows."""
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    solid = cover > 0.35
    near = distance_transform_edt(~solid, return_distances=False, return_indices=True)
    filled = values[near[0], near[1]]
    w = gaussian_filter(cover, 3) + 1e-4
    soft = np.stack([gaussian_filter(values[..., k] * cover, 3) for k in range(values.shape[2])], 2) / w[..., None]
    mix = np.clip(cover / 0.35, 0, 1)[..., None]
    far = np.clip(w[..., None] * 8, 0, 1)
    return values * mix + (soft * far + filled * (1 - far)) * (1 - mix)


def sheet(scratch, out):
    """trees.webp: how each spot faces (right, up), its shade and its cover.
    trees-color.webp, half as fine: colour, and how far each spot lies in front of the middle."""
    from PIL import Image
    fine = np.zeros((TILE * len(RISE) * 5 + TILE // 2 * len(RISE), AROUND * TILE, 4), np.uint8)
    rough = np.zeros((fine.shape[0] // 2, fine.shape[1] // 2, 4), np.uint8)
    left = top = 0
    for name, (high, half, tile) in KINDS.items():
        color, seen, normal, where = (np.load(f'{scratch}/{name}-{k}.npy') for k in ('color', 'open', 'normal', 'place'))
        middle = high / 2 if tile == TILE else high * 0.45
        for k, basis in enumerate(views()):
            row, column = divmod(k, AROUND)
            cut = np.s_[row * tile : (row + 1) * tile, column * tile : (column + 1) * tile]
            cover = color[cut][..., 3].clip(0, 1)
            # Nothing may reach the rim, or it would show up in the picture next to it.
            rim = 6 if tile == TILE else 3
            inside = np.zeros_like(cover)
            inside[rim:-rim, rim:-rim] = 1
            cover = cover * inside
            over = np.maximum(cover, 1e-3)[..., None]
            paint, open_, n, p = (x[cut][..., :3] / over for x in (color, seen, normal, where))
            p = p - [(column + 0.5) * 2 * half, -(row + 0.5) * 2 * half, 0]
            tree = p @ basis + [0, 0, middle]
            # Light falls on the whole crown as on one soft, round thing, and on each leaf a little.
            if name in ('cedar', 'spruce'):
                round_ = np.dstack([tree[..., 0], tree[..., 1], 0.35 * np.hypot(tree[..., 0], tree[..., 1]) + 0.15])
            else:
                round_ = np.dstack([tree[..., 0], tree[..., 1], (tree[..., 2] - high * 0.48) * (0.85 if tile == TILE else 1.2)])
            n = unit(0.62 * unit(n) + 0.62 * unit(round_) @ basis.T)
            n[..., 2] = np.maximum(n[..., 2], 0.02)
            n = unit(n)
            shade = open_[..., :1] * (0.72 + 0.28 * np.clip(tree[..., 2:] / high, 0, 1))
            data = spread(np.dstack([n[..., :2], shade, paint, p[..., 2:]]), cover)
            light = data[..., 3:6] @ [0.3, 0.6, 0.1]
            small = data.reshape(tile // 2, 2, tile // 2, 2, 7).mean((1, 3))
            weight = small[..., 3:6] @ [0.3, 0.6, 0.1]
            detail = np.clip(light / np.maximum(np.repeat(np.repeat(weight, 2, 0), 2, 1), 1e-4), 0.5, 1.7)
            g = np.sqrt(np.clip(data[..., 2] * detail / 1.5, 0, 1))
            y, x = top + row * tile, left + column * tile
            both = np.dstack([data[..., 0] * 0.5 + 0.5, g, data[..., 1] * 0.5 + 0.5, cover])
            fine[y : y + tile, x : x + tile] = (both.clip(0, 1) * 255 + 0.5).astype(np.uint8)
            c = small[..., 3:6].clip(0, 1) ** (1 / 2.2)
            both = np.dstack([c, small[..., 6] / half * 0.5 + 0.5])
            rough[y // 2 : (y + tile) // 2, x // 2 : (x + tile) // 2] = (both.clip(0, 1) * 255 + 0.5).astype(np.uint8)
        if tile == TILE:
            top += tile * len(RISE)
        else:
            left += AROUND * tile
    Image.fromarray(fine).save(f'{out}/trees.webp', quality=70, alpha_quality=60, method=4, exact=True)
    Image.fromarray(rough).save(f'{out}/trees-color.webp', quality=72, alpha_quality=80, method=5, exact=True)


def place(before, out):
    """Takes the plants that ground.py placed and gives each its kind of picture.

    Kinds before: 0 leafy tree, 1 conifer, 2 bush, 3 flowering bush, 4 grass. After: the place in
    KINDS, and 7 for grass."""
    rng = np.random.default_rng(4)
    rows = np.fromfile(before, np.float32).reshape(-1, 6)
    old = rows[:, 5].astype(int)
    new = np.full(len(rows), 7)
    any_ = rng.random(len(rows))
    # Trees of one kind like to stand together.
    group = np.sin(rows[:, 0] * 0.021 + 1) * np.cos(rows[:, 2] * 0.017) + rng.normal(0, 0.45, len(rows))
    new[old == 0] = np.digitize(group, [-0.25, 0.3])[old == 0]
    new[old == 1] = 3 + (any_ < 0.4)[old == 1]
    new[old == 2] = 5 + (any_ < 0.03)[old == 2]
    new[old == 3] = 5 + (any_ < 0.3)[old == 3]
    rows[old == 3, 3] *= 0.88
    rows[:, 5] = new
    # The trees in the hedges are old, not little balls on sticks.
    low = (old == 0) & (rows[:, 3] < 0.92)
    rows[low, 3] = 0.62 + 0.62 * any_[low]
    # Bushes grow in the shade of the trees.
    grown = rows[(old < 2) & (np.hypot(rows[:, 0], rows[:, 2]) < 420) & (np.abs(rows[:, 2]) > 62)]
    under = np.repeat(grown, 2, 0)
    turn, far = rng.uniform(0, 6.283, len(under)), rng.uniform(0.6, 3.2, len(under))
    under[:, 0] += np.cos(turn) * far
    under[:, 2] += np.sin(turn) * far
    under[:, 3] = rng.uniform(0.6, 1.5, len(under)) ** 1.2
    under[:, 1] -= 0.25
    under[:, 4] = turn
    under[:, 5] = 5
    road = np.interp(under[:, 0], [-330, -160, -60, 0, 90, 190, 330], [104, 92, 82, 80, 82, 94, 120])
    under = under[(rng.random(len(under)) < 0.7) & (np.abs(under[:, 2] - road) > 6)]
    # The bushes along the road close up to a hedge that nobody has trimmed for a while.
    row = rows[old == 3]
    more = np.repeat(row, 4, 0)
    more[:, 0] += rng.uniform(-2.1, 2.1, len(more))
    more[:, 2] += rng.normal(0, 0.28, len(more))
    swell = 1 + 0.3 * np.sin(more[:, 0] * 0.19) + 0.2 * np.sin(more[:, 0] * 0.071 + 2)
    more[:, 3] = rng.uniform(0.6, 1.05, len(more)) * swell
    more[:, 1] -= 0.22
    more[:, 4] = rng.uniform(0, 6.283, len(more))
    more[:, 5] = 5 + (rng.random(len(more)) < 0.12)
    rows = np.concatenate([rows[(old != 2) | (any_ < 0.93)], under, more]).astype(np.float32)
    rows[np.argsort(rows[:, 5], kind='stable')].tofile(out)


if __name__ == '__main__':
    if sys.argv[1] == 'grow':
        for name in sys.argv[3:] or KINDS:
            RNG = np.random.default_rng(list(KINDS).index(name) + 11)
            grow(name, sys.argv[2])
    elif sys.argv[1] == 'sheet':
        sheet(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == 'place':
        place(sys.argv[2], sys.argv[3])

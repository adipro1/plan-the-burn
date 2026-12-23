"""Cars, the delivery truck and the people, as smooth models without pictures.

Every corner carries its colour, and in place of a picture position how rough it is and how much
it is metal. Lengths are metres; vehicles drive towards +x, z is up.
"""
from lib import *
from mathutils.bvhtree import BVHTree

# Name: colour, roughness, metal. A roughness of 2 or more marks a lamp of a vehicle.
COATS = {
    'car glass': ((0.010, 0.013, 0.016), 0.03, 0.0),
    'tyre': ((0.016, 0.016, 0.017), 0.85, 0.0),
    'trim': ((0.022, 0.023, 0.025), 0.55, 0.0),
    'gap': ((0.004, 0.004, 0.004), 0.95, 0.0),
    'rim': ((0.50, 0.51, 0.53), 0.28, 0.75),
    'chrome': ((0.62, 0.63, 0.65), 0.16, 0.95),
    'mirror': ((0.55, 0.58, 0.62), 0.04, 1.0),
    'front lamp': ((0.80, 0.82, 0.85), 2.0, 0.0),
    'rear lamp': ((0.42, 0.012, 0.010), 3.0, 0.0),
    'side lamp': ((0.75, 0.24, 0.02), 4.0, 0.0),
    'plate': ((0.66, 0.66, 0.62), 0.4, 0.0),
    'truck white': ((0.66, 0.67, 0.67), 0.30, 0.0),
    'truck blue': ((0.030, 0.085, 0.17), 0.22, 0.0),
    'truck steel': ((0.40, 0.41, 0.42), 0.38, 0.6),
    'frame': ((0.035, 0.036, 0.038), 0.7, 0.0),
    'dirt': ((0.13, 0.11, 0.085), 0.95, 0.0),
}


def coat(name, color=None, rough=0.25, metal=0.0):
    if color is not None:
        COATS[name] = (color, rough, metal)
    return material(name, lambda n: principled(n, COATS[name][0], 0.5))


def smooth(obj, degrees=38):
    for p in obj.data.polygons:
        p.use_smooth = True
    sharp(obj, degrees)
    return obj


def apply(obj):
    """Works the modifiers into the mesh."""
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')
    return obj


def soft(name, items, mat, edge=0.02, steps=2):
    """Boxes with round edges that shine as real edges do."""
    obj = boxes(name, items, mat)
    b = obj.modifiers.new('bevel', 'BEVEL')
    b.width, b.segments, b.limit_method, b.harden_normals = edge, steps, 'ANGLE', False
    for p in obj.data.polygons:
        p.use_smooth = True
    w = obj.modifiers.new('weights', 'WEIGHTED_NORMAL')
    w.keep_sharp = True
    return apply(obj)


def cage(name, rows, mat, levels=2):
    """A smooth body through cross sections: x, half width, sill, belt line, half width of roof, top."""
    bm = bmesh.new()
    rings = []
    for x, w, zs, zb, wr, zt in rows:
        h = zt - zb
        side = lambda f: w * 0.94 + (wr - w * 0.94) * f
        half = [(w * 0.80, zs), (w * 0.965, zs + 0.05), (w, zs + 0.38 * (zb - zs)), (w, zs + 0.74 * (zb - zs)), (w * 0.965, zb - 0.015), (side(0.12), zb + 0.05 * h), (side(0.86), zb + 0.80 * h), (wr * 0.86, zb + 0.985 * h), (wr * 0.45, zt)]
        ring = [(0, zs), *half, (0, zt + 0.004), *[(-y, z) for y, z in reversed(half)]]
        rings.append([bm.verts.new((x, y, z)) for y, z in ring])
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    for ring in (rings[0], rings[-1]):
        k = n // 2
        for i in range(1, k - 1):
            bm.faces.new((ring[i], ring[i + 1], ring[n - i - 1], ring[n - i]))
        bm.faces.new((ring[0], ring[1], ring[n - 1]))
        bm.faces.new((ring[k], ring[k - 1], ring[k + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = link(name, bm, mat)
    s = obj.modifiers.new('round', 'SUBSURF')
    s.levels = s.render_levels = levels
    return apply(obj)


def slot(obj, mat):
    names = [m.name for m in obj.data.materials]
    if mat.name not in names:
        obj.data.materials.append(mat)
        return len(names)
    return names.index(mat.name)


def region(obj, axes, outline, mat, near):
    """Cuts an outline into the skin and gives the inside another material.

    `axes` are the two directions of the drawing, such as (0, 2) for a side view, and `near`
    says for the middle and the direction of a face whether it is on the right side."""
    index = slot(obj, mat)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    a, b = axes
    low = [min(p[k] for p in outline) - 0.002 for k in (0, 1)]
    high = [max(p[k] for p in outline) + 0.002 for k in (0, 1)]

    def meets(f):
        us, vs = [v.co[a] for v in f.verts], [v.co[b] for v in f.verts]
        return max(us) > low[0] and min(us) < high[0] and max(vs) > low[1] and min(vs) < high[1] and near(f.calc_center_median(), f.normal)

    faces = [f for f in bm.faces if meets(f)]
    for p, q in zip(outline, [*outline[1:], outline[0]]):
        at, normal = Vector((0, 0, 0)), Vector((0, 0, 0))
        at[a], at[b] = p
        normal[a], normal[b] = q[1] - p[1], p[0] - q[0]
        if normal.length < 1e-6:
            continue
        geom = list({g for f in faces for g in (f, *f.edges, *f.verts)})
        cut = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=at, plane_no=normal.normalized(), dist=1e-5)
        faces = [g for g in cut['geom'] if isinstance(g, bmesh.types.BMFace)]

    def inside(u, v):
        odd = False
        for (x0, y0), (x1, y1) in zip(outline, [*outline[1:], outline[0]]):
            if (y0 > v) != (y1 > v) and u < x0 + (v - y0) / (y1 - y0) * (x1 - x0):
                odd = not odd
        return odd

    for f in faces:
        c = f.calc_center_median()
        if inside(c[a], c[b]):
            f.material_index = index
    bm.to_mesh(obj.data)
    bm.free()


def line(obj, axes, points, width, mat, near):
    """A thin gap between two panels along a line."""
    for p, q in zip(points, points[1:]):
        d = Vector((q[0] - p[0], q[1] - p[1])).normalized() * width / 2
        s = Vector((-d.y, d.x))
        region(obj, axes, [(p[0] - d.x + s.x, p[1] - d.y + s.y), (q[0] + d.x + s.x, q[1] + d.y + s.y), (q[0] + d.x - s.x, q[1] + d.y - s.y), (p[0] - d.x - s.x, p[1] - d.y - s.y)], mat, near)


def arches(obj, axles, radius, inner):
    """Cuts the wheel houses."""
    dark = slot(obj, coat('gap'))
    for x, z in axles:
        for s in (-1, 1):
            bm = bmesh.new()
            m = Matrix.Translation((x, s * (inner + 0.5), z)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
            bmesh.ops.create_cone(bm, segments=36, radius1=radius, radius2=radius, depth=1.0, cap_ends=True, matrix=m)
            tool = link('tool', bm, coat('gap'))
            cut = obj.modifiers.new('arch', 'BOOLEAN')
            cut.operation, cut.solver, cut.object = 'DIFFERENCE', 'EXACT', tool
            apply(obj)
            bpy.data.objects.remove(tool)
    for p in obj.data.polygons:
        c = p.center
        if any(math.hypot(c.x - x, c.z - z) < radius + 0.004 and abs(c.y) > inner - 0.01 for x, z in axles) and (abs(p.normal.y) < 0.5 or abs(abs(c.y) - inner) < 0.01):
            p.material_index = dark


def wheel(name, at, radius, width, side, spokes=5, truck=False):
    """A tyre with round shoulders and a rim with spokes; `side` is where the outside looks."""
    r, w = radius, width / 2
    rim = r * (0.60 if truck else 0.69)
    parts = [lathe('tyre', [(rim, -w), (r * 0.93, -w * 0.98), (r * 0.985, -w * 0.8), (r, -w * 0.5), (r, w * 0.5), (r * 0.985, w * 0.8), (r * 0.93, w * 0.98), (rim * 1.12, w * 1.0), (rim, w * 0.86)], coat('tyre'), None, 26)]
    parts.append(lathe('well', [(rim, w * 0.88), (rim * 0.93, w * 0.82), (rim * 0.88, w * 0.1), (0, w * 0.05)], coat('frame'), None, 20))
    parts.append(lathe('lip', [(rim * 1.015, w * 0.86), (rim * 1.01, w * 0.97), (rim * 0.95, w * 0.95), (rim * 0.92, w * 0.72)], coat('rim'), None, 26))
    if truck:
        parts.append(lathe('disc', [(rim * 0.94, w * 0.35), (rim * 0.62, w * 0.72), (rim * 0.42, w * 0.80), (rim * 0.36, w * 1.05), (rim * 0.2, w * 1.12), (0, w * 1.12)], coat('rim'), None, 24))
        parts.append(beams('nuts', [((rim * 0.52 * math.cos(a), rim * 0.52 * math.sin(a), w * 0.7), (rim * 0.52 * math.cos(a), rim * 0.52 * math.sin(a), w * 0.86)) for a in [k * math.pi / 5 for k in range(10)]], 0.035, coat('chrome'), None, 6))
        parts.append(beams('holes', [((rim * 0.76 * math.cos(a), rim * 0.76 * math.sin(a), w * 0.5), (rim * 0.76 * math.cos(a), rim * 0.76 * math.sin(a), w * 0.64)) for a in [k * math.pi / 4 for k in range(8)]], 0.07, coat('gap'), None, 10))
    else:
        items = []
        for k in range(spokes):
            turn = Matrix.Rotation(k * 2 * math.pi / spokes, 3, 'Z')
            for s in (-1, 1):
                m = turn @ Matrix.Rotation(s * 0.16, 3, 'Z')
                items.append((m @ Vector((rim * 0.53, 0, w * 0.78)), (rim * 0.92, rim * 0.13, w * 0.22), m))
        parts.append(boxes('spokes', items, coat('rim')))
        parts.append(lathe('hub', [(rim * 0.24, w * 0.6), (rim * 0.24, w * 0.88), (rim * 0.17, w * 0.95), (0, w * 0.96)], coat('rim'), None, 16))
    for o in parts:
        o.name = f'{name} {o.name}'
        o.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(-side * math.pi / 2, 4, 'X') @ o.matrix_world
        apply(o)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return parts


def between(rows, k, x):
    """Reads one value of the cross sections at any place along the car."""
    rows = sorted(rows)
    for a, b in zip(rows, rows[1:]):
        if a[0] <= x <= b[0]:
            t = (x - a[0]) / (b[0] - a[0])
            return a[k] + (b[k] - a[k]) * t
    return rows[0][k] if x < rows[0][0] else rows[-1][k]


# x, half width, sill, belt line, half width of the roof, top.
SHAPES = {
    'saloon': dict(
        rows=[(2.30, 0.62, 0.32, 0.56, 0.50, 0.60), (2.20, 0.79, 0.22, 0.66, 0.62, 0.70), (1.90, 0.87, 0.18, 0.73, 0.70, 0.79), (1.36, 0.90, 0.17, 0.82, 0.74, 0.88), (0.98, 0.90, 0.17, 0.875, 0.74, 0.94), (0.55, 0.90, 0.17, 0.90, 0.68, 1.20), (0.10, 0.90, 0.17, 0.915, 0.60, 1.42), (-0.55, 0.90, 0.17, 0.925, 0.60, 1.465), (-1.05, 0.90, 0.17, 0.935, 0.59, 1.42), (-1.55, 0.895, 0.18, 0.95, 0.63, 1.20), (-1.92, 0.88, 0.20, 0.955, 0.68, 1.03), (-2.2, 0.84, 0.24, 0.93, 0.66, 0.99), (-2.33, 0.72, 0.34, 0.84, 0.58, 0.90)],
        axles=((1.38, 0.32), (-1.36, 0.32)), wheel=0.32, glass=(0.80, -1.62), doors=(0.66, -0.34, -1.20), screen=(1.00, 1.365), back=(1.06, 1.36), rear=0.80,
    ),
    'hatch': dict(
        rows=[(2.00, 0.60, 0.32, 0.58, 0.50, 0.63), (1.90, 0.77, 0.22, 0.68, 0.60, 0.74), (1.62, 0.85, 0.18, 0.77, 0.68, 0.84), (1.22, 0.875, 0.17, 0.85, 0.72, 0.92), (0.86, 0.88, 0.17, 0.90, 0.72, 1.00), (0.46, 0.88, 0.17, 0.92, 0.66, 1.27), (0.05, 0.88, 0.17, 0.94, 0.60, 1.48), (-0.55, 0.88, 0.17, 0.96, 0.60, 1.525), (-1.15, 0.88, 0.17, 0.98, 0.59, 1.49), (-1.60, 0.87, 0.19, 1.00, 0.59, 1.38), (-1.86, 0.84, 0.22, 0.98, 0.62, 1.10), (-1.97, 0.72, 0.32, 0.86, 0.58, 0.95)],
        axles=((1.26, 0.31), (-1.24, 0.31)), wheel=0.31, glass=(0.70, -1.62), doors=(0.56, -0.42, -1.10), screen=(1.06, 1.42), back=(1.10, 1.38), rear=0.84,
    ),
    'offroader': dict(
        rows=[(2.24, 0.66, 0.40, 0.76, 0.56, 0.82), (2.14, 0.83, 0.30, 0.86, 0.66, 0.93), (1.86, 0.91, 0.27, 0.93, 0.74, 1.01), (1.38, 0.935, 0.26, 0.99, 0.78, 1.06), (0.98, 0.935, 0.26, 1.03, 0.78, 1.13), (0.62, 0.935, 0.26, 1.05, 0.73, 1.40), (0.24, 0.935, 0.26, 1.06, 0.67, 1.62), (-0.55, 0.935, 0.26, 1.08, 0.67, 1.68), (-1.35, 0.935, 0.26, 1.10, 0.66, 1.66), (-1.95, 0.92, 0.28, 1.11, 0.65, 1.58), (-2.17, 0.89, 0.32, 1.08, 0.68, 1.22), (-2.27, 0.76, 0.42, 0.96, 0.64, 1.05)],
        axles=((1.40, 0.365), (-1.38, 0.365)), wheel=0.365, glass=(0.84, -1.98), doors=(0.70, -0.32, -1.18), screen=(1.19, 1.56), back=(1.24, 1.55), rear=0.96,
    ),
    'van': dict(
        rows=[(2.42, 0.66, 0.36, 0.72, 0.56, 0.78), (2.33, 0.84, 0.25, 0.86, 0.70, 0.93), (2.08, 0.92, 0.21, 0.98, 0.78, 1.06), (1.76, 0.945, 0.20, 1.06, 0.80, 1.20), (1.42, 0.95, 0.20, 1.09, 0.78, 1.48), (1.02, 0.95, 0.20, 1.10, 0.77, 1.80), (0.50, 0.95, 0.20, 1.11, 0.78, 1.93), (-0.60, 0.95, 0.20, 1.12, 0.79, 1.96), (-1.80, 0.95, 0.20, 1.12, 0.79, 1.95), (-2.32, 0.94, 0.22, 1.11, 0.77, 1.90), (-2.42, 0.86, 0.32, 1.02, 0.70, 1.70)],
        axles=((1.62, 0.335), (-1.55, 0.335)), wheel=0.335, glass=(1.62, 0.42), doors=(1.40, 0.36, -1.02), screen=(1.27, 1.78), back=(1.24, 1.68), rear=0.80,
    ),
}


def car(name, shape, paint, rough=0.16):
    """One car at the middle of the world. Returns its parts."""
    s = SHAPES[shape]
    rows = s['rows']
    skin = coat(f'paint {paint}', paint, rough)
    glass, gap, trim = coat('car glass'), coat('gap'), coat('trim')
    van = shape == 'van'
    body = cage(f'{name} body', rows, skin)
    nose, tail = rows[0][0], rows[-1][0]
    top = lambda x: between(rows, 5, x)
    belt = lambda x: between(rows, 3, x)
    beside = lambda c, n: abs(n.y) > 0.42
    # Side windows follow the roof line; a post stands between the doors.
    front, back = s['glass']
    f_low, b_low = front, back
    rim = 0.115
    xs = [front - 0.06 + (back - front + 0.12) * k / 9 for k in range(10)]
    upper = [(x, top(x) - rim) for x in xs]
    base = lambda x: belt(x) + 0.055
    upper = [(x, z) for x, z in upper if z > base(x) + 0.04]
    outline = [(back, base(back)), (front, base(front)), *upper]
    region(body, (0, 2), outline, glass, beside)
    post = s['doors'][1]
    region(body, (0, 2), [(post - 0.045, base(post)), (post + 0.045, base(post)), (post + 0.045, top(post) - rim), (post - 0.045, top(post) - rim)], trim, beside)
    # Windscreen and rear window, seen from the front.
    low, high = s['screen']
    x_low = next(x for x in [2.4 - k * 0.02 for k in range(200)] if top(x) > low)
    x_high = next(x for x in [2.4 - k * 0.02 for k in range(200)] if top(x) > high)
    wl, wh = between(rows, 4, x_low) * 0.96, between(rows, 4, x_high) * 0.90
    screen = lambda c, n: n.x > -0.05 and c.x > x_high - 0.12
    region(body, (1, 2), [(-wl - 0.03, low), (wl + 0.03, low), (wh + 0.03, high), (-wh - 0.03, high)], glass, lambda c, n: n.x > 0.1 and c.x > x_high - 0.12)
    # The posts beside it get their paint back, so that their edges are clean.
    for side in (-1, 1):
        post_ = [(wl, low - 0.02), (wl + 0.045, low - 0.02), (wh + 0.032, high + 0.03), (wh, high + 0.03)]
        region(body, (1, 2), [(side * y, z) for y, z in (post_ if side > 0 else post_[::-1])], skin, screen)
    low, high = s['back']
    wl, wh = 0.60 if not van else 0.66, 0.50 if not van else 0.62
    region(body, (1, 2), [(-wl, low), (wl, low), (wh, high), (-wh, high)], glass, lambda c, n: n.x < -0.15 and c.x < -0.9 and abs(n.y) < 0.75)
    if van:
        region(body, (1, 2), [(-0.02, 0.35), (0.02, 0.35), (0.02, 1.72), (-0.02, 1.72)], gap, lambda c, n: n.x < -0.3 and c.x < -2)
        region(body, (0, 2), [(-2.2, 0.62), (1.75, 0.62), (1.95, 0.80), (-2.2, 0.80)], coat('truck blue'), beside)
    # Dark lower edge, then the wheel houses.
    sill = between(rows, 2, 0)
    region(body, (0, 2), [(-3, 0), (3, 0), (3, sill + 0.075), (-3, sill + 0.075)], trim, lambda c, n: True)
    arches(body, s['axles'], s['wheel'] + 0.055, 0.60)
    # Gaps between the panels.
    d0, d1, d2 = s['doors']
    lower = sill + 0.10
    arch = s['axles'][1]
    line(body, (0, 2), [(d0 + 0.10, belt(d0) + 0.0), (d0 + 0.06, lower + 0.1), (d0, lower), (d2 + 0.25, lower)], 0.014, gap, beside)
    line(body, (0, 2), [(d1, belt(d1) + 0.03), (d1, lower)], 0.014, gap, beside)
    if not van:
        line(body, (0, 2), [(d2 - 0.10, belt(d2) + 0.03), (d2 - 0.05, 0.82 * belt(d2)), (d2 + 0.25, arch[1] + 0.32), (d2 + 0.32, lower)], 0.014, gap, beside)
    else:
        line(body, (0, 2), [(d2, 1.80), (d2, lower)], 0.014, gap, beside)
        line(body, (0, 2), [(d1, 1.80), (d1, 1.1)], 0.014, gap, beside)
        line(body, (0, 2), [(-2.25, 1.13), (d2, 1.13)], 0.02, trim, beside)
    hood_y = between(rows, 4, 1.4) * 0.97
    above = lambda c, n: n.z > 0.5 and c.x > 0.6
    line(body, (0, 1), [(nose - 0.22, -hood_y * 0.86), (s['glass'][0] + 0.22, -hood_y * 1.03)], 0.014, gap, above)
    line(body, (0, 1), [(nose - 0.22, hood_y * 0.86), (s['glass'][0] + 0.22, hood_y * 1.03)], 0.014, gap, above)
    # Face: lamps, grille, air intake; at the back lamps and bumper.
    zb = between(rows, 3, nose - 0.12)
    w = between(rows, 1, nose - 0.3)
    ahead = lambda c, n: c.x > nose - 0.42
    behind = lambda c, n: c.x < tail + 0.34
    for side in (-1, 1):
        flip = lambda pts: [(side * y, z) for y, z in (pts if side > 0 else pts[::-1])]
        region(body, (1, 2), flip([(w * 0.58, zb - 0.075), (w * 0.80, zb - 0.09), (w * 1.02, zb - 0.045), (w * 1.02, zb + 0.045), (w * 0.86, zb + 0.030), (w * 0.60, zb - 0.01)]), coat('front lamp'), ahead)
        r = s['rear']
        if van:
            region(body, (1, 2), flip([(0.80, r - 0.05), (1.0, r - 0.05), (1.0, r + 0.42), (0.83, r + 0.42)]), coat('rear lamp'), behind)
        else:
            region(body, (1, 2), flip([(0.50, r - 0.02), (1.0, r - 0.09), (1.0, r + 0.09), (0.52, r + 0.055)]), coat('rear lamp'), behind)
    region(body, (1, 2), [(-w * 0.52, zb - 0.09), (w * 0.52, zb - 0.09), (w * 0.55, zb - 0.02), (-w * 0.55, zb - 0.02)], trim, ahead)
    region(body, (1, 2), [(-w * 0.72, sill + 0.11), (w * 0.72, sill + 0.11), (w * 0.60, sill + 0.24), (-w * 0.60, sill + 0.24)], gap, ahead)
    region(body, (1, 2), [(-1, sill), (1, sill), (1, sill + 0.14), (-1, sill + 0.14)], trim, behind)
    if shape == 'offroader':
        region(body, (0, 2), [(-3, 0), (3, 0), (3, sill + 0.15), (-3, sill + 0.15)], trim, lambda c, n: True)
    smooth(body, 40)
    # Where the skin is almost flat, large faces do as well as many small ones.
    less = body.modifiers.new('less', 'DECIMATE')
    less.decimate_type, less.angle_limit, less.delimit = 'DISSOLVE', math.radians(1.2), {'MATERIAL', 'SHARP'}
    apply(body)
    parts = [body]
    # What stands out from the skin is placed by looking for the skin.
    tree = BVHTree.FromPolygons([v.co.copy() for v in body.data.vertices], [tuple(p.vertices) for p in body.data.polygons])

    def skin_at(origin, way):
        hit = tree.ray_cast(Vector(origin), Vector(way))[0]
        return hit if hit else Vector(origin)

    items = []
    for x in ((d1 + 0.17, d2 + 0.12) if not van else (d1 + 0.16,)):
        for side in (-1, 1):
            z = belt(x) - 0.105
            y = skin_at((x, side * 2, z), (0, -side, 0)).y
            items.append(((x, y + side * 0.012, z), (0.19, 0.035, 0.028)))
    parts.append(soft(f'{name} handles', items, skin if not van else trim, 0.01, 1))
    for side in (-1, 1):
        x = s['glass'][0] - 0.10
        y = side * (between(rows, 1, x) * 0.97)
        z = belt(x) + 0.12
        house = soft(f'{name} mirror {side}', [((x + 0.03, y + side * 0.10, z), (0.14, 0.20, 0.135))], skin, 0.05, 3)
        face = soft(f'{name} mirror glass {side}', [((x - 0.042, y + side * 0.10, z), (0.008, 0.165, 0.10))], coat('mirror'), 0.003, 1)
        parts += [house, face, soft(f'{name} mirror foot {side}', [((x + 0.03, y - side * 0.01, z - 0.05), (0.06, 0.10, 0.03))], trim, 0.008, 1)]
    zp = sill + 0.30
    x = skin_at((4, 0, zp - 0.12), (-1, 0, 0)).x
    plates = [((x + 0.004, 0, zp - 0.12), (0.016, 0.50, 0.105))]
    x = skin_at((-4, 0, zp + 0.10), (1, 0, 0)).x
    plates.append(((x - 0.004, 0, zp + 0.10), (0.016, 0.50, 0.105)))
    parts.append(soft(f'{name} plates', plates, coat('plate'), 0.003, 1))
    # Wipers, aerial, exhaust, roof rails.
    z = s['screen'][0] + 0.03
    wipers = []
    for y0, y1 in ((-0.42, 0.10), (0.12, 0.60)):
        a, b = skin_at((4, y0, z), (-1, 0, 0)), skin_at((4, y1, z + 0.05), (-1, 0, 0))
        wipers.append((a + Vector((0.012, 0, 0.004)), b + Vector((0.012, 0, 0.004))))
    parts.append(beams(f'{name} wipers', wipers, 0.016, trim))
    x = rows[-4][0] if not van else 0.6
    z = skin_at((x, 0, 3), (0, 0, -1)).z
    parts.append(beams(f'{name} aerial', [((x, 0, z), (x - 0.13, 0, z + 0.15))], 0.012, trim))
    parts.append(beams(f'{name} exhaust', [((tail + 0.3, -0.48, sill + 0.03), (tail + 0.02, -0.48, sill + 0.03))], 0.06, coat('chrome'), None, 10))
    if shape == 'offroader':
        rails = []
        for side in (-1, 1):
            spots = [skin_at((x, side * 0.60, 3), (0, 0, -1)) + Vector((0, 0, 0.045)) for x in (0.05, -0.6, -1.3, -1.8)]
            parts.append(pipe(f'{name} roof rail {side}', [spots[0] - Vector((-0.08, 0, 0.05)), *spots, spots[-1] - Vector((0.08, 0, 0.05))], 0.017, coat('chrome'), None, 1))
    # The floor and the wheels.
    parts.append(boxes(f'{name} floor', [((0, 0, sill + 0.03), (nose - tail - 0.5, 1.1, 0.05))], coat('frame')))
    for i, (x, z) in enumerate(s['axles']):
        for side in (-1, 1):
            parts += wheel(f'{name} wheel {i} {side}', (x, side * (rows[4][1] - 0.115), z), s['wheel'], 0.205, side, 5 if i or shape != 'x' else 7)
    return parts


def truck_shadow():
    """A plain body that throws the shadow of the truck."""
    boxes('shade box', [((-1.0, 0, 2.2), (5.84, 2.45, 2.44)), ((-0.6, 0, 0.8), (6.6, 1.0, 0.3))], coat('frame'))
    cage('shade cab', [(4.0, 1.05, 0.45, 1.2, 0.98, 1.4), (3.62, 1.16, 0.40, 1.46, 1.04, 2.44), (3.3, 1.16, 0.40, 1.48, 1.02, 2.7), (2.3, 1.16, 0.44, 1.48, 1.02, 3.4)], coat('frame'), 0)
    beams('shade wheels', [((x, -1.12, 0.47), (x, 1.12, 0.47)) for x in (-2.15, 2.86)], 0.94, coat('frame'), None, 16)


def truck():
    """The delivery truck, with its middle at 0."""
    white, blue, steel, frame, trim, gap = (coat(k) for k in ('truck white', 'truck blue', 'truck steel', 'frame', 'trim', 'gap'))
    # The cab, a smooth body like a car's.
    rows = [(4.02, 1.02, 0.52, 1.10, 0.92, 1.20), (3.95, 1.12, 0.42, 1.30, 1.02, 1.46), (3.84, 1.15, 0.40, 1.42, 1.05, 1.86), (3.62, 1.16, 0.40, 1.46, 1.04, 2.44), (3.36, 1.16, 0.40, 1.48, 1.02, 2.66), (2.9, 1.16, 0.40, 1.48, 1.02, 2.72), (2.40, 1.16, 0.44, 1.48, 1.02, 2.72), (2.22, 1.14, 0.50, 1.48, 1.0, 2.66)]
    cab = cage('cab', rows, blue)
    glass = coat('car glass')
    beside = lambda c, n: abs(n.y) > 0.42
    ahead = lambda c, n: c.x > 3.2 and n.x > 0.25
    region(cab, (1, 2), [(-1.0, 1.50), (1.0, 1.50), (0.95, 2.36), (-0.95, 2.36)], glass, ahead)
    region(cab, (0, 2), [(2.72, 1.56), (3.66, 1.56), (3.50, 2.36), (2.72, 2.40)], glass, beside)
    region(cab, (0, 2), [(-9, 0), (9, 0), (9, 0.62), (-9, 0.62)], trim, lambda c, n: True)
    arches(cab, ((2.86, 0.47),), 0.60, 0.72)
    line(cab, (0, 2), [(3.74, 1.50), (3.70, 1.05), (3.52, 0.85)], 0.016, gap, beside)
    line(cab, (0, 2), [(2.60, 2.42), (2.60, 0.66)], 0.016, gap, beside)
    region(cab, (1, 2), [(-0.62, 0.98), (0.62, 0.98), (0.66, 1.30), (-0.66, 1.30)], trim, ahead)
    for k in range(3):
        region(cab, (1, 2), [(-0.6, 1.04 + k * 0.085), (0.6, 1.04 + k * 0.085), (0.6, 1.065 + k * 0.085), (-0.6, 1.065 + k * 0.085)], coat('chrome'), ahead)
    region(cab, (1, 2), [(-0.7, 0.66), (0.7, 0.66), (0.7, 0.80), (-0.7, 0.80)], gap, ahead)
    for s in (-1, 1):
        flip = lambda pts: [(s * y, z) for y, z in (pts if s > 0 else pts[::-1])]
        region(cab, (1, 2), flip([(0.70, 0.84), (1.12, 0.86), (1.12, 1.04), (0.74, 1.02)]), coat('front lamp'), lambda c, n: c.x > 3.7)
    smooth(cab, 40)
    air = cage('spoiler', [(3.45, 0.70, 2.68, 2.70, 0.55, 2.74), (3.25, 0.92, 2.66, 2.76, 0.75, 2.90), (2.75, 1.0, 2.66, 2.92, 0.86, 3.28), (2.30, 1.02, 2.66, 3.0, 0.88, 3.46), (2.12, 1.02, 2.66, 3.0, 0.88, 3.46)], blue)
    smooth(air, 50)
    # The box: smooth panels in a frame of aluminium, doors with bars at the back.
    a, b, w, low, high = -3.92, 1.92, 1.225, 0.98, 3.42
    mid, zm = (a + b) / 2, (low + high) / 2
    soft('box', [((mid, 0, zm), (b - a - 0.02, 2 * w - 0.03, high - low - 0.02))], white, 0.02)
    corner = [((mid, s * (w - 0.035), z), (b - a, 0.09, 0.09)) for s in (-1, 1) for z in (low + 0.04, high - 0.04)]
    corner += [((x, s * (w - 0.035), zm), (0.09, 0.09, high - low)) for s in (-1, 1) for x in (a + 0.04, b - 0.04)]
    corner += [((x, 0, z), (0.09, 2 * w - 0.05, 0.09)) for x in (a + 0.04, b - 0.04) for z in (low + 0.04, high - 0.04)]
    soft('box frame', corner, steel, 0.02, 2)
    soft('stripe', [((mid, 0, 1.62), (b - a - 0.18, 2 * w - 0.020, 0.30)), ((mid, 0, 1.88), (b - a - 0.18, 2 * w - 0.020, 0.07))], blue, 0.004, 1)
    soft('rivets', [((a + 0.55 + k * 0.6, s * (w - 0.014), zm), (0.012, 0.006, high - low - 0.18)) for k in range(9) for s in (-1, 1)], coat('truck white'), 0.002, 1)
    boxes('door gap', [((a - 0.003, 0, zm), (0.012, 0.02, high - low - 0.16))], gap)
    beams('door bars', [((a - 0.035, y, low + 0.05), (a - 0.035, y, high - 0.05)) for y in (-0.85, -0.25, 0.25, 0.85)], 0.032, coat('chrome'), None, 8)
    soft('hinges', [((a - 0.012, s * 1.13, z), (0.03, 0.12, 0.07)) for s in (-1, 1) for z in (1.25, 1.95, 2.65, 3.2)] + [((a - 0.03, s * 0.36, 1.75), (0.03, 0.30, 0.04)) for s in (-1, 1)], coat('truck steel'), 0.008, 1)
    # Below: frame, tank, guards, mud flaps, step, lamps.
    boxes('chassis', [((-0.6, s * 0.42, 0.80), (6.6, 0.09, 0.24)) for s in (-1, 1)] + [((x, 0, 0.80), (0.1, 0.9, 0.2)) for x in (-3.6, -2.4, -1, 0.5, 1.8)] + [((x, 0, 0.92), (0.10, 2.2, 0.10)) for x in (-3.4, -2.6, -1.8, -1.0, -0.2, 0.6, 1.4)], frame)
    beams('tank', [((0.2, -0.85, 0.66), (1.5, -0.85, 0.66))], 0.56, steel, None, 20)
    soft('battery', [((0.9, 0.85, 0.66), (1.0, 0.45, 0.46))], trim, 0.03)
    soft('guards', [((-0.55, s * 1.14, z), (2.5, 0.03, 0.10)) for s in (-1, 1) for z in (0.55, 0.78)] + [((-3.86, 0, 0.60), (0.06, 2.3, 0.13))], steel, 0.012, 1)
    boxes('flaps', [((x, s * 0.92, 0.50), (0.02, 0.52, 0.55)) for s in (-1, 1) for x in (-3.42, 2.18)], coat('tyre'))
    soft('rear lamps', [((-3.90, s * 0.98, 0.76), (0.05, 0.34, 0.13)) for s in (-1, 1)], coat('rear lamp'), 0.012)
    soft('rear marks', [((-3.90, s * 0.73, 0.76), (0.05, 0.12, 0.13)) for s in (-1, 1)] + [((x, s * 1.232, 0.93), (0.12, 0.012, 0.04)) for s in (-1, 1) for x in (-3.2, -1.8, -0.4, 1.0)], coat('side lamp'), 0.006, 1)
    soft('roof lamps', [((3.42, y, 2.70), (0.09, 0.14, 0.05)) for y in (-0.8, 0.8)], coat('side lamp'), 0.012)
    soft('number', [((-3.90, 0, 0.78), (0.02, 0.5, 0.11)), ((4.035, 0, 0.60), (0.02, 0.5, 0.11))], coat('plate'), 0.003, 1)
    soft('steps', [((3.5, s * 1.13, 0.50), (0.36, 0.06, 0.05)) for s in (-1, 1)], steel, 0.01, 1)
    for s in (-1, 1):
        soft(f'mirror {s}', [((3.66, s * 1.34, 2.02), (0.13, 0.20, 0.42)), ((3.66, s * 1.34, 1.66), (0.12, 0.20, 0.18))], trim, 0.035, 2)
        soft(f'mirror glass {s}', [((3.592, s * 1.34, 2.02), (0.008, 0.16, 0.36)), ((3.597, s * 1.34, 1.66), (0.008, 0.16, 0.14))], coat('mirror'), 0.003, 1)
        beams(f'mirror arm {s}', [((3.66, s * 1.05, z), (3.66, s * 1.32, z)) for z in (2.27, 1.55)], 0.03, trim, None, 6)
        soft(f'handle {s}', [((2.76, s * 1.172, 1.36), (0.17, 0.03, 0.035))], trim, 0.008, 1)
    beams('wipers', [((3.99, -0.7, 1.47), (3.90, -0.05, 1.56)), ((3.99, 0.1, 1.47), (3.90, 0.75, 1.56))], 0.02, trim)
    for x in (-2.15, 2.86):
        for s in (-1, 1):
            wheel(f'wheel {x} {s}', (x, s * 0.99, 0.47), 0.47, 0.27, s, truck=True)
    for s in (-1, 1):
        wheel(f'twin {s}', (-2.15, s * 0.70, 0.47), 0.47, 0.25, s, truck=True)
    # Mud guards over the rear wheels.
    for s in (-1, 1):
        bm = bmesh.new()
        ring = [(-2.15 + 0.56 * math.cos(t), 0.47 + 0.50 * math.sin(t)) for t in [math.pi * k / 10 for k in range(11)]]
        rows = [[bm.verts.new((x, s * y, min(z, 0.955))) for x, z in ring] for y in (0.62, 1.17)]
        for k in range(10):
            bm.faces.new((rows[0][k], rows[0][k + 1], rows[1][k + 1], rows[1][k]))
        link(f'mud guard {s}', bm, trim, None, True)


# People. In place of roughness and metal each corner carries its limb and its kind.
LIMBS = {'body': 0, 'leg 1': 1, 'leg -1': 2, 'arm 1': 3, 'arm -1': 4}
KINDS = {'fixed': 0, 'jacket': 1, 'trousers': 2, 'skin': 3, 'hair': 4, 'hat': 5, 'vest': 6, 'long hair': 7, 'bag': 8}


FINE = [1.0]


def tube(name, rings, mat, around=12, steps=3, close=True):
    """A soft tube through ellipses: height, middle x and y, half depth, half width."""
    around, steps = max(5, round(around * 0.75 * FINE[0])), max(1, round(steps * 0.7 * FINE[0]))
    ends = [rings[0], *rings, rings[-1]]
    fine = []
    for p, q, r, s in zip(ends, ends[1:], ends[2:], ends[3:]):
        for i in range(steps):
            t = i / steps
            fine.append([0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3) for a, b, c, d in zip(p, q, r, s)])
    fine.append(rings[-1])
    bm = bmesh.new()
    loops = []
    for z, x, y, rx, ry in fine:
        loops.append([bm.verts.new((x + max(rx, 0.001) * math.cos(a), y + max(ry, 0.001) * math.sin(a), z)) for a in [2 * math.pi * k / around for k in range(around)]])
    for a, b in zip(loops, loops[1:]):
        for i in range(around):
            bm.faces.new((a[i], a[(i + 1) % around], b[(i + 1) % around], b[i]))
    if close:
        bm.faces.new(loops[0][::-1]); bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return smooth(link(name, bm, mat), 60)


def person(fine=1.0):
    """Somebody 1.78 m tall who faces +x. The game bends the knees and the elbows itself."""
    PEOPLE = {
        'jacket': (1, 1, 1), 'trousers': (1, 1, 1), 'skin': (1, 1, 1), 'hair': (1, 1, 1), 'long hair': (1, 1, 1),
        'hat': (0.80, 0.78, 0.70), 'vest': (0.95, 0.42, 0.02), 'band': (0.72, 0.74, 0.74), 'shoe': (0.03, 0.026, 0.022), 'sole': (0.10, 0.095, 0.09), 'bag': (0.05, 0.06, 0.07), 'shirt': (0.55, 0.56, 0.56), 'eye': (0.02, 0.015, 0.012), 'belt': (0.03, 0.02, 0.015),
    }
    parts = []
    FINE[0] = fine

    def part(obj, limb, kind, color):
        parts.append((obj, LIMBS[limb], KINDS[kind], PEOPLE[color]))
        return obj

    m = material('person', lambda n: principled(n, (1, 1, 1)))
    part(tube('hips', [(0.80, 0, 0, 0.06, 0.10), (0.85, -0.005, 0, 0.105, 0.155), (0.93, -0.01, 0, 0.122, 0.172), (1.01, 0, 0, 0.108, 0.155), (1.05, 0, 0, 0.10, 0.148)], m, 16), 'body', 'trousers', 'trousers')
    chest = [(0.955, 0, 0, 0.118, 0.168), (1.03, 0, 0, 0.114, 0.158), (1.12, 0.004, 0, 0.114, 0.155), (1.24, 0.008, 0, 0.126, 0.170), (1.35, 0.0, 0, 0.124, 0.186), (1.43, -0.012, 0, 0.098, 0.180), (1.475, -0.018, 0, 0.070, 0.115), (1.50, -0.015, 0, 0.056, 0.066)]
    part(tube('jacket', chest, m, 18), 'body', 'jacket', 'jacket')
    part(tube('hem', [(0.950, 0, 0, 0.121, 0.171), (0.985, 0, 0, 0.121, 0.171)], m, 18, 1), 'body', 'jacket', 'jacket')
    part(tube('collar', [(1.475, -0.016, 0, 0.068, 0.075), (1.515, -0.010, 0, 0.060, 0.064)], m, 14, 1), 'body', 'fixed', 'shirt')
    part(tube('neck', [(1.46, -0.012, 0, 0.050, 0.052), (1.56, 0.002, 0, 0.050, 0.049)], m, 12, 2), 'body', 'skin', 'skin')
    part(tube('head', [(1.540, 0.030, 0, 0.022, 0.022), (1.555, 0.026, 0, 0.055, 0.044), (1.59, 0.016, 0, 0.082, 0.062), (1.64, 0.010, 0, 0.094, 0.072), (1.69, 0.006, 0, 0.098, 0.076), (1.735, 0.002, 0, 0.088, 0.070), (1.765, 0.0, 0, 0.055, 0.046), (1.778, 0, 0, 0.01, 0.01)], m, 16), 'body', 'skin', 'skin')
    part(tube('nose', [(1.612, 0.100, 0, 0.012, 0.014), (1.622, 0.106, 0, 0.018, 0.015), (1.665, 0.098, 0, 0.008, 0.008)], m, 8, 2), 'body', 'skin', 'skin')
    part(boxes('eyes', [((0.0985, s * 0.030, 1.668), (0.010, 0.022, 0.010)) for s in (-1, 1)] + [((0.099, s * 0.031, 1.686), (0.010, 0.030, 0.005)) for s in (-1, 1)], m), 'body', 'fixed', 'eye')
    part(smooth(boxes('ears', [((0.0, s * 0.077, 1.655), (0.028, 0.014, 0.05)) for s in (-1, 1)], m)), 'body', 'skin', 'skin')
    part(tube('hair', [(1.60, -0.050, 0, 0.045, 0.062), (1.65, -0.030, 0, 0.080, 0.080), (1.70, -0.018, 0, 0.094, 0.086), (1.745, -0.010, 0, 0.100, 0.083), (1.782, -0.008, 0, 0.074, 0.062), (1.797, -0.008, 0, 0.02, 0.02)], m, 16), 'body', 'hair', 'hair')
    part(tube('long hair', [(1.42, -0.105, 0, 0.022, 0.040), (1.50, -0.095, 0, 0.034, 0.058), (1.58, -0.070, 0, 0.050, 0.075), (1.66, -0.045, 0, 0.070, 0.086), (1.72, -0.03, 0, 0.075, 0.080)], m, 12), 'body', 'long hair', 'long hair')
    # Hard hat with a brim and a ridge.
    part(tube('hat', [(1.700, 0.012, 0, 0.140, 0.108), (1.708, 0.008, 0, 0.134, 0.108), (1.712, -0.004, 0, 0.116, 0.100), (1.76, -0.004, 0, 0.110, 0.096), (1.805, -0.004, 0, 0.082, 0.074), (1.826, -0.004, 0, 0.03, 0.03)], m, 18, 2), 'body', 'hat', 'hat')
    part(smooth(boxes('ridge', [((-0.004, 0, 1.79), (0.15, 0.026, 0.075))], m)), 'body', 'hat', 'hat')
    # Safety vest: a shell around the jacket with light bands.
    grown = [(z, x, y, rx + 0.012, ry + 0.012) for z, x, y, rx, ry in chest[:-2]] + [(1.468, -0.017, 0, 0.082, 0.128)]
    part(tube('vest', grown, m, 18, 2, False), 'body', 'vest', 'vest')
    for z, i in ((1.05, 1), (1.20, 2)):
        rx, ry = (0.130, 0.174) if i == 1 else (0.142, 0.188)
        part(tube(f'band {i}', [(z, 0.004, 0, rx, ry), (z + 0.05, 0.005, 0, rx + 0.002, ry + 0.002)], m, 18, 1, False), 'body', 'vest', 'band')
    part(soft('backpack', [((-0.185, 0, 1.24), (0.14, 0.27, 0.40))], m, 0.045, 1), 'body', 'bag', 'bag')
    for s in (-1, 1):
        leg, arm = f'leg {s}', f'arm {s}'
        part(tube(leg, [(0.075, -0.012, s * 0.095, 0.050, 0.046), (0.11, -0.012, s * 0.095, 0.057, 0.050), (0.28, -0.020, s * 0.094, 0.062, 0.055), (0.40, -0.010, s * 0.093, 0.062, 0.056), (0.48, 0.002, s * 0.092, 0.065, 0.059), (0.60, 0.004, s * 0.090, 0.074, 0.067), (0.76, 0.0, s * 0.086, 0.088, 0.080), (0.88, -0.004, s * 0.080, 0.098, 0.085), (0.95, -0.004, s * 0.075, 0.09, 0.078)], m, 14, 2), leg, 'trousers', 'trousers')
        part(smooth(apply(shoe(s, m)), 50), leg, 'fixed', 'shoe')
        part(boxes(f'sole {s}', [((0.045, s * 0.098, 0.012), (0.262, 0.082, 0.024))], m), leg, 'fixed', 'sole')
        y = s * 0.205
        part(tube(arm, [(0.865, 0.012, s * 0.232, 0.030, 0.027), (0.90, 0.010, s * 0.232, 0.037, 0.033), (1.02, 0.0, s * 0.230, 0.043, 0.038), (1.12, -0.006, s * 0.226, 0.045, 0.042), (1.24, -0.006, s * 0.219, 0.050, 0.047), (1.36, -0.008, s * 0.208, 0.058, 0.055), (1.425, -0.010, s * 0.180, 0.057, 0.055), (1.462, -0.012, s * 0.150, 0.03, 0.035)], m, 12, 2), arm, 'jacket', 'jacket')
        part(tube(f'hand {s}', [(0.700, 0.022, s * 0.225, 0.012, 0.008), (0.725, 0.022, s * 0.227, 0.030, 0.013), (0.785, 0.018, s * 0.230, 0.040, 0.017), (0.83, 0.013, s * 0.232, 0.032, 0.020), (0.885, 0.012, s * 0.232, 0.026, 0.022)], m, 10, 2), arm, 'skin', 'skin')
        part(tube(f'thumb {s}', [(0.745, 0.058, s * 0.220, 0.008, 0.008), (0.79, 0.052, s * 0.222, 0.012, 0.011), (0.82, 0.035, s * 0.226, 0.012, 0.012)], m, 6, 1), arm, 'skin', 'skin')
    for obj, limb, kind, color in parts:
        layer = obj.data.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
        while obj.data.uv_layers:
            obj.data.uv_layers.remove(obj.data.uv_layers[0])
        uv = obj.data.uv_layers.new(name='UVMap')
        for i in range(len(obj.data.loops)):
            layer.data[i].color = (*color, 1)
            uv.data[i].uv = (limb, 1 - kind)
    return [p[0] for p in parts]


def shoe(s, mat):
    bm = bmesh.new()
    rings = []
    for x, w, h in ((-0.088, 0.028, 0.07), (-0.07, 0.038, 0.10), (-0.01, 0.040, 0.105), (0.05, 0.041, 0.075), (0.12, 0.046, 0.055), (0.165, 0.038, 0.045), (0.182, 0.022, 0.035)):
        rings.append([bm.verts.new((x, s * 0.098 + y * w, z)) for y, z in ((-1, 0.02), (1, 0.02), (1, h * 0.65), (0.5, h), (-0.5, h), (-1, h * 0.65))])
    for a, b in zip(rings, rings[1:]):
        for i in range(6):
            bm.faces.new((a[i], a[(i + 1) % 6], b[(i + 1) % 6], b[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = link(f'shoe {s}', bm, mat)
    m = obj.modifiers.new('round', 'SUBSURF')
    m.levels = 1 if FINE[0] == 1 else 0
    return obj


def one_material(obj):
    obj.data.materials.clear()
    obj.data.materials.append(material('painted', lambda n: principled(n, (1, 1, 1))))


def coated(obj):
    """Writes the coats into the corners of a finished vehicle."""
    mesh = obj.data
    layer = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    while mesh.uv_layers:
        mesh.uv_layers.remove(mesh.uv_layers[0])
    uv = mesh.uv_layers.new(name='UVMap')
    for p in mesh.polygons:
        color, rough, metal = COATS[obj.material_slots[p.material_index].material.name]
        for i in p.loop_indices:
            layer.data[i].color = (*color, 1)
            uv.data[i].uv = (rough, 1 - metal)
    mesh.color_attributes.active_color = layer
    one_material(obj)


def shade_corners(obj, reach=1.6, count=40, least=0.25, floor=0.0):
    """Softly darkens the corners that see little sky; the ground hides the lower half of it."""
    mesh = obj.data
    tree = BVHTree.FromPolygons([v.co.copy() for v in mesh.vertices], [tuple(p.vertices) for p in mesh.polygons])
    rays = [(lambda z, a: Vector((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z)))(1 - 2 * (k + 0.5) / count, k * 2.39996) for k in range(count)]
    seen = {}
    layer = mesh.color_attributes['Color']
    normals = mesh.corner_normals
    for p in mesh.polygons:
        for i in p.loop_indices:
            v = mesh.loops[i].vertex_index
            n = Vector(normals[i].vector)
            key = (v, round(n.x, 1), round(n.y, 1), round(n.z, 1))
            if key not in seen:
                at = mesh.vertices[v].co + n * 0.012 + (p.center - mesh.vertices[v].co) * 0.05
                total = free = 0.0
                for r in rays:
                    up = r.dot(n)
                    if up > 0.05:
                        total += up
                        if tree.ray_cast(at, r, reach)[0] is None:
                            # The ground sends back a part of the light, less right below the car.
                            free += up * (1.0 if r.z > 0 else min(1.0, 0.35 + max(0.0, at.z - floor) * 0.6))
                seen[key] = least + (1 - least) * free / max(total, 1e-3)
            layer.data[i].color = (*(c * seen[key] for c in layer.data[i].color[:3]), 1)

"""Small helpers for building the launch film in Blender. Lengths are metres, z is up."""
import math
import os
import sys
import time
import random


sys.path[:0] = ['/tmp/film/py']
import bpy  # must come first: it brings the other Blender modules
import bmesh
from mathutils import Matrix, Vector


# The upright version for phones: TALL=1 python3 shot1.py ...
TALL = bool(os.environ.get('TALL'))


def reset(width=1600, height=900, samples=64):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    c = scene.cycles
    c.device = 'CPU'
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.03
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 6
    c.diffuse_bounces = 2
    c.glossy_bounces = 3
    c.transparent_max_bounces = 12
    c.volume_bounces = 1
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 6
    r = scene.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = width, height, 100
    r.fps = 24
    r.use_persistent_data = True
    r.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    return scene


class Nodes:
    """Writes a node tree in a few words."""

    def __init__(self, tree):
        self.tree = tree
        tree.nodes.clear()

    def add(self, kind, inputs=None, **settings):
        node = self.tree.nodes.new(kind)
        for key, value in settings.items():
            setattr(node, key, value)
        for key, value in (inputs or {}).items():
            self.put(node.inputs[key], value)
        return node

    def put(self, socket, value):
        if isinstance(value, bpy.types.Node):
            value = next(o for o in value.outputs if o.enabled)
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            if socket.type == 'RGBA' and len(value) == 3:
                value = (*value, 1)
            socket.default_value = value

    def math(self, op, a, b=0.0, c=None, clamp=False):
        inputs = {0: a, 1: b}
        if c is not None:
            inputs[2] = c
        return self.add('ShaderNodeMath', inputs, operation=op, use_clamp=clamp)

    def span(self, value, a, b, to_a=0.0, to_b=1.0):
        """Smooth step from one range to another."""
        return self.add(
            'ShaderNodeMapRange',
            {'Value': value, 'From Min': a, 'From Max': b, 'To Min': to_a, 'To Max': to_b},
            interpolation_type='SMOOTHSTEP',
        )

    def mix(self, share, a, b):
        node = self.add('ShaderNodeMix', data_type='RGBA')
        self.put(node.inputs[0], share)
        self.put(node.inputs[6], a)
        self.put(node.inputs[7], b)
        return node.outputs[2]

    def noise(self, vector, scale, detail=5, rough=0.55, distort=0.0):
        return self.add(
            'ShaderNodeTexNoise',
            {'Vector': vector, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': distort},
        ).outputs[0]

    def stretch(self, vector, scale):
        return self.add('ShaderNodeMapping', {'Vector': vector, 'Scale': scale}).outputs[0]

    def bump(self, height, distance=0.02, strength=1.0, normal=None):
        inputs = {'Height': height, 'Distance': distance, 'Strength': strength}
        if normal is not None:
            inputs['Normal'] = normal
        return self.add('ShaderNodeBump', inputs)


def material(name, build):
    """`build` gets the node writer and returns a surface shader (and maybe a volume)."""
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    n = Nodes(mat.node_tree)
    result = build(n)
    surface, volume = result if isinstance(result, tuple) else (result, None)
    out = n.add('ShaderNodeOutputMaterial')
    if surface:
        n.put(out.inputs['Surface'], surface)
    if volume:
        n.put(out.inputs['Volume'], volume)
    return mat


def principled(n, color, rough=0.5, metal=0.0, normal=None, **more):
    inputs = {'Base Color': color, 'Roughness': rough, 'Metallic': metal}
    if normal is not None:
        inputs['Normal'] = normal
    inputs.update({k.replace('_', ' ').title().replace('Ior', 'IOR'): v for k, v in more.items()})
    return n.add('ShaderNodeBsdfPrincipled', inputs)


def link(name, mesh, mat=None, parent=None, smooth=False):
    if isinstance(mesh, bmesh.types.BMesh):
        data = bpy.data.meshes.new(name)
        mesh.to_mesh(data)
        mesh.free()
        mesh = data
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if mat:
        mesh.materials.append(mat)
    if parent:
        obj.parent = parent
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    return obj


def empty(name, parent=None, at=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = at
    obj.parent = parent
    return obj


def rounded(points, steps=8):
    """A smooth outline through the given (radius, z) points."""
    ends = [points[0], *points, points[-1]]
    smooth = []
    for a, b, c, d in zip(ends, ends[1:], ends[2:], ends[3:]):
        for i in range(steps):
            t = i / steps
            smooth.append(tuple(0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t**3) for p, q, r, s in zip(a, b, c, d)))
    return [(max(r, 0.0), z) for r, z in [*smooth, points[-1]]]


def lathe(name, profile, mat, parent=None, segments=128, smooth=True, angle=2 * math.pi, start=0.0):
    """Turns a list of (radius, z) into a body. Sharp corners stay sharp."""
    bm = bmesh.new()
    full = abs(angle - 2 * math.pi) < 1e-6
    count = segments if full else segments + 1
    rings = []
    for r, z in profile:
        rings.append(
            [
                bm.verts.new((r * math.cos(start + angle * i / segments), r * math.sin(start + angle * i / segments), z))
                for i in range(count)
            ]
        )
    for low, high in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % count
            bm.faces.new((low[i], low[j], high[j], high[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = link(name, bm, mat, parent, smooth)
    if smooth:
        sharp(obj)
    return obj


def sharp(obj, degrees=32):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(degrees):
            e.smooth = False
    bm.to_mesh(mesh)
    bm.free()


def boxes(name, items, mat, parent=None, bevel=0.0):
    """Many boxes as one object. Each item: centre, size, and maybe a turn matrix."""
    bm = bmesh.new()
    for centre, size, *turn in items:
        m = Matrix.Translation(centre) @ (turn[0].to_4x4() if turn else Matrix()) @ Matrix.Diagonal((*size, 1))
        bmesh.ops.create_cube(bm, size=1, matrix=m)
    obj = link(name, bm, mat, parent)
    if bevel:
        b = obj.modifiers.new('bevel', 'BEVEL')
        b.width, b.segments, b.limit_method = bevel, 2, 'ANGLE'
    return obj


def beams(name, pairs, thickness, mat, parent=None, round_=0):
    """Straight beams between pairs of points: square, or round with this many sides."""
    bm = bmesh.new()
    for a, b, *own in pairs:
        a, b = Vector(a), Vector(b)
        t = own[0] if own else thickness
        d = b - a
        if d.length < 1e-6:
            continue
        m = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        if round_:
            bmesh.ops.create_cone(bm, segments=round_, radius1=t / 2, radius2=t / 2, depth=d.length, cap_ends=True, matrix=m)
        else:
            bmesh.ops.create_cube(bm, size=1, matrix=m @ Matrix.Diagonal((t, t, d.length, 1)))
    return link(name, bm, mat, parent, smooth=bool(round_))


def pipe(name, points, radius, mat, parent=None, resolution=6):
    """A bent pipe through the points."""
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth, curve.bevel_resolution, curve.resolution_u = radius, resolution, 12
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points) - 1)
    for p, at in zip(spline.bezier_points, points):
        p.co = at
        p.handle_left_type = p.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(obj)
    curve.materials.append(mat)
    obj.parent = parent
    return obj


def camera(lens, at, target, focus=None, fstop=None, roll=0.0):
    data = bpy.data.cameras.new('camera')
    data.lens, data.sensor_width = lens, 36
    data.clip_start, data.clip_end = 0.05, 5e6
    cam = bpy.data.objects.new('camera', data)
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    aim(cam, at, target, roll)
    if focus:
        data.dof.use_dof = True
        data.dof.focus_distance = focus
        data.dof.aperture_fstop = fstop
    return cam


def aim(cam, at, target, roll=0.0):
    cam.location = at
    q = (Vector(target) - Vector(at)).to_track_quat('-Z', 'Y')
    cam.rotation_mode = 'QUATERNION'
    cam.rotation_quaternion = q @ Matrix.Rotation(roll, 3, 'Z').to_quaternion()


def sky(sun_height, sun_turn, strength=1.0, sun_size=0.545, altitude=0.0, haze=1.0, clouds=0.0):
    """A physical sky. `sun_turn` is the compass direction of the Sun, from +x towards +y.

    `clouds` adds long banks of cloud low above the horizon, lit from the side of the Sun.
    """
    world = bpy.context.scene.world or bpy.data.worlds.new('sky')
    bpy.context.scene.world = world
    world.use_nodes = True
    n = Nodes(world.node_tree)
    s = n.add('ShaderNodeTexSky', sky_type='MULTIPLE_SCATTERING')
    s.sun_elevation = math.radians(sun_height)
    s.sun_rotation = math.pi / 2 - math.radians(sun_turn)
    s.sun_size = math.radians(sun_size)
    s.altitude = altitude
    for name in ('dust_density', 'aerosol_density'):
        if hasattr(s, name):
            setattr(s, name, haze)
    color = s
    if clouds:
        look = n.add('ShaderNodeTexCoord').outputs['Generated']
        p = n.add('ShaderNodeSeparateXYZ', {0: look})
        banks = n.noise(n.stretch(look, (9, 9, 75)), 1.0, 8, 0.62, 0.35)
        higher = n.noise(n.stretch(n.add('ShaderNodeVectorMath', {0: look, 1: (0, 0, 0.0035)}, operation='ADD').outputs[0], (9, 9, 75)), 1.0, 8, 0.62, 0.35)
        cover = n.math('MULTIPLY', n.span(banks, 0.47, 0.66), n.math('MULTIPLY', n.span(p.outputs[2], 0.002, 0.03), clouds))
        # The lower edge catches the Sun, the thick middle is grey.
        lit = n.span(n.math('SUBTRACT', higher, banks), -0.05, 0.09)
        shade = n.mix(lit, (0.36, 0.33, 0.40), (1.75, 1.12, 0.78))
        color = n.mix(cover, s, n.add('ShaderNodeMix', {6: s, 7: shade, 0: 1.0}, data_type='RGBA', blend_type='MULTIPLY').outputs[2])
    bg = n.add('ShaderNodeBackground', {'Color': color, 'Strength': strength})
    out = n.add('ShaderNodeOutputWorld')
    n.put(out.inputs['Surface'], bg)
    return s


def sun(direction, strength, color=(1, 0.95, 0.9), size=0.6):
    """`direction` points towards the Sun."""
    data = bpy.data.lights.new('sun', 'SUN')
    data.energy, data.color, data.angle = strength, color, math.radians(size)
    obj = bpy.data.objects.new('sun', data)
    bpy.context.scene.collection.objects.link(obj)
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = Vector(direction).to_track_quat('Z', 'Y')
    return obj


def render(path, frame=None):
    scene = bpy.context.scene
    if frame is not None:
        scene.frame_set(frame)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)

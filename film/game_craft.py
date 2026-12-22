"""Exports the spacecraft from the film for the game: python3 game_craft.py <out.glb>

Same shapes with fewer faces, joined into one mesh per material. The game makes the materials.
"""
import random

from lib import *
import lib
import rocket

full = lib.lathe


def light(name, profile, mat, parent=None, segments=128, smooth=True, angle=2 * math.pi, start=0.0):
    fewer = segments if segments <= 12 else max(12, round(segments * (0.8 if segments > 90 else 0.6)))
    if len(profile) > 24 and 'bottle' not in name:
        profile = profile[::2] + ([profile[-1]] if len(profile) % 2 == 0 else [])
    return full(name, profile, mat, parent, fewer, smooth, angle, start)


rocket.lathe = light
bars = rocket.beams


def thicker(name, lines, size, *rest):
    # On a screen the hair-thin aerials would break up into dots.
    return bars(name, lines, size * 2.4 if name == 'whips' else size, *rest)


rocket.beams = thicker
reset(64, 64, 1)
root = rocket.craft()
bpy.context.view_layer.update()
groups = {}
shaded = []
for obj in list(bpy.data.objects):
    if obj.type == 'CURVE':
        obj.data.bevel_resolution, obj.data.resolution_u = 1, 6
    if obj.type in ('MESH', 'CURVE') and obj.material_slots:
        groups.setdefault(obj.material_slots[0].material.name, []).append(obj)
bpy.ops.object.select_all(action='DESELECT')
for name, parts in groups.items():
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(parts) > 1:
        bpy.ops.object.join()
    one = bpy.context.view_layer.objects.active
    one.name = one.data.name = name
    while one.data.uv_layers:
        one.data.uv_layers.remove(one.data.uv_layers[0])
    shaded.append(one)
    plain = bpy.data.materials.new(name + ' ')
    one.data.materials.clear()
    one.data.materials.append(plain)
    plain.name = name
    print(name, len(one.data.polygons))
    bpy.ops.object.select_all(action='DESELECT')
# How much of the open sky each corner sees, so that gaps between parts are dark.
from mathutils import Vector
from mathutils.bvhtree import BVHTree

trees = []
for obj in shaded:
    trees.append(BVHTree.FromPolygons([v.co.copy() for v in obj.data.vertices], [tuple(p.vertices) for p in obj.data.polygons]))
random.seed(1)
rays = []
while len(rays) < 90:
    v = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1)))
    if 0.1 < v.length < 1:
        rays.append(v.normalized())
for obj in shaded:
    mesh = obj.data
    layer = mesh.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
    known = {}
    for loop, normal in zip(mesh.loops, mesh.corner_normals):
        n = normal.vector
        key = (loop.vertex_index, round(n.x, 1), round(n.y, 1), round(n.z, 1))
        if key not in known:
            at = mesh.vertices[loop.vertex_index].co + n * 0.012
            seen = total = 0
            for r in rays:
                up = r.dot(n)
                if up > 0.05:
                    total += up
                    seen += up * all(tree.ray_cast(at, r, 1.6)[0] is None for tree in trees)
            known[key] = seen / total
        layer.data[loop.index].color = (known[key],) * 3 + (1,)
    mesh.color_attributes.active_color = layer
bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB', export_materials='EXPORT', export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_cameras=False, export_lights=False, export_apply=True)

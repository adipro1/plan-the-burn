"""Exports the spacecraft from the film for the game: python3 game_craft.py <out.glb>

Same shapes with fewer faces, joined into one mesh per material. The game makes the materials.
"""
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
reset(64, 64, 1)
root = rocket.craft()
bpy.context.view_layer.update()
groups = {}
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
    plain = bpy.data.materials.new(name + ' ')
    one.data.materials.clear()
    one.data.materials.append(plain)
    plain.name = name
    print(name, len(one.data.polygons))
    bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB', export_materials='EXPORT', export_texcoords=False, export_cameras=False, export_lights=False, export_apply=True)

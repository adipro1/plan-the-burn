"""Exports the upper stage and the satellite on it, each as its own model:

python3 game_upper.py <upper.glb> <satellite.glb>

It uses the steps of game_craft.py, which join the parts by material and work out the shade.
"""
import runpy
import sys
from pathlib import Path

import lib
import rocket
from lib import *

here = Path(__file__).parent
whole = rocket.craft
PAYLOAD = ('payload', 'dish', 'star tracker', 'whips')


def upper(parent=None):
    g = whole(parent)
    for o in list(bpy.data.objects):
        if o.name.startswith(PAYLOAD) and not o.name.startswith('payload cone'):
            bpy.data.objects.remove(o)
    return g


def satellite(parent=None):
    """The box from the film, with two folding wings. z = 0 is where it leaves the rocket."""
    g = whole(parent)
    for o in list(bpy.data.objects):
        if o != g and (not o.name.startswith(PAYLOAD) or o.name.startswith('payload cone')):
            bpy.data.objects.remove(o)
    steel, white = bpy.data.materials['steel'], bpy.data.materials['craft paint']
    lathe('adapter', [(0.5, 5.36), (0.5, 5.46), (0.4, 5.46), (0.4, 5.36), (0.5, 5.36)], steel, g, 48)
    boxes('camera', [((0.57, 0.2, 5.75), (0.1, 0.26, 0.26))], white, g, 0.01)
    lathe('lens', [(0.09, 0), (0.09, 0.16), (0.07, 0.16), (0.07, 0.05), (0, 0.05)], bpy.data.materials['carbon'], g, 24)
    bpy.data.objects['lens'].location, bpy.data.objects['lens'].rotation_euler = (0.62, 0.2, 5.75), (0, math.pi / 2, 0)
    for o in list(bpy.data.objects):
        if o.parent == g:
            o.location.z -= 5.42
    g.location = (0, 0, 0)
    return g


for make, out in ((upper, sys.argv[1]), (satellite, sys.argv[2])):
    rocket.craft = make
    lathes, bars = rocket.lathe, rocket.beams
    sys.argv = ['game_craft.py', out]
    runpy.run_path(str(here / 'game_craft.py'))
    rocket.lathe, rocket.beams = lathes, bars

"""Chiếu sáng phù điêu bằng Cycles: blender --background --python render_blender.py -- vào.npz ra.png [cạnh px] [mẫu]"""
import sys, math
import bpy
import numpy as np
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, out, px, spp = a[0], a[1], int(a[2]) if len(a) > 2 else 1024, int(a[3]) if len(a) > 3 else 96
d = np.load(src)
h, m, E, cav = d['h'], d['m'], float(d['e']), d['c']
n = h.shape[0]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
c = (np.arange(n) + .5) / n * 2 * E - E
X, Y = np.meshgrid(c, -c)
on = m >= 0
ident = np.full(h.shape, -1, np.int32); ident[on] = np.arange(on.sum())
V = np.stack([X[on], Y[on], h[on]], 1).astype(np.float32)
q = on[:-1, :-1] & on[1:, :-1] & on[1:, 1:] & on[:-1, 1:]
F = np.stack([ident[:-1, :-1][q], ident[1:, :-1][q], ident[1:, 1:][q], ident[:-1, 1:][q]], 1)
fm = m[:-1, :-1][q]
me = bpy.data.meshes.new('b')
me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel())
me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel())
me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype=np.int32))
# tên: màu, kim loại, nhám, tự sáng
MATS = [('steel', (.56, .585, .63), 1., .29, 0), ('dark', (.15, .16, .19), 1., .3, 0), ('black', (.003, .003, .004), 0, 1, 0), ('gold', (.86, .52, .13), 1., .25, 0),
        ('brass', (.78, .47, .13), 1., .24, 0), ('copper', (.72, .27, .12), 1., .26, 0), ('red', (.62, .012, .012), .15, .22, .55), ('ice', (.015, .3, .85), .1, .22, .75),
        ('hole', (.004, .003, .004), 0, .8, 0), ('eye', (.9, .02, .012), 0, .3, 1.3), ('bone', (.66, .64, .58), .55, .3, 0), ('crimson', (.42, .006, .012), .25, .24, .22), ('visor', (.03, .05, .075), .5, .08, 0), ('core', (.75, .95, 1.), 0, .3, 1.1), ('grey', (.44, .46, .5), 1., .3, 0)]
for name, col, met, ro, em in MATS:
    mt = bpy.data.materials.new(name); mt.use_nodes = True; nt = mt.node_tree
    bs = next((x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'), None) or nt.nodes.new('ShaderNodeBsdfPrincipled')
    if not any(x.type == 'OUTPUT_MATERIAL' for x in nt.nodes): nt.links.new(bs.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    bs.inputs['Base Color'].default_value = (*col, 1); bs.inputs['Metallic'].default_value = met; bs.inputs['Roughness'].default_value = ro
    if em: bs.inputs['Emission Color'].default_value = (*col, 1); bs.inputs['Emission Strength'].default_value = em
    if name == 'black': bs.inputs['Specular IOR Level'].default_value = 0
    if met >= .5 or name == 'bone':
        at, mx = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeVectorMath')
        at.attribute_name = 'cav'; mx.operation = 'SCALE'; mx.inputs[0].default_value = col
        nt.links.new(at.outputs['Fac'], mx.inputs['Scale']); nt.links.new(mx.outputs[0], bs.inputs['Base Color'])
    me.materials.append(mt)
me.polygons.foreach_set('material_index', fm.astype(np.int32))
me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
me.update(calc_edges=True)
me.attributes.new('cav', 'FLOAT', 'POINT').data.foreach_set('value', cav[on].astype(np.float32))
ob = bpy.data.objects.new('b', me); sc.collection.objects.link(ob)
# Phòng chụp: hộp sáng lớn trên trái, dải sáng phải, nền tối để kim loại có tương phản
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree
bg = next((x for x in nt.nodes if x.type == 'BACKGROUND'), None) or nt.nodes.new('ShaderNodeBackground')
if not any(x.type == 'OUTPUT_WORLD' for x in nt.nodes): nt.links.new(bg.outputs[0], nt.nodes.new('ShaderNodeOutputWorld').inputs[0])
bg.inputs[0].default_value = (.13, .15, .19, 1); bg.inputs[1].default_value = 1.


def light(p, e, sx, sy, col, to=(0, 0, 0)):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy, l.color = sx, sy, e, col
    o = bpy.data.objects.new('l', l); o.location = p; o.rotation_euler = (Vector(to) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)


light((-1.9, 3.0, 2.6), 190, 2.4, 1.3, (1, .97, .92))
light((2.6, .9, 1.7), 95, .7, 2.6, (.72, .84, 1))
light((-2.8, -.9, 1.3), 60, .6, 2., (.8, .88, 1))
light((.3, -3.0, 1.5), 60, 2.4, .5, (1, .8, .62))
light((0, .4, 5), 42, 2.2, 2.2, (1, 1, 1))
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2 * E
co = bpy.data.objects.new('c', cam); co.location = (0, 0, 6); sc.collection.objects.link(co); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5
sc.render.film_transparent = True; sc.cycles.filter_width = 1.2
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(x, 'use', True) for x in p.devices]; sc.cycles.device = 'GPU'
except Exception as e: print(e)
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
sc.render.resolution_x = sc.render.resolution_y = px
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.render.filepath = out; bpy.ops.render.render(write_still=True)

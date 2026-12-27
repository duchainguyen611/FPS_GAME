"""Chạy trong Blender: tính che khuất từng đỉnh cho mọi *.npz trong thư mục; có thư mục ảnh thì vẽ ba góc xem thử."""
import glob, math, os, sys
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
tmp, xem = sys.argv[sys.argv.index('--') + 1:][:2]


def occlusion(P, N):
    """Phần trời nhìn thấy (0–1) của từng góc tam giác, tia dài tối đa 16 cm."""
    F = np.arange(len(P)).reshape(-1, 3)
    bvh = BVHTree.FromPolygons(P.tolist(), F.tolist())
    key = np.concatenate([np.round(P * 4000), np.round(N * 6)], 1).astype(np.int32)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    n = 14 if xem == "-" else 6
    g = np.arange(n) * 2.39996
    z = 1 - (np.arange(n) + .5) / n * .92
    H = np.stack([np.cos(g) * np.sqrt(1 - z * z), np.sin(g) * np.sqrt(1 - z * z), z], 1)
    ctr = np.repeat(P.reshape(-1, 3, 3).mean(1), 3, 0)
    out = np.ones(len(first))
    for q, i in enumerate(first):
        nn = N[i]
        a = np.cross(nn, (0, 1., 0) if abs(nn[1]) < .9 else (1., 0, 0)); a /= np.linalg.norm(a) + 1e-9
        b = np.cross(nn, a)
        o = Vector(P[i] + (ctr[i] - P[i]) * .06 + nn * .0016)
        D = H[:, :1] * a + H[:, 1:2] * b + H[:, 2:] * nn
        s = 0.
        for d in D:
            hit = bvh.ray_cast(o, Vector(d), .16)
            s += 1 if hit[0] is None else min(1, hit[3] / .16) ** .8
        out[q] = s / n
    return out[inv.reshape(-1)]


def show(d, ao, out, fp):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    V = d['P'][:, [0, 2, 1]] * np.array([1, -1, 1])
    me = bpy.data.meshes.new('m')
    me.from_pydata(V.tolist(), [], np.arange(len(V)).reshape(-1, 3).tolist())
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.normals_split_custom_set((d['N'][:, [0, 2, 1]] * np.array([1, -1, 1])).tolist())
    k = (.35 + .65 * ao)[:, None]
    for nm, c in (('col', d['C'] ** 2.2 * k), ('orm', d['S'])):
        a = me.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT')
        q = np.ones((len(V), 4), np.float32); q[:, :3] = c
        a.data.foreach_set('color', q.ravel())
    ob = bpy.data.objects.new('m', me); sc.collection.objects.link(ob)
    mt = bpy.data.materials.new('m'); mt.use_nodes = True; nt = mt.node_tree
    bs = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None) or nt.nodes.new('ShaderNodeBsdfPrincipled')
    n1 = nt.nodes.new('ShaderNodeVertexColor'); n1.layer_name = 'col'
    n2 = nt.nodes.new('ShaderNodeVertexColor'); n2.layer_name = 'orm'
    sp = nt.nodes.new('ShaderNodeSeparateColor'); mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 3
    L = nt.links.new
    L(n1.outputs[0], bs.inputs['Base Color']); L(n2.outputs[0], sp.inputs[0]); L(sp.outputs[0], bs.inputs['Roughness']); L(sp.outputs[1], bs.inputs['Metallic']); L(n1.outputs[0], bs.inputs['Emission Color']); L(sp.outputs[2], mul.inputs[0]); L(mul.outputs[0], bs.inputs['Emission Strength'])
    if not any(n.type == 'OUTPUT_MATERIAL' for n in nt.nodes): L(bs.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    me.materials.append(mt)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = next((n for n in w.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg is None:
        bg = w.node_tree.nodes.new('ShaderNodeBackground'); wo = w.node_tree.nodes.new('ShaderNodeOutputWorld'); w.node_tree.links.new(bg.outputs[0], wo.inputs[0])
    bg.inputs[0].default_value = (.1, .13, .2, 1); bg.inputs[1].default_value = 1.1

    def light(p, e, s, col):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = s; l.color = col; o = bpy.data.objects.new('a', l); o.location = p; o.rotation_euler = (Vector((0, 0, 1.2)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    light((2.4, -3.2, 3.4), 330, 1.4, (1, .95, .88)); light((-3, -1.5, 1.8), 70, 2, (.7, .8, 1)); light((-2, 3, 3), 420, 1.2, (.75, .85, 1)); light((2.4, 2.6, 2), 260, 1.2, (1, .7, .5))
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 8; sc.cycles.use_denoising = True
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(x, 'use', True) for x in p.devices]; sc.cycles.device = 'GPU'
    except Exception as e: print(e)
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92
    top = V[:, 2].max(); hz = top / 2; dist = max(4.4, 2.35 * top)
    views = {'truoc': ((dist * .32, -dist * .95, hz + .3), (0, 0, hz), 32, 760, 860), 'sau': ((-dist * .36, dist * .92, hz + .4), (0, 0, hz), 32, 760, 860), 'mat': ((.4, -1.55, 1.78), (0, 0, 1.6), 38, 760, 860)}
    if fp: views = {'truoc': ((.75, -.75, 1.55), (.47, 0, 1.1), 34, 760, 860), 'sau': ((1.2, .5, 1.5), (.47, 0, 1.1), 34, 760, 860)}
    for n, (p, t, fov, rx, ry) in views.items():
        co.location = p; co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.angle = math.radians(fov)
        sc.render.resolution_x, sc.render.resolution_y = rx, ry
        sc.render.filepath = f'{out}_{n}.jpg'; bpy.ops.render.render(write_still=True)


for f in sorted(glob.glob(tmp + '/*.npz')):
    d = np.load(f); d = {k: d[k] for k in d}
    ao = occlusion(d['P'], d['N'])
    b = os.path.basename(f)[:-4]
    np.save(f'{tmp}/{b}.ao.npy', ao)
    if xem != '-':
        show(d, ao, f'{xem}/prev_{b.split(".")[0]}', b.endswith('.fp'))
print('XONG')

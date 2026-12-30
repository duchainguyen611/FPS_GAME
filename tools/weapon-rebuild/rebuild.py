# Dựng lại hình khối một khẩu súng, giữ dáng/tỉ lệ/node/vật liệu/màu đỉnh của bản gốc.
# blender --background --python tools/weapon-rebuild/rebuild.py -- <súng> <fp|tp> <out.glb>
# Hình khối từng khẩu ở <súng>_parts.py (định nghĩa build_body(), build_mag(); dùng các hàm dựng ở file này).
import bpy, bmesh, sys, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:]
GUN, MODE, OUT = argv[0], argv[1], argv[2]
import os
HERE = os.path.dirname(os.path.abspath(__file__))
HI = MODE == 'fp'
SEG = 24 if HI else 12         # cạnh ống tròn
BSEG = 2 if HI else 1           # đoạn bo cạnh
RSEG = 4 if HI else 2           # điểm mỗi góc bo trong biên dạng
SRC = os.path.join(HERE, "..", "..", "public", "assets", "weapons", GUN + ".glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
body, mag = bpy.data.objects['Body'], bpy.data.objects.get('Magazine')   # súng quay (R8) không có băng
print('BODY world identity', body.matrix_world.is_identity if hasattr(body.matrix_world, 'is_identity') else body.matrix_world)
MATS = [m for m in body.data.materials]          # metal, wood, poly
MI = {m.name: i for i, m in enumerate(MATS)}

# ---------- mẫu màu đỉnh từ bản gốc (mặt gần nhất cùng vật liệu) ----------
def sampler(obj):
    me = obj.data; col = me.color_attributes['Color']
    out = {}
    for mname in set(m.name for m in me.materials):
        idx = [p.index for p in me.polygons if me.materials[p.material_index].name == mname]
        verts = [v.co.copy() for v in me.vertices]
        polys = [list(me.polygons[i].vertices) for i in idx]
        cols = []
        for i in idx:
            p = me.polygons[i]; c = Vector((0, 0, 0, 0))
            for li in p.loop_indices: c += Vector(col.data[li].color)
            cols.append(c / len(p.loop_indices))
        out[mname] = (BVHTree.FromPolygons(verts, polys), cols)
    return out
pump = bpy.data.objects.get('Pump')   # shotgun bơm: ốp bơm là node riêng có hoạt ảnh
SAMPLE = {'Body': sampler(body), 'Magazine': sampler(mag) if mag else None, 'Pump': sampler(pump) if pump else None}

# ---------- hình học (toạ độ glTF: x phải, y lên, z về phía nòng) ----------
def G(x, y, z): return Vector((x, -z, y))      # glTF → Blender

def round_corners(pts, r, n=RSEG):
    out = []; N = len(pts)
    for i in range(N):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % N])
        a, b = (p0 - p1), (p2 - p1)
        la, lb = a.length, b.length
        if la < 1e-9 or lb < 1e-9: continue
        ang = a.normalized().angle(b.normalized())
        if r <= 0 or ang > math.radians(170): out.append(tuple(p1)); continue
        d = min(r, la / 2.2, lb / 2.2)
        s, e = p1 + a.normalized() * d, p1 + b.normalized() * d
        for k in range(n + 1):
            t = k / n
            q = (1 - t) ** 2 * s + 2 * (1 - t) * t * p1 + t * t * e
            out.append((q.x, q.y))
    return out

def circle(cx, cy, r, n=SEG, a0=0, a1=2 * math.pi, closed=True):
    m = n if closed else n + 1
    return [(cx + r * math.cos(a0 + (a1 - a0) * k / n), cy + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(m)]

def offset_path(path, w):
    """Dải dày 2w theo đường gấp khúc → đa giác kín (không tự cắt)."""
    L, R = [], []
    for i, p in enumerate(path):
        p = Vector(p)
        a = Vector(path[max(i - 1, 0)]); b = Vector(path[min(i + 1, len(path) - 1)])
        d = (b - a).normalized(); nrm = Vector((-d.y, d.x))
        L.append(tuple(p + nrm * w)); R.append(tuple(p - nrm * w))
    return L + R[::-1]

PARTS = []   # (bmesh, material, bevel width)
FORCE = {}   # id(bmesh) -> điểm glTF để lấy màu cố định cho cả khối (thay vì mặt gần nhất)
TINT = {}   # id(bmesh) -> hệ số nhân màu (bù khối bo cạnh bắt sáng mạnh hơn mặt phẳng gốc)
def tint(bm, k): TINT[id(bm)] = k; return bm
def sample_at(bm, x, y, z): FORCE[id(bm)] = G(x, y, z); return bm
def prism(outline, axis, lo, hi, mat, bevel=0.0012, slant=None, scale_hi=1.0, xscale=None):
    """Đùn biên dạng 2D. axis 'x': điểm là (z, y); 'z': (x, y)."""
    bm = bmesh.new()
    def P(a, b, t):
        return G(t, b, a) if axis == 'x' else (G(a, t, b) if axis == 'y' else G(a, b, t))
    cx = sum(p[0] for p in outline) / len(outline); cy = sum(p[1] for p in outline) / len(outline)
    r0 = [bm.verts.new(P(a, b, lo)) for a, b in outline]
    r1 = []
    for a, b in outline:
        a2, b2 = cx + (a - cx) * scale_hi, cy + (b - cy) * scale_hi
        t = hi + (slant(a2, b2) if slant else 0.0)
        r1.append(bm.verts.new(P(a2, b2, t)))
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    bm.faces.new(r0); bm.faces.new(r1[::-1])
    if xscale:   # thon theo chiều dọc súng: nhân bề ngang x theo z (glTF z = -y Blender)
        for v in bm.verts: v.co.x *= xscale(-v.co.y)
        bm.normal_update()          # đa giác lõm phải có pháp tuyến thì mới chia tam giác đúng
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    PARTS.append((bm, mat, bevel)); return bm

def box(x0, x1, y0, y1, z0, z1, mat, bevel=0.0012):
    return prism([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 'z', z0, z1, mat, bevel)

def tube(axis, c, r0, r1, lo, hi, mat, n=SEG, bevel=0.0004):
    """Ống rỗng (vành khuyên đùn theo trục): ống kính, lồng chống chớp, vòng."""
    bm = bmesh.new()
    def P(a, b, t): return G(t, b, a) if axis == 'x' else (G(a, t, b) if axis == 'y' else G(a, b, t))
    ang = [2 * math.pi * k / n for k in range(n)]
    ring = lambda r, t: [bm.verts.new(P(c[0] + r * math.cos(q), c[1] + r * math.sin(q), t)) for q in ang]
    o0, o1, i0, i1 = ring(r1, lo), ring(r1, hi), ring(r0, lo), ring(r0, hi)
    for k in range(n):
        m = (k + 1) % n
        bm.faces.new((o0[k], o0[m], o1[m], o1[k])); bm.faces.new((i0[m], i0[k], i1[k], i1[m]))
        bm.faces.new((o0[m], o0[k], i0[k], i0[m])); bm.faces.new((o1[k], o1[m], i1[m], i1[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    PARTS.append((bm, mat, bevel)); return bm

def cyl(axis, c, r, lo, hi, mat, bevel=0.0008, n=SEG, slant=None):
    return prism(circle(c[0], c[1], r, n), axis, lo, hi, mat, bevel, slant)

# ---------- chi tiết dùng chung nhiều khẩu ----------
def sector(cx, cy, r0, r1, a0, a1, n=3):
    """Hình quạt vành khuyên (nan lồng chống chớp)."""
    o = [(cx + r1 * math.cos(a0 + (a1 - a0) * k / n), cy + r1 * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
    i = [(cx + r0 * math.cos(a0 + (a1 - a0) * k / n), cy + r0 * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
    return o + i[::-1]

def birdcage(c, r, z0, z1):
    """Lồng chống chớp: lõi, vòng sau, vòng trước + 5 nan (đáy kín); bản TP là ống kín."""
    cyl('z', c, r - 0.0035, z0, z1, 'metal', 0.0004)
    cyl('z', c, r, z0, z0 + 0.012, 'metal', 0.0006)
    if HI:
        tube('z', c, r - 0.0035, r, z1 - 0.010, z1, 'metal', n=16)
        for k in range(6):
            a = math.radians(-60 + 60 * k)
            prism(sector(c[0], c[1], r - 0.0033, r - 0.0002, a - 0.22, a + 0.22, 2), 'z', z0 + 0.011, z1 - 0.009, 'metal', 0)
        prism(sector(c[0], c[1], r - 0.0033, r - 0.0002, math.radians(-110), math.radians(-70), 2), 'z', z0 + 0.011, z1 - 0.009, 'metal', 0)
    else:
        cyl('z', c, r - 0.0005, z0 + 0.011, z1, 'metal', 0)

def scope(cy, z0, z1, r, r_front, r_rear, front_glass, rear_glass, turret_z, turret_side=-1):
    """Ống ngắm: thân ống, loe vật kính (trước) và thị kính (sau), kính hai đầu, núm trên + bên.
    front_glass / rear_glass = z mặt kính gốc (giữ vị trí kính để màu 'glass' lấy đúng)."""
    lf, lr = min(0.06, (z1 - z0) * 0.28), min(0.045, (z1 - z0) * 0.2)
    cyl('z', (0, cy), r, z0 + lr * 0.8, z1 - lf * 0.8, 'metal', 0.0006)
    prism(circle(0, cy, r, SEG), 'z', z1 - lf, z1 - lf * 0.6, 'metal', 0.0004, scale_hi=r_front / r)
    rr = r_rear / r
    prism(circle(0, cy, r_rear, SEG), 'z', z0 + lr * 0.6, z0 + lr, 'metal', 0.0004, scale_hi=1 / rr)
    if HI:
        tube('z', (0, cy), r_front - 0.0025, r_front, z1 - lf * 0.62, z1, 'metal')
        tube('z', (0, cy), r_rear - 0.0025, r_rear, z0, z0 + lr * 0.62, 'metal')
        cyl('z', (0, cy), r_front - 0.0024, front_glass - 0.004, front_glass - 0.002, 'glass', 0)
        cyl('z', (0, cy), r_rear - 0.0024, rear_glass + 0.002, rear_glass + 0.004, 'glass', 0)
    else:
        cyl('z', (0, cy), r_front, z1 - lf * 0.62, z1 - 0.002, 'metal', 0)
        cyl('z', (0, cy), r_rear, z0 + 0.002, z0 + lr * 0.62, 'metal', 0)
        cyl('z', (0, cy), r_front - 0.002, z1 - 0.003, z1, 'glass', 0, n=SEG)
        cyl('z', (0, cy), r_rear - 0.002, z0, z0 + 0.003, 'glass', 0, n=SEG)
    cyl('y', (0, turret_z), r * 0.42, cy + r * 0.8, cy + r * 1.45, 'metal', 0.0005, n=12 if HI else 8)
    a, b = sorted((turret_side * r * 0.8, turret_side * r * 1.45))
    cyl('x', (turret_z, cy), r * 0.42, a, b, 'metal', 0.0005, n=12 if HI else 8)

def finish(target, parts, sampler_key):
    objs = []; forced = []; tints = []
    for i, (bm, mname, bw) in enumerate(parts):
        forced.append(FORCE.get(id(bm))); tints.append(TINT.get(id(bm), 1.0))
        me = bpy.data.meshes.new(f'p{i}'); bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = True
        o = bpy.data.objects.new(f'p{i}', me); bpy.context.scene.collection.objects.link(o)
        o.data.materials.append(bpy.data.materials[mname])
        bpy.context.view_layer.objects.active = o
        if not HI: me.set_sharp_from_angle(angle=math.radians(40))
        bw, bs = bw if isinstance(bw, tuple) else (bw, BSEG)
        if bw > 0 and (HI or bs != BSEG):
            bv = o.modifiers.new('b', 'BEVEL'); bv.width = bw; bv.segments = bs; bv.limit_method = 'ANGLE'
            bv.angle_limit = math.radians(40); bv.harden_normals = True; bv.use_clamp_overlap = True
        if HI:
            wn = o.modifiers.new('w', 'WEIGHTED_NORMAL'); wn.keep_sharp = True
        objs.append(o)
    # áp modifier
    for o in objs:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    fmap = []
    tmap = []
    for o, fp, tk in zip(objs, forced, tints): fmap += [fp] * len(o.data.polygons); tmap += [tk] * len(o.data.polygons)
    # gộp
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    J = objs[0]; me = J.data
    # sắp lại slot vật liệu theo thứ tự gốc
    order = [m.name for m in target.data.materials]
    remap = [order.index(m.name) for m in me.materials]
    idx = [remap[p.material_index] for p in me.polygons]
    me.materials.clear()
    for n in order: me.materials.append(bpy.data.materials[n])
    for p, k in zip(me.polygons, idx): p.material_index = k
    print('MATIDX', target.name, {order[k]: idx.count(k) for k in set(idx)})
    # màu đỉnh theo góc
    col = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
    me.color_attributes.active_color = col
    smp = SAMPLE[sampler_key]
    for p in me.polygons:
        tree, cols = smp[order[p.material_index]]
        hit = tree.find_nearest(fmap[p.index] if fmap[p.index] is not None else p.center)
        c = cols[hit[2]] if hit[2] is not None else Vector((0.5, 0.5, 0.5, 1))
        k = tmap[p.index]
        if k != 1.0: c = Vector((c[0] * k, c[1] * k, c[2] * k, c[3]))
        for li in p.loop_indices: col.data[li].color = tuple(c)
    name = target.data.name
    target.data.name = name + '_old'; me.name = name
    target.data = me
    bpy.data.objects.remove(J)
    print('PART', target.name, 'verts', len(me.vertices), 'tris', sum(len(p.vertices) - 2 for p in me.polygons))

# Hình khối riêng của khẩu súng (băng đạn dựng theo hệ cục bộ của node Magazine — node chỉ tịnh tiến)
exec(open(os.path.join(HERE, GUN + '_parts.py'), encoding='utf-8').read())
build_body(); bparts = PARTS[:]; PARTS.clear()
if mag: build_mag()
mparts = PARTS[:]; PARTS.clear()
finish(body, bparts, 'Body')
if mag: finish(mag, mparts, 'Magazine')
# Ốp bơm (hệ cục bộ của node Pump — node chỉ tịnh tiến), chỉ khi file phần có build_pump
if pump and 'build_pump' in globals():
    build_pump(); pparts = PARTS[:]; PARTS.clear(); finish(pump, pparts, 'Pump')

# Súng đôi (Dual Berettas): khẩu tay trái là một mesh gộp thân + băng (<súng>_left, cùng hệ toạ độ thân) → thay bằng bản gộp mới
LEFT = next((o for o in bpy.data.objects if o.type == 'MESH' and o.data.name == GUN + '_left'), None)
if LEFT:
    objs = []
    for src in (body, mag):
        o = src.copy(); o.data = src.data.copy(); o.parent = None; o.matrix_world = src.matrix_world.copy()
        bpy.context.scene.collection.objects.link(o); objs.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    J = objs[0]
    LEFT.data.name = GUN + '_left_old'; J.data.name = GUN + '_left'
    LEFT.data = J.data; LEFT.data.color_attributes.active_color = LEFT.data.color_attributes['Color']
    bpy.data.objects.remove(J)
    print('PART', LEFT.name, 'tris', sum(len(p.vertices) - 2 for p in LEFT.data.polygons))

# Vật liệu: giữ tên + thông số gốc, màu nền trắng nhân màu đỉnh, không texture
PBR = {'metal': (0.65, 0.42), 'wood': (0.0, 0.72), 'poly': (0.0, 0.68), 'glass': (0.3, 0.08)}
for m in MATS:
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(b.outputs[0], out.inputs[0])
    b.inputs['Metallic'].default_value, b.inputs['Roughness'].default_value = PBR[m.name]
    va = nt.nodes.new('ShaderNodeVertexColor'); va.layer_name = 'Color'; nt.links.new(va.outputs['Color'], b.inputs['Base Color'])
for o in (body, mag) if mag else (body,): o.data.color_attributes.active_color = o.data.color_attributes['Color']
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_extras=True, export_texcoords=False, export_normals=True,
    export_tangents=False, export_vertex_color='ACTIVE', export_materials='EXPORT', export_animations=False, export_cameras=False, export_lights=False)
print('EXPORTED', OUT)

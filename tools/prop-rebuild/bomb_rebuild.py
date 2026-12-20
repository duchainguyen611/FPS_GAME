# Dựng lại hình khối quả bom (bom.glb → bom_v2.glb). Giữ dáng, kích thước, gốc toạ độ,
# tên node (Weapon_bom/Body/DefusePoint/LED), extras, vật liệu (poly/screen/led) và bảng màu COLOR_0.
# D:\Blender\blender.exe --background --python tools/prop-rebuild/bomb_rebuild.py -- <out.glb>
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix

OUT = sys.argv[sys.argv.index('--') + 1]
SRC = r"D:\Code\FPSGame\FPS_GAME\public\assets\weapons\bom.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
body = bpy.data.objects['Body']
MATS = {m.name: m for m in body.data.materials}   # poly, screen, led

# Bảng màu gốc (toạ độ Blender: x phải, y = -z glTF, z lên)
TAN = (0.72, 0.64, 0.48); TAN_END = (0.62, 0.55, 0.41); TAPE = (0.23, 0.23, 0.23)
PANEL = (0.19, 0.21, 0.23); KEY = (0.85, 0.85, 0.85); RED = (0.84, 0.17, 0.12)
BLUE = (0.17, 0.43, 0.85); YEL = (0.91, 0.72, 0.14); SCREEN = (0.09, 0.23, 0.13); LEDC = (1.0, 0.23, 0.18)

objs = []
def add(bm, mat, col, bevel=0.0, segs=2, sharp=35):
    me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(MATS[mat])
    for p in me.polygons: p.use_smooth = True
    if bevel > 0:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = segs
        b.limit_method = 'ANGLE'; b.angle_limit = math.radians(sharp); b.use_clamp_overlap = True; b.harden_normals = True
    o['col'] = col
    objs.append(o); return o

def box(cx, cy, cz, sx, sy, sz, mat, col, bevel=0.0, segs=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((sx, sy, sz, 1)), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts)
    return add(bm, mat, col, bevel, segs)

def cyl(c, r, depth, axis, mat, col, seg=12, bevel=0.0, segs=2):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=depth)
    if axis == 'y': bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts)
    bmesh.ops.translate(bm, vec=c, verts=bm.verts)
    return add(bm, mat, col, bevel, segs)

def rrect(x0, x1, z0, z1, r, n=4):
    pts = []
    for cx, cz, a0 in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n); pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return pts

def band(yc, w, x0, x1, z0, z1, r, t):
    """Vòng băng keo quấn quanh bó thuốc nổ: ống rỗng biên dạng chữ nhật bo góc."""
    bm = bmesh.new()
    outer = rrect(x0, x1, z0, z1, r); inner = rrect(x0 + t, x1 - t, z0 + t, z1 - t, r - t)
    rings = []
    for prof, y in ((outer, yc - w / 2), (outer, yc + w / 2), (inner, yc + w / 2), (inner, yc - w / 2)):
        rings.append([bm.verts.new((x, y, z)) for x, z in prof])
    N = len(outer)
    for k in range(4):
        a, b = rings[k], rings[(k + 1) % 4]
        for i in range(N):
            j = (i + 1) % N
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(bm, 'poly', TAPE, sharp=60)

def wire(pts, r, col, res=5):
    cu = bpy.data.curves.new('w', 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = r; cu.bevel_resolution = 1; cu.use_fill_caps = True; cu.resolution_u = res
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('w', cu); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.convert(target='MESH'); o.select_set(False)
    o.data.materials.clear(); o.data.materials.append(MATS['poly'])
    for p in o.data.polygons: p.use_smooth = True
    o['col'] = col; objs.append(o)

# 1. Bốn thỏi thuốc nổ (giấy vàng nâu), hai đầu bo, nắp đầu sẫm hơn
SX = (-0.075, -0.025, 0.025, 0.075)
for x in SX:
    cyl((x, 0, 0.028), 0.025, 0.214, 'y', 'poly', TAN, seg=14, bevel=0.005, segs=2)
    for s in (-1, 1):
        cyl((x, s * 0.1075, 0.028), 0.019, 0.002, 'y', 'poly', TAN_END, seg=14)
    # nếp giấy gấp ở giữa thỏi (vòng mỏng)
    cyl((x, 0.0, 0.028), 0.0254, 0.004, 'y', 'poly', TAN_END, seg=14)

# 2. Hai vòng băng keo quấn quanh bó, thêm lớp quấn chồng lệch
for yc in (-0.0705, 0.0705):
    band(yc, 0.026, -0.1045, 0.1045, -0.0025, 0.0585, 0.026, 0.0035)
    band(yc + (0.009 if yc > 0 else -0.009), 0.010, -0.1055, 0.1055, -0.0035, 0.0595, 0.027, 0.0025)

# 3. Hộp điều khiển bo cạnh, ốc bốn góc
box(0, 0, 0.0695, 0.12, 0.10, 0.029, 'poly', PANEL, bevel=0.005, segs=2)
for sx in (-1, 1):
    for sy in (-1, 1):
        cyl((sx * 0.052, sy * 0.042, 0.0845), 0.0032, 0.0016, 'z', 'poly', KEY, seg=10, bevel=0.0006, segs=1)
        box(sx * 0.052, sy * 0.042, 0.0855, 0.0045, 0.0009, 0.0006, 'poly', TAPE)   # rãnh vít
# viền màn hình + màn hình lõm
box(-0.002, 0.025, 0.0865, 0.086, 0.036, 0.003, 'poly', TAPE, bevel=0.0012)
box(-0.002, 0.025, 0.0878, 0.078, 0.028, 0.0012, 'screen', SCREEN)
# đế bàn phím + 9 phím bo
box(0, -0.028, 0.0855, 0.074, 0.05, 0.002, 'poly', TAPE, bevel=0.0008)
for ix, x in enumerate((-0.025, 0.0, 0.025)):
    for y in (-0.0125, -0.0285, -0.0435):
        box(x, y, 0.0885, 0.0155, 0.0105, 0.005, 'poly', KEY, bevel=0.0018, segs=1)

# 4. Đèn LED: đế tròn + bóng tròn (vật liệu led)
cyl((0.05, 0.035, 0.0865), 0.0072, 0.004, 'z', 'poly', TAPE, seg=12, bevel=0.0008, segs=1)
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=6, radius=0.0055)
bmesh.ops.translate(bm, vec=(0.05, 0.035, 0.0895), verts=bm.verts); add(bm, 'led', LEDC)

# 5. Dây điện: từ hông hộp ra cắm kíp vào đầu thỏi; đầu cắm + kíp bạc
for x, col, ex, side in ((-0.035, RED, -0.025, -1), (0.005, BLUE, 0.025, -1), (0.045, YEL, 0.075, -1),
                         (-0.02, RED, -0.075, 1), (0.03, BLUE, 0.025, 1)):
    y0 = side * 0.050; y1 = side * 0.092
    wire([(x, y0 - side * 0.001, 0.066), (x + (ex - x) * 0.4, side * 0.072, 0.074), (ex, y1, 0.058)], 0.0021, col)
    box(x, y0 + side * 0.002, 0.066, 0.009, 0.005, 0.007, 'poly', TAPE, bevel=0.0008)       # giắc cắm
    cyl((ex, y1, 0.054), 0.0028, 0.010, 'z', 'poly', KEY, seg=8)                            # kíp nổ

# ---------- áp modifier, tô màu đỉnh, gộp vào Body ----------
for o in objs:
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    me = o.data
    ca = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
    c = tuple(o['col']) + (1.0,)
    for d in ca.data: d.color = c
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.join()
J = objs[0]; me = J.data
order = [m.name for m in body.data.materials]
idx = [order.index(me.materials[p.material_index].name) for p in me.polygons]
me.materials.clear()
for n in order: me.materials.append(MATS[n])
for p, k in zip(me.polygons, idx): p.material_index = k
me.color_attributes.active_color = me.color_attributes['Color']
name = body.data.name; body.data.name = name + '_old'; me.name = name
body.data = me
bpy.data.objects.remove(J)
print('BOMB tris', sum(len(p.vertices) - 2 for p in me.polygons), 'verts', len(me.vertices))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_extras=True, export_texcoords=False, export_normals=True,
    export_tangents=False, export_vertex_color='ACTIVE', export_materials='EXPORT', export_animations=False, export_cameras=False, export_lights=False)
print('EXPORTED', OUT)

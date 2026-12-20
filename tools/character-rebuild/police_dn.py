# Cảnh sát đặc nhiệm low-poly (tham khảo bố cục ảnh người dùng): khối hộp bo cạnh nhẹ gắn cứng theo xương,
# rằn ri kỹ thuật số xanh-xám-đen (texture lặp), áo giáp tấm + 3 túi đạn, miếng "VIETNAM [cờ] POLICE",
# phù hiệu Cảnh sát đặc nhiệm trên tay áo trái, cầu vai đỏ sao vàng. Biến thể 1–5 chỉ khác phụ kiện đầu.
# blender --background --python tools/character-rebuild/police_dn.py -- <gốc.glb> <ra.glb> <biến_thể> <thư_mục_texture>
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector
import gear as G

src, dst, variant, texdir = sys.argv[sys.argv.index('--') + 1:][:4]
variant = int(variant)
G.setup(src)

CAMO = G.tex_material('camo', os.path.join(texdir, 'swat_camo.png'), 0.9, True)
DECAL = G.tex_material('decal', os.path.join(texdir, 'swat_decals.png'), 0.7, False)
DECAL.use_backface_culling = False   # xuất doubleSided: miếng dán nhìn được cả hai mặt
badge_path = os.path.abspath(
    os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'textures', 'canh_sat_dac_nhiem.webp'))
SLEEVE_BADGE = G.tex_material('sleeve_badge', badge_path, 0.9, False)
SLEEVE_BADGE.use_backface_culling = True
badge_nodes = SLEEVE_BADGE.node_tree
badge_image = next(node for node in badge_nodes.nodes if node.type == 'TEX_IMAGE')
badge_nodes.links.new(badge_image.outputs['Alpha'], badge_nodes.nodes['Principled BSDF'].inputs['Alpha'])
GEAR = G.plain_material('gear', 0.75, 0.0)
METAL = G.plain_material('metal', 0.4, 0.7)
GLASS = G.plain_material('glass', 0.08, 0.4)
HELM = G.plain_material('helmet', 0.82, 0.0)

WHITE = (1, 1, 1)
BLACK = (0.03, 0.032, 0.036)
BLK2 = (0.055, 0.058, 0.062)
STEEL = (0.09, 0.09, 0.095)
UVP = []   # phần có UV (rằn ri / miếng dán) → mesh "Suit"


def camo(name, center, size, bone, bevel=0.012):
    o = G.box(name, center, size, CAMO, WHITE, bone, bevel, 1)
    G.PARTS.remove(o); UVP.append(o); G.triplanar_uv(o, 3.0); return o


def limb(name, top, bottom, w, d, bone, x=0.0, y=0.0):
    """Đoạn tay/chân rằn ri: khối hộp dọc trục Z (low-poly)."""
    return camo(name, (x, y, (top + bottom) / 2), (w, d, top - bottom), bone)


def decal(name, center, w, h, normal, uv_rect, bone, up=(0, 0, 1), material=DECAL):  # noqa: E302
    """Miếng dán phẳng (mặt quay theo `normal`), lấy ô uv_rect=(u0,v0,u1,v1) px trong atlas 512 (gốc trên-trái)."""
    n = Vector(normal).normalized(); upv = Vector(up)
    right = upv.cross(n).normalized() * (w / 2); upv = n.cross(right).normalized() * (h / 2)
    c = Vector(center)
    bm = bmesh.new()
    vs = [bm.verts.new(c - right - upv), bm.verts.new(c + right - upv), bm.verts.new(c + right + upv), bm.verts.new(c - right + upv)]
    bm.faces.new(vs)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    me.materials.append(material)
    ca = me.color_attributes.new(G.BODY.data.color_attributes[0].name, G.BODY.data.color_attributes[0].data_type, 'CORNER')
    for dd in ca.data: dd.color = (1, 1, 1, 1)
    uv = me.uv_layers.new(name='UVMap')
    u0, v0, u1, v1 = [t / 512 for t in uv_rect]
    for li, (uu, vv) in zip(me.polygons[0].loop_indices, ((u0, v1), (u1, v1), (u1, v0), (u0, v0))):
        uv.data[li].uv = (uu, 1 - vv)
    vg = o.vertex_groups.new(name=bone); vg.add([0, 1, 2, 3], 1.0, 'REPLACE')
    UVP.append(o); return o


# ── Thân (rằn ri) ──
# Thân áo và vùng giáp dùng chung biên dạng; mép giáp chỉ đổi vật liệu.
# Mỗi cột đi dọc mặt thân từ gấu áo lên vai.
profile = [
    ((0.121, -0.091, 1.220), (0.135, -0.118, 1.225), (0.135, -0.118, 1.477), (0.133, -0.097, 1.519)),
    ((0.141, -0.078, 1.220), (0.157, -0.099, 1.225), (0.161, -0.104, 1.449), (0.168, -0.079, 1.519)),
    ((0.151, -0.056, 1.220), (0.172, -0.065, 1.225), (0.181, -0.065, 1.370), (0.181, -0.055, 1.506)),
    ((0.151,  0.051, 1.220), (0.172,  0.060, 1.225), (0.181,  0.062, 1.370), (0.181,  0.052, 1.506)),
    ((0.141,  0.075, 1.220), (0.157,  0.091, 1.225), (0.161,  0.099, 1.452), (0.168,  0.077, 1.519)),
    ((0.121,  0.088, 1.220), (0.135,  0.108, 1.225), (0.135,  0.108, 1.495), (0.133,  0.095, 1.519)),
]
profile += [tuple((-x, y, z) for x, y, z in col) for col in reversed(profile)]
torso_mesh = bmesh.new()
columns = [[torso_mesh.verts.new(point) for point in col] for col in profile]
for i, a in enumerate(columns):
    b = columns[(i + 1) % len(columns)]
    for row in range(len(a) - 1):
        face = torso_mesh.faces.new((a[row], b[row], b[row + 1], a[row + 1]))
        face.material_index = int(row == 1)
torso_mesh.faces.new([col[0] for col in columns])
torso_mesh.faces.new([col[-1] for col in columns])
bmesh.ops.recalc_face_normals(torso_mesh, faces=torso_mesh.faces[:])
torso_mesh.faces.index_update()
armor_faces = [face.index for face in torso_mesh.faces if face.material_index == 1]
torso = G._finish('armored_torso', torso_mesh, CAMO, WHITE, 'Chest', 0, 1)
torso.data.materials.append(GEAR)
colors = torso.data.color_attributes[0].data
for face_index in armor_faces:
    face = torso.data.polygons[face_index]
    face.material_index = 1
    for loop in face.loop_indices:
        colors[loop].color = (*BLACK, 1.0)
G.PARTS.remove(torso)
UVP.append(torso)
G.triplanar_uv(torso)

camo('waist', (0, 0.0, 1.19), (0.3, 0.19, 0.24), 'Spine', 0.015)
camo('pelvis', (0, 0.0, 1.003), (0.32, 0.2, 0.253), 'Hips', 0.015)
for s, x in (('L', 1), ('R', -1)):
    camo(f'shoulder_{s}', (0.19 * x, 0, 1.46), (0.12, 0.14, 0.10), 'Chest', 0.012)
    limb(f'uarm_{s}', 1.52, 1.16, 0.105, 0.105, f'UpperArm_{s}', x=0.19 * x)
    limb(f'larm_{s}', 1.2, 0.9, 0.088, 0.088, f'LowerArm_{s}', x=0.19 * x)
    limb(f'thigh_{s}', 1.04, 0.47, 0.155, 0.16, f'UpperLeg_{s}', x=0.1 * x)
    limb(f'shin_{s}', 0.53, 0.22, 0.13, 0.13, f'LowerLeg_{s}', x=0.1 * x)
    G.box(f'glove_{s}', (0.19 * x, -0.012, 0.85), (0.085, 0.095, 0.125), GEAR, BLACK, f'Hand_{s}', 0.012, 1)
    G.box(f'cuff_{s}', (0.19 * x, -0.005, 0.915), (0.1, 0.1, 0.04), GEAR, BLK2, f'Hand_{s}', 0.008, 1)
    G.box(f'boot_top_{s}', (0.1 * x, -0.005, 0.16), (0.14, 0.15, 0.2), GEAR, BLACK, f'LowerLeg_{s}', 0.012, 1)
    G.box(f'boot_{s}', (0.1 * x, -0.045, 0.045), (0.13, 0.275, 0.09), GEAR, BLACK, f'Foot_{s}', 0.015, 1)
    G.box(f'sole_{s}', (0.1 * x, -0.045, 0.008), (0.135, 0.28, 0.016), GEAR, BLK2, f'Foot_{s}', 0.004, 1)
    G.box(f'knee_{s}', (0.1 * x, -0.077, 0.525), (0.12, 0.04, 0.12), GEAR, BLACK, f'LowerLeg_{s}', 0.015, 1)
    G.box(f'elbow_{s}', (0.19 * x, 0.055, 1.15), (0.09, 0.03, 0.08), GEAR, BLACK, f'LowerArm_{s}', 0.01, 1)
    G.box(f'strap_{s}', (0.105 * x, 0.0, 1.520), (0.052, 0.202, 0.010), GEAR, BLACK, 'Chest', 0.008, 1)

# Dải cổ ôm gáy, nối xuống hai ve trước theo khe chữ V.
def collar_front(x):
    inner = Vector((0.017*x, -0.112, 1.526))
    root = Vector((0.055*x, -0.057, 1.585))
    tip = Vector((0.075*x, -0.119, 1.509))
    return inner, root, tip

bm = bmesh.new()
stations = []
left_inner, left_root, _ = collar_front(-1)
right_inner, right_root, _ = collar_front(1)
collar_section = (
    (left_root, left_root.lerp(left_inner, 0.40)),
    ((-0.059, -0.024, 1.581), (-0.066, -0.024, 1.536)),
    ((-0.054, 0.040, 1.579), (-0.063, 0.041, 1.532)),
    ((-0.041, 0.056, 1.574), (-0.049, 0.061, 1.532)),
    ((0, 0.061, 1.573), (0, 0.065, 1.532)),
    ((0.041, 0.056, 1.574), (0.049, 0.061, 1.532)),
    ((0.054, 0.040, 1.579), (0.063, 0.041, 1.532)),
    ((0.059, -0.024, 1.581), (0.066, -0.024, 1.536)),
    (right_root, right_root.lerp(right_inner, 0.40)),
)
for row in collar_section:
    stations.append(tuple(bm.verts.new(point) for point in row))
for (top_a, lower_a), (top_b, lower_b) in zip(stations, stations[1:]):
    bm.faces.new((top_a, lower_a, lower_b, top_b))
# Nối mép gập hai bên và sau gáy xuống thân áo, chừa khe chữ V phía trước.
collar_base = [
    bm.verts.new((lower.co.x * 1.08, lower.co.y * 1.03, 1.511))
    for _, lower in stations
]
for i in range(len(stations) - 1):
    bm.faces.new((stations[i][1], collar_base[i], collar_base[i + 1], stations[i + 1][1]))
for x, (top, lower) in ((-1, stations[0]), (1, stations[-1])):
    inner, _, tip = collar_front(x)
    inside = bm.verts.new(inner)
    point = bm.verts.new(tip)
    face = (top, lower, point) if x < 0 else (lower, top, point)
    bm.faces.new(face)
    bm.faces.new((lower, inside, point) if x < 0 else (inside, lower, point))
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
collar = G._finish('collar_continuous', bm, CAMO, WHITE, 'Chest', 0, 1)
G.PARTS.remove(collar)
UVP.append(collar)
G.triplanar_uv(collar, 3.0)
solidify = collar.modifiers.new('Fabric thickness', 'SOLIDIFY')
solidify.thickness = 0.003
solidify.offset = 0
bpy.context.view_layer.objects.active = collar
bpy.ops.object.modifier_apply(modifier=solidify.name)

for s, x in (('L', 1), ('R', -1)):
    inner, root, tip = collar_front(x)
    n = (inner - root).cross(tip - root).normalized()
    if n.y > 0:
        n = -n
    up = (root - inner).normalized()
    if x < 0:
        up = -up
    center = inner * 0.46 + root * 0.29 + tip * 0.25 + n * 0.0015
    tab = decal(f'collar_tab_{s}', tuple(center), 0.023, 0.043, tuple(n),
                (224, 320, 384, 416), 'Chest', up=tuple(up))
    # Xoay cấp hiệu theo ve và đổi bên vạch vàng để cả hai quay ra ngoài.
    uvs = tab.data.uv_layers.active.data
    coords = [(224, 416), (224, 320), (384, 320), (384, 416)]
    if x > 0:
        coords = coords[2:] + coords[:2]
    if x < 0:
        coords = [(u, 736 - v) for u, v in coords]
    for loop, (u, v) in zip(tab.data.polygons[0].loop_indices, coords):
        uvs[loop].uv = (u / 512, 1 - v / 512)

# Cổ + đầu trùm khăn đen
G.box('neck', (0, -0.005, 1.55), (0.1, 0.1, 0.13), GEAR, BLACK, 'Neck', 0.01, 1)
SKINM = G.plain_material('skin', 0.65, 0.0)
SKINC = (0.88, 0.62, 0.42)   # tuyến tính; trong game (bóng mũ + tone map) ra khoảng #D8AE8A, da vàng sáng châu Á
HELMET_EDGE_Z = 1.735
HEAD_TOP_Z = HELMET_EDGE_Z + 0.002
if variant == 5:
    head = G.box('head', (0, 0.0, 1.71), (0.19, 0.198, 0.22), GEAR, BLACK, 'Head', 0.009, 1)
    # Gò má phẳng, hàm thu nhẹ về cằm.
    for vertex in head.data.vertices:
        jaw = max(0.0, min(1.0, (1.68 - vertex.co.z) / 0.072))
        vertex.co.x *= 1 - 0.06 * jaw
        if vertex.co.y < 0:
            vertex.co.y += 0.006 * jaw
    for face in head.data.polygons:
        face.use_smooth = False
else:
    head = G.box('head', (0, 0.0, 1.71), (0.19, 0.21, 0.22), SKINM, SKINC, 'Head', 0.009, 1)
    # Block-shaped features scaled from the old police models.
    for side, x in (('L', 1), ('R', -1)):
        G.box(f'brow_{side}', (0.045 * x, -0.105, 1.727), (0.05, 0.008, 0.010),
              SKINM, (0.18, 0.12, 0.09), 'Head', 0.001, 1)
        G.box(f'eye_{side}', (0.045 * x, -0.106, 1.708), (0.03, 0.006, 0.014),
              SKINM, (0.09, 0.07, 0.06), 'Head', 0.001, 1)
    if variant == 4:
        G.box('mask', (0, -0.110, 1.659), (0.183, 0.018, 0.066),
              GEAR, BLACK, 'Head', 0.006, 1)
    else:
        G.box('nose', (0, -0.112, 1.684), (0.035, 0.025, 0.040),
              SKINM, SKINC, 'Head', 0.002, 1)
        G.box('mouth', (0, -0.106, 1.637), (0.058, 0.007, 0.009),
              SKINM, (0.49, 0.27, 0.19), 'Head', 0.001, 1)
        if variant == 3:
            G.box('moustache', (0, -0.107, 1.649), (0.064, 0.008, 0.008),
                  GEAR, BLACK, 'Head', 0.002, 1)

# Cắt phần đầu nằm dưới vỏ mũ để da và khăn không xuyên qua mặt ngoài.
bm = bmesh.new()
bm.from_mesh(head.data)
cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                             plane_co=(0, 0, HEAD_TOP_Z), plane_no=(0, 0, 1), clear_outer=True)
cut_edges = [edge for edge in cut['geom_cut'] if isinstance(edge, bmesh.types.BMEdge) and edge.is_boundary]
bmesh.ops.holes_fill(bm, edges=cut_edges, sides=0)
bm.to_mesh(head.data)
bm.free()

for i, x in enumerate((-0.09, 0, 0.09)):
    G.box(f'mag_{i}', (x, -0.133, 1.290), (0.076, 0.030, 0.115), GEAR, BLK2, 'Chest', 0.01, 1)
    G.box(f'magflap_{i}', (x, -0.135, 1.335), (0.078, 0.033, 0.018), GEAR, BLACK, 'Chest', 0.005, 1)
decal('patch', (0, -0.1195, 1.427), 0.13, 0.078, (0, -1, 0), (0, 0, 512, 320), 'Chest')
for s, x in (('L', 1), ('R', -1)):
    # Mảng vai và phù hiệu đi theo cùng xương khi nhân vật giơ tay.
    decal(f'shoulder_badge_{s}', (0.2508 * x, 0.0, 1.46), 0.072, 0.082, (x, 0, 0),
          (0, 0, 512, 512), 'Chest', material=SLEEVE_BADGE)


def strap_section(name, start, end, width, depth, color):
    a, b = Vector(start), Vector(end)
    axis = b - a
    pitch = math.degrees(math.atan2(-axis.y, axis.z))
    return G.box(name, (a + b) / 2, (width, depth, axis.length), GEAR, color,
                 'Chest', 0.004, 1, rot=(pitch, 0, 0))

for s, x in (('L', 1), ('R', -1)):
    shoulder = (0.105*x, -0.094, 1.521)
    buckle = (0.105*x, -0.118, 1.478)
    plate = (0.105*x, -0.120, 1.430)
    strap_section(f'strap_front_top_{s}', shoulder, buckle, 0.038, 0.008, BLACK)
    strap_section(f'strap_front_bottom_{s}', buckle, plate, 0.038, 0.008, BLACK)
    G.box(f'strap_buckle_{s}', (0.105*x, -0.123, 1.474), (0.044, 0.010, 0.018),
          GEAR, BLK2, 'Chest', 0.004, 1)

# Thắt lưng, túi, bao súng đùi phải, bộ đàm
G.box('belt', (0, 0, 1.07), (0.335, 0.225, 0.05), GEAR, BLACK, 'Hips', 0.01, 1)
G.box('buckle', (0, -0.115, 1.07), (0.07, 0.012, 0.04), METAL, STEEL, 'Hips', 0.004, 1)
for s, x in (('L', 1), ('R', -1)):
    G.box(f'belt_pouch_{s}', (0.15 * x, -0.07, 1.04), (0.05, 0.06, 0.09), GEAR, BLK2, 'Hips', 0.008, 1)
G.box('holster_hi', (-0.1, 0, 0.86), (0.18, 0.185, 0.03), GEAR, BLACK, 'UpperLeg_R', 0.006, 1)
G.box('holster_lo', (-0.1, 0, 0.73), (0.175, 0.18, 0.03), GEAR, BLACK, 'UpperLeg_R', 0.006, 1)
G.box('holster', (-0.205, -0.01, 0.785), (0.05, 0.11, 0.2), GEAR, BLACK, 'UpperLeg_R', 0.012, 1)
G.box('holster_grip', (-0.205, 0.012, 0.9), (0.036, 0.055, 0.07), METAL, STEEL, 'UpperLeg_R', 0.006, 1)
G.box('radio', (0.154, -0.112, 1.452), (0.041, 0.024, 0.070), GEAR, BLK2, 'Chest', 0.006, 1)
G.cyl('radio_ant', (0.166, -0.112, 1.522), 0.005, 0.09, GEAR, BLACK, 'Chest', 'Z', 6)


# ── Phụ kiện đầu theo biến thể ──
def fast_helmet(nvg=False):
    """Mũ FAST: vỏ nửa elip, vành viền mảnh quanh mép, mép hai bên tai cắt cao (vành dâng lên ở hai bên)."""
    G.shell('helmet', (0, 0.008, HELMET_EDGE_Z), (0.118, 0.13, 0.13), HELM, BLK2, 'Head',
            cut_z=HELMET_EDGE_Z, rings=7, segments=24)
    # Vành: trước/sau thấp, hai bên tai dâng cao (cắt tai)
    G.box('rim_f', (0, -0.121, 1.751), (0.19, 0.016, 0.018), HELM, BLACK, 'Head', 0.005, 1)
    G.box('rim_b', (0, 0.138, 1.738), (0.2, 0.016, 0.018), HELM, BLACK, 'Head', 0.005, 1)
    for s_, x_ in (('L', 1), ('R', -1)):
        G.box(f'rail_{s_}', (0.107 * x_, 0.012, 1.772), (0.012, 0.062, 0.018), HELM, BLACK, 'Head', 0.003, 1)
    G.box('shroud', (0, -0.112, 1.8), (0.05, 0.044, 0.036), HELM, STEEL, 'Head', 0.005, 1)
    if nvg:
        G.box('nvg', (0, -0.15, 1.85), (0.065, 0.045, 0.04), METAL, STEEL, 'Head', 0.008, 1)


def ear_pro(mic=True):
    for s, x in (('L', 1), ('R', -1)):
        G.box(f'earcup_{s}', (0.1 * x, 0.0, 1.69), (0.04, 0.07, 0.08), GEAR, BLK2, 'Head', 0.012, 1)
    if mic:
        # Vòng qua bên ngoài má trước khi đưa đầu mic vào ngang miệng.
        points = (
            Vector((-0.105, -0.026, 1.671)),
            Vector((-0.113, -0.101, 1.657)),
            Vector((-0.086, -0.133, 1.650)),
            Vector((-0.048, -0.136, 1.648)),
        )
        for i, (start, end) in enumerate(zip(points, points[1:])):
            axis = end - start
            rotation = axis.to_track_quat('Z', 'X').to_euler()
            G.box(f'mic_boom_{i}', (start + end) / 2, (0.009, 0.009, axis.length + 0.005),
                  GEAR, BLACK, 'Head', 0.002, 1, rot=tuple(math.degrees(angle) for angle in rotation))
        G.box('mic', points[-1], (0.024, 0.016, 0.014), GEAR, BLK2, 'Head', 0.004, 1)


def blue_goggles():
    G.box('goggle_frame', (0, -0.111, 1.725), (0.19, 0.039, 0.05), GEAR, BLACK, 'Head', 0.006, 1)
    decal('goggle_lens', (0, -0.131, 1.725), 0.17, 0.04, (0, -1, 0), (384, 320, 512, 416), 'Head')


def goggles_up():
    """Kính xanh tráng gương đẩy lên trán mũ."""
    G.box('goggle_frame', (0, -0.134, 1.79), (0.19, 0.026, 0.05), GEAR, BLACK, 'Head', 0.006, 1, rot=(-20, 0, 0))
    decal('goggle_lens', (0, -0.147, 1.7947), 0.17, 0.038, (0, -0.94, 0.34), (384, 320, 512, 416), 'Head')


# Theo ảnh anh2d: 1 khu_vuc (kính trong), 2 co_dong (mặt lộ), 3 hinh_su (kính râm, ria), 4 tuan_tra (khẩu trang), 5 tripo (khăn trùm + kính xanh)
fast_helmet(); ear_pro(True)
if variant == 5:
    blue_goggles()
else:
    goggles_up()
if variant == 1:
    G.box('glasses_frame', (0, -0.111, 1.708), (0.16, 0.014, 0.03), GEAR, BLACK, 'Head', 0.003, 1)
    G.box('glasses_lens', (0, -0.119, 1.708), (0.15, 0.003, 0.024), GLASS, (0.7, 0.75, 0.8), 'Head', 0.001, 1)
elif variant == 3:
    G.box('shades', (0, -0.112, 1.708), (0.16, 0.014, 0.032), GLASS, (0.02, 0.02, 0.03), 'Head', 0.003, 1)


def join(parts, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = parts[0]; o.name = name; o.data.name = name; o.parent = G.ARM
    m = o.modifiers.new('Armature', 'ARMATURE'); m.object = G.ARM
    return o

suit = join(UVP, 'Suit')
gear = join(G.PARTS, 'Gear')
bpy.data.objects.remove(G.BODY)
print('TRIS', sum(len(p.vertices) - 2 for o in (suit, gear) for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_skins=True, export_animations=False,
                          export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_normals=True,
                          export_texcoords=True, export_yup=True, export_def_bones=False, export_image_format='AUTO')

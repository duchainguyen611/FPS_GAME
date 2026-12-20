# Hàm dùng chung dựng trang bị nhân vật trong Blender (chạy bằng blender --background).
# Toạ độ Blender sau khi nhập glTF: X = trái nhân vật (+), Y = sau lưng (+), mặt trước là −Y, Z = lên.
# Mỗi món gắn CỨNG vào đúng 1 xương (trọng số 1,0) để không co giãn khi hoạt ảnh.
import bpy, bmesh, math
from mathutils import Vector, Matrix

ARM = None
BODY = None
PARTS = []


def setup(src):
    """Nhập GLB gốc, bỏ mesh thừa ngoài khung xương, trả về (armature, body)."""
    global ARM, BODY
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.parent is None:
            bpy.data.objects.remove(o)
    ARM = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
    BODY = [o for o in bpy.data.objects if o.type == 'MESH' and o.parent == ARM][0]
    return ARM, BODY


def drop_faces(material, bone):
    """Xoá mặt của thân gốc có vật liệu `material` mà đỉnh gắn chủ yếu vào xương `bone` (vd mũ cũ trên Head)."""
    o = BODY
    mi = [m.name for m in o.data.materials].index(material)
    gi = o.vertex_groups[bone].index
    def main(v):
        return max(v.groups, key=lambda g: g.weight).group == gi if v.groups else False
    bm = bmesh.new(); bm.from_mesh(o.data)
    dv = bm.verts.layers.deform.active
    bad = [f for f in bm.faces if f.material_index == mi and all(max(vv[dv].items(), key=lambda kv: kv[1])[0] == gi for vv in f.verts)]
    print('DROP', material, bone, len(bad))
    bmesh.ops.delete(bm, geom=bad, context='FACES')
    bm.to_mesh(o.data); bm.free()


def round_body(width=0.012, segments=1, angle=40):
    """Bo cạnh thân người (gộp đỉnh trùng trước, Bevel giữ nhóm đỉnh và màu đỉnh)."""
    o = BODY
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bm.to_mesh(o.data); bm.free()
    bpy.context.view_layer.objects.active = o
    b = o.modifiers.new('Bevel', 'BEVEL')
    b.width = width; b.segments = segments; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(angle)
    b.harden_normals = True
    while o.modifiers[0].name != 'Bevel':
        bpy.ops.object.modifier_move_up(modifier='Bevel')
    bpy.ops.object.modifier_apply(modifier='Bevel')


def tex_material(name, path, rough=0.85, closest=True):
    """Vật liệu có ảnh màu (Base Color = ảnh), dùng cho rằn ri / miếng dán. closest: lọc điểm ảnh (rằn ri số)."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    img = bpy.data.images.load(path)
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = img
    tn.interpolation = 'Closest' if closest else 'Linear'
    nt.links.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = 0.0
    return m


def plain_material(name, rough, metal):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m


def triplanar_uv(o, scale=4.0, origin=(0, 0, 0)):
    """UV theo mặt chiếu gần nhất pháp tuyến (toạ độ thế giới × scale): rằn ri liền giữa các khối."""
    me = o.data
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n = p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            a, b = [(1, 2), (0, 2), (0, 1)][ax]
            uv.data[li].uv = ((co[a] - origin[a]) * scale, (co[b] - origin[b]) * scale)


def _finish(name, bm, mat, color, bone, bevel, segs):
    if bevel > 0:
        edges = [e for e in bm.edges]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=segs, affect='EDGES', profile=0.5, clamp_overlap=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    m = bpy.data.materials.get(mat) if isinstance(mat, str) else mat
    me.materials.append(m)
    ca = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER') if False else me.color_attributes.new(BODY.data.color_attributes[0].name, BODY.data.color_attributes[0].data_type, 'CORNER')
    for d in ca.data:
        d.color = (*color, 1.0)
    vg = o.vertex_groups.new(name=bone)
    vg.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
    for p in me.polygons:
        p.use_smooth = bevel > 0
    PARTS.append(o)
    return o


def box(name, center, size, mat, color, bone, bevel=0.008, segs=1, rot=(0, 0, 0)):
    """Khối hộp bo cạnh. center/size theo mét (toạ độ Blender), rot: độ (X, Y, Z)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    r = Matrix.Rotation(math.radians(rot[2]), 4, 'Z') @ Matrix.Rotation(math.radians(rot[1]), 4, 'Y') @ Matrix.Rotation(math.radians(rot[0]), 4, 'X')
    bmesh.ops.transform(bm, matrix=r, verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(center), verts=bm.verts)
    return _finish(name, bm, mat, color, bone, min(bevel, min(size) * 0.45), segs)


def cyl(name, center, radius, depth, mat, color, bone, axis='Z', verts=10, bevel=0.0):
    """Trụ tròn (ăng-ten, ống)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=radius, radius2=radius, depth=depth)
    if axis == 'X':
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'Y'), verts=bm.verts)
    elif axis == 'Y':
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(center), verts=bm.verts)
    o = _finish(name, bm, mat, color, bone, 0, 1)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def shell(name, center, radii, mat, color, bone, cut_z=None, rings=6, segments=14):
    """Nửa khối elip (vỏ mũ): bỏ phần dưới mặt phẳng z = cut_z (toạ độ tuyệt đối)."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings * 2, radius=1.0)
    bmesh.ops.scale(bm, vec=Vector(radii), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(center), verts=bm.verts)
    if cut_z is not None:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cut_z), plane_no=(0, 0, 1), clear_inner=True)
        edges = [e for e in bm.edges if e.is_boundary]
        bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    o = _finish(name, bm, mat, color, bone, 0, 1)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def join_and_export(dst):
    """Gộp mọi món trang bị thành một mesh "Gear" (không UV → file nhỏ), gắn vào cùng khung xương, xuất GLB."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS:
        o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]
    bpy.ops.object.join()
    g = PARTS[0]
    g.name = 'Gear'
    g.parent = ARM
    mod = g.modifiers.new('Armature', 'ARMATURE'); mod.object = ARM
    tris = sum(len(p.vertices) - 2 for o in (BODY, g) for p in o.data.polygons)
    print('TRIS', tris)
    bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_skins=True, export_animations=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_normals=True,
                              export_texcoords=True, export_yup=True, export_def_bones=False)

# Dựng súng MỚI (không có file gốc): hình khối ở cf_guns.py và forge_guns.py, mỗi khẩu xuất hai bản
#   public/assets/weapons/<id>.glb      người thứ ba (ít mặt)
#   public/assets/fp/guns/<id>.glb      góc nhìn thứ nhất (nhiều chi tiết, CHỈ có súng, không có tay)
# Tay + hoạt ảnh góc nhìn thứ nhất mượn của một khẩu có sẵn lúc nạp (src/game/gunRigs.ts), nên node Magazine / Bolt phải
# đặt đúng chỗ node của khẩu cho mượn (MAG_AT / BOLT_AT): clip gốc ghi vị trí tuyệt đối của hai node đó.
# blender --background --python tools/weapon-rebuild/new_gun.py -- <thư mục public/assets> <id|all> [id...]
import bpy, sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index('--') + 1:]
ROOT, WANT = argv[0], argv[1:]
_src = open(os.path.join(HERE, 'rebuild.py'), encoding='utf-8').read()
HELPERS = _src[_src.index('# ---------- hình học'):_src.index('def finish(')]     # prism, box, cyl, tube, scope… dùng chung
SHAPES = open(os.path.join(HERE, 'cf_guns.py'), encoding='utf-8').read() + '\n' + open(os.path.join(HERE, 'forge_guns.py'), encoding='utf-8').read()      # 17 khẩu giải trí + 5 khẩu lò rèn Vượt ải
PBR = {'metal': (0.65, 0.42), 'wood': (0.0, 0.72), 'poly': (0.0, 0.68), 'glass': (0.3, 0.08),
       'gold': (0.75, 0.34), 'gem': (0.0, 0.22)}      # thếp vàng, phần sáng: chỉ súng lò rèn dùng
# Độ sáng nền (sRGB) theo vật liệu; tint() nhân thêm. gunPaint.ts giữ chênh lệch sáng tối này khi tô màu con vật.
BASE = {'metal': 0.42, 'poly': 0.42, 'wood': 0.45, 'glass': 0.40, 'gold': 0.55, 'gem': 0.60}

def material(name):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(b.outputs[0], out.inputs[0])
    b.inputs['Metallic'].default_value, b.inputs['Roughness'].default_value = PBR[name]
    va = nt.nodes.new('ShaderNodeVertexColor'); va.layer_name = 'Color'; nt.links.new(va.outputs['Color'], b.inputs['Base Color'])
    return m

def lin(s): return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4

def bake(ns, name):
    """Gộp PARTS của một node thành một mesh có màu đỉnh."""
    HI, objs, tints = ns['HI'], [], []
    for i, (bm, mname, bw) in enumerate(ns['PARTS']):
        tints.append(ns['TINT'].get(id(bm), 1.0))
        me = bpy.data.meshes.new(f'p{i}'); bm.to_mesh(me); bm.free()
        for p in me.polygons: p.use_smooth = True
        o = bpy.data.objects.new(f'p{i}', me); bpy.context.scene.collection.objects.link(o)
        mname, _, edge = mname.partition('|')          # 'metal|gold': thân metal, mặt vát ở mép dùng gold (nét kim loại sáng chạy theo cạnh)
        me.materials.append(material(mname))
        if edge and HI: me.materials.append(material(edge))
        if not HI: me.set_sharp_from_angle(angle=math.radians(40))
        bw, bs = bw if isinstance(bw, tuple) else (bw, ns['BSEG'])
        if bw > 0 and HI:
            bv = o.modifiers.new('b', 'BEVEL'); bv.width = bw; bv.segments = bs; bv.limit_method = 'ANGLE'
            bv.angle_limit = math.radians(40); bv.harden_normals = True; bv.use_clamp_overlap = True
            if edge: bv.material = 1
        if HI:
            wn = o.modifiers.new('w', 'WEIGHTED_NORMAL'); wn.keep_sharp = True
        objs.append(o)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    tmap = []
    for o, tk in zip(objs, tints):
        ev = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        o.modifiers.clear(); o.data = ev; tmap += [tk] * len(ev.polygons)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    J = bpy.context.view_layer.objects.active; me = J.data; J.name = name
    col = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); me.color_attributes.active_color = col
    for p in me.polygons:
        l = BASE[me.materials[p.material_index].name] * tmap[p.index] + 0.05 * p.normal.z     # mặt trên sáng hơn, mặt dưới tối hơn một chút
        v = lin(min(0.95, max(0.03, l)))
        for li in p.loop_indices: col.data[li].color = (v, v, v, 1)
    ns['PARTS'].clear(); ns['TINT'].clear()
    return J

def build(gid, mode):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    HI = mode == 'fp'
    import bmesh
    from mathutils import Vector
    ns = dict(bpy=bpy, bmesh=bmesh, math=math, Vector=Vector, HI=HI, SEG=24 if HI else 10, BSEG=2 if HI else 1, RSEG=4 if HI else 1)
    exec(HELPERS, ns); exec(SHAPES, ns)
    g = ns['GUNS'][gid]
    root = bpy.data.objects.new('Weapon_' + gid, None); bpy.context.scene.collection.objects.link(root)
    for k, v in dict(id=gid, name=g['name'], **{'class': g['cls']}, team='both', tp_hold=g['hold'], action=g['action'], reload=g['reload']).items(): root[k] = v
    if g['hold'] == 'Dual': root['dual'] = True
    def node(name, at, obj=None):
        o = obj or bpy.data.objects.new(name, None)
        if not obj: bpy.context.scene.collection.objects.link(o)
        o.name = name; o.parent = root; o.location = (at[0], -at[2], at[1]); return o
    tris = {}
    for name, at, fn, suffix in [('Body', (0, 0, 0), g['body'], 'body'), ('Magazine', g['mag_at'], g['mag'], 'mag')] + g.get('parts', []):
        fn(); o = bake(ns, name); o.data.name = f'{gid}_{suffix}'; node(name, at, o)
        tris[name] = sum(len(p.vertices) - 2 for p in o.data.polygons)
    node('MagWell', g['mag_at']); node('Muzzle', g['muzzle']); node('LeftHandGrip', g['left']); node('Sight', g['sight']); node('Eject', g['eject'])
    if g['hold'] == 'Dual' and mode == 'tp': node('LeftGun', (0.12, 0, 0))
    out = os.path.join(ROOT, 'fp', 'guns', gid + '.glb') if HI else os.path.join(ROOT, 'weapons', gid + '.glb')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_extras=True, export_texcoords=False, export_normals=True,
        export_tangents=False, export_vertex_color='ACTIVE', export_materials='EXPORT', export_animations=False, export_cameras=False, export_lights=False)
    print('GUN', gid, mode, tris, os.path.getsize(out) // 1024, 'KB')

_ids = []
_probe = dict(math=math, HI=False, SEG=8, RSEG=1, BSEG=1, prism=None); exec(SHAPES, _probe); _ids = list(_probe['GUNS'])
for gid in (_ids if WANT == ['all'] else WANT):
    for mode in ('tp', 'fp'): build(gid, mode)

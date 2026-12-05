"""Read a .glb back (validation) and rasterize it to PNG with numpy (no GPU)."""
import json, struct, sys
import numpy as np
from glb import mat4, quat_norm, slerp, mat3_quat

CT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8, 5122: np.int16, 5120: np.int8}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def load(path):
    d = open(path, 'rb').read()
    magic, ver, total = struct.unpack('<III', d[:12])
    assert magic == 0x46546C67 and ver == 2 and total == len(d), 'bad header'
    jl, jt = struct.unpack('<II', d[12:20]); assert jt == 0x4E4F534A
    j = json.loads(d[20:20+jl])
    o = 20 + jl
    bl, bt = struct.unpack('<II', d[o:o+8]); assert bt == 0x004E4942
    b = d[o+8:o+8+bl]
    assert j['buffers'][0]['byteLength'] <= len(b)
    return j, b

def acc(j, b, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
    n = NC[a['type']]; dt = CT[a['componentType']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    sz = np.dtype(dt).itemsize
    stride = v.get('byteStride', n*sz)
    assert off % sz == 0 and stride % 4 == 0 or stride == n*sz, 'misaligned accessor'
    raw = np.frombuffer(b, dt, (a['count'] - 1)*stride//sz + n, off)
    arr = np.lib.stride_tricks.as_strided(raw, (a['count'], n), (stride, sz)).copy()
    if a.get('normalized'): arr = np.maximum(arr.astype(np.float32) / np.iinfo(dt).max, -1.0)
    return arr

def validate(j, b):
    """basic structural checks"""
    nn = len(j['nodes'])
    for n in j['nodes']:
        for c in n.get('children', []): assert 0 <= c < nn
        if 'mesh' in n: assert n['mesh'] < len(j['meshes'])
    parents = {}
    for i, n in enumerate(j['nodes']):
        for c in n.get('children', []):
            assert c not in parents, 'node with two parents'; parents[c] = i
    for m in j.get('meshes', []):
        for p in m['primitives']:
            cnt = None
            for k, a in p['attributes'].items():
                c = j['accessors'][a]['count']
                cnt = c if cnt is None else cnt; assert c == cnt, 'attr count mismatch'
            idx = acc(j, b, p['indices'])
            assert idx.max() < cnt
            pos = acc(j, b, p['attributes']['POSITION'])
            assert np.isfinite(pos).all()
            nrm = acc(j, b, p['attributes']['NORMAL'])
            assert np.allclose(np.linalg.norm(nrm, axis=1), 1, atol=2e-2), 'normals not unit'
    for s in j.get('skins', []):
        assert acc(j, b, s['inverseBindMatrices']).shape[0] == len(s['joints'])
    for a in j.get('animations', []):
        for s in a['samplers']:
            t = acc(j, b, s['input']).ravel(); assert np.all(np.diff(t) > 0), 'times not increasing'
    return True

def local(n, anim=None):
    t = n.get('translation', [0,0,0]); r = n.get('rotation', [0,0,0,1]); s = n.get('scale', [1,1,1])
    if anim:
        t = anim.get('translation', t); r = anim.get('rotation', r); s = anim.get('scale', s)
    return mat4(t, r, s)

def sample(j, b, anim_name, time):
    out = {}
    if not anim_name: return out
    A = [a for a in j.get('animations', []) if a['name'] == anim_name][0]
    for ch in A['channels']:
        s = A['samplers'][ch['sampler']]
        t = acc(j, b, s['input']).ravel(); v = acc(j, b, s['output'])
        tt = min(max(time, t[0]), t[-1])
        k = np.searchsorted(t, tt) ; k = max(1, min(k, len(t)-1))
        f = (tt - t[k-1]) / max(t[k]-t[k-1], 1e-9)
        if ch['target']['path'] == 'rotation': val = slerp(v[k-1], v[k], f)
        else: val = v[k-1] + (v[k]-v[k-1])*f
        out.setdefault(ch['target']['node'], {})[ch['target']['path']] = val
    return out

def world_mats(j, anim):
    W = {}
    def walk(i, P):
        W[i] = P @ local(j['nodes'][i], anim.get(i))
        for c in j['nodes'][i].get('children', []): walk(c, W[i])
    for r in j['scenes'][0]['nodes']: walk(r, np.eye(4))
    return W

_TEX = {}
def tex_image(j, b, ti):
    key = (id(b), ti)
    if key not in _TEX:
        import io
        from PIL import Image
        img = j['images'][j['textures'][ti]['source']]; v = j['bufferViews'][img['bufferView']]
        data = b[v.get('byteOffset', 0): v.get('byteOffset', 0) + v['byteLength']]
        _TEX[key] = np.asarray(Image.open(io.BytesIO(data)).convert('RGBA'), np.float32)/255.0
    return _TEX[key]

LAST_UV = []
def sample_lib(jl, bl, anim_name, time, j):
    """sample a clip from another file and map it onto file j by node name"""
    s = sample(jl, bl, anim_name, time)
    by = {jl['nodes'][k]['name']: v for k, v in s.items()}
    return {i: by[n['name']] for i, n in enumerate(j['nodes']) if n.get('name') in by}

def triangles(j, b, anim_name=None, time=0.0, hide=lambda name: False, extra=None, anim=None):
    if anim is None: anim = sample(j, b, anim_name, time)
    W = world_mats(j, anim)
    tris, cols = [], []
    LAST_UV.clear()
    for i, n in enumerate(j['nodes']):
        if 'mesh' not in n or i not in W or hide(n.get('name', '')): continue
        m = j['meshes'][n['mesh']]
        for p in m['primitives']:
            pos = acc(j, b, p['attributes']['POSITION']).astype(float)
            col = acc(j, b, p['attributes']['COLOR_0'])[:, :3] if 'COLOR_0' in p['attributes'] else np.ones((len(pos), 3))
            mc = np.array(j['materials'][p['material']]['pbrMetallicRoughness']['baseColorFactor'][:3])
            col = col * mc
            em = j['materials'][p['material']].get('emissiveFactor')
            if 'skin' in n:
                sk = j['skins'][n['skin']]
                ibm = acc(j, b, sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
                J = np.array([W[jn] @ ibm[k] for k, jn in enumerate(sk['joints'])])
                ji = acc(j, b, p['attributes']['JOINTS_0'])[:, 0].astype(int)
                ph = np.c_[pos, np.ones(len(pos))]
                pos = np.einsum('nij,nj->ni', J[ji], ph)[:, :3]
            else:
                pos = (np.c_[pos, np.ones(len(pos))] @ W[i].T)[:, :3]
            idx = acc(j, b, p['indices']).ravel().astype(int).reshape(-1, 3)
            tris.append(pos[idx]); c = col[idx].mean(1)
            mt = j['materials'][p['material']]
            ti = mt['pbrMetallicRoughness'].get('baseColorTexture', {}).get('index')
            if ti is not None and 'TEXCOORD_0' in p['attributes']:
                LAST_UV.append((acc(j, b, p['attributes']['TEXCOORD_0'])[idx], tex_image(j, b, ti), mt.get('alphaMode')))
            else:
                LAST_UV.append((None, None, None))
            if em is not None: c = np.c_[c, np.ones(len(c))]   # mark emissive
            else: c = np.c_[c, np.zeros(len(c))]
            cols.append(c)
    T = np.concatenate(tris); Cc = np.concatenate(cols)
    # per-triangle texture info for the renderer
    uvs = np.zeros((len(T), 3, 2), np.float32); tid = np.full(len(T), -1)
    texs = []; k = 0
    for (uv, img, am), t in zip(LAST_UV, tris):
        if uv is not None:
            texs.append((img, am)); uvs[k:k+len(t)] = uv; tid[k:k+len(t)] = len(texs) - 1
        k += len(t)
    TEXINFO.clear(); TEXINFO.update(uvs=uvs, tid=tid, texs=texs, n=len(T))
    return T, Cc

TEXINFO = {}

def look_at(eye, target, up=(0,1,0)):
    eye = np.asarray(eye, float); f = np.asarray(target, float) - eye; f /= np.linalg.norm(f)
    r = np.cross(f, up); r /= np.linalg.norm(r); u = np.cross(r, f)
    V = np.eye(4); V[0,:3] = r; V[1,:3] = u; V[2,:3] = -f
    V[:3, 3] = -V[:3,:3] @ eye
    return V

def render(tris, cols, eye, target, size=(640, 480), fov=40, out='out.png', bg=(0.78, 0.84, 0.9),
           light=(-0.4, 0.8, 0.45), ortho=None):
    from PIL import Image
    Wd, Ht = size
    V = look_at(eye, target)
    P = np.c_[tris.reshape(-1, 3), np.ones(len(tris)*3)] @ V.T
    P = P[:, :3].reshape(-1, 3, 3)
    e1 = tris[:, 1] - tris[:, 0]; e2 = tris[:, 2] - tris[:, 0]
    nrm = np.cross(e1, e2); nl = np.linalg.norm(nrm, axis=1, keepdims=True); nrm = nrm / np.maximum(nl, 1e-12)
    L = np.asarray(light, float); L /= np.linalg.norm(L)
    lam = np.clip(np.abs(nrm @ L) * 0.0 + np.clip(nrm @ L, 0, 1), 0, 1)
    sh = 0.42 + 0.58 * lam
    base = cols[:, :3] * np.where(cols[:, 3:4] > 0, 1.0, sh[:, None])
    img = np.ones((Ht, Wd, 3)) * np.array(bg)
    zb = np.full((Ht, Wd), np.inf)
    f = 1.0 / np.tan(np.radians(fov) / 2)
    z = -P[:, :, 2]
    keep = (z > 0.05).all(1)
    if ortho:
        sx = P[:, :, 0] / ortho * (Ht/2) + Wd/2; sy = -P[:, :, 1] / ortho * (Ht/2) + Ht/2
        keep = np.ones(len(P), bool)
    else:
        sx = P[:, :, 0] / np.maximum(z, 1e-6) * f * (Ht/2) + Wd/2
        sy = -P[:, :, 1] / np.maximum(z, 1e-6) * f * (Ht/2) + Ht/2
    TI = TEXINFO if TEXINFO.get('n') == len(tris) else None
    for t in np.nonzero(keep)[0]:
        x = sx[t]; y = sy[t]; zz = z[t]
        x0 = max(int(np.floor(x.min())), 0); x1 = min(int(np.ceil(x.max())), Wd-1)
        y0 = max(int(np.floor(y.min())), 0); y1 = min(int(np.ceil(y.max())), Ht-1)
        if x0 > x1 or y0 > y1: continue
        X, Y = np.meshgrid(np.arange(x0, x1+1) + 0.5, np.arange(y0, y1+1) + 0.5)
        d = (y[1]-y[2])*(x[0]-x[2]) + (x[2]-x[1])*(y[0]-y[2])
        if abs(d) < 1e-9: continue
        a = ((y[1]-y[2])*(X-x[2]) + (x[2]-x[1])*(Y-y[2])) / d
        bb = ((y[2]-y[0])*(X-x[2]) + (x[0]-x[2])*(Y-y[2])) / d
        c = 1 - a - bb
        m = (a >= -1e-4) & (bb >= -1e-4) & (c >= -1e-4)
        if not m.any(): continue
        if ortho: depth = a*zz[0] + bb*zz[1] + c*zz[2]
        else: depth = 1.0 / (a/zz[0] + bb/zz[1] + c/zz[2])
        sub = zb[y0:y1+1, x0:x1+1]
        w = m & (depth < sub)
        if TI is not None and TI['tid'][t] >= 0:
            timg, am = TI['texs'][TI['tid'][t]]; uv = TI['uvs'][t]
            if ortho: wa, wb, wc = a, bb, c
            else: wa, wb, wc = a/zz[0]*depth, bb/zz[1]*depth, c/zz[2]*depth
            u = wa*uv[0, 0] + wb*uv[1, 0] + wc*uv[2, 0]; v = wa*uv[0, 1] + wb*uv[1, 1] + wc*uv[2, 1]
            th, tw = timg.shape[:2]
            px = timg[np.clip((v*th).astype(int), 0, th-1), np.clip((u*tw).astype(int), 0, tw-1)]
            if am == 'MASK': w = w & (px[..., 3] > 0.5)
            shade_k = (base[t] / np.maximum(cols[t, :3], 1e-3)).mean() if cols[t, 3] == 0 else 1.0
            col_px = px[..., :3] * cols[t, :3] * shade_k
            sub[w] = depth[w]
            img[y0:y1+1, x0:x1+1][w] = col_px[w]
            continue
        sub[w] = depth[w]
        img[y0:y1+1, x0:x1+1][w] = base[t]
    # fog for depth
    Image.fromarray((np.clip(img, 0, 1) ** (1/1.15) * 255).astype(np.uint8)).save(out)
    return out

if __name__ == '__main__':
    j, b = load(sys.argv[1]); validate(j, b); print('ok', sys.argv[1])

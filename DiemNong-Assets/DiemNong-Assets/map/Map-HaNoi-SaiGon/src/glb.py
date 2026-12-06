"""Minimal glTF 2.0 binary (.glb) writer + geometry builder + math helpers.
No external deps besides numpy."""
import json, struct, math
import numpy as np

# ---------------------------------------------------------------- math
def quat_mul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw*bx + ax*bw + ay*bz - az*by,
                     aw*by - ax*bz + ay*bw + az*bx,
                     aw*bz + ax*by - ay*bx + az*bw,
                     aw*bw - ax*bx - ay*by - az*bz])

def quat_axis(axis, deg):
    axis = np.asarray(axis, float); axis = axis / np.linalg.norm(axis)
    h = math.radians(deg) / 2
    return np.array([*(axis * math.sin(h)), math.cos(h)])

def quat_euler(x=0, y=0, z=0):
    """intrinsic Y then X then Z (yaw, pitch, roll)  -> q = qy*qx*qz"""
    return quat_mul(quat_mul(quat_axis([0,1,0], y), quat_axis([1,0,0], x)), quat_axis([0,0,1], z))

def quat_inv(q):
    return np.array([-q[0], -q[1], -q[2], q[3]])

def quat_rot(q, v):
    qv = np.array([*v, 0.0])
    return quat_mul(quat_mul(q, qv), quat_inv(q))[:3]

def quat_norm(q):
    q = np.asarray(q, float); return q / np.linalg.norm(q)

def quat_from_to(a, b):
    a = np.asarray(a, float); b = np.asarray(b, float)
    a = a/np.linalg.norm(a); b = b/np.linalg.norm(b)
    d = np.dot(a, b)
    if d > 0.999999: return np.array([0,0,0,1.0])
    if d < -0.999999:
        ax = np.cross([1,0,0], a)
        if np.linalg.norm(ax) < 1e-6: ax = np.cross([0,1,0], a)
        return quat_axis(ax, 180)
    c = np.cross(a, b)
    q = np.array([*c, 1 + d]); return q/np.linalg.norm(q)

def quat_from_basis(x, y, z):
    m = np.stack([x, y, z], axis=1)  # columns
    return quat_from_mat3(m)

def quat_from_mat3(m):
    t = m[0,0] + m[1,1] + m[2,2]
    if t > 0:
        s = math.sqrt(t + 1.0) * 2
        q = [(m[2,1]-m[1,2])/s, (m[0,2]-m[2,0])/s, (m[1,0]-m[0,1])/s, 0.25*s]
    elif m[0,0] > m[1,1] and m[0,0] > m[2,2]:
        s = math.sqrt(1.0 + m[0,0] - m[1,1] - m[2,2]) * 2
        q = [0.25*s, (m[0,1]+m[1,0])/s, (m[0,2]+m[2,0])/s, (m[2,1]-m[1,2])/s]
    elif m[1,1] > m[2,2]:
        s = math.sqrt(1.0 + m[1,1] - m[0,0] - m[2,2]) * 2
        q = [(m[0,1]+m[1,0])/s, 0.25*s, (m[1,2]+m[2,1])/s, (m[0,2]-m[2,0])/s]
    else:
        s = math.sqrt(1.0 + m[2,2] - m[0,0] - m[1,1]) * 2
        q = [(m[0,2]+m[2,0])/s, (m[1,2]+m[2,1])/s, 0.25*s, (m[1,0]-m[0,1])/s]
    return quat_norm(q)

def mat3_quat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                     [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                     [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])

def mat4(t=(0,0,0), q=(0,0,0,1), s=(1,1,1)):
    m = np.eye(4)
    m[:3,:3] = mat3_quat(q) * np.asarray(s, float)[None, :]
    m[:3, 3] = t
    return m

def slerp(a, b, t):
    a = np.asarray(a); b = np.asarray(b)
    d = np.dot(a, b)
    if d < 0: b = -b; d = -d
    if d > 0.9995:
        r = a + t*(b-a); return r/np.linalg.norm(r)
    th = math.acos(d); s = math.sin(th)
    return (math.sin((1-t)*th)*a + math.sin(t*th)*b)/s

# ---------------------------------------------------------------- colors
def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i+2], 16)/255.0 for i in (0, 2, 4))

def shade(c, k):
    return tuple(max(0.0, min(1.0, v*k)) for v in c)

# ---------------------------------------------------------------- builder
class Builder:
    """Accumulates flat-shaded polygons grouped by material.
    colors are per-vertex (vertex colors); joints optional (rigid skinning)."""
    def __init__(self):
        self.groups = {}

    def _g(self, mat):
        if mat not in self.groups:
            self.groups[mat] = dict(pos=[], nrm=[], col=[], jnt=[], idx=[], n=0, uv=[], has_uv=False)
        return self.groups[mat]

    def face(self, verts, color, mat='base', joint=0, hint=None, uv=None):
        v = np.asarray(verts, float)
        n = np.zeros(3)
        for i in range(len(v)):
            a, b = v[i], v[(i+1) % len(v)]
            n += [(a[1]-b[1])*(a[2]+b[2]), (a[2]-b[2])*(a[0]+b[0]), (a[0]-b[0])*(a[1]+b[1])]
        ln = np.linalg.norm(n)
        if ln < 1e-12: return
        n /= ln
        if hint is not None and np.dot(n, v.mean(0) - hint) < 0:
            v = v[::-1]; n = -n
            if uv is not None: uv = uv[::-1]
        g = self._g(mat); base = g['n']
        if uv is not None: g['has_uv'] = True
        for k, p in enumerate(v):
            g['pos'].append(p); g['nrm'].append(n); g['col'].append(color); g['jnt'].append(joint)
            g['uv'].append(tuple(uv[k]) if uv is not None else (0.0, 0.0))
        for i in range(1, len(v)-1):
            g['idx'] += [base, base+i, base+i+1]
        g['n'] += len(v)

    def tquad(self, corners, rect, mat, color=(1, 1, 1), joint=0, M=None):
        """textured quad. corners: bottom-left, bottom-right, top-right, top-left (counter-clockwise seen from the front).
        rect = (u0, v0, u1, v1) in glTF uv space (v down)."""
        P = self._xf(M, corners)
        u0, v0, u1, v1 = rect
        self.face(P, color, mat, joint, uv=[(u0, v1), (u1, v1), (u1, v0), (u0, v0)])

    def tbox(self, c, s, rect, mat, M=None, color=(1, 1, 1), joint=0, skip=(), tile=None):
        """box whose every face shows the texture rect (tile=(sx,sy) repeats per meter are ignored; rect only)"""
        cx, cy, cz = c; hx, hy, hz = s[0]/2, s[1]/2, s[2]/2
        P = np.array([[cx+dx*hx, cy+dy*hy, cz+dz*hz] for dx in (-1,1) for dy in (-1,1) for dz in (-1,1)])
        P = self._xf(M, P)
        faces = {'-x':[0,1,3,2], '+x':[4,6,7,5], '-y':[0,4,5,1], '+y':[2,3,7,6], '-z':[0,2,6,4], '+z':[1,5,7,3]}
        u0, v0, u1, v1 = rect
        ctr = P.mean(0)
        for k, f in faces.items():
            if k in skip: continue
            self.face(P[f], color, mat, joint, hint=ctr, uv=[(u0, v1), (u1, v1), (u1, v0), (u0, v0)])

    def tplane(self, center, w, h, rect, mat, M=None, color=(1, 1, 1), joint=0, z=0.0):
        """textured rectangle in local XY plane facing +Z at depth z"""
        cx, cy = center[0], center[1]
        self.tquad([(cx - w/2, cy - h/2, z), (cx + w/2, cy - h/2, z), (cx + w/2, cy + h/2, z), (cx - w/2, cy + h/2, z)],
                   rect, mat, color, joint, M)

    @staticmethod
    def _xf(M, pts):
        pts = np.asarray(pts, float)
        if M is None: return pts
        return (np.c_[pts, np.ones(len(pts))] @ M.T)[:, :3]

    def box(self, c, s, color, M=None, mat='base', joint=0, skip=()):
        cx, cy, cz = c; hx, hy, hz = s[0]/2, s[1]/2, s[2]/2
        P = np.array([[cx+dx*hx, cy+dy*hy, cz+dz*hz] for dx in (-1,1) for dy in (-1,1) for dz in (-1,1)])
        P = self._xf(M, P)
        ctr = P.mean(0)
        faces = {'-x':[0,1,3,2], '+x':[4,6,7,5], '-y':[0,4,5,1], '+y':[2,3,7,6], '-z':[0,2,6,4], '+z':[1,5,7,3]}
        for k, f in faces.items():
            if k in skip: continue
            self.face(P[f], color, mat, joint, hint=ctr)

    def cyl(self, p0, p1, r0, color, r1=None, seg=8, M=None, mat='base', joint=0, caps=True, phase=0.0):
        r1 = r0 if r1 is None else r1
        p0 = np.asarray(p0, float); p1 = np.asarray(p1, float)
        ax = p1 - p0; L = np.linalg.norm(ax); ax /= L
        u = np.cross(ax, [0,1,0] if abs(ax[1]) < 0.9 else [1,0,0]); u /= np.linalg.norm(u)
        w = np.cross(ax, u)
        ang = [phase + 2*math.pi*i/seg for i in range(seg)]
        A = np.array([p0 + r0*(math.cos(a)*u + math.sin(a)*w) for a in ang])
        B = np.array([p1 + r1*(math.cos(a)*u + math.sin(a)*w) for a in ang])
        A = self._xf(M, A); B = self._xf(M, B)
        ctr = (A.mean(0) + B.mean(0))/2
        for i in range(seg):
            j = (i+1) % seg
            if r0 < 1e-6:
                self.face([A[i], B[j], B[i]], color, mat, joint, hint=ctr)
            elif r1 < 1e-6:
                self.face([A[i], A[j], B[i]], color, mat, joint, hint=ctr)
            else:
                self.face([A[i], A[j], B[j], B[i]], color, mat, joint, hint=ctr)
        if caps:
            if r0 > 1e-6: self.face(A, color, mat, joint, hint=ctr)
            if r1 > 1e-6: self.face(B, color, mat, joint, hint=ctr)

    def sphere(self, c, r, color, seg=8, rings=5, M=None, mat='base', joint=0, sy=1.0):
        c = np.asarray(c, float)
        pts = []
        for i in range(rings+1):
            th = math.pi*i/rings
            row = []
            for j in range(seg):
                ph = 2*math.pi*j/seg
                row.append(c + r*np.array([math.sin(th)*math.cos(ph), math.cos(th)*sy, math.sin(th)*math.sin(ph)]))
            pts.append(self._xf(M, row))
        ctr = self._xf(M, [c])[0]
        for i in range(rings):
            for j in range(seg):
                k = (j+1) % seg
                if i == 0: self.face([pts[0][j], pts[1][j], pts[1][k]], color, mat, joint, hint=ctr)
                elif i == rings-1: self.face([pts[i][j], pts[i+1][j], pts[i][k]], color, mat, joint, hint=ctr)
                else: self.face([pts[i][j], pts[i+1][j], pts[i+1][k], pts[i][k]], color, mat, joint, hint=ctr)

    def prism(self, prof, x0, x1, color, M=None, mat='base', joint=0):
        """profile = list of (z, y) points (any winding, may be concave), extruded along X from x0 to x1."""
        P = np.asarray(prof, float)
        area = 0.5*np.sum(P[:,0]*np.roll(P[:,1], -1) - np.roll(P[:,0], -1)*P[:,1])
        if area < 0: P = P[::-1]   # make CCW in (z,y)
        n = len(P)
        L = self._xf(M, [[x0, y, z] for z, y in P])   # left cap (x0)
        R = self._xf(M, [[x1, y, z] for z, y in P])
        # CCW in (z,y) plane viewed from +x?  For a point set CCW in (z,y), the normal z x y = -x.
        # so left cap (at x0, facing -x) uses the ordering as is; right cap reversed.
        self._tri_poly(L, color, mat, joint)
        self._tri_poly(R[::-1], color, mat, joint)
        for i in range(n):
            j = (i+1) % n
            self.face([L[i], R[i], R[j], L[j]], color, mat, joint)

    def _tri_poly(self, V, color, mat, joint):
        """ear-clipping for possibly concave planar polygon (ordered so its Newell normal is outward)."""
        V = np.asarray(V, float)
        n = np.zeros(3)
        for i in range(len(V)):
            a, b = V[i], V[(i+1) % len(V)]
            n += [(a[1]-b[1])*(a[2]+b[2]), (a[2]-b[2])*(a[0]+b[0]), (a[0]-b[0])*(a[1]+b[1])]
        n /= np.linalg.norm(n)
        idx = list(range(len(V)))
        tris = []
        guard = 0
        while len(idx) > 3 and guard < 1000:
            guard += 1
            for k in range(len(idx)):
                i0, i1, i2 = idx[k-1], idx[k], idx[(k+1) % len(idx)]
                a, b, c = V[i0], V[i1], V[i2]
                if np.dot(np.cross(b-a, c-b), n) <= 1e-12: continue
                ok = True
                for m in idx:
                    if m in (i0, i1, i2): continue
                    p = V[m]
                    if (np.dot(np.cross(b-a, p-a), n) >= 0 and np.dot(np.cross(c-b, p-b), n) >= 0
                            and np.dot(np.cross(a-c, p-c), n) >= 0):
                        ok = False; break
                if ok:
                    tris.append((i0, i1, i2)); idx.pop(k); break
            else:
                break
        if len(idx) == 3: tris.append(tuple(idx))
        for t in tris:
            self.face([V[t[0]], V[t[1]], V[t[2]]], color, mat, joint)

    def merge(self, other, M=None):
        for mat, g in other.groups.items():
            d = self._g(mat); base = d['n']
            pos = np.asarray(g['pos']); nrm = np.asarray(g['nrm'])
            if M is not None:
                pos = self._xf(M, pos); nrm = nrm @ M[:3,:3].T
                nrm = nrm/np.linalg.norm(nrm, axis=1, keepdims=True)
            d['pos'] += list(pos); d['nrm'] += list(nrm); d['col'] += g['col']; d['jnt'] += g['jnt']
            d['idx'] += [i+base for i in g['idx']]; d['n'] += g['n']
            d['uv'] += g['uv']; d['has_uv'] = d['has_uv'] or g['has_uv']

    def empty(self):
        return all(g['n'] == 0 for g in self.groups.values())


# ---------------------------------------------------------------- GLB writer
FLOAT, USHORT, UINT, UBYTE, SHORT, BYTE = 5126, 5123, 5125, 5121, 5122, 5120

class GLB:
    def __init__(self, generator='pho-cho-glbgen'):
        self.bin = bytearray()
        self.j = dict(asset={'version': '2.0', 'generator': generator}, scene=0, scenes=[{'nodes': []}],
                      nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[])
        self.mat_index = {}
        self.mat_defs = {}

    def define_material(self, name, color=(1,1,1,1), rough=0.85, metal=0.0, emissive=None, double=False, tex=None, alpha=None):
        self.mat_defs[name] = dict(color=color, rough=rough, metal=metal, emissive=emissive, double=double, tex=tex, alpha=alpha)

    def image(self, name, png_bytes):
        """embed a PNG, returns texture index"""
        self.j.setdefault('images', []); self.j.setdefault('textures', []); self.j.setdefault('samplers', [])
        if not self.j['samplers']:
            self.j['samplers'].append({'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071})
        v = self._view(png_bytes)
        self.j['images'].append({'name': name, 'bufferView': v, 'mimeType': 'image/png'})
        self.j['textures'].append({'sampler': 0, 'source': len(self.j['images']) - 1})
        return len(self.j['textures']) - 1

    def material(self, name):
        if name in self.mat_index: return self.mat_index[name]
        d = self.mat_defs.get(name, dict(color=(1,1,1,1), rough=0.85, metal=0.0, emissive=None, double=False))
        c = list(d['color']) + ([1.0] if len(d['color']) == 3 else [])
        m = {'name': name, 'pbrMetallicRoughness': {'baseColorFactor': c, 'metallicFactor': d['metal'],
                                                    'roughnessFactor': d['rough']}}
        if d['emissive'] is not None: m['emissiveFactor'] = list(d['emissive'])
        if d['double']: m['doubleSided'] = True
        if d.get('tex') is not None: m['pbrMetallicRoughness']['baseColorTexture'] = {'index': d['tex']}
        if d.get('alpha'): m['alphaMode'] = d['alpha']
        if d.get('alpha') == 'MASK': m['alphaCutoff'] = 0.5
        self.j['materials'].append(m)
        self.mat_index[name] = len(self.j['materials']) - 1
        return self.mat_index[name]

    def _view(self, data, target=None, stride=None):
        while len(self.bin) % 4: self.bin.append(0)
        off = len(self.bin); self.bin += data
        v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target: v['target'] = target
        if stride: v['byteStride'] = stride
        self.j['bufferViews'].append(v)
        return len(self.j['bufferViews']) - 1

    def accessor(self, arr, typ, ctype, target=None, minmax=False, normalized=False):
        dt = {FLOAT: np.float32, USHORT: np.uint16, UINT: np.uint32, UBYTE: np.uint8}[ctype]
        a = np.ascontiguousarray(np.asarray(arr).astype(dt))
        view = self._view(a.tobytes(), target)
        acc = {'bufferView': view, 'componentType': ctype, 'count': int(a.shape[0]), 'type': typ}
        if normalized: acc['normalized'] = True
        if minmax:
            a2 = a.reshape(a.shape[0], -1)
            acc['min'] = [float(x) for x in a2.min(0)]; acc['max'] = [float(x) for x in a2.max(0)]
        self.j['accessors'].append(acc)
        return len(self.j['accessors']) - 1

    def strided(self, arr4, typ, ctype, stride, normalized=True, minmax=False):
        dt = {SHORT: np.int16, BYTE: np.int8}[ctype]
        a = np.ascontiguousarray(arr4.astype(dt))
        view = self._view(a.tobytes(), 34962, stride)
        acc = {'bufferView': view, 'componentType': ctype, 'count': int(a.shape[0]), 'type': typ, 'normalized': normalized}
        if minmax:
            acc['min'] = [int(x) for x in a[:, :3].min(0)]; acc['max'] = [int(x) for x in a[:, :3].max(0)]
        self.j['accessors'].append(acc)
        return len(self.j['accessors']) - 1

    def mesh_quantized(self, name, b):
        """KHR_mesh_quantization: int16 positions (uniform dequant via node t/s), int8 normals, uint16 index chunks.
        returns (mesh index, translation, scale) -> put t/s on the node that references the mesh."""
        allp = np.concatenate([np.asarray(g['pos']) for g in b.groups.values() if g['n']])
        lo, hi = allp.min(0), allp.max(0); c = (lo + hi)/2; half = float((hi - lo).max()/2) or 1.0
        prims = []
        for mat, g in b.groups.items():
            if g['n'] == 0: continue
            pos = np.asarray(g['pos'], float); nrm = np.asarray(g['nrm'], float)
            col = (np.clip(np.asarray(g['col'], float), 0, 1)*255 + 0.5).astype(np.uint8)
            col = np.c_[col, np.full(len(col), 255, np.uint8)]
            idx = np.asarray(g['idx']).reshape(-1, 3)
            start = 0
            while start < len(idx):
                base = idx[start].min(); end = start
                while end < len(idx) and idx[end].max() - base < 65535: end += 1
                tri = idx[start:end]; vmax = tri.max()
                sl = slice(base, vmax + 1)
                q = np.round((pos[sl] - c)/half*32767); p4 = np.zeros((len(q), 4)); p4[:, :3] = q
                n4 = np.zeros((len(q), 4)); n4[:, :3] = np.round(nrm[sl]*127)
                attrs = {'POSITION': self.strided(p4, 'VEC3', SHORT, 8, minmax=True),
                         'NORMAL': self.strided(n4, 'VEC3', BYTE, 4),
                         'COLOR_0': self.accessor(col[sl], 'VEC4', UBYTE, 34962, normalized=True)}
                if g.get('has_uv'):
                    attrs['TEXCOORD_0'] = self.accessor(np.asarray(g['uv'], np.float32)[sl], 'VEC2', FLOAT, 34962)
                prims.append({'attributes': attrs, 'indices': self.accessor((tri - base).ravel(), 'SCALAR', USHORT, 34963),
                              'material': self.material(mat), 'mode': 4})
                start = end
        self.j['meshes'].append({'name': name, 'primitives': prims})
        for k in ('extensionsUsed', 'extensionsRequired'):
            self.j.setdefault(k, [])
            if 'KHR_mesh_quantization' not in self.j[k]: self.j[k].append('KHR_mesh_quantization')
        return len(self.j['meshes']) - 1, c, np.array([half]*3)

    def mesh_from_builder(self, name, b, skinned=False):
        prims = []
        for mat, g in b.groups.items():
            if g['n'] == 0: continue
            pos = np.asarray(g['pos'], np.float32); nrm = np.asarray(g['nrm'], np.float32)
            col = (np.clip(np.asarray(g['col'], float), 0, 1) * 255 + 0.5).astype(np.uint8)
            col = np.c_[col, np.full(len(col), 255, np.uint8)]
            attrs = {'POSITION': self.accessor(pos, 'VEC3', FLOAT, 34962, minmax=True),
                     'NORMAL': self.accessor(nrm, 'VEC3', FLOAT, 34962),
                     'COLOR_0': self.accessor(col, 'VEC4', UBYTE, 34962, normalized=True)}
            if g.get('has_uv'):
                attrs['TEXCOORD_0'] = self.accessor(np.asarray(g['uv'], np.float32), 'VEC2', FLOAT, 34962)
            if skinned:
                j = np.zeros((len(pos), 4), np.uint16); j[:, 0] = g['jnt']
                w = np.zeros((len(pos), 4), np.float32); w[:, 0] = 1
                attrs['JOINTS_0'] = self.accessor(j, 'VEC4', USHORT, 34962)
                attrs['WEIGHTS_0'] = self.accessor(w, 'VEC4', FLOAT, 34962)
            idx = np.asarray(g['idx'])
            ct = USHORT if len(pos) < 65535 else UINT
            prims.append({'attributes': attrs, 'indices': self.accessor(idx, 'SCALAR', ct, 34963),
                          'material': self.material(mat), 'mode': 4})
        self.j['meshes'].append({'name': name, 'primitives': prims})
        return len(self.j['meshes']) - 1

    def node(self, name, mesh=None, t=None, r=None, s=None, children=None, skin=None, extras=None):
        n = {'name': name}
        if mesh is not None: n['mesh'] = mesh
        if t is not None and np.any(np.abs(t) > 1e-9): n['translation'] = [float(x) for x in t]
        if r is not None and abs(r[3] - 1) > 1e-9: n['rotation'] = [float(x) for x in quat_norm(r)]
        if s is not None and np.any(np.abs(np.asarray(s) - 1) > 1e-9): n['scale'] = [float(x) for x in s]
        if children: n['children'] = list(children)
        if skin is not None: n['skin'] = skin
        if extras: n['extras'] = extras
        self.j['nodes'].append(n)
        return len(self.j['nodes']) - 1

    def add_children(self, parent, kids):
        self.j['nodes'][parent].setdefault('children', []).extend(kids)

    def skin(self, joints, ibms, skeleton=None, name='Skin'):
        arr = np.array([m.T.flatten() for m in ibms], np.float32)
        s = {'name': name, 'joints': list(joints), 'inverseBindMatrices': self.accessor(arr, 'MAT4', FLOAT)}
        if skeleton is not None: s['skeleton'] = skeleton
        self.j.setdefault('skins', []).append(s)
        return len(self.j['skins']) - 1

    def animation(self, name, channels):
        """channels: list of (node, path, times, values)"""
        samplers, chans = [], []
        time_cache = {}
        for node, path, times, values in channels:
            tk = tuple(np.round(times, 5))
            if tk not in time_cache:
                time_cache[tk] = self.accessor(np.asarray(times, np.float32), 'SCALAR', FLOAT, minmax=True)
            typ = 'VEC4' if path == 'rotation' else 'VEC3'
            out = self.accessor(np.asarray(values, np.float32), typ, FLOAT)
            samplers.append({'input': time_cache[tk], 'output': out, 'interpolation': 'LINEAR'})
            chans.append({'sampler': len(samplers)-1, 'target': {'node': node, 'path': path}})
        self.j.setdefault('animations', []).append({'name': name, 'samplers': samplers, 'channels': chans})

    def save(self, path, roots, extras=None):
        self.j['scenes'][0]['nodes'] = list(roots)
        if extras: self.j['scenes'][0]['extras'] = extras
        while len(self.bin) % 4: self.bin.append(0)
        self.j['buffers'] = [{'byteLength': len(self.bin)}]
        for k in ('materials', 'meshes', 'accessors', 'bufferViews', 'images', 'textures', 'samplers'):
            if k in self.j and not self.j[k]: del self.j[k]
        for k in ('materials', 'meshes', 'accessors', 'bufferViews'):
            if k in self.j and not self.j[k]: del self.j[k]
        js = json.dumps(self.j, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
        while len(js) % 4: js += b' '
        total = 12 + 8 + len(js) + 8 + len(self.bin)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, total))
            f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
            f.write(struct.pack('<II', len(self.bin), 0x004E4942)); f.write(self.bin)
        return total

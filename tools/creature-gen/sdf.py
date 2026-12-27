"""Bộ tạc hình quái vật Đại Dịch bằng trường khoảng cách (SDF).

Mỗi khối (ống, bầu, sừng, tấm giáp, vải…) nằm trong hệ xương của nó, trộn mượt vào nhau thành cơ bắp liền da.
Xương lúc tạc dang tay 40 độ, dang chân 6 độ để tay không dính thân; game nhận lại đúng tư thế này qua `BIND` (creature.ts BIND_*).
"""
import numpy as np

BONES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'UpperArm_L', 'LowerArm_L', 'Hand_L', 'UpperArm_R', 'LowerArm_R', 'Hand_R',
         'UpperLeg_L', 'LowerLeg_L', 'Foot_L', 'UpperLeg_R', 'LowerLeg_R', 'Foot_R']
BI = {b: i for i, b in enumerate(BONES)}
PARENT = {'Spine': 'Hips', 'Chest': 'Spine', 'Neck': 'Chest', 'Head': 'Neck', 'UpperArm': 'Chest', 'LowerArm': 'UpperArm', 'Hand': 'LowerArm', 'UpperLeg': 'Hips', 'LowerLeg': 'UpperLeg', 'Foot': 'LowerLeg'}
OFF = {'Hips': (0, .98, 0), 'Spine': (0, .1, 0), 'Chest': (0, .2, 0), 'Neck': (0, .24, 0), 'Head': (0, .08, 0), 'UpperArm': (.19, .2, 0), 'LowerArm': (0, -.3, 0), 'Hand': (0, -.27, 0),
       'UpperLeg': (.1, -.04, 0), 'LowerLeg': (0, -.44, 0), 'Foot': (0, -.43, 0)}
ARM, LEG = np.radians(40), np.radians(6)


def rz(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])


def euler(x, y, z):
    """Xoay XYZ (độ), cùng thứ tự với THREE.Euler."""
    x, y, z = np.radians([x, y, z])
    cx, sx, cy, sy = np.cos(x), np.sin(x), np.cos(y), np.sin(y)
    return np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ rz(z)


def _bind():
    out = {}

    def go(b):
        if b in out:
            return out[b]
        base, side = (b[:-2], 1 if b[-1] == 'L' else -1) if b[-2] == '_' else (b, 1)
        o = np.array(OFF[base], float)
        o[0] *= side
        R = np.eye(3)
        if base == 'UpperArm':
            R = rz(side * ARM)
        if base == 'UpperLeg':
            R = rz(side * LEG)
        if base == 'Foot':
            R = rz(-side * LEG)
        if base == 'Hips':
            out[b] = (R, o)
            return out[b]
        p = PARENT[base]
        pn = p if p in ('Hips', 'Spine', 'Chest', 'Neck', 'Head') else f'{p}_{b[-1]}'
        PR, Pt = go(pn)
        out[b] = (PR @ R, Pt + PR @ o)
        return out[b]
    for b in BONES:
        go(b)
    return out


BIND = _bind()


def near_bones(b):
    """Xương liền kề: chỉ những xương này mới được chia trọng số da với `b`."""
    s = {b}
    for c in BONES:
        base, tail = (c[:-2], c[-2:]) if c[-2] == '_' else (c, '')
        p = PARENT.get(base)
        if p is None:
            continue
        pn = p if p in ('Hips', 'Spine', 'Chest', 'Neck', 'Head') else p + tail
        if pn == b:
            s.add(c)
        if c == b:
            s.add(pn)
    return [BI[x] for x in s]


NEAR = np.zeros((17, 17), bool)
for _b in BONES:
    NEAR[BI[_b], near_bones(_b)] = True


def rgb(h):
    return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], np.float32) / 255


class Mat:
    """Chất: màu gốc → màu ngọn (theo chiều dài khối), nhám, kim loại, tự sáng, kiểu vân."""
    DET = ['none', 'skin', 'bone', 'plate', 'cloth', 'fur', 'slime', 'stone', 'lava']

    def __init__(self, a, b=None, rough=.7, metal=0., glow=0., det='none', glow2=None):
        self.a, self.b = rgb(a), rgb(a if b is None else b)
        self.rough, self.metal, self.glow, self.glow2 = rough, metal, glow, glow if glow2 is None else glow2
        self.det = np.zeros(9, np.float32)
        self.det[self.DET.index(det)] = 1

    def at(self, t):
        t = np.clip(t, 0, 1)[:, None]
        n = len(t)
        return np.concatenate([self.a + (self.b - self.a) * t, np.full((n, 1), self.rough), np.full((n, 1), self.metal), self.glow + (self.glow2 - self.glow) * t, np.tile(self.det, (n, 1))], 1).astype(np.float32)


NM = 3 + 3 + 9


class Prim:
    swept = None   # (đỉnh, tam giác, t) có sẵn cho khối quét dọc (heroes.fin)

    def __init__(self, f, lo, hi, bone, mat, k, op, rigid, wf, flex):
        self.f, self.bone, self.mat, self.k, self.op, self.rigid, self.wf, self.flex = f, bone, mat, k, op, rigid, wf, flex
        R, t = BIND[bone]
        self.R, self.t = R.astype(np.float32), t.astype(np.float32)
        c = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]) @ R.T + t
        self.lo, self.hi = c.min(0), c.max(0)

    def local(self, P):
        return (P - self.t) @ self.R


def _seg(p, pts, rad):
    """Khoảng cách tới chuỗi ống có bán kính đổi dần; trả thêm vị trí 0–1 dọc chuỗi."""
    n = len(pts) - 1
    best, bt = None, None
    for i in range(n):
        a, b = pts[i], pts[i + 1]
        ba = b - a
        l2 = max(float(ba @ ba), 1e-9)
        h = np.clip((p - a) @ ba / l2, 0, 1)
        d = np.linalg.norm(p - a - h[:, None] * ba, axis=1) - (rad[i] + (rad[i + 1] - rad[i]) * h)
        t = (i + h) / n
        if best is None:
            best, bt = d, t
        else:
            m = d < best
            best = np.where(m, d, best)
            bt = np.where(m, t, bt)
    return best, bt


def spline(pts, n):
    """Catmull–Rom qua các điểm."""
    P = np.asarray(pts, float)
    if len(P) == 2:
        return P[0] + (P[1] - P[0]) * np.linspace(0, 1, n + 1)[:, None]
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for u in np.linspace(0, len(P) - 1, n + 1):
        i = min(int(u), len(P) - 2)
        t = u - i
        a, b, c, d = Q[i:i + 4]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


def _frames(P, ref=None):
    """Hệ trục ngang của từng đoạn dọc chuỗi điểm, chuyển tiếp không xoắn."""
    T = np.diff(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
    r = np.array(ref if ref is not None else ((0, 0, 1) if abs(T[0][2]) < .8 else (1, 0, 0)), float)
    out = []
    for t in T:
        r = r - t * (r @ t)
        r = r / (np.linalg.norm(r) + 1e-12)
        out.append((t.astype(np.float32), r.astype(np.float32), np.cross(t, r).astype(np.float32)))
    return out


def _segf(p, pts, rad, fr, n, rot=.5):
    """Như `_seg` nhưng tiết diện đa giác n cạnh: ống, sừng cắt mặt phẳng."""
    best, bt, m = None, None, len(pts) - 1
    ang = (np.arange(n) + rot) * 2 * np.pi / n
    for i in range(m):
        u, e1, e2 = fr[i]
        v = p - pts[i]
        ln = float(np.linalg.norm(pts[i + 1] - pts[i]))
        s = v @ u
        h = np.clip(s / max(ln, 1e-9), 0, 1)
        x, y = v @ e1, v @ e2
        rho = np.max([x * np.float32(np.cos(a)) + y * np.float32(np.sin(a)) for a in ang], 0)
        over = s - h * ln
        d = np.where(over == 0, rho, np.hypot(np.maximum(rho, 0), over)) - (rad[i] + (rad[i + 1] - rad[i]) * h)
        t = (i + h) / m
        if best is None:
            best, bt = d, t
        else:
            q = d < best
            best, bt = np.where(q, d, best), np.where(q, t, bt)
    return best, bt


CUT = np.array([[x, y, z] for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if (x, y, z) != (0, 0, 0)], np.float32)
CUT /= np.linalg.norm(CUT, axis=1, keepdims=True)


class Sculpt:
    """Danh sách khối theo thứ tự; khối sau trộn vào khối trước với độ mượt `k` (mét).
    `facet`: bầu, ống, sừng ra khối cắt mặt phẳng (nét game), khối nào cần tròn thì gọi với `round=True`."""

    def __init__(self, facet=False):
        self.prims = []
        self.facet = facet

    def add(self, f, lo, hi, bone, mat, k=.02, op='add', rigid=False, wf=None, flex=0.):
        self.prims.append(Prim(f, np.array(lo, float), np.array(hi, float), bone, mat, k, op, rigid, wf, flex))

    def cap(self, bone, a, b, ra, rb, mat, k=.02, **o):
        A, B = np.array(a, np.float32), np.array(b, np.float32)
        r = max(ra, rb)
        if self.facet and not o.pop('round', False):
            fr = _frames(np.array([A, B], float))
            self.add(lambda p: _segf(p, [A, B], [ra, rb], fr, 8), np.minimum(A, B) - r * 1.09, np.maximum(A, B) + r * 1.09, bone, mat, k, **o)
            return
        o.pop('round', None)
        self.add(lambda p: _seg(p, [A, B], [ra, rb]), np.minimum(A, B) - r, np.maximum(A, B) + r, bone, mat, k, **o)

    def cyl(self, bone, a, b, ra, rb, mat, k=.003, bevel=.003, **o):
        """Trụ đầu phẳng vát cạnh (thép, bình, kính)."""
        A, B = np.array(a, np.float32), np.array(b, np.float32)
        ln = float(np.linalg.norm(B - A))
        u = (B - A) / ln
        r = max(ra, rb)

        def f(p):
            q = p - A
            y = q @ u
            t = np.clip(y / ln, 0, 1)
            dr = np.linalg.norm(q - y[:, None] * u, axis=1) - (ra + (rb - ra) * t) + bevel
            dy = np.abs(y - ln / 2) - ln / 2 + bevel
            return np.minimum(np.maximum(dr, dy), 0) + np.hypot(np.maximum(dr, 0), np.maximum(dy, 0)) - bevel, t
        self.add(f, np.minimum(A, B) - r, np.maximum(A, B) + r, bone, mat, k, **o)

    def ell(self, bone, c, r, mat, k=.02, rot=(0, 0, 0), **o):
        C, r3, R = np.array(c, np.float32), np.array(r if np.ndim(r) else (r, r, r), np.float32), euler(*rot).astype(np.float32)
        if self.facet and not o.pop('round', False):
            G = CUT / r3
            L = 1 / np.linalg.norm(G, axis=1)
            G = G * L[:, None]
            b = float(r3.min()) * .1   # vát nhẹ chỗ hai mặt gặp nhau cho cạnh bắt sáng

            def g(p):
                q = (p - C) @ R
                w = q @ G.T - (L * .985 - b)
                m = w.max(1)
                return np.where(m > 0, np.minimum(np.sqrt((np.maximum(w, 0) ** 2).sum(1)), m * 1.25), m) - b, np.clip(.5 + .5 * q[:, 1] / r3[1], 0, 1)
            e = np.abs(R) @ (r3 * 1.12)
            self.add(g, C - e, C + e, bone, mat, k, **o)
            return
        o.pop('round', None)

        def f(p):
            q = (p - C) @ R
            k0, k1 = np.linalg.norm(q / r3, axis=1), np.linalg.norm(q / (r3 * r3), axis=1)
            return k0 * (k0 - 1) / np.maximum(k1, 1e-6), np.clip(.5 + .5 * q[:, 1] / r3[1], 0, 1)
        e = np.abs(R) @ r3
        self.add(f, C - e, C + e, bone, mat, k, **o)

    def horn(self, bone, pts, r0, r1, mat, k=.012, n=10, power=1., ridge=0., rings=0, flat=1., axis=None, sides=6, **o):
        """Sừng / vuốt / gai / dây: cong mượt qua các điểm, thon dần; `rings` vòng gờ; `flat` < 1 bẹp theo `axis`."""
        P = spline(pts, n).astype(np.float32)
        u = np.linspace(0, 1, n + 1)
        rad = r1 + (r0 - r1) * (1 - u) ** power
        ax = None if axis is None else (np.array(axis, np.float32) / np.linalg.norm(axis))
        fr = _frames(P.astype(float), axis) if self.facet and not o.pop('round', False) else None
        o.pop('round', None)

        def f(p):
            if ax is not None and flat != 1:
                # bẹp: kéo giãn không gian quanh trục cong theo hướng `axis`
                s = p @ ax
                c = (P @ ax)
                j = np.argmin(((p[:, None, :] - P[None]) ** 2).sum(2), 1)
                p = p + ((s - c[j]) * (1 / flat - 1))[:, None] * ax
            d, t = _segf(p, P, rad, fr, sides, 0.) if fr else _seg(p, P, rad)
            if rings:
                d = d - ridge * np.abs(np.sin(t * np.pi * rings)) ** .6 * (1 - t) + ridge * .5
            return (d * (flat if ax is not None else 1)), t
        self.add(f, P.min(0) - r0 * 1.16 - ridge, P.max(0) + r0 * 1.16 + ridge, bone, mat, k, **o)

    def poly(self, bone, c, rot, outline, h, mat, k=.004, bend=(0, 0), peak=0., bevel=.004, **o):
        """Tấm phẳng theo đường viền (mặt XY của tấm), dày 2h, cong ôm thân (`bend`), gồ giữa (`peak`), vát cạnh."""
        C, R, V = np.array(c, np.float32), euler(*rot).astype(np.float32), np.array(outline, np.float32)
        ctr = V.mean(0)
        size = np.abs(V - ctr).max()

        def f(p):
            q = (p - C) @ R
            x, y, z = q[:, 0], q[:, 1], q[:, 2] + bend[0] * q[:, 0] ** 2 + bend[1] * q[:, 1] ** 2
            d = np.full(len(q), 1e9, np.float32)
            s = np.ones(len(q), np.float32)
            pt = q[:, :2]
            for i in range(len(V)):
                a, b = V[i], V[i - 1]
                e, w = b - a, pt - a
                bb = w - e * np.clip((w @ e) / (e @ e), 0, 1)[:, None]
                d = np.minimum(d, (bb * bb).sum(1))
                c1, c2, c3 = pt[:, 1] >= a[1], pt[:, 1] < b[1], e[0] * w[:, 1] > e[1] * w[:, 0]
                s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
            d2 = s * np.sqrt(d) + bevel
            th = h + peak * np.clip(-d2 / size, 0, 1)
            dz = np.abs(z - (th - h)) - th + bevel
            return np.minimum(np.maximum(d2, dz), 0) + np.hypot(np.maximum(d2, 0), np.maximum(dz, 0)) - bevel, np.clip(1 + d2 / (.35 * size), 0, 1)
        m = np.abs(V).max(0)
        zz = h + peak + abs(bend[0]) * m[0] ** 2 + abs(bend[1]) * m[1] ** 2 + .005
        e = np.abs(R) @ np.array([m[0], m[1], zz])
        self.add(f, C - e, C + e, bone, mat, k, **o)

    def shell(self, bone, c, r, th, mat, k=.004, rot=(0, 0, 0), cuts=(), **o):
        """Vỏ úp: lớp dày `th` của bầu, cắt bởi các mặt phẳng (nx, ny, nz, w) giữ phần n·p < w (hệ của bầu)."""
        C, r3, R = np.array(c, np.float32), np.array(r, np.float32), euler(*rot).astype(np.float32)

        def f(p):
            q = (p - C) @ R
            k0, k1 = np.linalg.norm(q / r3, axis=1), np.linalg.norm(q / (r3 * r3), axis=1)
            d = np.abs(k0 * (k0 - 1) / np.maximum(k1, 1e-6)) - th
            e = np.full(len(q), -1., np.float32)
            for nx, ny, nz, w in cuts:
                e = np.maximum(e, q @ np.array([nx, ny, nz], np.float32) - w)
            return np.maximum(d, e), np.clip(1 + e / .02, 0, 1)
        e = np.abs(R) @ (r3 + th)
        self.add(f, C - e, C + e, bone, mat, k, **o)

    def skirt(self, bone, y0, y1, r0, r1, mat, folds=9, amp=.018, rag=.12, th=.006, arc=(0, 360), depth=.75, seed=0, k=.004, cz=0., **o):
        """Vải quấn quanh trục đứng từ y0 (trên) xuống y1: nếp gấp, gấu rách; `arc` = khoảng góc (0 = trước mặt)."""
        rs = np.random.RandomState(seed)
        ph, am = rs.rand(6) * 6.28, rs.rand(6)
        mid, half = np.radians(sum(arc) / 2), np.radians((arc[1] - arc[0]) / 2)

        def f(p):
            x, z = p[:, 0], (p[:, 2] - cz) / depth
            a, r = np.arctan2(x, z), np.hypot(x, z)
            t = np.clip((y0 - p[:, 1]) / (y0 - y1), 0, 1)
            w = sum(am[i] * np.sin(a * (folds + i * 2 - 4) + ph[i]) for i in range(4)) / 2
            d = np.abs(r - (r0 + (r1 - r0) * t ** .8 + amp * w * t)) * .7 - th
            hem = sum(np.abs(((a * (3 + 2 * i) / 6.283 + ph[i]) % 1) - .5) for i in range(4)) / 2
            e = np.maximum(p[:, 1] - y0, (y1 + rag * hem * 1.4) - p[:, 1])
            if half < 3.1:
                da = np.abs((a - mid + np.pi) % (2 * np.pi) - np.pi)
                e = np.maximum(e, (da - half) * r)
            return np.maximum(d, e * .8), t
        R = max(r0, r1) + amp + th
        self.add(f, (-R, y1, cz - R), (R, y0, cz + R), bone, mat, k, **o)

    # ───────── Đánh giá trường ─────────

    def grid(self, lo, hi, h, margin=.05):
        """Khoảng cách trên lưới dày đặc (chỉ dùng để dựng lưới tam giác và tính che khuất)."""
        lo = np.array(lo, float)
        n = np.ceil((np.array(hi) - lo) / h).astype(int) + 1
        ax = [(lo[i] + h * np.arange(n[i])).astype(np.float32) for i in range(3)]
        D = np.full(n, margin, np.float32)
        for q in self.prims:
            if q.op == 'paint':
                continue
            m = margin if q.op == 'add' else q.k
            s = [slice(max(0, int((q.lo[i] - m - lo[i]) / h)), min(n[i], int((q.hi[i] + m - lo[i]) / h) + 2)) for i in range(3)]
            if any(x.stop <= x.start for x in s):
                continue
            G = np.stack(np.meshgrid(*[ax[i][s[i]] for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
            d, _ = q.f(q.local(G))
            S = D[tuple(s)]
            D[tuple(s)] = combine(S.reshape(-1), d.astype(np.float32), q)[0].reshape(S.shape)
        return lo, D

    def dist(self, P, margin=.05):
        D = np.full(len(P), margin, np.float32)
        lo, hi = P.min(0) - margin, P.max(0) + margin
        for q in self.prims:
            if q.op == 'paint' or (q.lo > hi).any() or (q.hi < lo).any():
                continue
            i = np.nonzero(((P > q.lo - margin) & (P < q.hi + margin)).all(1))[0]
            if len(i):
                D[i] = combine(D[i], q.f(q.local(P[i]))[0], q)[0]
        return D

    def full(self, P, margin=.05):
        """d, chất trộn (N, NM), khoảng cách tới từng xương (N, 17), cờ cứng, độ mềm (flex)."""
        n = len(P)
        D, M, W = np.full(n, margin, np.float32), np.zeros((n, NM), np.float32), np.full((n, 17), .3, np.float32)
        fx = np.zeros(n, np.float32)
        lo, hi = P.min(0) - margin, P.max(0) + margin
        for q in self.prims:
            if (q.lo > hi).any() or (q.hi < lo).any():
                continue
            i = np.nonzero(((P > q.lo - margin) & (P < q.hi + margin)).all(1))[0]
            if not len(i):
                continue
            L = q.local(P[i])
            d, t = q.f(L)
            nd, h = combine(D[i], d, q)
            if q.op == 'paint':
                h = np.clip(.5 - d / max(q.k, 1e-4), 0, 1)
            else:
                D[i] = nd
            # Màu chuyển gọn hơn hình: mép giáp, gốc sừng rõ nét
            hm = np.clip((h - .5) * (3 if q.k > .006 else 1.5) + .5, 0, 1)[:, None]
            M[i] = M[i] * (1 - hm) + q.mat.at(t) * hm
            if q.op == 'add':
                fx[i] = fx[i] * (1 - h) + (q.flex(L, t) if callable(q.flex) else q.flex) * h
                if q.wf:   # vải: trọng số đúng tỉ lệ bộ tạc đưa ra, chuyển xương mềm
                    j = h > .5
                    W[i[j]] = .3
                    for b, v in q.wf(L, t).items():
                        W[i[j], BI[b]] = np.minimum(.3, -.022 * np.log(np.maximum(v[j], 1e-6)))
                else:
                    W[i, BI[q.bone]] = np.minimum(W[i, BI[q.bone]], np.maximum(d, 0) if not q.rigid else np.where(d < .004, -.12, np.maximum(d, 0)))
        return D, M, W, fx


def combine(D, d, q):
    k = max(q.k, 1e-4)
    if q.op == 'add':
        h = np.clip(.5 + .5 * (D - d) / k, 0, 1)
        return d * h + D * (1 - h) - k * h * (1 - h), h
    if q.op == 'cut':
        h = np.clip(.5 - .5 * (D + d) / k, 0, 1)
        return -d * h + D * (1 - h) + k * h * (1 - h), h
    return D, np.zeros_like(D)


def weights(W, sigma=.022):
    """Khoảng cách tới xương → 4 trọng số da; chỉ chia giữa xương kề nhau."""
    main = W.argmin(1)
    S = np.where(NEAR[main], W, 9.)
    w = np.exp(-(S - S.min(1, keepdims=True)) / sigma)
    idx = np.argsort(-w, 1)[:, :4]
    v = np.take_along_axis(w, idx, 1)
    v[v < .03] = 0
    v /= v.sum(1, keepdims=True)
    return idx, v


def surface_nets(lo, D, h, dist=None):
    """Lưới tứ giác quanh mặt d = 0. Có `dist` thì đặt đỉnh đúng cạnh sắc của giáp (dual contouring) thay vì bo tròn:
    mặt phẳng thật phẳng nên lúc giảm lưới, tam giác dồn về các cạnh."""
    S = D < 0
    c = np.zeros(tuple(x - 1 for x in D.shape), np.uint8)
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1):
                c += S[x:D.shape[0] - 1 + x, y:D.shape[1] - 1 + y, z:D.shape[2] - 1 + z]
    cell = np.argwhere((c > 0) & (c < 8))
    ident = np.full(c.shape, -1, np.int32)
    ident[tuple(cell.T)] = np.arange(len(cell))
    acc, cnt = np.zeros((len(cell), 3)), np.zeros(len(cell))
    corner = np.array([[x, y, z] for x in (0, 1) for y in (0, 1) for z in (0, 1)])
    val = np.stack([D[tuple((cell + k).T)] for k in corner], 1)
    for a in range(8):
        for b in range(a + 1, 8):
            if np.abs(corner[a] - corner[b]).sum() != 1:
                continue
            m = (val[:, a] < 0) != (val[:, b] < 0)
            t = val[m, a] / (val[m, a] - val[m, b])
            acc[m] += corner[a] + t[:, None] * (corner[b] - corner[a])
            cnt[m] += 1
    V = lo + h * (cell + acc / cnt[:, None])
    if dist is not None:
        key, own, at = [], [], []
        dim = np.array(D.shape)
        for a in range(8):
            for b in range(a + 1, 8):
                if np.abs(corner[a] - corner[b]).sum() != 1:
                    continue
                m = np.nonzero((val[:, a] < 0) != (val[:, b] < 0))[0]
                q = cell[m] + corner[a]
                key.append(((q[:, 0] * dim[1] + q[:, 1]) * dim[2] + q[:, 2]) * 3 + int(np.argmax(corner[b] - corner[a]))); own.append(m)
                at.append(lo + h * (q + (val[m, a] / (val[m, a] - val[m, b]))[:, None] * (corner[b] - corner[a])))
        key, own, at = np.concatenate(key), np.concatenate(own), np.concatenate(at)
        _, first, inv = np.unique(key, return_index=True, return_inverse=True)
        P = at[first].astype(np.float32)
        N = sum(k * dist(P + .0007 * k)[:, None] for k in np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], np.float32))
        N = (N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9))[inv].astype(float)
        P = P[inv].astype(float) - V[own]
        n, k = len(V), N * (N * P).sum(1, keepdims=True)
        A, B = np.zeros((n, 3, 3)), np.stack([np.bincount(own, k[:, i], n) for i in range(3)], 1)
        for i in range(3):
            for j in range(3):
                A[:, i, j] = np.bincount(own, N[:, i] * N[:, j], n)
        V = V + np.clip(np.linalg.solve(A + np.eye(3) * .06, B[:, :, None])[:, :, 0], -.8 * h, .8 * h)
    F = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        s0 = [slice(None)] * 3
        s1 = [slice(None)] * 3
        s0[ax], s1[ax] = slice(0, -1), slice(1, None)
        A, B = S[tuple(s0)], S[tuple(s1)]
        e = np.argwhere(A != B)
        e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < D.shape[u] - 1) & (e[:, v] < D.shape[v] - 1)]
        q = []
        for du, dv in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
            k = e.copy()
            k[:, u] += du
            k[:, v] += dv
            q.append(ident[tuple(k.T)])
        q = np.stack(q, 1)
        flip = ~A[tuple(e.T)]
        q[flip] = q[flip][:, ::-1]
        F.append(q)
    return V.astype(np.float32), np.concatenate(F)


# ───────── Nhiễu cho vân bề mặt ─────────

def _hash(i, s):
    n = (i[..., 0] * 73856093) ^ (i[..., 1] * 19349663) ^ (i[..., 2] * 83492791) ^ (s * 2654435)
    n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff
    return ((n ^ (n >> 16)) & 0xffff).astype(np.float32) / 65535


def noise(P, f, s=0):
    q = P * f
    i = np.floor(q).astype(np.int64)
    u = (q - i).astype(np.float32)
    u = u * u * (3 - 2 * u)
    out = 0
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1):
                w = (u[:, 0] if x else 1 - u[:, 0]) * (u[:, 1] if y else 1 - u[:, 1]) * (u[:, 2] if z else 1 - u[:, 2])
                out = out + w * _hash(i + np.array([x, y, z]), s)
    return out * 2 - 1


def fbm(P, f, n=3, s=0):
    return sum(noise(P, f * 2 ** i, s + i) * .5 ** i for i in range(n)) / (2 - .5 ** (n - 1))


def cracks(P, f, s=0):
    """Khoảng cách tới khe nứt giữa các mảnh (F2 − F1), tính theo ô."""
    q = P * f
    i = np.floor(q).astype(np.int64)
    a = np.full(len(P), 9., np.float32)
    b = a.copy()
    for x in (-1, 0, 1):
        for y in (-1, 0, 1):
            for z in (-1, 0, 1):
                j = i + np.array([x, y, z])
                c = np.stack([_hash(j, s + 1), _hash(j, s + 2), _hash(j, s + 3)], 1) * .8 + .1 + j
                d = np.linalg.norm(q - c, axis=1).astype(np.float32)
                b = np.where(d < a, a, np.minimum(b, d))
                a = np.minimum(a, d)
    return (b - a) / f

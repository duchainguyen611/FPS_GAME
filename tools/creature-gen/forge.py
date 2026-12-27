"""Bộ nặn đa giác cho quái và Chiến Giáp của Đại Dịch, cùng cách làm với hai boss Khe Vọng (src/game/vucDa/models.ts):
tấm giáp cạnh vát sáng, vảy có sống nổi, sừng tiết diện đa giác, màu nằm thẳng trên đỉnh nên nhìn gần vẫn nét.

Mỗi khối nằm trong hệ xương của nó (BIND trong sdf.py: tay dang 40 độ, chân 6 độ). `k` nhận cho tương thích, không dùng.
"""
import numpy as np
from scipy.spatial import ConvexHull
from sdf import BI, BIND, Mat, euler, spline  # noqa: F401  (Mat, euler, spline dùng lại ở nơi khác)

DETAIL = 1.   # build.py đặt 1.5 khi dựng tay góc nhìn thứ nhất
CLAW = 1.   # vuốt dài thêm ở tay góc nhìn thứ nhất (nhìn dọc theo ngón nên bị thu ngắn)
ARMS = ('UpperArm', 'LowerArm', 'Hand')
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
arr = lambda v: np.array(v, float)
TORSO = {'Hips': (None, ('Spine', (0, .1, 0))), 'Spine': ('Hips', ('Chest', (0, .2, 0))), 'Chest': ('Spine', ('Neck', (0, .24, 0))), 'Neck': ('Chest', ('Head', (0, .08, 0)))}
LIMB = {'UpperArm': ('LowerArm', .3), 'LowerArm': ('Hand', .27), 'UpperLeg': ('LowerLeg', .44)}


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ico(level):
    p = (1 + 5 ** .5) / 2
    V = unit(arr([(-1, p, 0), (1, p, 0), (-1, -p, 0), (1, -p, 0), (0, -1, p), (0, 1, p), (0, -1, -p), (0, 1, -p), (p, 0, -1), (p, 0, 1), (-p, 0, -1), (-p, 0, 1)]))
    F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    V = list(V)
    for _ in range(level):
        mid, G = {}, []

        def m(a, b):
            key = (min(a, b), max(a, b))
            if key not in mid:
                mid[key] = len(V)
                V.append(unit(V[a] + V[b]))
            return mid[key]
        for a, b, c in F:
            x, y, z = m(a, b), m(b, c), m(c, a)
            G += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        F = G
    return arr(V), np.array(F)


ICO = [ico(i) for i in range(4)]


def grid_faces(rows, cols, wrap):
    F = []
    for i in range(rows - 1):
        for j in range(cols if wrap else cols - 1):
            a, b = i * cols + j, i * cols + (j + 1) % cols
            F += [(a, b, a + cols), (b, b + cols, a + cols)]
    return F


class Part:
    __slots__ = ('bone', 'P', 'C', 'S', 'crease', 'L', 't', 'rigid', 'wf', 'flex')


class Sculpt:
    """`detail` > 1: chia mịn hơn (tay góc nhìn thứ nhất)."""

    def __init__(self, facet=True, detail=None):
        self.parts, self.detail = [], detail or DETAIL

    def seg(self, n, lo=4):
        return max(lo, int(round(n * self.detail)))

    def put(self, bone, V, F, mat, t, val=1., fval=None, fmat=None, crease=35, rigid=False, wf=None, flex=0., **_):
        """V đỉnh (hệ xương), F tam giác, t vị trí gốc→ngọn, val độ sáng từng đỉnh, fval / fmat độ sáng và chất riêng từng mặt."""
        V, F = arr(V), np.asarray(F, int)
        t = np.broadcast_to(arr(t), (len(V),))
        q = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        ok = np.linalg.norm(q, axis=1) > 1e-11
        F = F[ok]
        a = np.asarray(mat.at(t), float)
        S = a[F][:, :, :6].copy()   # r, g, b, nhám, kim loại, tự sáng của từng góc
        if fmat is not None:
            fmat = [m for m, o in zip(fmat, ok) if o]
            for m in {id(m): m for m in fmat if m is not None}.values():
                i = np.array([x is m for x in fmat])
                S[i] = np.asarray(m.at(t), float)[F[i]][:, :, :6]
        v = np.broadcast_to(arr(val), (len(V),))[F]
        if fval is not None:
            v = v * np.asarray(fval, float)[ok][:, None]
        S[:, :, :3] = np.clip(S[:, :, :3] * np.maximum(v, 0)[:, :, None] ** (1 / 2.2), 0, 1)
        p = Part()
        p.bone, p.P, p.S, p.crease, p.L, p.t, p.rigid, p.wf, p.flex = bone, V[F], S, crease, V[F], t[F], rigid, wf, flex
        self.parts.append(p)

    # ───────── Khối tròn ─────────

    def ell(self, bone, c, r, mat, k=0, rot=(0, 0, 0), flat=False, level=None, val=(.62, 1.25), round=False, **o):
        r3 = arr(r if np.ndim(r) else (r, r, r))
        m = r3.max()
        lv = level if level is not None else (0 if m < .012 else 1 if m < .062 or flat else 2) + (1 if self.detail > 1.3 and m > .012 and not flat else -1 if self.detail < .7 and m > .02 else 0)
        V, F = ICO[min(max(lv, 0), 3)]
        t = .5 + .5 * V[:, 1]
        self.put(bone, (V * r3) @ euler(*rot).T + arr(c), F, mat, t, val[0] + (val[1] - val[0]) * t, crease=0 if flat else 180, **o)

    def cap(self, bone, a, b, ra, rb, mat, k=0, n=12, val=(1.1, .7), round=False, **o):
        A, B = arr(a), arr(b)
        n = self.seg(n)
        u = unit(B - A)
        ln = np.linalg.norm(B - A)
        if max(ra, rb) < .03:   # ngón tay, ống nhỏ
            n, prof = self.seg(min(n, 7)), [(-ra * .8, ra * .45), (0, ra), (ln, rb), (ln + rb * .8, rb * .45)]
        else:
            prof = [(-ra * .97, ra * .25), (-ra * .6, ra * .8), (0, ra), (ln * .5, (ra + rb) / 2), (ln, rb), (ln + rb * .6, rb * .8), (ln + rb * .97, rb * .25)]
        self._lathe(bone, A, u, prof, n, mat, 180, lambda t: val[0] + (val[1] - val[0]) * t, **o)

    def cyl(self, bone, a, b, ra, rb, mat, k=0, bevel=.003, n=None, **o):
        """Trụ đầu phẳng vát cạnh."""
        if o.pop('op', None):
            return
        A, B = arr(a), arr(b)
        ln = np.linalg.norm(B - A)
        v = min(bevel, ln * .4, ra * .4)
        r = max(ra, rb)
        self._lathe(bone, A, unit(B - A), [(0, ra - v), (v, ra), (ln - v, rb), (ln, rb - v)], self.seg(n or (8 if r < .012 else 12 if r < .035 else 18)), mat, 32, None, light=(1.35, 1, 1.5), **o)

    def _lathe(self, bone, A, u, prof, n, mat, crease, val, light=None, **o):
        e1 = unit(np.cross(u, (0, 0, 1.) if abs(u[2]) < .8 else (1., 0, 0)))
        e2 = np.cross(u, e1)
        g = np.arange(n) * 2 * np.pi / n
        d = np.cos(g)[:, None] * e1 + np.sin(g)[:, None] * e2
        V = np.concatenate([A + u * h + d * r for h, r in prof] + [[A + u * prof[0][0]], [A + u * prof[-1][0]]])
        F, m = grid_faces(len(prof), n, True), len(prof)
        fv = [1.] * len(F)
        if light:
            fv = [light[0]] * (2 * n) + [light[1]] * (2 * n * (m - 3)) + [light[2]] * (2 * n)
        for j in range(n):
            F += [(m * n, (j + 1) % n, j), ((m - 1) * n + j, (m - 1) * n + (j + 1) % n, m * n + 1)]
            fv += [.8, 1.05]
        hs = np.array([h for h, _ in prof])
        t = np.concatenate([np.repeat((hs - hs[0]) / (hs[-1] - hs[0]), n), [0, 1]])
        self.put(bone, V, F, mat, t, 1. if val is None else val(t), fv, crease=crease, **o)

    # ───────── Sừng, vuốt, ống ─────────

    def horn(self, bone, pts, r0, r1, mat, k=0, n=10, power=1., ridge=0., rings=0, flat=1., axis=None, sides=6, flute=None, root=.5, crease=None, round=False, **o):
        """Sừng / vuốt / gai / dây: cong qua các điểm, thon dần; tiết diện `sides` cạnh, `flute` rãnh dọc, `flat` bẹp theo `axis`."""
        n = max(2, self.seg(min(n, 12) if not rings else max(n, rings * 2), 2))
        if self.detail < .7:
            sides = min(sides, 5)
        P = spline(pts, n)
        u = np.linspace(0, 1, len(P))
        rad = r1 + (r0 - r1) * (1 - u) ** power
        if rings:
            rad = rad + ridge * np.where(np.arange(len(P)) % 2 == 0, 1, -1)
        if round:
            sides = max(sides, 8)
        sides = self.seg(sides) if sides > 5 else sides
        cr = crease if crease is not None else (180 if round or sides >= 8 else 40 if sides >= 6 else 0)
        if flute is None:
            flute = 0.
        self._sweep(bone, P, rad * (flat if axis is not None else 1), rad, axis, sides, mat, u, root + (1.15 - root) * np.minimum(1, u * 2.6 + .1), flute, cr, **o)

    def _sweep(self, bone, P, w1, w2, axis, sides, mat, u, val, flute=0., crease=40, **o):
        T = unit(np.gradient(P, axis=0))
        r = arr(axis if axis is not None else ((0, 0, 1) if abs(T[0][2]) < .8 else (1, 0, 0)))
        g = np.arange(sides) * 2 * np.pi / sides
        gr = np.where(np.arange(sides) % 2, 1 - flute, 1)
        V, vv = [], []
        for i, t in enumerate(T):
            r = unit(r - t * (r @ t))
            e2 = np.cross(t, r)
            V.append(P[i] + (np.cos(g) * w1[i] * gr)[:, None] * r + (np.sin(g) * w2[i] * gr)[:, None] * e2)
            vv.append(val[i] * gr ** 3)
        N = len(P)
        V, vv, tt = np.concatenate(V + [P[:1], P[-1:]]), np.concatenate(vv + [[val[0] * .7], [val[-1]]]), np.concatenate([np.repeat(u, sides), [0, 1]])
        F = grid_faces(N, sides, True)
        for j in range(sides):
            F += [(N * sides, (j + 1) % sides, j), ((N - 1) * sides + j, (N - 1) * sides + (j + 1) % sides, N * sides + 1)]
        self.put(bone, V, F, mat, tt, vv, crease=crease, **o)

    def tube(self, bone, pts, rads, mat, sides=6, axis=None, crease=0, val=(.75, 1.15), **o):
        """Ống giáp cạnh phẳng, bán kính riêng từng điểm (ống chân, cổ tay áo)."""
        n = len(pts)
        self._sweep(bone, arr(pts), arr(rads), arr(rads), axis, sides, mat, np.linspace(1, 0, n), np.linspace(val[1], val[0], n), 0., crease, **{'rigid': True, **o})

    def crack(self, bone, pts, r, mat, **o):
        """Vết nứt / đường năng lượng sáng: dải thoi mảnh, hai đầu nhọn."""
        P = arr(pts)
        n = len(P)
        w = r * np.sin(np.pi * (np.arange(n) + .5) / n) ** .5
        w[0] = w[-1] = r * .12
        self._sweep(bone, P, w, w, None, 4, mat, np.linspace(0, 1, n), np.ones(n), 0., 0, **{'rigid': True, **o})

    # ───────── Tấm giáp, vảy ─────────

    def poly(self, bone, c, rot, outline, h, mat, k=0, bend=(0, 0), peak=0., bevel=.004, rim=None, rim_w=None, edge=1.7, **o):
        """Tấm theo đường viền (mặt XY của tấm), dày 2h: cạnh vát sáng, sống nổi giữa (`peak`), cong ôm thân (`bend`).
        `rim`: viền kim loại nổi quanh tấm, rộng `rim_w`."""
        if o.pop('op', None):
            return
        Q = arr(outline)
        x, y = Q[:, 0], Q[:, 1]
        if (x * np.roll(y, -1) - y * np.roll(x, -1)).sum() < 0:
            Q = Q[::-1]
        n = len(Q)
        e = unit(np.roll(Q, -1, 0) - Q)
        nr = np.stack([e[:, 1], -e[:, 0]], 1)
        m = unit(nr + np.roll(nr, 1, 0))
        co = np.maximum((m * nr).sum(1), .45)
        ctr = Q.mean(0)
        size = np.linalg.norm(Q - ctr, axis=1).min()
        inset = lambda w: Q - m * (min(w, size * .55) / co)[:, None]
        bv = max(bevel, .0035)
        rings = [(Q, -h), (Q, h * .25)]
        look = [(.32, None), (edge, None)]
        if rim is not None:
            w = rim_w or max(.008, size * .2)
            rings += [(inset(bv * .6), h * .9), (inset(w), h * 1.05), (inset(w + bv * .5), h * .55)]
            look = [(.5, rim), (1.25, rim), (1., rim), (.55, rim)]
            I, top = inset(w + bv * .5), h * .55
        else:
            I, top = inset(bv), h
            rings.append((I, h))
        # Sống giữa: tấm dài thì một đường sống, tấm gọn thì một đỉnh
        d = I - I.mean(0)
        ev, ax = np.linalg.eigh(d.T @ d)
        a = ax[:, 1]
        s = d @ a
        long = ev[1] > 2.2 * ev[0]
        ridge = [I.mean(0) + a * s.min() * .45, I.mean(0) + a * s.max() * .45] if long else [I.mean(0)]
        V = np.concatenate([np.column_stack([q, np.full(n, z)]) for q, z in rings] + [np.column_stack([ridge, np.full(len(ridge), top + peak)])])
        F, fm, fv = [], [], []
        for i in range(len(rings) - 1):
            g = grid_faces(2, n, True)
            F += [tuple(np.array(f) + i * n) for f in g]
            fm += [look[i][1]] * len(g)
            fv += [look[i][0]] * len(g)
        b, r = (len(rings) - 1) * n, len(rings) * n
        near = [r + (1 if long and s[i] > 0 else 0) for i in range(n)]
        for i in range(n):
            j = (i + 1) % n
            F.append((b + i, b + j, near[i])); fm.append(None); fv.append(1.)
            if near[i] != near[j]:
                F.append((b + j, near[j], near[i])); fm.append(None); fv.append(1.)
        F += [(0, i + 1, i) for i in range(1, n - 1)]; fm += [None] * (n - 2); fv += [.25] * (n - 2)
        V[:, 2] -= bend[0] * V[:, 0] ** 2 + bend[1] * V[:, 1] ** 2
        t = np.concatenate([np.full(n * len(rings), .25), np.full(len(ridge), 1.)])
        t[b:b + n] = .4
        self.put(bone, V @ euler(*rot).T + arr(c), F, mat, t, np.concatenate([np.full(len(V) - len(ridge), .92), np.full(len(ridge), 1.12)]), fv, fm, crease=8, **{'rigid': True, **o})

    def scale(self, bone, at, axis, out, w, depth, mat, **o):
        """Vảy như Hắc Long: gốc sẫm, sống nổi sáng giữa, hai mép vát tối, mũi hơi vểnh."""
        p, d, nn = arr(at), arr(axis), unit(arr(out))
        side = unit(np.cross(d, nn))
        V, v, t = [], [], []
        for q, span, lift, sh in ((0, .63, -.4, .3), (.34, 1, .55, .74), (.69, .66, .94, 1.05), (1, .02, 1.24, 1.6)):
            for x, h, c in ((-1, -.7, .4), (-.83, -.23, 1.05), (0, .48, 1.45), (.83, -.23, .85), (1, -.7, .34)):
                V.append(p + d * q + side * span * w * x + nn * depth * (lift + span * h)); v.append(sh * c); t.append(q)
        F = [f for i in range(3) for j in range(4) for a in [i * 5 + j] for f in ((a, a + 1, a + 5), (a + 5, a + 1, a + 6))]
        self.put(bone, V, F, mat, np.array(t), np.array(v), crease=50, **{'rigid': True, **o})

    def scales(self, bone, a, b, ra, rb, rows, n, mats, arc=(-180, 180), l=1.7, depth=.012, w=1.25, zs=1., skip=None, seed=0, up=False, **o):
        """Vảy phủ quanh ống từ `a` xuống `b` (bán kính ra→rb), hàng sau so le; `arc` góc phủ (0 = trước, +90 = +X), `up` = mũi hất lên."""
        a, b = arr(a), arr(b)
        u = unit(b - a)
        ln = np.linalg.norm(b - a)
        e = unit(np.cross((0, 0, 1.), u)) if abs(u[2]) < .9 else arr((1, 0, 0))
        f = np.cross(u, e)
        rs = np.random.RandomState(seed)
        order = range(rows) if up else range(rows - 1, -1, -1)
        full = arc[1] - arc[0] >= 359
        for i in order:
            q = (i + .5) / rows - .25 / rows
            r = ra + (rb - ra) * q
            for j in range(n):
                g = arc[0] + (arc[1] - arc[0]) * ((j + (i % 2) * .5) / n if full else (j + .5 * (i % 2)) / max(1, n - .5))
                if skip and skip(q, g):
                    continue
                c, s = np.cos(np.radians(g)), np.sin(np.radians(g))
                sx = -1 if e[0] < 0 else 1
                o3 = f * c * zs * (1 if f[2] > 0 else -1) + e * s * sx
                L = ln / rows * l * (.92 + .16 * rs.rand())
                p = a + u * ln * (q + (1 / rows if up else 0)) + o3 * r * .96
                self.scale(bone, p, (-u if up else u) * L + unit(o3) * L * .1, o3, 2 * np.pi * r / (n if full else n * 360 / (arc[1] - arc[0])) * .5 * w, depth, mats[(i * 3 + j * 2 + int(rs.rand() < .3)) % len(mats)], **o)

    def slab(self, bone, c, half, rot, mat, r=.01, taper=1., k=0, **o):
        """Khối hộp vát cạnh, đầu trên thu lại theo `taper`."""
        h = arr(half)
        r = min(r, h.min() * .8)
        V = arr([[sx * (h[0] - (r if a != 0 else 0)), sy * (h[1] - (r if a != 1 else 0)), sz * (h[2] - (r if a != 2 else 0))] for sx in (1, -1) for sy in (1, -1) for sz in (1, -1) for a in range(3)])
        w = 1 + (taper - 1) * np.clip((V[:, 1] + h[1]) / (2 * h[1]), 0, 1)
        hull = ConvexHull(V)
        F = []
        for f, q in zip(hull.simplices, hull.equations):
            n = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])
            F.append(f if n @ q[:3] > 0 else f[::-1])
        fv = [1. if np.abs(q[:3]).max() > .95 else 1.6 for q in hull.equations]
        t = np.clip(.5 + .5 * V[:, 1] / h[1], 0, 1)
        W = V.copy()
        W[:, 0] *= w; W[:, 2] *= w
        self.put(bone, W @ euler(*rot).T + arr(c), F, mat, t, .82 + .35 * t, fv, crease=4, **{'rigid': True, **o})

    def shell(self, bone, c, r, th, mat, k=0, rot=(0, 0, 0), cuts=(), rim=None, rim_w=.014, level=2, crease=0, **o):
        """Vỏ úp: mặt bầu cắt bởi các mặt phẳng (nx, ny, nz, w), giữ phần n·p < w; dày `th`, `rim` = viền dọc mép cắt."""
        r3 = arr(r)
        V, F = ICO[min(3, max(1, level + (1 if self.detail > 1.3 else -1 if self.detail < .7 else 0)))]
        T = [(V[f] * r3) for f in F]
        band = []
        for nx, ny, nz, w in cuts:
            q = arr((nx, ny, nz))
            keep = []
            for tri in T:
                d = tri @ q - w
                out = [p for i in range(len(tri)) for p in ([tri[i]] if d[i] <= 0 else []) + ([tri[i] + (tri[(i + 1) % len(tri)] - tri[i]) * (d[i] / (d[i] - d[(i + 1) % len(tri)]))] if (d[i] <= 0) != (d[(i + 1) % len(tri)] <= 0) else [])]
                if len(out) >= 3:
                    keep.append(arr(out))
            T = keep
        P, idx, G = [], {}, []

        def vid(p):
            key = tuple(np.round(p * 20000).astype(int))
            if key not in idx:
                idx[key] = len(P); P.append(p)
            return idx[key]
        for tri in T:
            v = [vid(p) for p in tri]
            G += [(v[0], v[i], v[i + 1]) for i in range(1, len(v) - 1) if len({v[0], v[i], v[i + 1]}) == 3]
        if not G:
            return
        P = arr(P)
        nrm = unit(P / r3 ** 2)
        n, edges = len(P), {}
        for f in G:
            for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
                edges[(a, b)] = edges.get((a, b), 0) + 1
        bd = [(a, b) for a, b in edges if (b, a) not in edges]
        V2 = np.concatenate([P + nrm * th, P - nrm * th * .2])
        F2 = list(G) + [(c_ + n, b_ + n, a_ + n) for a_, b_, c_ in G]
        fv, fm = [1.] * len(G) + [.22] * len(G), [None] * (2 * len(G))
        for a, b in bd:
            F2 += [(b, a, a + n), (b, a + n, b + n)]
            fv += [1.7, 1.7]; fm += [rim, rim]
        R = euler(*rot)
        y = P[:, 1] / r3[1]
        t = np.tile(np.clip(.5 + .5 * y, 0, 1), 2)
        self.put(bone, V2 @ R.T + arr(c), F2, mat, t, np.tile(.75 + .4 * np.clip(.5 + .5 * y, 0, 1), 2), fv, fm, crease=crease, **{'rigid': True, **o})
        if rim is not None:   # gân viền nổi chạy dọc mép
            nxt = dict(bd)
            left = set(nxt)
            while left:
                s0 = next(iter(left)); loop = [s0]; left.discard(s0)
                while nxt.get(loop[-1]) in left:
                    loop.append(nxt[loop[-1]]); left.discard(loop[-1])
                if len(loop) < 3:
                    continue
                L = arr([P[i] + nrm[i] * th for i in loop + ([loop[0]] if nxt.get(loop[-1]) == s0 else [])])
                self._sweep(bone, L @ R.T + arr(c), np.full(len(L), rim_w * .5), np.full(len(L), rim_w * .5), None, 4, rim, np.linspace(0, 1, len(L)), np.full(len(L), 1.1), 0., 0, **{'rigid': True, **{q: v for q, v in o.items() if q in ('wf', 'flex')}})

    # ───────── Vải, màng ─────────

    def skirt(self, bone, y0, y1, r0, r1, mat, folds=9, amp=.018, rag=.12, th=.006, arc=(0, 360), depth=.75, seed=0, k=0, cz=0., rows=5, **o):
        """Vải quanh trục đứng từ y0 (trên) xuống y1, nếp gấp nhọn, gấu chẻ mũi."""
        rs = np.random.RandomState(seed)
        full = arc[1] - arc[0] >= 359
        n = max(4, int(round(folds * 2 * (arc[1] - arc[0]) / 360 * 1.4)))
        n += n % 2
        g = np.radians(arc[0] + (arc[1] - arc[0]) * np.arange(n + (0 if full else 1)) / n)
        w = np.where(np.arange(len(g)) % 2, -1, 1) * (.7 + .6 * rs.rand(len(g)))
        hem = np.where(np.arange(len(g)) % 2, rag * (.6 + .7 * rs.rand(len(g))), 0)
        V, t, v = [], [], []
        for i in range(rows):
            q = i / (rows - 1)
            r = r0 + (r1 - r0) * q ** .8 + amp * w * q ** .5
            y = y0 + (y1 + hem - y0) * q
            V.append(np.stack([np.sin(g) * r, y, cz + np.cos(g) * r * depth], 1)); t.append(np.full(len(g), q)); v.append((.75 + .35 * q) * np.where(w > 0, 1.25, .5))
        V, t, v = np.concatenate(V), np.concatenate(t), np.concatenate(v)
        F = [f[::-1] for f in grid_faces(rows, len(g), full)]
        nr = unit(V * [1, 0, 1 / depth] - [0, 0, cz])
        m = len(V)
        fv = [1.] * len(F) + [.45] * len(F)
        F = F + [(c + m, b + m, a + m) for a, b, c in F]
        self.put(bone, np.concatenate([V + nr * th * .5, V - nr * th * .5]), F, mat, np.tile(t, 2), np.tile(v, 2), fv, crease=30, **o)

    def membrane(self, bone, a, b, c, mat, flex, seed=0, th=.0045):
        """Màng cánh: tam giác võng, mép ngoài khoét vòm."""
        a, b, c = arr(a), arr(b), arr(c)
        nrm = unit(np.cross(b - a, c - a))
        V, t, v, R, T_ = [], [], [], 6, 9
        for i in range(R):
            for j in range(T_):
                q = j / (T_ - 1)
                e = .97 - .3 * np.sin(np.pi * q)
                r = (i / (R - 1)) * e
                V.append(a + ((b - a) * (1 - q) + (c - a) * q) * r + nrm * .03 * np.sin(np.pi * q) * r); t.append(r); v.append(.75 + .4 * (j % 2))
        F = grid_faces(R, T_, False)
        m = len(V)
        V = arr(V)
        self.put(bone, np.concatenate([V + nrm * th * .4, V - nrm * th * .4]), F + [(z + m, y + m, x + m) for x, y, z in F], mat, np.array(t * 2), np.array(v * 2), None, crease=20, flex=flex)

    # ───────── Gộp lưới ─────────

    def weights(self, p):
        """Trọng số da 4 xương cho từng góc của một khối."""
        n = p.L.shape[0] * 3
        L, W = p.L.reshape(-1, 3), np.zeros((n, 17))
        if p.wf:
            for b, v in p.wf(L, p.t.reshape(-1)).items():
                W[:, BI[b]] = v
            W = np.maximum(W, 0)
            z = W.sum(1) < 1e-5
            W[z, BI[p.bone]] = 1
        else:
            W[:, BI[p.bone]] = 1
            base, tail = (p.bone[:-2], p.bone[-2:]) if p.bone[-2] == '_' else (p.bone, '')
            if not p.rigid and base in TORSO:
                par, (ch, off) = TORSO[base]
                q = step(-.05, .05, L[:, 1] - off[1]) if ch != 'Head' else 0
                W[:, BI[ch]] += q; W[:, BI[p.bone]] -= q
                if par:
                    q = step(-.05, .05, -L[:, 1])
                    W[:, BI[par]] += q * W[:, BI[p.bone]]; W[:, BI[p.bone]] *= 1 - q
            elif not p.rigid and base in LIMB:
                ch, ln = LIMB[base]
                q = step(-.035, .035, -L[:, 1] - ln)
                W[:, BI[ch + tail]] += q; W[:, BI[p.bone]] -= q
        W /= W.sum(1, keepdims=True)
        J = np.argsort(-W, 1)[:, :4]
        w = np.take_along_axis(W, J, 1)
        w /= w.sum(1, keepdims=True)
        q = np.floor(w * 255 + .5).astype(int)
        q[:, 0] += 255 - q.sum(1)
        J = np.where(q == 0, 0, J)
        return J, q

    def mesh(self, only=None):
        """Gộp mọi khối (thế tạc): P, N, màu sRGB, (nhám, kim loại, sáng), mềm, J, W theo từng góc tam giác."""
        out = []
        for p in self.parts:
            if only and not only(p.bone):
                continue
            if self.detail < .7:   # bản nhìn từ xa: bỏ chi tiết nhỏ không sáng
                e = np.ptp(p.L.reshape(-1, 3), axis=0)
                if np.sort(e)[1] < .02 and p.S[:, :, 5].mean() < .3:
                    continue
            R, o = BIND[p.bone]
            P = p.P @ R.T + o
            m = len(P)
            fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
            fu = unit(fn)
            N = np.repeat(fu[:, None], 3, 1)
            if p.crease > 0:
                key = np.round(P.reshape(-1, 3) * 50000).astype(np.int64)
                _, inv = np.unique(key, axis=0, return_inverse=True)
                inv = inv.reshape(-1)
                order = np.argsort(inv, kind='stable')
                face = np.repeat(np.arange(m), 3)
                st = np.searchsorted(inv[order], np.arange(inv.max() + 2))
                cs = np.cos(np.radians(p.crease)) if p.crease < 180 else -2
                acc = np.zeros((m * 3, 3))
                for a, b in zip(st[:-1], st[1:]):
                    i = order[a:b]
                    ok = fu[face[i]] @ fu[face[i]].T > cs
                    acc[i] = ok @ fn[face[i]]
                N = unit(acc).reshape(m, 3, 3)
            J, W = self.weights(p)
            t = p.t.reshape(-1)
            fx = p.flex(p.L.reshape(-1, 3), t) if callable(p.flex) else np.full(m * 3, p.flex)
            out.append((P.reshape(-1, 3), N.reshape(-1, 3), p.S.reshape(-1, 6)[:, :3], p.S.reshape(-1, 6)[:, 3:], np.asarray(fx, float), J, W))
        return [np.concatenate(x) for x in zip(*out)]


def slab(s, *a, **o):
    s.slab(*a, **o)


def membrane(s, *a, **o):
    s.membrane(*a, **o)


SIDES = [('L', 1), ('R', -1)]


def lerp(a, b, t):
    """Trộn hai màu hex."""
    f = lambda i: int(round(((a >> i) & 255) * (1 - t) + ((b >> i) & 255) * t))
    return f(16) << 16 | f(8) << 8 | f(0)

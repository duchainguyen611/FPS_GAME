"""Ba Chiến Giáp của Đại Dịch: Hộ Vệ (đại kiếm), Lưỡi Kiếm (song kiếm), Lôi Kích (song rìu).

Giáp nhiều lớp dựng bằng cùng bộ khối SDF với quái; hoa văn trống đồng, chim Lạc, tia sét là lớp màu nét (op='paint').
Vũ khí thuộc xương bàn tay: chuôi ở (0, −0.075, 0), mũi vươn theo +Z, cạnh lưỡi quay về −Y (trước mặt khi chém).
"""
import numpy as np
from creatures import SIDES, M, arm, leg, lerp, slab, torso
from scipy.ndimage import gaussian_filter, map_coordinates, minimum_filter
from sdf import BIND, Mat, Sculpt, euler, spline

R_ = dict(rigid=True)


def _sculpt():
    try:
        return Sculpt(facet=True)
    except TypeError:
        return Sculpt()

INK = Mat(0x0a0c12, rough=.55, metal=.3)


def alloy(a, b, rough=.3, metal=.7, **_):
    """Giáp sơn sạch: màu mảng lớn, cạnh vát bắt sáng."""
    return Mat(a, b, rough=rough, metal=metal, det='plate')


# ───────── Khối riêng cho giáp và vũ khí ─────────

def fin(s, bone, pts, r0, r1, mat, k=.003, n=8, power=1., flat=.45, axis=(1, 0, 0), **o):
    """Vây / lông vũ cắt cạnh thoi, cong mượt: bẹp liên tục nên không lằn đốt."""
    P = spline(pts, n).astype(np.float32)
    u = np.linspace(0, 1, n + 1)
    rad = r1 + (r0 - r1) * (1 - u) ** power
    ax = np.array(axis, np.float32) / np.linalg.norm(axis)

    def f(p):
        best, bt = np.full(len(p), 9., np.float32), np.zeros(len(p), np.float32)
        for i in range(n):
            a, b = P[i], P[i + 1]
            ba = b - a
            h = np.clip((p - a) @ ba / max(float(ba @ ba), 1e-9), 0, 1)
            q = p - a - h[:, None] * ba
            e = ba / max(float(np.linalg.norm(ba)), 1e-9)
            side = ax - e * float(ax @ e)
            z = np.abs(q @ (side / max(float(np.linalg.norm(side)), 1e-6)))
            w = np.sqrt(np.maximum((q * q).sum(1) - z * z, 0))
            R = rad[i] + (rad[i + 1] - rad[i]) * h
            # tiết diện hình thoi: hai mặt phẳng gặp nhau ở sống
            d = np.maximum((w * flat + z - R * flat) / np.sqrt(1 + flat * flat), w - R)
            m = d < best
            best, bt = np.where(m, d, best), np.where(m, (i + h) / n, bt)
        return best, bt
    s.add(f, P.min(0) - r0, P.max(0) + r0, bone, mat, k, **o)
    s.prims[-1].swept = _swept(pts, r0, r1, power, flat, ax)


def _swept(pts, r0, r1, power, flat, ax, n=9):
    """Lưới của `fin`: tiết diện thoi quét dọc đường cong, mặt cắt sạch từ gốc tới chóp (da_giac.py dùng thẳng, khỏi dò từ SDF)."""
    P = spline(pts, n)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    Z = ax - T * (T @ ax)[:, None]
    Z /= np.linalg.norm(Z, axis=1, keepdims=True)
    W, u = np.cross(T, Z), np.linspace(0, 1, n + 1)
    r = (r1 + (r0 - r1) * (1 - u) ** power)[:, None]
    V = np.stack([P + W * r, P + Z * r * flat, P - W * r, P - Z * r * flat], 1).reshape(-1, 3)
    V = np.concatenate([V, [P[0] - T[0] * r0 * .5, P[-1] + T[-1] * r1 * 1.5]])
    F = [(j, (j + 1) % 4, 4 * n + 4) for j in range(4)] + [(4 * n + j, 4 * n + 5, 4 * n + (j + 1) % 4) for j in range(4)]
    for i in range(n):
        for j in range(4):
            a, b = 4 * i + j, 4 * i + (j + 1) % 4
            F += [(a, a + 4, b + 4), (a, b + 4, b)]
    F = np.array(F)
    if (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * V[F].mean(1)).sum() < 0:   # thể tích có dấu: quay mặt ra ngoài
        F = F[:, ::-1]
    return V, F, np.concatenate([np.repeat(u, 4), [0, 1]])


def emboss(s, bone, c, rot, f2, up, mat, i, k=.0008):
    """Chạm nổi theo hoa văn f2 trên tấm giáp thứ i: dày thêm `up` đúng theo mặt cong của tấm."""
    q = s.prims[i]
    C, R, g = np.array(c, np.float32), euler(*rot).astype(np.float32), q.f
    tl = (np.array([[x, y, z] for x in (q.lo[0], q.hi[0]) for y in (q.lo[1], q.hi[1]) for z in (q.lo[2], q.hi[2])]) - q.t) @ q.R

    def f(p):
        d, _ = g(p)
        z = (p - C) @ R
        e = f2(z[:, 0], z[:, 1])
        return np.maximum(np.maximum(e, d - up), -z[:, 2] - .002), np.clip(-e / .006, 0, 1)
    s.add(f, tl.min(0) - up, tl.max(0) + up, bone, mat, k, rigid=True)


def resize(s, bones, S, about=(0, 0, 0)):
    """Phóng mọi khối của một xương quanh điểm `about`: đầu, tay, chân to kiểu anh hùng hoạt hình."""
    A = np.array(about, np.float32)
    k = S if callable(S) else lambda y, S=np.array(S, np.float32) * np.ones(3, np.float32): S   # S(y): tỉ lệ đổi dọc theo xương
    ys = np.stack([np.broadcast_to(k(np.float32(y)), 3) for y in np.linspace(.12, -.5, 32)])
    m, S = float(ys.min()), ys.max(0)
    for q in s.prims:
        if not q.bone.startswith(bones):
            continue
        L = (np.array([[x, y, z] for x in (q.lo[0], q.hi[0]) for y in (q.lo[1], q.hi[1]) for z in (q.lo[2], q.hi[2])]) - q.t) @ q.R

        def wrap(g):
            def f(p):
                d, t = g(A + (p - A) / k(p[:, 1:2]))
                return d * m, t
            return f
        q.f = wrap(q.f)
        if q.swept:
            V = q.swept[0]
            q.swept = (A + (V - A) * k(V[:, 1:2]), *q.swept[1:])
        c = (A + (L - A) * S) @ q.R.T + q.t
        q.lo, q.hi = c.min(0), c.max(0)


def lift(s, i, dy):
    """Nâng đai, giáp hông và vạt vải (mọi khối xương Hips từ thứ i) lên `dy`: lộ đùi, chân trông dài hơn."""
    d = np.array([0, dy, 0], np.float32)
    for q in s.prims[i:]:
        if q.bone == 'Hips':
            q.f = (lambda g: lambda p: g(p - d))(q.f)
            q.lo, q.hi = q.lo + q.R @ d, q.hi + q.R @ d
            if q.swept:
                q.swept = (q.swept[0] + d, *q.swept[1:])


def grow(out, g):
    """Nới đường viền ra ngoài theo pháp tuyến cạnh."""
    V = np.array(out, float)
    n = len(V)
    area = sum(V[i - 1][0] * V[i][1] - V[i][0] * V[i - 1][1] for i in range(n))
    sg = 1 if area > 0 else -1
    res = []
    for i in range(n):
        a, b, c = V[i - 1], V[i], V[(i + 1) % n]
        n1, n2 = np.array([b[1] - a[1], a[0] - b[0]]), np.array([c[1] - b[1], b[0] - c[0]])
        n1, n2 = n1 / (np.linalg.norm(n1) + 1e-9), n2 / (np.linalg.norm(n2) + 1e-9)
        m = n1 + n2
        m = m / max(.55, float(m @ m) / 2)
        res.append(tuple(b + sg * g * m))
    return res


def mx(out, x):
    return [(x * u, v) for u, v in out]


def plate(s, bone, c, rot, out, h, mat, trim=None, g=.0075, bend=(0, 0), peak=0., bevel=.005, k=.002, th=.62, line=None, inset=.012, lw=.0021, **o):
    """Tấm giáp vát cạnh có viền kim loại lộ ra sau mép."""
    if trim is not None:
        g += .003   # viền đủ dày để đọc được từ xa
        s.poly(bone, c, rot, grow(out, g), h * th, trim, k, bend=bend, bevel=min(bevel, h * th * .8), **R_, **o)
    s.poly(bone, c, rot, out, h, mat, k, bend=bend, peak=peak, bevel=bevel, **R_, **o)
    if line is not None:
        etch(s, bone, c, rot, out, h + peak + .004, inset, lw, line, bend)


def _poly2(pt, V):
    d = np.full(len(pt), 1e9, np.float32)
    s = np.ones(len(pt), np.float32)
    for i in range(len(V)):
        a, b = V[i], V[i - 1]
        e, w = b - a, pt - a
        bb = w - e * np.clip((w @ e) / (e @ e), 0, 1)[:, None]
        d = np.minimum(d, (bb * bb).sum(1))
        c1, c2, c3 = pt[:, 1] >= a[1], pt[:, 1] < b[1], e[0] * w[:, 1] > e[1] * w[:, 0]
        s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)


def poly2d(pts, scale=1., at=(0, 0), rot=0.):
    c, q = np.cos(np.radians(rot)), np.sin(np.radians(rot))
    V = (np.array(pts, np.float32) @ np.array([[c, q], [-q, c]], np.float32) * scale + np.array(at, np.float32)).astype(np.float32)
    return lambda x, y: _poly2(np.stack([x, y], 1), V)


def line2d(pts, w):
    P = np.array(pts, np.float32)

    def f(x, y):
        p, d = np.stack([x, y], 1), 1e9
        for a, b in zip(P[:-1], P[1:]):
            e = b - a
            d = np.minimum(d, np.linalg.norm(p - a - e * np.clip((p - a) @ e / (e @ e), 0, 1)[:, None], axis=1))
        return d - w
    return f


def decal(s, bone, c, rot, half, depth, f2, mat, k=.0009):
    """Lớp màu nét (chạm khảm) chiếu theo trục z của `rot`; không đổi hình."""
    C, R, hx = np.array(c, np.float32), euler(*rot).astype(np.float32), np.array([half[0], half[1], depth], np.float32)

    def f(p):
        q = (p - C) @ R
        return np.maximum(f2(q[:, 0], q[:, 1]), np.abs(q[:, 2]) - depth), np.full(len(q), .5, np.float32)
    e = np.abs(R) @ hx
    s.add(f, C - e, C + e, bone, mat, k, op='paint')


def etch(s, bone, c, rot, out, z, inset, w, mat, bend=(0, 0), f2=None):
    """Đường khảm chạy song song mép tấm giáp, cách mép `inset` (hoặc hoa văn f2 cắt gọn trong tấm)."""
    C, R, V = np.array(c, np.float32), euler(*rot).astype(np.float32), np.array(out, np.float32)

    def f(p):
        q = (p - C) @ R
        d = _poly2(q[:, :2], V)
        d = np.abs(d + inset) - w if f2 is None else np.maximum(f2(q[:, 0], q[:, 1]), d + inset)
        return np.maximum(d, np.abs(q[:, 2] + bend[0] * q[:, 0] ** 2 + bend[1] * q[:, 1] ** 2 - z * .4) - z), np.full(len(q), .5, np.float32)
    m = np.abs(V).max(0)
    e = np.abs(R) @ np.array([m[0], m[1], z * 1.5 + abs(bend[0]) * m[0] ** 2 + abs(bend[1]) * m[1] ** 2])
    s.add(f, C - e, C + e, bone, mat, .0009, op='paint')


LAC = [(-.5, .02), (-.18, .045), (-.12, .11), (-.2, .3), (-.02, .22), (.1, .42), (.14, .2), (.3, .34), (.24, .12), (.5, .1), (.26, .03), (.46, -.06), (.2, -.04), (.1, -.1), (-.04, -.14), (-.1, -.03), (-.2, -.005)]   # chim Lạc bay, mỏ dài sang trái


def star2d(n, r0, r1):
    """Mặt trời n cánh giữa trống đồng."""
    def f(x, y):
        r, a = np.hypot(x, y), np.arctan2(x, y)
        u = np.abs((a * n / 6.2832 + .5) % 1 - .5) * 6.2832 / n * r
        return np.maximum(np.minimum(r - r0, u - np.clip((r1 - r) / (r1 - r0), 0, 1) * r0 * 3.1 / n), r - r1)
    return f


def sunmark(R):
    """Dấu mặt trời trống đồng với mũi nhọn kéo dài trên dưới (thêu giữa khố)."""
    a, b, c = star2d(8, R * .3, R * .85), rings2d([R * 1.12], R * .1), poly2d([(0, 1), (.2, 0), (0, -1), (-.2, 0)], R * 3)
    return lambda x, y: np.minimum(np.minimum(a(x, y), b(x, y)), np.maximum(c(x, y), R * 1.35 - np.hypot(x, y)))


def rings2d(rs, w):
    return lambda x, y: np.min([np.abs(np.hypot(x, y) - r) - w for r in rs], 0)


def saw2d(r0, r1, n):
    """Vành răng cưa trống đồng."""
    def f(x, y):
        r, a = np.hypot(x, y), np.arctan2(x, y)
        t = np.abs((a * n / 6.2832) % 1 - .5) * 2
        return np.maximum(np.maximum(r0 - r, r - (r0 + (r1 - r0) * t)), -1)
    return f


def birds2d(r, size, n):
    """Chim Lạc bay vòng ngược chiều kim đồng hồ."""
    B = poly2d(LAC, size)

    def f(x, y):
        a = np.arctan2(y, x)
        c = (np.floor(a * n / 6.2832) + .5) * 6.2832 / n
        ca, sa = np.cos(c), np.sin(c)
        return B(-(-x * sa + y * ca), x * ca + y * sa - r)
    return f


BRONZE = Mat(0x2a1a0c, 0x4a3014, rough=.5, metal=.6)


def drum(s, bone, c, rot, R, rim, face, glow, h=.012, birds=True, ink=BRONZE, boss=True):
    """Mặt trống đồng: viền nổi, lòng tối, mặt trời sáng giữa, vành răng cưa và chim Lạc."""
    n = euler(*rot) @ np.array([0, 0, 1.])
    C = np.array(c, float)
    s.cyl(bone, C - n * h, C + n * h, R * 1.06, R, rim, .002, .004, **R_)
    s.cyl(bone, C + n * h * .45, C + n * h * 2, R * .84, R * .88, ink, .001, .001, op='cut')
    if boss:
        s.cyl(bone, C, C + n * h * 1.05, R * .34, R * .26, face, .001, .002, **R_)
    f = tuple(C + n * h * .45)
    hf = (R * 1.1, R * 1.1)
    decal(s, bone, f, rot, hf, h * 1.2, rings2d([R * .43, R * .83], R * .032), face)
    decal(s, bone, f, rot, hf, h * 1.2, saw2d(R * .7, R * .81, 28), face)
    if birds:
        decal(s, bone, f, rot, hf, h * 1.2, birds2d(R * .56, R * .36, 6), face)
    else:
        decal(s, bone, f, rot, hf, h * 1.2, saw2d(R * .46, R * .66, 14), face)
    decal(s, bone, f, rot, hf, h * 1.8, star2d(12, R * .17, R * .41), glow)


def foil(s, bone, out, h, he, wd, mat, x0=0., k=.0015, taper=None, **o):
    """Lưỡi kim loại nằm trong mặt YZ (y, z): dày `h` ở lòng, mỏng dần còn `he` ở mép trong khoảng `wd`."""
    V = np.array(out, np.float32)

    def f(p):
        d2 = _poly2(p[:, 1:], V)
        u = np.clip(-d2 / wd, 0, 1)
        th = he + (h - he) * u
        dx = (np.abs(p[:, 0] - x0) - th) * .88
        return np.minimum(np.maximum(d2, dx), 0) + np.hypot(np.maximum(d2, 0), np.maximum(dx, 0)), 1 - u
    lo, hi = V.min(0), V.max(0)
    s.add(f, (x0 - h, lo[0], lo[1]), (x0 + h, hi[0], hi[1]), bone, mat, k, **{**R_, **o})


def side_decal(s, bone, f2, mat, depth=.05, half=(.3, .8), c=(0, 0, 0), k=.0009):
    """Khảm lên hai mặt lưỡi: f2(y, z)."""
    decal(s, bone, c, (0, 90, 90), half, depth, f2, mat, k)


def arc_pts(cy, cz, r, a0, a1, n):
    return [(cy + r * np.cos(a), cz + r * np.sin(a)) for a in np.radians(np.linspace(a0, a1, n))]


def bolt(s, bone, pts, r, mat, r1=None):
    """Tia sét gãy khúc nổi trên giáp."""
    P = [np.array(p, float) for p in pts]
    n = len(P) - 1
    for i in range(n):
        s.cap(bone, P[i], P[i + 1], r + ((r1 or r * .4) - r) * i / n, r + ((r1 or r * .4) - r) * (i + 1) / n, mat, .001, **R_)


def drop(s, bones):
    s.prims = [p for p in s.prims if not p.bone.startswith(bones)]


def fist(s, S, x, glove, armor, trim, glow, H=1., r=.021, open_=0.):
    """Nắm đấm ôm chuôi dọc trục Z qua (0, −0.075): bốn ngón xếp dọc chuôi, ngón cái khóa trên ngón trỏ."""
    N = f'Hand_{S}'
    s.cap(N, (0, .01, 0), (x * .012, -.05, .002), .036 * H, .036 * H, glove, .015)
    s.ell(N, (x * .018, -.052, 0), (.026 * H, .046 * H, .05 * H), glove, .012)
    o = open_
    for i in range(4):
        z = (.037 - .0245 * i) * H
        q = [(x * .036, -.058), (x * (.036 + .008 * o), -.098 - .008 * o), (x * (.012 + .02 * o), -.119 - .018 * o), (-x * (.022 - .02 * o), -.114 - .03 * o), (-x * (.036 - .012 * o), -.09 - .042 * o), (-x * (.03 - .004 * o), -.064 - .05 * o)]
        q = [np.array([a * H, -.075 + (b + .075) * H, z]) for a, b in q]
        for j in range(5):
            s.cap(N, q[j], q[j + 1], .0132 * H, .0128 * H, glove, .0025)
        # Vảy giáp từng đốt
        for j, w in ((0, .0135), (2, .0125)):
            m, d = (q[j] + q[j + 1]) / 2, q[j + 1] - q[j]
            up = np.array([d[1], -d[0], 0]) * x
            up = up / np.linalg.norm(up)
            up = up if up @ (m - np.array([0, -.075, z])) > 0 else -up
            ang = np.degrees(np.arctan2(up[1], up[0]))
            slab(s, N, m + up * .0105 * H, (.0062 * H, np.linalg.norm(d) * .56, .0108 * H), (0, 0, ang), armor, .004)
        s.ell(N, q[1] + np.array([x * .007, 0, 0]), (.012 * H, .012 * H, .0112 * H), trim, .002, **R_)
    t = [np.array(p) * H for p in ((x * .008, -.026, .036), (-x * .02, -.044, .056), (-x * .034, -.072, .054), (-x * .024, -.098, .05))]
    for j in range(3):
        s.cap(N, t[j], t[j + 1], .0155 * H, .0138 * H, glove, .004)
    slab(s, N, tuple((t[1] + t[2]) / 2 + np.array([-x * .008, .0, .008])), (.011, .019, .011), (0, 0, x * -24), armor, .004)
    # Mu bàn tay
    plate(s, N, (x * .047 * H, -.045, 0), (0, x * 90, 0), [(-.046, .034), (.046, .034), (.05, -.012), (.03, -.034), (-.03, -.034), (-.05, -.012)], .008, armor, trim, .005, bend=(3, 0), peak=.008)
    s.poly(N, (x * .061 * H, -.044, 0), (0, x * 90, 0), [(0, .017), (.013, 0), (0, -.017), (-.013, 0)], .004, glow, .001, **R_)
    s.shell(N, (0, .012, 0), (.05 * H, .046, .05 * H), .009, trim, .002, cuts=[(0, 1, 0, .012), (0, -1, 0, .012)], **R_)
    s.cyl(N, (0, -.02, 0), (0, .06, 0), .047 * H, .036 * H, glove, .003, .004, **R_)   # lấp đặc lòng vòng cổ tay, góc nhìn thứ nhất không thấy lỗ


def cloth_strip(s, bone, c, w, l, mat, edge, sign=1, rag=.09, seed=0, wf=None, flex=.7, tilt=8, bend=1.5, th=.007, split=0.):
    """Dải khố / vạt áo: lượn sóng, gấu rách, viền hai mép."""
    rs = np.random.RandomState(seed)
    ph = rs.rand(5) * 6.28
    C, R = np.array(c, np.float32), euler(-tilt * sign, 0, 0).astype(np.float32)

    def base(p):
        q = (p - C) @ R
        x, y = q[:, 0], -q[:, 1]
        t = np.clip(y / l, 0, 1)
        wave = .016 * t * np.sin(x * 30 / max(w, .05) * .16 + ph[0]) + .02 * t * np.sin(y * 13 + ph[1])
        z = q[:, 2] * sign + bend * x * x - wave * 1.
        W = w * (1 + .22 * t)
        hem = rag * np.abs(((x / w * 1.05 + ph[2]) % 1) - .5) * 2
        e = np.maximum(np.abs(x) - W, np.maximum(-y, y - l + hem))
        if split:
            e = np.maximum(e, split * np.clip((t - .35) * 1.6, 0, 1) - np.abs(x))
        return np.abs(z) - th, e, t, np.abs(x) - W

    def f(p):
        d, e, t, _ = base(p)
        return np.maximum(d, e * .8), t

    def g(p):
        d, e, t, m = base(p)
        return np.maximum(np.maximum(d, e * .8) - .004, np.maximum(-m - .013, t - .98)), t
    q = np.array([w * 1.3, l / 2 + .01, .05 + bend * w * w])
    m = C + R @ np.array([0, -l / 2, 0])
    e = np.abs(R) @ q
    fl = lambda L, t: np.clip(t, 0, 1) ** 1.3 * flex
    s.add(f, m - e, m + e, bone, mat, .003, flex=fl, wf=wf)
    if edge is not None:
        s.add(g, m - e, m + e, bone, edge, .0008, op='paint')
    return R


def hang_wf(y0, l):
    """Vạt đi theo hông, phần dưới nghiêng theo hai đùi."""
    def wf(L, t):
        side = np.clip(L[:, 0] / .12, -1, 1)
        low = np.clip((t - .3) / .7, 0, 1) * .45
        return {'Hips': 1 - low, 'UpperLeg_L': low * np.clip(.5 + side * .5, 0, 1), 'UpperLeg_R': low * np.clip(.5 - side * .5, 0, 1)}
    return wf


def st(a, b, x):
    """Chuyển mượt 0 → 1 khi x đi từ a tới b (a > b cũng được)."""
    q = np.clip((x - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)


def legs_share(L, low):
    """Phần gấu vải nghiêng theo đùi cùng bên để chân đá sau không đâm qua vải."""
    side = np.clip(.5 + L[:, 0] / .3, 0, 1)
    return {'UpperLeg_L': low * side, 'UpperLeg_R': low * (1 - side)}


def back_wf(L, t):
    """Áo choàng trên lưng: trên eo theo ngực, qua eo chuyển dần ngực → bụng → hông."""
    c, h = st(-.26, -.06, L[:, 1]), st(-.16, -.36, L[:, 1])
    low = .62 * st(-.36, -.82, L[:, 1])
    return {'Chest': c, 'Spine': np.clip(1 - c - h, 0, 1), 'Hips': h * (1 - low), **legs_share(L, h * low)}


def tail_wf(L, t):
    """Vạt cài trong thắt lưng: theo hông, gấu nghiêng nhẹ theo đùi."""
    low = .62 * st(-.04, -.5, L[:, 1])
    return {'Hips': 1 - low, **legs_share(L, low)}


def back(s, bone, xs, ys):
    """Dò mặt sau của thân: z ngoài cùng (hệ xương `bone`) tại từng (y, x); 9 = chỗ không có thân."""
    q = Sculpt()
    q.prims = [p for p in s.prims if p.bone in ('Hips', 'Spine', 'Chest') or p.bone[:8] in ('UpperLeg', 'LowerLeg')]
    R, o = BIND[bone]
    X, Y = np.meshgrid(xs, ys)
    P = np.stack([X, Y, np.full_like(X, -.5)], -1).reshape(-1, 3)
    on, hit = np.arange(len(P)), np.zeros(len(P), bool)
    for _ in range(90):
        d = q.dist((P[on] @ R.T + o).astype(np.float32))
        done = d < .0012
        hit[on[done]] = True
        P[on, 2] += np.where(done, 0, np.maximum(d * .9, .001))
        on = on[~done & (P[on, 2] < .02)]
        if not len(on):
            break
    return np.where(hit, P[:, 2], 9.).reshape(X.shape)


def cape(s, mat, edge, l, w0, w1, y0, cx=0., slant=0., tuck=.03, sink=.016, gap=.011, hug=.25, flare=.17, fold=.034, n=6.5, rag=.26, teeth=1.7, seed=2, flex=.9, th=.007, bone='Chest', wf=back_wf):
    """Áo choàng may theo lưng: mép trên (dài `tuck`) chìm `sink` vào trong giáp / thắt lưng, phần trên bám mặt lưng,
    qua chỗ lưng nhô nhất thì buông thẳng rồi xòe `flare` với nếp dọc; gấu xé dài ngắn. Trả về hàm z(x, y) của mặt vải."""
    ph, dx = np.random.RandomState(seed).rand(8) * 6.28, .008
    wide = lambda t: w0 + (w1 - w0) * t ** .8 + .014 * np.sin(np.pi * t)
    W = max(w0, w1) + abs(slant) + .03
    xs, ys = np.arange(cx - W, cx + W + dx, dx), np.arange(y0 + .02, y0 - l - .04, -dx)
    B = back(s, bone, xs, ys)

    def fill(M):   # ra ngoài hông: vải lượn nhẹ về trước ôm thân
        M = M.copy()
        for z in M:
            i = np.nonzero(z < 5)[0]
            if len(i):
                g = np.maximum(np.maximum(i[0] - np.arange(len(z)), np.arange(len(z)) - i[-1]), 0) * dx
                z[:] = np.interp(np.arange(len(z)), i, z[i]) + .3 * g + .9 * g * g
        return M
    top = int(np.searchsorted(-ys, -(y0 - tuck)))
    E = minimum_filter(B, (3, 5))
    E[:top] = E[top]
    E = gaussian_filter(fill(np.minimum.accumulate(E, 0)), (2.5, 2.), mode='nearest')
    inner = gaussian_filter(fill(np.where((B > 5).all(1, keepdims=True), E, B)), (1., 1.5), mode='nearest') + sink
    t = np.clip((y0 - ys) / l, 0, 1)[:, None]
    u = (xs[None] - cx - slant * t) / wide(t)
    A = fold * (.1 + .9 * st(.08, .75, t))
    Z = E - gap - flare * np.clip((t - hug) / (1 - hug), 0, 1) ** 1.5 - A * .8 + A * (2.5 / np.pi * np.arcsin(.94 * np.sin(np.clip(u, -1.2, 1.2) * n + ph[0] + .6 * t)))
    k = st(y0 - tuck, y0 - tuck - .035, ys)[:, None]
    Z = inner * (1 - k) + Z * k
    gy, gx = np.gradient(Z, dx)
    S = 1 / np.sqrt(1 + .7 * (gx * gx + gy * gy))
    at = lambda G, x, y: map_coordinates(G, [(ys[0] - y) / dx, (x - xs[0]) / dx], order=1, mode='nearest')

    def base(p):
        t = np.clip((y0 - p[:, 1]) / l, 0, 1)
        W = wide(t)
        x = p[:, 0] - cx - slant * t
        d = np.abs(p[:, 2] - at(Z, p[:, 0], p[:, 1])) * at(S, p[:, 0], p[:, 1]) - th
        hem = rag * np.abs(((x / W * teeth + ph[2]) % 1) - .5) * 2 * (.75 + .25 * np.sin(x / W * 2 + ph[3]))
        m = np.abs(x) - W
        return np.maximum(d, np.maximum(m, np.maximum(p[:, 1] - y0, (y0 - l + hem) - p[:, 1])) * .75), m, t

    def f(p):
        d, _, t = base(p)
        return d, t

    def g(p):
        d, m, t = base(p)
        return np.maximum(d - .004, -m - .015), t
    lo, hi = (xs[0] + .02, y0 - l, Z.min() - .01), (xs[-1] - .02, y0, Z.max() + .01)
    s.add(f, lo, hi, bone, mat, .002, wf=wf, flex=lambda L, t: np.clip((t - .25) / .75, 0, 1) ** 1.2 * flex)
    if edge is not None:
        s.add(g, lo, hi, bone, edge, .0009, op='paint')
    return lambda x, y: float(at(Z, np.array([x], float), np.array([y], float))[0])


# ───────── Đầu mặt nạ dùng chung ─────────

def heroic(s, head=1.18, arm=1.14, foot=1.14):
    """Tỉ lệ anh hùng: đầu, cẳng tay to; ống chân nở ở bắp rồi thon về cổ chân, bàn chân gọn cho chân trông dài."""
    def shin(y):
        q = np.clip((-y - .16) / .22, 0, 1)
        w = foot * (1 - .13 * q * q * (3 - 2 * q))
        return np.concatenate([w, np.ones_like(w), w], 1) if np.ndim(w) == 2 else np.array([w, 1, w], np.float32)
    resize(s, ('Head',), head, (0, -.02, 0))
    resize(s, ('LowerArm',), (arm, 1, arm))
    resize(s, ('LowerLeg',), shin)
    resize(s, ('Foot',), (foot * .957, .94, foot * .92), (0, -.075, 0))


def helm(s, P, dark, trim, eye, vents=2, line=None, brow=1., jaw=1., keel=.012, slit=None, wide=1.):
    H = 'Head'
    s.ell(H, (0, .108, -.012), (.09, .108, .1), dark, .02)
    s.ell(H, (0, .142, -.018), (.103, .108, .12), P, .006)
    s.ell(H, (0, .062, .118), (.082 * wide, .098, .075), dark, .006, op='cut')
    s.ell(H, (0, .08, .03), (.074, .09, .066), INK, .006)
    for x in (1, -1):
        # Mặt nạ hai mảnh gặp nhau thành sống mũi
        fp = [(-.049, .05), (-.012, .034), (.052, .054), (.056, -.004), (.024, -.038 * jaw), (-.03, -.061 * jaw), (-.049, -.055 * jaw)]
        plate(s, H, (x * .0385, .056, .106), (-5, x * 40, 0), mx(fp, x), .009, P, trim, .004, bend=(2.5, 0), peak=keel, bevel=.004, line=None)
        # Khe thở xếch như hàm răng, khoét sâu và viền sáng nhẹ
        for i in range(vents):
            y = .003 - i * .021
            q = mx([(-.041 + .003 * i, y - .01), (.036 - .009 * i, y + .004), (.028 - .008 * i, y + .0125), (-.041 + .003 * i, y + .0)], x)
            s.poly(H, (x * .0385, .056, .106), (-5, x * 40, 0), q, .03, INK, .001, bend=(2.5, 0), bevel=.0005, op='cut')
        # Mắt xếch nằm sâu dưới chân mày
        s.poly(H, (x * .04, .113, .095), (0, x * 24, 0), mx([(-.03, -.018), (.0, -.013), (.036, .008), (.042, .026), (.004, .013), (-.026, .0)], x), .006, eye, .001, bevel=.002, **R_)
        # Chân mày gồ
        plate(s, H, (x * .044, .139, .106), (-22, x * 30, x * 16), mx([(-.052, -.02), (-.01, -.017), (.056, -.006), (.066, .02), (.01, .022), (-.046, .01)], x), .012 * brow, P, trim, .0045, bend=(3, 0), peak=.008, bevel=.004)
        # Má và quai hàm
        plate(s, H, (x * .093, .07, .035), (0, x * 76, x * -4), mx([(-.046, .06), (.04, .066), (.05, .004), (.016, -.04), (-.03, -.052), (-.052, -.014)], x), .009, P, trim, .005, bend=(2, 0), peak=.008, bevel=.004)


def body(s, m, P, trim, W=1.2, D=1.12, waist=1.02, bulk=1.05, hips=1., T=1.05, C=1.1, A=1.05, F=1.05, foot=1.1, neck=True):
    """Lớp áo lót tối: chỉ lộ ở khe giữa các tấm giáp."""
    torso(s, m, W=W, D=D, waist=waist, bulk=bulk, hips=hips, abs_=False)
    arm(s, m, A=A, F=F, tendon=False)
    drop(s, ('Hand',))
    leg(s, m, T=T, C=C, foot=foot, toes=0)


def greave(s, S, x, P, Q, trim, glow, k=1., ridge=.02, knee=1., spur=True, line=None):
    """Đùi, gối, ống chân, giày thép."""
    U, L, F = f'UpperLeg_{S}', f'LowerLeg_{S}', f'Foot_{S}'
    plate(s, U, (x * .022, -.19, .084 * k), (-3, x * 14, 0), mx([(-.06, .1), (.066, .12), (.074, -.02), (.05, -.13), (0, -.16), (-.052, -.12)], x), .011, P, trim, bend=(4, .3), peak=.014, line=line)
    plate(s, U, (x * .09 * k, -.18, -.0), (0, x * 90, 0), mx([(-.066, .12), (.066, .12), (.06, -.09), (0, -.14), (-.06, -.09)], x), .01, Q, trim, bend=(4, .2), peak=.01)
    plate(s, U, (x * .012, -.185, -.078 * k), (3, 180, 0), [(-.062, .1), (.062, .1), (.052, -.12), (-.052, -.12)], .009, Q, None, bend=(4, .2), peak=.008)
    # Gối: hai lớp, đá sáng giữa
    kn = [(-.045, .038), (0, .078), (.045, .038), (.054, -.012), (0, -.066), (-.054, -.012)]
    plate(s, L, (0, .012, .074 * k), (-6, 0, 0), [(a * 1.12 * knee, b * knee) for a, b in kn], .013, trim, None, bend=(5, 2), peak=.02)
    plate(s, L, (0, .012, .09 * k), (-6, 0, 0), [(a * .72 * knee, b * .72 * knee) for a, b in kn], .012, P, INK, .005, bend=(5, 2), peak=.018)
    s.poly(L, (0, .013, .09 * k + .026), (-6, 0, 0), [(0, .024), (.013, 0), (0, -.026), (-.013, 0)], .005, glow, .001, peak=.005, **R_)
    for a in (1, -1):
        fin(s, L, [(a * .05 * knee, .02, .06), (a * .076 * knee, .045, .03), (a * .08 * knee, .085, -.01)], .017, .002, trim, .003, n=6, flat=.5, axis=(1, 0, 0), **R_)
    # Ống chân gồ sống giữa
    plate(s, L, (0, -.215, .058 * k), (3, 0, 0), [(-.052, .13), (0, .165), (.052, .13), (.062, .0), (.048, -.17), (-.048, -.17), (-.062, .0)], .013, P, trim, bend=(5.5, .1), peak=ridge, line=line)
    s.poly(L, (0, -.2, .092 * k), (3, 0, 0), [(0, .1), (.0085, .03), (0, -.13), (-.0085, .03)], .007, glow, .001, **R_)
    for a in (1, -1):
        plate(s, L, (a * .05 * k, -.2, -.012), (0, a * 84, 0), mx([(-.05, .13), (.05, .14), (.056, .0), (.044, -.165), (-.046, -.165)], a), .011, Q, trim, .005, bend=(4, .2), peak=.01)
    plate(s, L, (0, -.2, -.066 * k), (0, 180, 0), [(-.05, .13), (.05, .13), (.044, -.165), (-.044, -.165)], .011, Q, trim, bend=(4, .2), peak=.012)
    if spur:
        for i in range(2):
            fin(s, L, [(0, -.1 - .09 * i, -.075 * k), (0, -.075 - .09 * i, -.12 * k), (0, -.01 - .09 * i, -.155 * k)], .021, .0015, trim, .004, n=6, flat=.5, axis=(1, 0, 0), **R_)
    s.shell(L, (0, -.385, -.004), (.062 * k, .05, .066 * k), .012, trim, .002, cuts=[(0, 1, 0, .014), (0, -1, 0, .014)], **R_)
    # Giày: ba lá chồng + mũi vát
    sole = [(-.044, -.1), (.044, -.1), (.05, -.03), (.06, .08), (.044, .165), (0, .215), (-.044, .165), (-.06, .08), (-.05, -.03)]
    sole = [(u * k, v) for u, v in sole]
    s.ell(F, (0, -.012, -.035), (.054 * k, .06, .062), Q, .01)
    s.ell(F, (0, -.04, .052), (.054 * k, .035, .118), Q, .01)
    s.poly(F, (0, -.056, 0), (90, 0, 0), sole, .009, Q, .004, bevel=.004, **R_)
    s.poly(F, (0, -.068, 0), (90, 0, 0), grow(sole, .005), .007, trim, .002, bevel=.003, **R_)
    plate(s, F, (0, .025, .066), (-60, 0, 0), [(-.054 * k, .06), (.054 * k, .06), (.056 * k, -.03), (0, -.062), (-.056 * k, -.03)], .01, P, trim, .006, bend=(6, 0), peak=.014)
    plate(s, F, (0, -.011, .137), (-68, 0, 0), [(-.054 * k, .06), (.054 * k, .06), (.038 * k, -.03), (0, -.072), (-.038 * k, -.03)], .01, P, trim, .006, bend=(6, 0), peak=.018)
    for a in (1, -1):
        plate(s, F, (a * .05 * k, .0, -.03), (0, a * 80, 0), mx([(-.04, .035), (.03, .045), (.045, -.01), (.03, -.04), (-.035, -.04)], a), .008, P, trim, .004, bend=(4, 0), peak=.008)

def tassets(s, P, Q, trim, line=None, span=112, n=3, l=.13, w=.062, y=.03, flare=1., rows=2):
    """Váy giáp hông: lá xếp hai hàng quanh hai bên."""
    for x in (1, -1):
        for i in range(n):
            a = 34 + i * (span / max(1, n - 1)) if n > 1 else 80
            c = np.radians(a)
            n_ = (.85, .93, 1.)[min(i, 2)]   # lá trước ngắn để lộ đùi
            for r in range(rows - 1, -1, -1):
                yy = y - .085 * n_ - r * .1 * n_
                rr = (.196 + .02 * r * flare, .166 + .018 * r * flare)
                plate(s, 'Hips', (x * np.sin(c) * rr[0], yy, np.cos(c) * rr[1]), (-9 * flare, x * a, 0), [(-w, l * n_ * .5), (w, l * n_ * .5), (w * 1.08, -l * n_ * .28), (0, -l * n_ * .55), (-w * 1.08, -l * n_ * .28)], .009, P if r == 0 else Q, trim, .0065, bend=(3, 0), peak=.012, line=line, inset=.012)


# ───────────── Hộ Vệ ─────────────

def greatsword(s, S, blue, gold, glow, steel):
    """Đại kiếm 1,35 m: bản rộng, lòng tối có mạch lửa vàng, sống lưng vàng, mặt trống đồng ở chắn tay."""
    N, y = f'Hand_{S}', -.075
    grip = Mat(0x1a1218, 0x33242c, rough=.8, det='cloth')
    # Chuôi thẳng, đều, đủ hai bàn tay: tâm tay phải z = 0, tâm tay trái z = -0,135, núm bắt đầu ở -0,225
    s.cyl(N, (0, y, -.23), (0, y, .1), .021, .021, grip, .002, .002, **R_)
    for z in (.074, -.0675, -.21):
        s.cyl(N, (0, y, z - .005), (0, y, z + .005), .0218, .0218, gold, .001, .001, **R_)
    s.cyl(N, (0, y, -.27), (0, y, -.225), .025, .032, gold, .003, .006, **R_)
    s.horn(N, [(0, y, -.26), (0, y, -.295), (0, y, -.33)], .023, .002, gold, .004, n=4, **R_)
    s.ell(N, (0, y, -.248), (.036, .013, .013), glow, .002, **R_)
    Y = lambda pts: [(y + a, b) for a, b in pts]
    # Thân lưỡi
    body_ = Y([(-.07, .15), (-.092, .23), (-.082, .4), (-.09, .72), (-.098, 1.02), (-.084, 1.14), (.018, 1.36), (.05, 1.18), (.062, .98), (.056, .5), (.064, .25), (.056, .15)])
    foil(s, N, body_, .0135, .0042, .042, steel)
    # Sống lưng vàng có gai gãy
    foil(s, N, Y([(.036, .16), (.044, .92), (.03, 1.17), (.056, 1.12), (.072, .97), (.094, .9), (.068, .84), (.066, .62), (.086, .55), (.063, .5), (.068, .2)]), .0155, .006, .012, gold)
    # Lòng kiếm khoét tối + mạch sáng
    core = Y([(-.036, .2), (-.03, .95), (-.008, 1.12), (.018, .95), (.02, .2)])
    side_decal(s, N, poly2d(core), Mat(0x10131c, 0x1c2230, rough=.4, metal=.6), half=(.3, 1.4))
    for a, b in ((.24, .4), (.43, .59), (.62, .78), (.81, .93)):
        foil(s, N, Y([(-.02, a), (-.026, a + .03), (-.024, b - .02), (-.01, b), (.006, b - .03), (.008, a + .02)]), .0165, .013, .006, glow)
    side_decal(s, N, poly2d(Y([(-.022, .97), (-.01, 1.09), (.004, .97), (-.01, .94)])), glow, half=(.3, 1.4))
    side_decal(s, N, line2d(Y([(-.046, .19), (-.04, .98), (-.012, 1.16)]), .0016), gold, half=(.3, 1.4))
    side_decal(s, N, line2d(Y([(.028, .19), (.028, .96), (-.012, 1.16)]), .0016), gold, half=(.3, 1.4))
    # Chắn tay hình cánh chim Lạc
    foil(s, N, Y([(-.03, .09), (-.12, .1), (-.185, .16), (-.2, .235), (-.155, .18), (-.105, .175), (-.06, .2), (0, .185), (.06, .2), (.105, .175), (.15, .18), (.19, .23), (.178, .155), (.12, .1), (.03, .09)]), .026, .009, .022, gold)
    foil(s, N, Y([(-.03, .105), (-.115, .118), (-.16, .16), (-.1, .155), (0, .165), (.1, .155), (.155, .16), (.115, .118), (.03, .105)]), .029, .02, .012, blue)
    for q in (1, -1):
        drum(s, N, (q * .028, y, .137), (0, q * 90, 0), .043, gold, gold, glow, h=.008, birds=False)


def guardian():
    """Hộ Vệ: pháo đài đứng: giáp xanh thẫm viền vàng, khiên vai trái cao tới mang tai, mặt trống đồng giữa ngực, mào đỏ, áo choàng rách."""
    s = _sculpt()
    m = M(0x18223a, 0x0a0e18, 0xffb21c, det='cloth', rough=.8)
    P = alloy(0x1b46a4, 0x3a74e0, rough=.34, metal=.62)
    Q = alloy(0x10255a, 0x1d3f8c, rough=.42, metal=.62)
    gold = alloy(0xb07a28, 0xffd06a, rough=.27, metal=.92)
    glow = Mat(0xffa010, 0xffd860, rough=.35, glow=.95)
    eye = Mat(0xffb428, 0xffe89a, rough=.3, glow=1.)
    steel = alloy(0x9aa8ba, 0xf0f6ff, rough=.2, metal=.92)
    red = Mat(0xb81a2c, 0x5c0c1a, rough=.88, det='cloth')
    redd = Mat(0x5a0c18, 0x8e1626, rough=.9, det='cloth')
    body(s, m, P, gold, W=1.26, D=1.16, waist=1.12, bulk=1.15, hips=1.08, T=1.26, C=1.38, A=1.12, F=1.12, foot=1.25)
    lining = len(s.prims)
    C = 'Chest'
    # Áo giáp ngực: vỏ xanh, hai mảng ngực vát, xương đòn vàng, mặt trống đồng
    s.ell(C, (0, .085, -.004), (.222, .2, .165), Q, .012)
    for x in (1, -1):
        plate(s, C, (x * .112, .13, .15), (-9, x * 25, 0), mx([(-.1, .085), (.03, .1), (.112, .075), (.13, -.0), (.085, -.085), (-.04, -.118), (-.1, -.085)], x), .015, P, gold, .008, bend=(2.2, .8), peak=.026, bevel=.007, line=gold, inset=.014)
        plate(s, C, (x * .126, .178, .158), (-22, x * 26, x * 10), mx([(-.075, .024), (.08, .034), (.1, .008), (.06, -.024), (-.07, -.03)], x), .011, gold, None, bend=(2, 0), peak=.01)
        plate(s, C, (x * .19, .02, .055), (0, x * 72, x * -6), mx([(-.07, .1), (.06, .11), (.066, -.05), (.0, -.12), (-.066, -.08)], x), .012, P, gold, .006, bend=(3, .4), peak=.014)
        plate(s, C, (x * .1, .115, -.155), (4, 180 - x * 16, 0), [(-.105, .13), (.105, .13), (.11, -.02), (.06, -.13), (-.06, -.13), (-.11, -.02)], .014, P, gold, .007, bend=(1.6, .5), peak=.018, line=gold, inset=.014)
        for i in range(3):   # khe tản nhiệt sáng bên sườn
            s.cap(C, (x * (.115 + .012 * i), .012 - .03 * i, .168 - .012 * i), (x * (.18 - .004 * i), .034 - .03 * i, .118 - .012 * i), .0062, .003, glow, .001, **R_)
    drum(s, C, (0, .1, .21), (-4, 0, 0), .092, gold, gold, glow, h=.017)
    # Cổ giáp cao
    s.shell(C, (0, .235, -.01), (.135, .07, .125), .012, P, .003, cuts=[(0, 1, 0, .036), (0, -1, 0, .04), (0, .55, .83, .075)], **R_)
    s.shell(C, (0, .235, -.01), (.137, .072, .127), .0145, gold, .002, cuts=[(0, 1, 0, .042), (0, -1, 0, -.026), (0, .55, .83, .082)], **R_)
    # Bụng: bốn lá xếp như vảy
    for i in range(4):
        y = .165 - i * .062
        plate(s, 'Spine', (0, y, .128 - .003 * i), (7, 0, 0), [(-.125 + i * .008, .034), (0, .024), (.125 - i * .008, .034), (.115 - i * .008, -.018), (0, -.048), (-.115 + i * .008, -.018)], .01, P if i % 2 == 0 else Q, gold, .005, bend=(4.2, 0), peak=.014)
    # Vai: phải ba tầng vảy có gai, trái khiên lớn mặt trống
    for S, x in SIDES:
        U = f'UpperArm_{S}'
        big = S == 'L'
        s.ell(U, (x * .012, .0, 0), (.112, .1, .118), Q, .01, **R_)
        for j, (y, w, d) in enumerate(((-.1, .1, .1), (-.045, .118, .118))):
            s.shell(U, (x * .02, y + .02, 0), (w, .095, d + .012), .011, P if j else Q, .002, rot=(0, 0, x * -14), cuts=[(0, -1, 0, .018), (-x, 0, 0, .03)], **R_)
            s.shell(U, (x * .02, y + .02, 0), (w + .004, .099, d + .016), .0125, gold, .002, rot=(0, 0, x * -14), cuts=[(0, -1, 0, .022), (0, 1, 0, -.004), (-x, 0, 0, .034)], **R_)
        # Mái vai: mặt ngoài, trước, sau, trên
        k = 1.2 if big else 1.
        for a, wd, y0 in ((90, .115, .02), (22, .088, .018), (158, .088, .018)):
            c = np.radians(a)
            plate(s, U, (x * (.02 + np.sin(c) * .128 * k), .035, np.cos(c) * .138 * k), (24 if a != 90 else 24, x * a, 0), mx([(-wd * k, .07 * k), (wd * k, .07 * k), (wd * 1.12 * k, -.03), (wd * .5, -.085 * k), (-wd * .5, -.085 * k), (-wd * 1.12 * k, -.03)], x), .014, P, gold, .008, bend=(1.5, 0), peak=.018, bevel=.007, line=gold, inset=.014)
        slab(s, U, (x * .025, .118 * k, 0), (.085 * k, .016, .105 * k), (0, 0, x * -10), P, .01, taper=.82)
        slab(s, U, (x * .025, .105 * k, 0), (.1 * k, .011, .12 * k), (0, 0, x * -10), gold, .005)
        if big:
            # Tấm khiên dựng che cổ và khiên tròn trước vai
            plate(s, U, (x * .07, .2, -.0), (0, x * 90, 0), mx([(-.15, -.05), (-.165, .03), (-.12, .1), (-.03, .125), (.06, .2), (.1, .1), (.15, .03), (.14, -.05)], x), .012, P, gold, .009, bend=(2.2, 0), peak=.012, bevel=.006, line=gold, inset=.013)
            decal(s, U, (x * .085, .235, -.0), (0, x * 90, 0), (.12, .08), .04, poly2d(LAC, .17, (0, -.012)), gold)
            drum(s, U, (x * .182, .045, .02), (24, x * 90, 0), .066, gold, gold, glow, h=.014, birds=False)
        else:
            for z, l in ((.075, .8), (0, 1.15), (-.075, .9)):
                fin(s, U, [(x * .06, .11, z), (x * (.12 + .02 * l), .17 + .02 * l, z * 1.2), (x * (.12 + .02 * l), .2 + .1 * l, z * 1.35)], .032, .002, gold, .004, n=8, flat=.6, axis=(1, 0, 0), **R_)
            s.poly(U, (x * .168, .035, 0), (24, x * 90, 0), [(0, .045), (.026, 0), (0, -.05), (-.026, 0)], .006, INK, .001, peak=.004, **R_)
            s.poly(U, (x * .173, .035, 0), (24, x * 90, 0), [(0, .03), (.015, 0), (0, -.034), (-.015, 0)], .007, glow, .001, peak=.005, **R_)
        # Bắp tay + cẳng tay
        plate(s, U, (x * .062, -.2, 0), (0, x * 90, 0), mx([(-.05, .06), (.05, .06), (.046, -.06), (0, -.08), (-.046, -.06)], x), .01, Q, gold, .005, bend=(4, 0), peak=.012)
        L = f'LowerArm_{S}'
        for a, w, q, r in ((88, .058, P, 1.), (-10, .054, P, 1.), (180, .043, Q, .86), (-95, .037, Q, .86)):   # hai tấm trong lùi vào dưới hai tấm ngoài
            c = np.radians(a)
            plate(s, L, (x * np.sin(c) * .056 * r, -.135, np.cos(c) * .06 * r), (0, x * a, 0), mx([(-w, .095), (0, .122), (w, .095), (w * .98, .0), (w * .72, -.115), (-w * .72, -.115), (-w * .98, .0)], x), .012, q, gold, .006, bend=(4.5, 0), peak=.015, line=gold, inset=.011)
        for i in range(3):   # vây cánh chim ngoài cẳng tay
            fin(s, L, [(x * .066, -.16 + .052 * i, -.012), (x * .105, -.12 + .058 * i, -.03), (x * .125, -.03 + .068 * i, -.062)], .026, .002, gold if i == 1 else P, .003, n=7, flat=.4, axis=(0, .4, 1), **R_)
        s.poly(L, (x * .02, -.12, .092), (0, x * 10, 0), [(0, .07), (.0085, .0), (0, -.075), (-.0085, .0)], .007, glow, .001, **R_)
        drum(s, L, (x * .085, -.09, .03), (0, x * 72, 0), .031, gold, gold, glow, h=.009, birds=False)
        s.cyl(L, (0, -.14, 0), (0, -.262, 0), .056 - .004, .056 - .007, m.dark, .003, .003, **R_)   # bịt miệng ống giáp sát cổ tay
        s.shell(L, (0, -.245, 0), (.056, .05, .058), .01, gold, .002, cuts=[(0, 1, 0, .016), (0, -1, 0, .016)], **R_)
        greave(s, S, x, P, Q, gold, glow, k=1.24, knee=1.22, line=gold)
    # Hông
    s.shell('Hips', (0, .08, 0), (.186, .08, .15), .014, gold, .003, cuts=[(0, 1, 0, .024), (0, -1, 0, .024)], **R_)
    s.shell('Hips', (0, .08, 0), (.19, .08, .154), .014, Q, .002, cuts=[(0, 1, 0, .012), (0, -1, 0, .012)], **R_)
    tassets(s, P, Q, gold, line=gold, n=3, l=.17, w=.07)
    drum(s, 'Hips', (0, .078, .17), (0, 0, 0), .043, gold, gold, glow, h=.012, birds=False)
    R = cloth_strip(s, 'Hips', (0, .045, .162), .062, .425, red, gold, 1, rag=.07, seed=3, wf=hang_wf(0, .5))
    decal(s, 'Hips', tuple(np.array([0, .045, .162]) + R @ np.array([0, -.17, .01])), (-8, 0, 0), (.06, .13), .06, sunmark(.032), gold)
    cloth_strip(s, 'Hips', (0, .05, -.15), .1, .56, redd, gold, -1, rag=.16, seed=5, wf=hang_wf(0, .56))
    # Mũ: mặt nạ dữ, vương miện cánh chim, mào đỏ
    H = 'Head'
    helm(s, P, m.dark, gold, eye, line=gold)
    fin(s, H, [(0, .165, .125), (0, .215, .135), (0, .305, .1)], .026, .002, gold, .003, n=7, flat=.45, axis=(1, 0, 0), **R_)
    for x in (1, -1):
        for i, (dx, l) in enumerate(((.02, 1.), (.045, .92), (.07, .8))):
            fin(s, H, [(x * dx, .158 + .004 * i, .124 - .018 * i), (x * (dx + .05 * l), .2 + .004 * i, .112 - .03 * i), (x * (dx + .075 * l), .275 - .012 * i, .07 - .045 * i)], .022 - .003 * i, .002, gold, .003, n=7, flat=.42, axis=(.3, -.3, 1), **R_)
        s.cyl(H, (x * .098, .1, -.01), (x * .122, .1, -.012), .034, .029, gold, .002, .004, **R_)
        s.cyl(H, (x * .115, .1, -.012), (x * .126, .1, -.012), .016, .014, glow, .001, .002, **R_)
    s.poly(H, (0, .178, .137), (-14, 0, 0), [(0, .03), (.013, 0), (0, -.024), (-.013, 0)], .006, glow, .001, peak=.006, **R_)
    for i in range(8):   # mào đỏ: tám lá lớn chồng nhau từ trán ra gáy
        a = np.radians(-22 + i * 21)
        n = np.array([0, np.cos(a), -np.sin(a)])
        b = np.array([0, .14, -.018]) + n * np.array([0, .1, .115])
        l = .2 + .07 * np.sin((i + 1) / 9 * np.pi)
        back = np.array([0, -.25, -.8])
        fin(s, H, [b, b + (n * .75 + back * .18) * l * .55, b + (n * .72 + back * .62) * l], .044, .003, red if i % 2 else Mat(0xf0404c, 0xa81828, rough=.8), .003, n=7, power=.55, flat=.5, axis=(1, 0, 0), flex=lambda L, t: t * .4)
    s.horn(H, [(0, .24, .06), (0, .262, -.02), (0, .235, -.1), (0, .15, -.148)], .019, .015, gold, .003, n=12, **R_)
    # Tay
    fist(s, 'R', -1, m.dark, P, gold, glow, H=1.3)
    fist(s, 'L', 1, m.dark, P, gold, glow, H=1.3)   # nắm chuôi cùng tay phải: đối xứng gương, cùng trục chuôi
    greatsword(s, 'R', P, gold, glow, steel)
    lift(s, lining, .025)
    # Áo choàng đỏ: chui dưới gờ cổ áo gấp nếp chạy từ vai này sang vai kia, hai khóa trống đồng trên bả vai
    z = cape(s, red, gold, 1.03, .19, .35, .222, seed=4, n=6.5, fold=.034, flare=.15)
    for dy, w, m_ in ((-.006, .026, red), (-.034, .017, Mat(0x8e1220, 0xe03040, rough=.85, det='cloth'))):
        P_ = [(x, .2 + dy + .9 * x * x) for x in np.linspace(-.2, .2, 9)]
        s.horn(C, [(x, y, z(x, .165) + .004 + abs(x) ** 3 * 4) for x, y in P_], w, w, m_, .004, n=16)
    ring = lambda x, y: np.minimum(np.minimum(rings2d([.118, .108], .0022)(x, y), birds2d(.088, .05, 6)(x, y)), np.minimum(star2d(12, .02, .055)(x, y), saw2d(.112, .117, 40)(x, y)))
    decal(s, C, (0, -.16, -.3), (0, 180, 0), (.13, .13), .16, ring, Mat(0xd89a3a, rough=.5, metal=.5))
    for x in (1, -1):
        drum(s, C, (x * .15, .2, z(x * .15, .165) - .026), (-6, 180 - x * 16, 0), .042, gold, gold, glow, h=.013, birds=False)
    heroic(s, head=1.2, arm=1.14, foot=1.16)
    return s


# ───────────── Lưỡi Kiếm ─────────────

CHESTBOLT = [(.115, .075), (.02, .035), (.045, .02), (-.03, -.03), (-.012, -.04), (-.075, -.092), (.012, -.05), (-.008, -.036), (.07, .012), (.045, .026)]


def zap(s, bone, c, rot, pts, gold, glow, w=.006):
    """Tia sét chạm nổi trên tấm vừa đặt: viền vàng, lòng sáng."""
    i = len(s.prims) - 1
    emboss(s, bone, c, rot, poly2d(grow(pts, w)), .0035, gold, i)
    emboss(s, bone, c, rot, poly2d(pts), .0065, glow, i)


BOLT = [(-.02, .5), (.2, .5), (.06, .12), (.2, .12), (-.14, -.5), (-.02, -.06), (-.18, -.06)]


def twinblade(s, S, P, trim, glow, steel, dark):
    """Song kiếm 0,85 m: lưỡi cong nhẹ, cạnh chém ngọc sáng, sống khoét, chắn tay cánh én."""
    N, y = f'Hand_{S}', -.075
    Y = lambda pts: [(y + a, b) for a, b in pts]
    s.cyl(N, (0, y, -.12), (0, y, .08), .0155, .0165, dark, .002, .002, **R_)
    for i in range(5):
        s.cyl(N, (0, y, -.1 + i * .036), (0, y, -.093 + i * .036), .0182, .0182, trim, .001, .002, **R_)
    foil(s, N, Y([(-.016, -.115), (.016, -.115), (.03, -.15), (.012, -.2), (-.004, -.165), (-.022, -.15)]), .012, .004, .014, trim)
    # Cạnh chém: dải năng lượng ngọc
    foil(s, N, Y([(-.03, .12), (-.064, .2), (-.058, .4), (-.064, .62), (-.05, .78), (.012, .95), (.0, .7), (-.01, .3), (-.008, .12)]), .008, .004, .012, glow)
    foil(s, N, Y([(-.02, .1), (-.047, .2), (-.041, .4), (-.047, .61), (-.034, .755), (.012, .9), (.036, .76), (.03, .6), (.034, .4), (.027, .22), (.03, .1)]), .0115, .0045, .022, steel)
    # Sống kiếm có khấc và khe sáng
    foil(s, N, Y([(.012, .12), (.02, .4), (.014, .64), (.03, .79), (.044, .7), (.036, .58), (.05, .53), (.036, .47), (.04, .3), (.052, .26), (.036, .2), (.036, .12)]), .0135, .005, .012, P)
    for a, b in ((.16, .33), (.37, .53), (.57, .68)):
        foil(s, N, Y([(-.012, a), (-.016, a + .04), (-.012, b), (-.003, b - .04), (.0, a + .02)]), .0145, .011, .005, glow)
    side_decal(s, N, line2d(Y([(-.026, .13), (-.028, .4), (-.03, .62), (-.004, .82)]), .0011), dark, half=(.3, 1.))
    foil(s, N, Y([(-.02, .075), (-.09, .1), (-.135, .19), (-.075, .145), (-.02, .14), (.02, .14), (.07, .125), (.115, .065), (.06, .075), (.02, .07)]), .02, .006, .02, trim)
    foil(s, N, Y([(-.02, .088), (-.07, .11), (-.02, .128), (.02, .128), (.062, .108), (.02, .085)]), .0235, .016, .01, P)
    for q in (1, -1):
        s.poly(N, (q * .024, y, .108), (0, q * 90, 0), [(0, .019), (.022, 0), (0, -.019), (-.022, 0)], .005, glow, .001, peak=.004, **R_)


def blade():
    """Lưỡi Kiếm: sát thủ bạc ngọc: thân thon, vai cánh kiếm vút lên, mặt nạ khe sáng chữ V, đuôi mào và hai dải khăn bay."""
    s = _sculpt()
    m = M(0x14303a, 0x081418, 0x0dffdc, det='cloth', rough=.75)
    P = alloy(0xa4b4c0, 0xf4fcff, rough=.26, metal=.6, rust=.03)
    Q = alloy(0x143642, 0x2c6676, rough=.36, metal=.6)
    trim = alloy(0x3c8a96, 0xa2e6e6, rough=.24, metal=.85, rust=.03)
    glow = Mat(0x08e8c8, 0x9afff0, rough=.3, glow=.95)
    eye = Mat(0x3affe0, 0xc8fff8, rough=.3, glow=1.)
    steel = alloy(0xa8b8c4, 0xf6feff, rough=.16, metal=.92, rust=0.)
    dark = Mat(0x0e1c22, 0x1c363e, rough=.7, det='cloth')
    jade = Mat(0x0a9478, 0x064a40, rough=.85, det='cloth')
    body(s, m, P, trim, W=1.06, D=1.02, waist=.86, bulk=.9, hips=.9, T=1., C=1., A=.92, F=.92, foot=1.)
    lining = len(s.prims)
    C, H = 'Chest', 'Head'
    s.ell(C, (0, .085, -.004), (.182, .19, .142), Q, .012)
    for x in (1, -1):
        # Ngực hai lớp gặp nhau thành sống nhọn, xẻ chữ V sáng
        plate(s, C, (x * .082, .118, .135), (-8, x * 30, 0), mx([(-.082, .075), (.02, .105), (.1, .09), (.115, .01), (.05, -.07), (-.082, -.125)], x), .013, P, trim, .0065, bend=(2.2, .8), peak=.026, line=trim, inset=.012)
        plate(s, C, (x * .1, .175, .148), (-18, x * 32, x * 14), mx([(-.075, .012), (.02, .042), (.1, .046), (.09, .0), (.0, -.03), (-.062, -.03)], x), .011, P, trim, .005, bend=(2, 0), peak=.016)
        s.horn(C, [(x * .006, .035, .186), (x * .05, .068, .186), (x * .115, .118, .15), (x * .165, .165, .09)], .0085, .003, glow, .001, n=9, **R_)
        plate(s, C, (x * .15, .02, .05), (0, x * 70, x * -10), mx([(-.055, .08), (.055, .1), (.055, -.04), (-.01, -.13), (-.05, -.08)], x), .01, P, trim, .005, bend=(3, .4), peak=.014)
        plate(s, C, (x * .08, .12, -.13), (4, 180 - x * 20, 0), [(-.085, .12), (.085, .13), (.09, -.0), (.04, -.15), (-.05, -.12), (-.09, -.0)], .012, P, trim, .006, bend=(1.6, .5), peak=.02, line=trim, inset=.012)
        s.cap(C, (x * .02, -.02, -.155), (x * .035, .2, -.158), .006, .004, glow, .001, **R_)
    drum(s, C, (0, .135, .192), (-10, 0, 0), .062, trim, trim, glow, h=.014, ink=Mat(0x0a2028, 0x12323c, rough=.4, metal=.5), birds=False)
    # Cổ áo xẻ cao
    s.shell(C, (0, .235, -.01), (.112, .085, .108), .009, P, .003, cuts=[(0, -1, 0, .05), (0, 1, 0, .055), (0, .5, .87, .035)], **R_)
    s.shell(C, (0, .235, -.01), (.113, .087, .109), .0115, trim, .002, cuts=[(0, -1, 0, -.045), (0, 1, 0, .06), (0, .5, .87, .042)], **R_)
    # Bụng: lá nhọn xếp ngược
    for i in range(4):
        yy = .165 - i * .058
        plate(s, 'Spine', (0, yy, .106 - .003 * i), (7, 0, 0), [(-.092 + i * .008, .04), (0, .012), (.092 - i * .008, .04), (.07 - i * .006, -.012), (0, -.05), (-.07 + i * .006, -.012)], .009, P if i % 2 == 0 else Q, trim, .004, bend=(5, 0), peak=.016)
    for S, x in SIDES:
        U, L = f'UpperArm_{S}', f'LowerArm_{S}'
        s.ell(U, (x * .01, .0, 0), (.088, .085, .092), Q, .01, **R_)
        for j, (y, w) in enumerate(((-.07, .082), (-.02, .096))):
            s.shell(U, (x * .012, y + .02, 0), (w, .08, w + .008), .009, P, .002, rot=(0, 0, x * -16), cuts=[(0, -1, 0, .012), (-x, 0, 0, .03)], **R_)
            s.shell(U, (x * .012, y + .02, 0), (w + .003, .083, w + .011), .0105, trim, .002, rot=(0, 0, x * -16), cuts=[(0, -1, 0, .015), (0, 1, 0, -.002), (-x, 0, 0, .033)], **R_)
        # Cánh vai: ba lưỡi kiếm vút lên
        for z, k, a, o in ((.07, .82, 16, .0), (-.075, .92, -18, .0), (-.002, 1.22, 0, .012)):
            q = mx([(-.078, -.035), (-.066, .045), (-.012, .08), (.024, .15), (.068, .34), (.082, .185), (.128, .25), (.126, .12), (.162, .135), (.14, .02), (.1, -.06), (.02, -.075)], x)
            q = [(u * k, v * k) for u, v in q]
            plate(s, U, (x * (.045 + o), .05, z), (0, x * a, x * -14), q, .0115, P, trim, .007, bend=(1.2, 0), peak=.02, line=trim if k > 1 else None, inset=.013)
            s.poly(U, (x * (.045 + o) + x * .06 * k, .05 + .085 * k, z + .021 * k), (0, x * a, x * -20), [(0, .09 * k), (.0085, .0), (0, -.075 * k), (-.0085, .0)], .006, glow, .001, **R_)
        plate(s, U, (x * .102, .02, 0), (18, x * 90, 0), mx([(-.075, .05), (0, .085), (.075, .05), (.07, -.02), (0, -.085), (-.07, -.02)], x), .012, P, trim, .006, bend=(3, 0), peak=.022)
        s.poly(U, (x * .137, .02, 0), (18, x * 90, 0), [(0, .035), (.014, 0), (0, -.04), (-.014, 0)], .006, glow, .001, peak=.004, **R_)
        plate(s, U, (x * .05, -.19, 0), (0, x * 90, 0), mx([(-.04, .06), (.04, .06), (.038, -.05), (0, -.085), (-.038, -.05)], x), .009, P, trim, .004, bend=(5, 0), peak=.012)
        # Cẳng tay: vỏ thuôn + vây kiếm chĩa qua khuỷu
        for a, w, q in ((80, .045, P), (-15, .044, P), (180, .042, Q), (-100, .036, Q)):
            c = np.radians(a)
            plate(s, L, (x * np.sin(c) * .046, -.135, np.cos(c) * .05), (0, x * a, 0), mx([(-w, .085), (0, .122), (w, .085), (w * .9, .0), (w * .66, -.115), (-w * .66, -.115), (-w * .9, .0)], x), .01, q, trim, .005, bend=(5.5, 0), peak=.015, line=trim if q is P else None, inset=.0105)
        fin(s, L, [(x * .05, -.2, -.012), (x * .085, -.08, -.03), (x * .1, .06, -.06), (x * .088, .2, -.105)], .036, .002, P, .003, n=12, power=.8, flat=.28, axis=(1, 0, .25), **R_)
        s.horn(L, [(x * .066, -.19, -.0), (x * .101, -.07, -.024), (x * .113, .05, -.052)], .0075, .003, glow, .001, n=9, **R_)
        s.poly(L, (x * .016, -.12, .077), (0, x * 12, 0), [(0, .07), (.007, .0), (0, -.075), (-.007, .0)], .006, glow, .001, **R_)
        s.cyl(L, (0, -.14, 0), (0, -.262, 0), .046 - .004, .046 - .007, m.dark, .003, .003, **R_)   # bịt miệng ống giáp sát cổ tay
        s.shell(L, (0, -.245, 0), (.046, .05, .048), .008, trim, .002, cuts=[(0, 1, 0, .013), (0, -1, 0, .013)], **R_)
        greave(s, S, x, P, Q, trim, glow, k=1., knee=.95, ridge=.026, line=trim)
        # Vây gối
        fin(s, f'LowerLeg_{S}', [(0, -.02, .1), (0, .06, .128), (0, .15, .12)], .026, .002, P, .003, n=8, flat=.4, axis=(1, 0, 0), **R_)
        fist(s, S, x, m.dark, P, trim, glow, H=1.2)
        twinblade(s, S, P, trim, glow, steel, dark)
    s.shell('Hips', (0, .08, 0), (.156, .07, .126), .012, P, .003, cuts=[(0, 1, 0, .018), (0, -1, 0, .018)], **R_)
    s.shell('Hips', (0, .08, 0), (.158, .07, .128), .0135, trim, .002, cuts=[(0, 1, 0, .006), (0, -1, 0, .006)], **R_)
    drum(s, 'Hips', (0, .08, .145), (0, 0, 0), .034, trim, trim, glow, h=.011, ink=Mat(0x0a2028, rough=.4, metal=.5), birds=False)
    # Lá hông dài nhọn như lông đuôi chim
    for x in (1, -1):
        for a, l, w in ((38, .17, .05), (78, .25, .055), (118, .23, .052)):
            c = np.radians(a)
            plate(s, 'Hips', (x * np.sin(c) * .168, -.02 - l * .28, np.cos(c) * .142), (-10, x * a, 0), [(-w * .8, l * .42), (w * .8, l * .42), (w, l * .1), (0, -l * .62), (-w, l * .1)], .009, P, trim, .0055, bend=(3, 0), peak=.014, line=trim, inset=.012)
    R = cloth_strip(s, 'Hips', (0, .045, .138), .05, .475, jade, trim, 1, rag=.12, seed=8, wf=hang_wf(0, .5))
    decal(s, 'Hips', tuple(np.array([0, .045, .138]) + R @ np.array([0, -.17, .01])), (-8, 0, 0), (.05, .13), .06, sunmark(.028), trim)
    # Mũ thuôn: sống mào vút sau, cánh tai, khe mắt chữ V
    helm(s, P, m.dark, trim, eye, line=trim, keel=.018, jaw=1.05)
    foil(s, H, [(.15, .128), (.215, .13), (.27, .06), (.315, -.06), (.33, -.2), (.27, -.13), (.225, -.1), (.17, -.13), (.18, .0)], .013, .003, .03, P)
    foil(s, H, [(.2, .1), (.243, .05), (.283, -.06), (.3, -.15), (.262, -.08), (.225, .02)], .0165, .013, .006, glow)
    for x in (1, -1):
        plate(s, H, (x * .108, .15, -.02), (0, x * 82, 0), mx([(-.055, -.035), (-.02, .02), (.06, .1), (.17, .2), (.115, .07), (.05, -.02), (.0, -.05)], x), .009, P, trim, .005, peak=.012)
        s.poly(H, (x * .121, .195, -.075), (0, x * 82, x * -38), [(0, .06), (.0065, 0), (0, -.06), (-.0065, 0)], .006, glow, .001, **R_)
        fin(s, H, [(x * .012, .162, .13), (x * .05, .185, .118), (x * .105, .24, .06), (x * .13, .3, -.01)], .02, .002, trim, .003, n=9, flat=.4, axis=(0, -.3, 1), **R_)
    s.poly(H, (0, .172, .14), (-16, 0, 0), [(0, .042), (.013, 0), (0, -.03), (-.013, 0)], .006, glow, .001, peak=.006, **R_)
    # Đuôi mào
    hair = Mat(0x18b898, 0x0a5a4c, rough=.8)
    for i, (u, v, l, w) in enumerate(((0, .016, 1.1, .05), (.026, .0, .95, .04), (-.026, .0, 1., .04), (.012, -.022, .8, .038), (-.014, -.02, .74, .038))):
        fin(s, H, [(u * .6, .2 + v, -.13), (u * 1.6, .2 + v * 1.6, -.23), (u * 2.4, .07 + v, -.31 - v), (u * 3. + .01, -.11 * l, -.33 - v), (u * 3.6 - .02 * (i % 2), -.32 * l, -.29 - v * 2)], w, .002, jade if i % 2 else hair, .004, n=12, power=.55, flat=.5, axis=(1, 0, 0), flex=lambda L, t: t * .8)
    s.cyl(H, (0, .2, -.115), (0, .2, -.16), .04, .034, trim, .003, .005, **R_)
    lift(s, lining, .025)
    # Hai vạt đuôi cài trong thắt lưng, hai dải khăn cân hai bên cài dưới nẹp bạc ngang gáy
    for x in (1, -1):
        cape(s, jade, trim, .66, .064, .1, .118, cx=x * .074, slant=x * .05, tuck=.036, flare=.12, fold=.02, n=5, rag=.2, seed=11 + x, bone='Hips', wf=tail_wf)
    zs = [cape(s, jade, trim, 1.0, .056, .088, .214, cx=x * .082, slant=x * .06, tuck=.03, flare=.24, fold=.024, n=4, rag=.2, seed=21 + x, flex=1.) for x in (1, -1)]
    z = min(zs[0](.082, .17), zs[1](-.082, .17))
    plate(s, C, (0, .196, z - .004), (4, 180, 0), [(-.15, .012), (-.082, .03), (0, .016), (.082, .03), (.15, .012), (.156, -.012), (.082, -.026), (0, -.008), (-.082, -.026), (-.156, -.012)], .011, P, trim, .006, bend=(1.6, 0), peak=.01)
    for x in (1, -1):
        q = [(0, .034), (.021, 0), (0, -.044), (-.021, 0)]
        s.poly(C, (x * .082, .194, z - .012), (4, 180 - x * 10, 0), grow(q, .009), .008, trim, .001, bevel=.003, **R_)
        s.poly(C, (x * .082, .194, z - .02), (4, 180 - x * 10, 0), q, .007, P, .001, peak=.012, bevel=.002, **R_)
        s.poly(C, (x * .082, .196, z - .034), (4, 180 - x * 10, 0), [(0, .014), (.008, 0), (0, -.018), (-.008, 0)], .004, glow, .001, peak=.004, **R_)
    heroic(s, head=1.18, arm=1.16, foot=1.12)
    return s


# ───────────── Lôi Kích ─────────────

def waraxe(s, S, P, gold, glow, steel, dark):
    """Rìu Thiên Lôi: lưỡi trăng khuyết lớn, sừng trâu ở lưng rìu, tia sét nạm giữa, mũi giáo trên đỉnh."""
    N, y = f'Hand_{S}', -.075
    Y = lambda pts: [(y + a, b) for a, b in pts]
    s.cyl(N, (0, y, -.2), (0, y, .5), .0165, .0165, dark, .002, .002, **R_)
    for z in (-.1, -.06, .06, .1, .14, .18):
        s.cyl(N, (0, y, z - .004), (0, y, z + .004), .0195, .0195, gold, .001, .002, **R_)
    foil(s, N, Y([(-.02, -.19), (.02, -.19), (.036, -.225), (.0, -.3), (-.036, -.225)]), .016, .004, .016, gold)
    at = .37
    outer = arc_pts(-.0, at, .25, 118, 238, 16)
    cres = Y([(-.03, at + .06), (-.07, at + .08), (-.085, at + .15), (-.075, at + .25)] + outer[1:-1] + [(-.095, at - .235), (-.1, at - .14), (-.075, at - .075), (-.03, at - .055)])
    foil(s, N, cres, .0125, .004, .035, steel)
    inn = arc_pts(-.0, at, .205, 128, 232, 12)
    foil(s, N, Y([(-.03, at + .048), (-.08, at + .066), (-.105, at + .13)] + inn[1:-1] + [(-.105, at - .13), (-.08, at - .064), (-.03, at - .044)]), .0155, .009, .012, P)
    foil(s, N, Y([(a * .985, at + (b - at) * .985) for a, b in arc_pts(-.0, at, .212, 126, 234, 14)] + arc_pts(-.0, at, .197, 232, 128, 14)), .0168, .012, .004, gold)
    # Tia sét nạm sáng
    foil(s, N, Y([(-.045, at + .012), (-.115, at + .055), (-.1, at + .012), (-.185, at + .03), (-.105, at - .055), (-.12, at - .012), (-.045, at - .02)]), .0185, .014, .006, glow)
    for a in (150, 210):
        c = np.radians(a)
        side_decal(s, N, line2d(Y([(np.cos(c) * .11, at + np.sin(c) * .11), (np.cos(c) * .15, at + np.sin(c) * .125), (np.cos(c) * .15, at + np.sin(c) * .16), (np.cos(c) * .19, at + np.sin(c) * .175)]), .0035), glow, half=(.4, .8))
    # Lưng rìu: sừng trâu
    fin(s, N, [(0, y + .02, at), (0, y + .09, at + .012), (0, y + .165, at - .03), (0, y + .2, at - .12)], .04, .002, gold, .004, n=12, power=.8, flat=.55, axis=(1, 0, 0), **R_)
    slab(s, N, (0, y, at), (.024, .042, .058), (0, 0, 0), P, .008)
    slab(s, N, (0, y, at + .062), (.021, .034, .01), (0, 0, 0), gold, .004)
    slab(s, N, (0, y, at - .062), (.021, .034, .01), (0, 0, 0), gold, .004)
    foil(s, N, Y([(-.02, at + .07), (-.034, at + .11), (0, at + .235), (.034, at + .11), (.02, at + .07)]), .0145, .004, .02, steel)
    for q in (1, -1):
        drum(s, N, (q * .025, y, at), (0, q * 90, 0), .034, gold, gold, glow, h=.007, birds=False)


def thunder():
    """Lôi Kích: Thiên Lôi thấp bè, giáp đồng cam, sừng trâu lớn, tia sét chạm nổi khắp giáp, trống đồng lớn sau lưng."""
    s = _sculpt()
    m = M(0x241a30, 0x100a16, 0xff8c0f, det='cloth', rough=.8)
    P = alloy(0xb04a14, 0xf5842e, rough=.32, metal=.68, rust=.16)
    Q = alloy(0x38265e, 0x6246a4, rough=.4, metal=.6)
    gold = alloy(0xa87830, 0xffd67c, rough=.27, metal=.92)
    glow = Mat(0xff7a08, 0xffd050, rough=.3, glow=.95)
    eye = Mat(0xffa028, 0xffe8a0, rough=.3, glow=1.)
    steel = alloy(0xa09a94, 0xfff4e4, rough=.18, metal=.9, rust=.03)
    hornm = Mat(0x2a1a14, 0xe8d0a0, rough=.35, det='bone')
    dark = Mat(0x1a1014, 0x3a2420, rough=.8, det='cloth')
    purp = Mat(0x4e3a9a, 0x241a4c, rough=.88, det='cloth')
    rope = Mat(0x8a6a3c, 0xd8b070, rough=.9, det='cloth')
    body(s, m, P, gold, W=1.38, D=1.26, waist=1.32, bulk=1.25, hips=1.16, T=1.36, C=1.45, A=1.28, F=1.3, foot=1.35)
    lining = len(s.prims)
    C, H = 'Chest', 'Head'
    s.ell(C, (0, .075, .0), (.246, .2, .185), Q, .012)
    for x in (1, -1):
        plate(s, C, (x * .118, .13, .172), (-10, x * 25, 0), mx([(-.108, .085), (.03, .1), (.13, .08), (.15, .0), (.11, -.085), (.0, -.125), (-.108, -.07)], x), .016, P, gold, .0095, bend=(2., .8), peak=.026, bevel=.008)
        zap(s, C, (x * .118, .13, .172), (-10, x * 25, 0), mx(CHESTBOLT, x), gold, glow)
        plate(s, C, (x * .21, .015, .06), (0, x * 72, x * -6), mx([(-.075, .1), (.07, .11), (.075, -.06), (.0, -.12), (-.075, -.09)], x), .013, P, gold, .006, bend=(3, .4), peak=.016)
        plate(s, C, (x * .125, .1, -.165), (4, 180 - x * 18, 0), [(-.115, .14), (.115, .14), (.13, -.02), (.07, -.15), (-.07, -.15), (-.12, -.02)], .014, P, gold, .007, bend=(1.6, .5), peak=.016, line=gold, inset=.014)
    s.shell(C, (0, .225, -.01), (.16, .07, .14), .015, gold, .003, cuts=[(0, 1, 0, .03), (0, -1, 0, .025), (0, .5, .87, .1)], **R_)
    s.shell(C, (0, .235, -.01), (.142, .075, .128), .014, P, .003, cuts=[(0, 1, 0, .045), (0, -1, 0, .03), (0, .5, .87, .08)], **R_)
    for i in range(4):
        yy = .165 - i * .062
        plate(s, 'Spine', (0, yy, .15 - .002 * i), (6, 0, 0), [(-.145 + i * .006, .034), (0, .026), (.145 - i * .006, .034), (.135 - i * .006, -.02), (0, -.046), (-.135 + i * .006, -.02)], .011, P if i % 2 == 0 else Q, gold, .005, bend=(4, 0), peak=.014)
    # Trống đồng lớn trên lưng
    drum(s, C, (0, .08, -.225), (3, 180, 0), .175, gold, gold, glow, h=.026)
    for i in range(8):
        a = i / 8 * 6.283 + .39
        fin(s, C, [(np.sin(a) * .165, .08 + np.cos(a) * .165, -.222), (np.sin(a) * .215, .08 + np.cos(a) * .215, -.236), (np.sin(a + .1) * .285, .08 + np.cos(a + .1) * .285, -.262)], .024, .002, gold if i % 2 else P, .003, n=5, flat=.5, axis=(0, 0, 1), **R_)
    for S, x in SIDES:
        U, L = f'UpperArm_{S}', f'LowerArm_{S}'
        s.ell(U, (x * .012, .0, 0), (.125, .108, .13), Q, .01, **R_)
        # Mảnh vai vuông ba tầng kiểu lá sen úp
        for j, (dy, w, h, o) in enumerate(((-.125, .118, .05, .012), (-.055, .135, .055, .02), (.028, .152, .062, .024))):
            for a in (90, 30, 150):
                c = np.radians(a)
                rr = .13 + o
                ww = w * (1. if a == 90 else .62)
                plate(s, U, (x * (.012 + np.sin(c) * rr), dy, np.cos(c) * (rr + .01)), (20, x * a, 0), mx([(-ww, h), (ww, h), (ww * 1.1, -h * .5), (ww * .5, -h), (-ww * .5, -h), (-ww * 1.1, -h * .5)], x), .013, P if j != 1 else Q, gold, .007, bend=(1.6, 0), peak=.012, bevel=.006, line=None)
                if j == 2 and a == 90:
                    zap(s, U, (x * (.012 + np.sin(c) * rr), dy, np.cos(c) * (rr + .01)), (20, x * a, 0), [(x * u * .2, v * .11) for u, v in BOLT], gold, glow)
        slab(s, U, (x * .025, .098, 0), (.115, .017, .135), (0, 0, x * -8), P, .012, taper=.78)
        slab(s, U, (x * .025, .086, 0), (.128, .011, .148), (0, 0, x * -8), gold, .005)
        # Sừng nhỏ ở góc vai
        for z in (.1,):
            s.horn(U, [(x * .08, .1, z), (x * .15, .135, z * 1.25), (x * .195, .21, z * 1.25), (x * .185, .29, z * 1.05)], .034, .002, hornm, .004, n=10, power=.8, **R_)
        plate(s, U, (x * .075, -.2, 0), (0, x * 90, 0), mx([(-.055, .05), (.055, .05), (.05, -.06), (0, -.08), (-.05, -.06)], x), .01, Q, gold, .005, bend=(4, 0), peak=.012)
        for a, w, q in ((85, .068, P), (-10, .062, P), (180, .058, Q), (-95, .05, Q)):
            c = np.radians(a)
            plate(s, L, (x * np.sin(c) * .068, -.135, np.cos(c) * .072), (0, x * a, 0), mx([(-w, .1), (0, .122), (w, .1), (w * 1.02, .0), (w * .78, -.115), (-w * .78, -.115), (-w * 1.02, .0)], x), .013, q, gold, .006, bend=(4, 0), peak=.016, line=None)
            if a == -10:
                zap(s, L, (x * np.sin(c) * .068, -.135, np.cos(c) * .072), (0, x * a, 0), [(x * u * .17, v * .17 - .005) for u, v in BOLT], gold, glow)
        for i in range(3):
            fin(s, L, [(x * .08, -.19 + .06 * i, -.02), (x * .125, -.17 + .064 * i, -.035), (x * .152, -.1 + .066 * i, -.06)], .025, .002, gold, .003, n=6, flat=.6, axis=(0, 1, 0), **R_)
        s.cyl(L, (0, -.14, 0), (0, -.262, 0), .066 - .004, .066 - .007, m.dark, .003, .003, **R_)   # bịt miệng ống giáp sát cổ tay
        s.shell(L, (0, -.245, 0), (.066, .05, .068), .011, gold, .002, cuts=[(0, 1, 0, .018), (0, -1, 0, .018)], **R_)
        greave(s, S, x, P, Q, gold, glow, k=1.34, knee=1.3, ridge=.02, line=gold, spur=False)
        fist(s, S, x, m.dark, P, gold, glow, H=1.34)
        waraxe(s, S, P, gold, glow, steel, dark)
    # Thắt lưng dây thừng xoắn, mặt trống, khố tím
    for q in (0, 3.1416):
        th = np.linspace(0, 6.283, 49)
        s.horn('Hips', [(np.sin(a) * (.205 + .014 * np.cos(a * 14 + q)), .085 + .016 * np.sin(a * 14 + q), np.cos(a) * (.172 + .014 * np.cos(a * 14 + q))) for a in th], .017, .017, rope, .002, n=96, **R_)
    drum(s, 'Hips', (0, .083, .2), (0, 0, 0), .056, gold, gold, glow, h=.014, birds=False)
    tassets(s, P, Q, gold, line=gold, span=84, n=3, l=.17, w=.072, y=.02, flare=1.25)
    R = cloth_strip(s, 'Hips', (0, .05, .178), .085, .425, purp, gold, 1, rag=.12, seed=3, wf=hang_wf(0, .5))
    decal(s, 'Hips', tuple(np.array([0, .05, .178]) + R @ np.array([0, -.19, .01])), (-8, 0, 0), (.08, .1), .06, poly2d(BOLT, .17), gold)
    # Mũ: sừng trâu lớn, nanh, sống mũ gãy khúc
    helm(s, P, m.dark, gold, eye, line=gold, wide=1.08, brow=1.25)
    for x in (1, -1):
        s.horn(H, [(x * .07, .185, .0), (x * .17, .2, -.02), (x * .265, .27, .0), (x * .27, .4, .06), (x * .2, .49, .11)], .052, .003, hornm, .006, n=20, power=.75, **R_)
        s.shell(H, (x * .098, .188, -.004), (.05, .062, .062), .013, gold, .002, rot=(0, 0, x * 8), cuts=[(1, 0, 0, .017), (-1, 0, 0, .017)], **R_)
        s.horn(H, [(x * .05, .02, .118), (x * .066, .024, .143), (x * .071, .064, .152)], .015, .0015, hornm, .003, n=6, **R_)
        fin(s, H, [(x * .012, .16, .132), (x * .06, .182, .125), (x * .12, .22, .075)], .024, .003, gold, .003, n=7, flat=.45, axis=(0, -.4, 1), **R_)
    foil(s, H, [(.15, .13), (.24, .15), (.305, .1), (.262, .06), (.285, .0), (.245, -.03), (.25, -.1), (.17, -.14), (.2, .0)], .013, .004, .02, gold)
    bolt(s, H, [(0, .185, .145), (0, .225, .13), (0, .232, .08), (0, .25, .06)], .009, glow, .004)
    lift(s, lining, .025)
    # Vải tím ôm vòng hông, mép trên nằm trong vòng thừng; nút thừng và khóa trống đồng giữa sau lưng
    z = cape(s, purp, gold, .66, .18, .27, .122, tuck=.03, sink=.03, hug=.2, flare=.15, fold=.032, n=8, rag=.24, teeth=2.6, seed=32, bone='Hips', wf=tail_wf)
    hang = lambda L, t: {'Hips': np.ones(len(t))}
    for x, l in ((1, .27), (-1, .22)):
        s.horn('Hips', [(x * .016, .1, -.212), (x * .04, .02, min(-.222, z(x * .04, .02) - .016)), (x * .046, .02 - l * .5, z(x * .046, .02 - l * .5) - .02), (x * .05, .02 - l, z(x * .05, .02 - l) - .02)], .017, .014, rope, .002, n=12, wf=hang, flex=lambda L, t: t * .3)
        q = (x * .05, .02 - l, z(x * .05, .02 - l) - .02)
        s.cyl('Hips', q, (q[0], q[1] - .022, q[2] - .003), .02, .022, gold, .002, .004, wf=hang, flex=.3)
        s.horn('Hips', [(q[0], q[1] - .018, q[2] - .002), (q[0] + x * .003, q[1] - .05, q[2] - .006), (q[0] + x * .006, q[1] - .088, q[2] - .012)], .018, .006, rope, .002, n=4, wf=hang, flex=.32)
    for a, b_ in (((-.05, .135), (.05, .085)), ((-.05, .085), (.05, .135))):
        s.horn('Hips', [(a[0], a[1], -.196), (0, .11, -.222), (b_[0], b_[1], -.196)], .021, .021, rope, .003, n=6, **R_)
    drum(s, 'Hips', (0, .11, -.238), (0, 180, 0), .044, gold, gold, glow, h=.012, birds=False)
    heroic(s, head=1.18, arm=1.14, foot=1.16)
    return s


SCULPTS = {'guardian': guardian, 'blade': blade, 'thunder': thunder}


def _polygons(name):
    def f():
        import da_giac
        return da_giac.hero(name)
    return f


HEROES = {n: _polygons(n) for n in SCULPTS}   # build.py nhận lưới đa giác tô màu trên đỉnh, cùng kiểu với quái

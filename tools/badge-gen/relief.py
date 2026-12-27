"""Phù điêu huy hiệu hạ gục Đại Dịch: python relief.py <kill|headshot|blade|claw> <ra.npz> [N]
Mỗi huy hiệu là một mặt cao z(x, y) ghép từ các tấm vát phẳng (cạnh sắc, đối xứng chuẩn) + mã chất từng điểm; render_blender.py chiếu sáng thật."""
import sys
import numpy as np
from scipy.ndimage import gaussian_filter

E = 1.06   # nửa khung
STEEL, DARK, BLACK, GOLD, BRASS, COPPER, RED, ICE, HOLE, EYE, BONE, CRIMSON, VISOR, CORE, GREY = range(15)


class Relief:
    def __init__(self, n):
        self.n = n
        a = (np.arange(n) + .5) / n * 2 * E - E
        self.x, self.y = np.meshgrid(a, -a)
        self.h = np.full((n, n), -1., np.float32)
        self.m = np.full((n, n), -1, np.int8)

    def sd(self, pts, mir=False):
        """Khoảng cách tới viền đa giác, trong là dương."""
        x, y = (np.abs(self.x) if mir else self.x), self.y
        V = np.asarray(pts, float)
        d = np.full(x.shape, 1e9)
        s = np.ones(x.shape)
        for i in range(len(V)):
            a, b = V[i], V[i - 1]
            e = b - a
            if e @ e < 1e-12:
                continue
            wx, wy = x - a[0], y - a[1]
            t = np.clip((wx * e[0] + wy * e[1]) / (e @ e), 0, 1)
            d = np.minimum(d, (wx - e[0] * t) ** 2 + (wy - e[1] * t) ** 2)
            c1, c2, c3 = y >= a[1], y < b[1], e[0] * wy > e[1] * wx
            s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
        return -s * np.sqrt(d)

    def put(self, h, mask, mat, over=False):
        """Đặt khối: chỗ nào cao hơn thì thắng (`over`: luôn đè)."""
        k = mask & ((h > self.h) | over)
        self.h[k], self.m[k] = h[k], (mat[k] if np.ndim(mat) else mat)
        return k

    def roof(self, pts, base, slope, mat, mir=False, top=9., over=False):
        """Mái dốc từ viền vào sống giữa, đỉnh cắt phẳng ở `top`: kiểu kim loại đẽo cạnh."""
        d = self.sd(pts, mir)
        return self.put(base + np.minimum(d * slope, top), d > 0, mat, over)

    def carve(self, pts, floor, mat, wall=3., mir=False):
        """Khoét lõm: vách dốc xuống đáy."""
        d = self.sd(pts, mir)
        k = d > 0
        h = np.maximum(self.h - d * wall, floor)
        self.h[k] = h[k]
        self.m[k & (d > .012)] = mat
        return d

    def facets(self, P, F, mat, over=False, s=(1, 1, 1), at=(0, 0, 0)):
        """Mặt gãy: đỉnh P {tên: (x, y, z)}, mặt F là chuỗi tên; đối xứng hai bên."""
        X, Y = np.abs(self.x - at[0]) / s[0], (self.y - at[1]) / s[1]
        h = np.full(X.shape, -9.)
        for f in F:
            q = [P[k] for k in f.split()]
            for i in range(1, len(q) - 1):
                a, b, c = q[0], q[i], q[i + 1]
                den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
                if abs(den) < 1e-9:
                    continue
                u = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den
                v = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den
                w = 1 - u - v
                k = (u >= -1e-4) & (v >= -1e-4) & (w >= -1e-4)
                h[k] = np.maximum(h[k], (u * a[2] + v * b[2] + w * c[2])[k])
        k = h > -8
        return self.put(h * s[2] + at[2], k, mat, over)

    def axis(self, a, b):
        """Hệ dọc trục a→b: (dọc 0–1, ngang)."""
        a, b = np.array(a, float), np.array(b, float)
        L = np.linalg.norm(b - a)
        u = (b - a) / L
        return ((self.x - a[0]) * u[0] + (self.y - a[1]) * u[1]) / L, -(self.x - a[0]) * u[1] + (self.y - a[1]) * u[0], L


rot = lambda pts, a: [(x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a)) for x, y in pts]


def along(a, b, pts):
    """Đa giác vẽ theo trục (dọc, ngang) → mặt phẳng."""
    a, b = np.array(a, float), np.array(b, float)
    u = (b - a) / np.linalg.norm(b - a)
    v = np.array([-u[1], u[0]])
    return [tuple(a + u * p + v * q) for p, q in pts]


# ───────── Nền chung: sao tám cánh ─────────
KITE = [(0, 1.), (.135, .56), (.24, .3), (-.24, .3), (-.135, .56)]
BARB = [(0, .97), (.17, .7), (.078, .73), (.13, .3), (-.13, .3), (-.078, .73), (-.17, .7)]


def star(r, accent, spikes=DARK, points=STEEL, diag=True, grow=.032):
    quarter = [i * np.pi / 2 for i in range(4)]
    dg = [i * np.pi / 2 + np.pi / 4 for i in range(4)] if diag else []
    # Tấm lót đen: viền gọn tách huy hiệu khỏi mọi nền
    for a in quarter:
        d = r.sd(rot(KITE, a)) + grow
        r.put(np.minimum(d * 1.2, .02) - .02, d > 0, BLACK)
    for a in dg:
        d = r.sd(rot(BARB, a)) + grow
        r.put(np.minimum(d * 1.2, .02) - .02, d > 0, BLACK)
    R = np.hypot(r.x, r.y)
    r.put(np.where(R < .58, .0, -1.), R < .58, BLACK)
    for a in dg:
        r.roof(rot(BARB, a), .0, .95, spikes)
    for a in quarter:
        r.roof(rot(KITE, a), .02, 1.0, points)
        # Ô men màu nhấn khảm giữa cánh sao
        r.carve(rot([(0, .86), (.05, .62), (0, .4), (-.05, .62)], a), .05, accent, wall=1.6)


# ───────── Sọ nanh đẽo mảng ─────────
SK = {'T0': (0, .655, .0), 'T1': (.21, .625, .0), 'T2': (.375, .52, .0), 'T3': (.468, .36, .0), 'T4': (.44, .2, .0),
      'F0': (0, .565, .27), 'F1': (.165, .525, .225), 'F2': (.325, .42, .19),
      'G0': (0, .24, .37), 'G1': (.13, .3, .33), 'G2': (.3, .315, .27),
      'H0': (0, .055, .38), 'H1': (.085, .02, .46), 'H2': (.25, .165, .43), 'H3': (.44, .27, .26),
      'Z1': (.51, .085, .13), 'Z2': (.465, -.075, .26), 'Z3': (.31, -.16, .35), 'Z4': (.155, -.12, .35),
      'N0': (0, -.03, .43), 'N1': (.06, -.05, .38), 'M0': (0, -.2, .37), 'M1': (.095, -.2, .36), 'M2': (.2, -.235, .3),
      'U0': (0, -.29, .34), 'U1': (.12, -.29, .33), 'U2': (.225, -.3, .26), 'U3': (.32, -.24, .16), 'Z5': (.42, -.19, .0), 'U4': (.31, -.33, .0),
      'J1': (.4, -.17, .0), 'J2': (.35, -.42, .0), 'J3': (.285, -.61, .0), 'J4': (.135, -.755, .0), 'J5': (0, -.73, .0),
      'K1': (.36, -.18, .06), 'K2': (.315, -.4, .15), 'K3': (.235, -.57, .24), 'K4': (.115, -.685, .3), 'K5': (0, -.665, .27),
      'I2': (.275, -.33, .04), 'I3': (.205, -.485, .1), 'I4': (.1, -.56, .15), 'I5': (0, -.575, .16)}
CRANIUM = ['T0 T1 F1 F0', 'T1 T2 F2 F1', 'T2 T3 F2', 'T3 H3 G2 F2', 'T3 T4 Z1 H3', 'F0 F1 G1 G0', 'F1 F2 G2 G1', 'G0 G1 H1 H0', 'G1 G2 H2 H1', 'G2 H3 H2',
           'H0 H1 N1 N0', 'N1 H1 H2 H3 Z1 Z2 Z3 Z4', 'N0 N1 M1 M0', 'N1 Z4 M1', 'Z4 Z3 M2 M1', 'M0 M1 U1 U0', 'M1 M2 U2 U1', 'Z3 Z2 U3 M2', 'M2 U3 U2', 'Z2 Z5 U4 U3', 'Z1 Z5 Z2', 'U3 U4 U2']
JAW = ['J5 J4 K4 K5', 'J4 J3 K3 K4', 'J3 J2 K2 K3', 'J2 J1 K1 K2', 'K5 K4 I4 I5', 'K4 K3 I3 I4', 'K3 K2 I2 I3', 'K2 K1 I2']
EYE_P = [(.098, -.025), (.108, .0), (.255, .12), (.42, .215), (.445, .09), (.36, -.06), (.185, -.085)]
NOSE_P = [(0, -.02), (.05, -.1), (.068, -.175), (.035, -.195), (0, -.165)]


def skull(r, mat, z=.1, s=.98, dy=.02, eyes=True, tooth=BONE):
    """Sọ quái: trán gãy mảng, mày chau, hốc mắt xếch, hai nanh dài."""
    S = lambda pts: [(x * s, y * s + dy) for x, y in pts]
    # Viền đen quanh sọ
    out = S([(SK[k][0], SK[k][1]) for k in ('T0', 'T1', 'T2', 'T3', 'T4', 'Z1', 'Z2', 'Z5', 'J2', 'J3', 'J4', 'J5')])
    d = r.sd(out + [(-x, y) for x, y in out[::-1]]) + .034
    r.put(np.full(r.x.shape, z - .03), d > 0, BLACK, over=True)
    mouth = S([(0, -.25), (.24, -.25), (.33, -.3), (.24, -.5), (.11, -.58), (0, -.6)])
    r.put(np.full(r.x.shape, z - .02), r.sd(mouth, True) > 0, HOLE, over=True)
    r.facets(SK, JAW, mat, s=(s, s, 1), at=(0, dy, z))
    r.facets(SK, CRANIUM, mat, s=(s, s, 1), at=(0, dy, z))
    r.carve(S(EYE_P), z - .02, HOLE, 3.2, True)
    r.carve(S(NOSE_P), z + .0, HOLE, 4., True)
    if eyes:
        r.roof(S([(.17, .008), (.275, .062), (.345, .082), (.31, .02), (.225, -.008)]), z + .03, 1.4, EYE, True, over=True)
    # Răng: nanh dài hai bên, răng cửa nhọn
    for p in ([(.125, -.25), (.16, -.235), (.232, -.262), (.235, -.36), (.205, -.55), (.165, -.42)], [(.008, -.27), (.06, -.27), (.056, -.33), (.034, -.4), (.012, -.33)], [(.064, -.27), (.118, -.262), (.112, -.35), (.09, -.425), (.068, -.34)]):
        r.roof(S(p), z + .24, 2.2, tooth, True, top=.09, over=True)
    for p in ([(.108, -.575), (.168, -.545), (.152, -.46), (.13, -.375), (.112, -.47)], [(.056, -.58), (.102, -.575), (.08, -.475)], [(.004, -.585), (.05, -.58), (.028, -.49)]):
        r.roof(S(p), z + .14, 2.2, tooth, True, top=.08, over=True)


def bullet(r, a, b, z=.06, w=.108):
    """Viên đạn: đầu đồng đỏ, vỏ đồng thau, gờ đáy."""
    t, q, L = r.axis(a, b)
    p = t * L
    prof = np.interp(p, [0, .035, .04, .065, .075, L * .7, L * .755, L * .79, L * .795, L * .88, L * .95, L], np.array([1.08, 1.08, .84, .84, 1, .97, .78, .78, .73, .6, .36, .0]) * w)
    k = (np.abs(q) < prof) & (p > 0) & (p < L)
    d = np.abs(q) < prof + .024
    r.put(np.full(q.shape, z - .05), d & (p > -.024) & (p < L + .03), BLACK, over=True)
    # Thân tám cạnh thay vì trụ trơn: mảng sáng gọn
    c = np.minimum(np.sqrt(np.maximum(prof ** 2 - q ** 2, 0)), prof * .93)
    r.put(z + c, k, np.where(p > L * .792, COPPER, BRASS), over=True)


def sword(r, a, b, z=.06):
    """Kiếm: a = chuôi, b = mũi. Lưỡi vát hai mặt, rãnh năng lượng xanh băng."""
    L = np.hypot(b[0] - a[0], b[1] - a[1])
    P = lambda pts: along(a, b, pts)
    sym = lambda half: half + [(p, -q) for p, q in half[::-1]]
    blade, guard = P(sym([(.5, .083), (L - .2, .092), (L - .1, .088), (L, .0)])), P(sym([(.4, .05), (.36, .2), (.45, .225), (.53, .15), (.545, .08)]))
    grip, pom = P(sym([(.1, .036), (.42, .04)])), P(sym([(0, .03), (.035, .07), (.1, .07), (.135, .034)]))
    for p in (blade, guard, grip, pom):
        r.put(np.full(r.x.shape, z - .05), r.sd(p) + .024 > 0, BLACK, over=True)
    r.roof(blade, z, 1.5, STEEL, top=.13, over=True)
    r.carve(P(sym([(.56, .03), (L - .22, .033), (L - .13, .0)])), z + .085, ICE, 1.2)
    r.roof(grip, z, 2., DARK, over=True)
    t, q, _ = r.axis(a, b)
    for i in range(4):
        k = (np.abs(t * L - (.165 + i * .058)) < .009) & (np.abs(q) < .037)
        r.h[k] -= .025
    r.roof(guard, z + .03, 1.5, GOLD, top=.075, over=True)
    r.roof(pom, z + .02, 1.6, GOLD, top=.07, over=True)


def kill(r):
    star(r, RED, diag=True)
    for x in (1, -1):
        bullet(r, (-x * .74, -.74), (x * .82, .86))
    skull(r, STEEL)


def headshot(r):
    star(r, RED, points=GOLD, spikes=DARK)
    # Vai bên: ba phiến vàng xòe
    for i, (y0, l, w) in enumerate(((.24, .8, .06), (.1, .74, .055))):
        for x in (1, -1):
            for f in (1, -1):
                p = [(x * .3, f * y0 - w * .8), (x * l, f * (y0 + .05) - w * .2), (x * (l - .07), f * (y0 + .05) + w), (x * .3, f * y0 + w * .9)]
                r.put(np.full(r.x.shape, .02), r.sd(p) + .022 > 0, BLACK)
                r.roof(p, .03, 1.1, GOLD)
    skull(r, GOLD, eyes=False, tooth=GOLD)
    # Lỗ đạn trên trán: miệng gãy cạnh
    cx, cy = 0, .335
    a = np.arctan2(r.y - cy, r.x - cx)
    R = np.hypot(r.x - cx, r.y - cy)
    jag = np.abs(((a / (2 * np.pi) * 9) % 1) - .5) * 2
    k = R < .165
    r.h[k] = (r.h + .05 * np.clip(1 - np.abs(R - .125) / .04, 0, 1))[k]   # gờ kim loại trồi quanh lỗ
    rim = .1 + .028 * jag
    k = R < rim
    r.h[k] = (r.h - np.clip((rim - R) * 1.6, 0, .05))[k]
    r.m[k] = DARK
    k = R < .066 + .012 * jag
    r.h[k] -= .22
    r.m[k] = HOLE
    # Tâm ngắm men đỏ viền thép đen, nổi hẳn trên sọ
    z = .53
    ring = .034 - np.abs(R - .205)
    bars = [((-.026, .115), (.026, .115), (.026, .33), (-.026, .33))]
    tick = [r.sd([(cx + x, cy + y) for x, y in rot(bars[0], i * np.pi / 2)]) for i in range(4)]
    d = np.maximum(ring, np.max(tick, 0))
    r.put(np.full(d.shape, z - .03), d + .016 > 0, BLACK, over=True)
    r.put(z + np.minimum(d * 1.6, .024), d > 0, RED, over=True)


def blade(r):
    star(r, ICE)
    for x in (1, -1):
        sword(r, (-x * .8, -.8), (x * .84, .86))
    skull(r, STEEL)
    # Nhát chém xéo: khe mảnh thuôn nhọn hai đầu, lõi trắng, mép sọ gãy cạnh
    t, q, L = r.axis((-.62, -.43), (.5, .59))
    on = (t > 0) & (t < 1)
    w = .038 * np.clip(1 - np.abs(t * 2 - .95) ** 2.2, 0, 1)
    jag = .02 * np.abs(((t * 8.5) % 1) - .5) * 2 * (w > .015)
    # Chỉ xé mép sọ, không làm bẩn lưỡi kiếm phía sau
    face = r.sd([(-.44, .2), (-.37, .53), (0, .67), (.37, .53), (.46, .36), (.42, .0), (.33, -.4), (.12, -.72), (-.12, -.72), (-.33, -.4)]) > 0
    k = on & (np.abs(q) < w + .03 + jag) & face
    r.h[k] = (r.h - .09 * np.clip(1 - (np.abs(q) - w) / (.03 + jag), 0, 1))[k]
    r.m[k & (np.abs(q) < w + .012 + jag * .5)] = DARK
    c = on & (np.abs(q) < w)
    base = gaussian_filter(np.maximum(r.h, .05), r.n / 40)
    r.h[c] = (base - .02 + (w - np.abs(q)) * 1.2)[c]
    r.m[c] = ICE
    r.m[on & (np.abs(q) < w * .3)] = CORE


HM = {'T0': (0, .66, .02), 'T1': (.23, .62, .02), 'T2': (.42, .48, .02), 'T3': (.53, .26, .02), 'A0': (0, .52, .3), 'A1': (.18, .49, .27), 'A2': (.36, .36, .21),
      'B0': (0, .235, .42), 'B1': (.22, .225, .39), 'B2': (.45, .18, .25), 'R3': (.575, .12, .04),
      'C0': (0, .13, .5), 'C1': (.25, .115, .46), 'C2': (.5, .07, .28), 'C3': (.61, .03, .04),
      'S0': (.545, .0, .04), 'S1': (.53, -.24, .04), 'S2': (.4, -.5, .04), 'D0': (.47, .02, .25), 'D1': (.445, -.2, .26), 'D2': (.33, -.36, .27),
      'V0': (0, .09, .3), 'V1': (.26, .075, .27), 'V2': (.42, .03, .19), 'V3': (.395, -.16, .22), 'V4': (.25, -.25, .3), 'V5': (0, -.215, .36),
      'P1': (.27, -.28, .35), 'P0': (0, -.24, .42), 'Q0': (0, -.43, .45), 'Q1': (.15, -.44, .4), 'Q2': (.28, -.44, .28),
      'X0': (0, -.72, .03), 'X1': (.17, -.7, .03), 'X2': (.32, -.6, .03)}


def gash(r, a, b, w, bend, base, seed):
    """Một nhát cào: khe lưỡi liềm nhọn hai đầu, men đỏ thẫm có sống giữa, mép thép xé thành răng."""
    t, q, L = r.axis(a, b)
    on = (t > 0) & (t < 1)
    s = np.clip(t, 0, 1)
    q = q - bend * 4 * s * (1 - s)
    W = w * np.clip(4 * s * (1 - s), 0, 1) ** .62 * (.72 + .5 * s)
    tooth = np.abs(((s * 6.3 + seed) % 1) - .5) * 2
    lip = W + (.014 + .026 * tooth) * np.clip(W / (.6 * w), 0, 1)
    k = on & (np.abs(q) < lip + .016)
    r.put(base - .02, k, BLACK, over=True)
    k = on & (np.abs(q) < lip)
    r.put(base + .05 - .9 * np.clip(np.abs(q) - W, 0, 1), k, STEEL, over=True)
    c = on & (np.abs(q) < W)
    r.put(base + .015 - (W - np.abs(q)) * 1.25, c, CRIMSON, over=True)


def claw(r):
    star(r, CRIMSON)
    z = .1
    out = [(HM[k][0], HM[k][1]) for k in ('T0', 'T1', 'T2', 'T3', 'R3', 'C3', 'S0', 'S1', 'S2', 'X2', 'X1', 'X0')]
    r.put(np.full(r.x.shape, z - .03), r.sd(out + [(-x, y) for x, y in out[::-1]]) + .034 > 0, BLACK, over=True)
    at = dict(at=(0, .01, z))
    r.facets(HM, ['S0 S1 D1 D0', 'S1 S2 D2 D1', 'P0 P1 Q1 Q0', 'P1 D2 Q2 Q1', 'Q0 Q1 X1 X0', 'Q1 Q2 X2 X1', 'Q2 D2 S2 X2', 'D0 V2 V3 D1', 'V3 V4 P1 D1', 'P1 D1 D2', 'V4 V5 P0 P1'], GREY, **at)
    r.facets(HM, ['V0 V1 V4 V5', 'V1 V2 V3 V4'], VISOR, **at)
    r.facets(HM, ['T0 T1 A1 A0', 'T1 T2 A2 A1', 'T2 T3 A2', 'A0 A1 B1 B0', 'A1 A2 B2 B1', 'A2 T3 R3 B2'], STEEL, **at)
    r.facets(HM, ['B0 B1 C1 C0', 'B1 B2 C2 C1', 'B2 R3 C3 C2'], STEEL, over=True, **at)
    # Rãnh dưới vành mũ, khe thở, chốt tai
    r.roof([(.0, .09), (.25, .075), (.5, .03), (.5, .055), (.25, .1), (.0, .115)], z + .24, 1., BLACK, True, over=True)
    for i in range(3):
        r.carve([(.03 + i * .06, -.45), (.062 + i * .06, -.45), (.054 + i * .055, -.56), (.03 + i * .055, -.57)], z + .1, HOLE, 3., True)
    for x in (1, -1):
        R = np.hypot(r.x - x * .5, r.y + .1)
        r.put(z + .22 + np.minimum((.062 - R) * 1.2, .03), R < .062, STEEL, over=True)
        r.put(np.full(R.shape, z + .22), R < .024, BLACK, over=True)
    base = gaussian_filter(np.maximum(r.h, .12), r.n / 45) + .03
    u, v = np.array([.62, .78]), np.array([.78, -.62])
    u, v = u / np.linalg.norm(u), v / np.linalg.norm(v)
    for i, (off, lo, hi) in enumerate(((-.26, -.5, .8), (0., -.8, .86), (.26, -.7, .52))):
        gash(r, u * lo + v * off, u * hi + v * off, .056, .06, base, i * .37)


ALL = {'kill': kill, 'headshot': headshot, 'blade': blade, 'claw': claw}
if __name__ == '__main__':
    r = Relief(int(sys.argv[3]) if len(sys.argv) > 3 else 1100)
    ALL[sys.argv[1]](r)
    k = r.m >= 0
    # Bo cạnh rất nhẹ: gờ bắt sáng thành đường mảnh, mảng vẫn phẳng
    f = np.where(k, r.h, 0)
    sg = r.n * .0022
    f = gaussian_filter(f, sg) / np.maximum(gaussian_filter(k.astype(float), sg), 1e-3)
    # Khe tối, gờ sáng: như lớp mòn cạnh vẽ tay của tài nguyên game
    g = lambda s: gaussian_filter(np.where(k, f, 0), s) / np.maximum(gaussian_filter(k.astype(float), s), .05)
    c1, c2 = f - g(r.n * .006), f - g(r.n * .022)
    cav = np.clip(1 + np.clip(c1 * 38, -.55, .9) + np.clip(c2 * 7, -.5, .25), .22, 2.)
    np.savez(sys.argv[2], c=cav.astype(np.float32), h=np.where(k, f, -1).astype(np.float32), m=r.m, e=E)

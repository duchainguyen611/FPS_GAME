"""8 quái vật Đại Dịch, nét game: khối cắt cạnh, hai tông màu sạch, lõi thoi giữa ngực, mắt xếch sáng, hàm răng gọn, vuốt lớn.
Mỗi con một dáng nhận ra từ xa; không da thịt tả thực, không máu me. Màu theo bảng của người dùng (roster.json)."""
import numpy as np
import forge
from forge import SIDES, Mat, Sculpt, euler, lerp, membrane, slab, spline

R_ = dict(rigid=True)
unit3 = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-12)


class C:
    """Bảng màu một con: base (mảng chính), shade (lớp dưới), trim (viền), glow (sáng), claw (vuốt, gai: gốc → ngọn)."""

    def __init__(self, base, shade, trim, glow, claw, metal=0., rough=.5, eye=0xfff6d8, tooth=0xf2ead2, det='none', rim=None):
        self.hex = base, shade, trim, glow
        W = 0xffffff
        self.base = Mat(lerp(shade, base, .82), base, rough=rough, metal=metal, det=det)
        self.lite = Mat(base, lerp(base, W, .2), rough=rough, metal=metal, det=det)
        self.low = Mat(lerp(shade, base, .45), lerp(shade, base, .62), rough=rough + .05, metal=metal, det=det)
        self.dark = Mat(lerp(shade, 0x000000, .12), lerp(shade, base, .14), rough=rough + .1, metal=metal * .5)
        self.ink = Mat(lerp(shade, 0x000000, .72), rough=.6)
        self.trim = Mat(lerp(trim, shade, .25), lerp(trim, W, .12), rough=.34, metal=.25 + metal * .5)
        self.glow = Mat(glow, lerp(glow, W, .35), rough=.4, glow=.85)
        self.gem = Mat(lerp(glow, W, .3), lerp(glow, W, .72), rough=.25, glow=.9)
        self.eye = Mat(lerp(eye, glow, .18), eye, rough=.3, glow=1.)
        self.claw = Mat(claw[0], claw[1], rough=.3, metal=metal * .5)
        self.rim = Mat(lerp(rim, shade, .3), lerp(rim, W, .15), rough=.3, metal=.5) if rim is not None else None   # viền kim loại quanh tấm giáp lớn
        self.tooth = Mat(lerp(tooth, shade, .25), tooth, rough=.35)


def gem(s, c, bone, p, rot, r=.04, k=1.5, frame=None):
    """Lõi thoi: khung sẫm, viên sáng bên trong."""
    n = euler(*rot) @ np.array([0, 0, 1.])
    s.poly(bone, p, rot, [(0, r * k * 1.5), (r * 1.4, 0), (0, -r * k * 1.5), (-r * 1.4, 0)], .012, frame or c.ink, .002, bevel=.005, **R_)
    s.poly(bone, tuple(np.array(p) + n * .012), rot, [(0, r * k), (r * .82, 0), (0, -r * k), (-r * .82, 0)], .008, c.gem, .0015, peak=.01, bevel=.002, **R_)


def torso(s, c, W=1., D=1., waist=1., bulk=1., belly=0., stripes=3, core=True, abs_=True, belt=True, back=None, hips=True):
    """Thân anh hùng: ngực nở, eo thót, tấm ngực và bả vai lớn chồng lớp, bụng sáu múi bằng tấm giáp, lưng và hông đủ mảng."""
    B = back or c.base
    s.ell('Hips', (0, .0, 0), (.155 * waist, .11, .12), c.dark)
    for x in (1, -1):
        s.ell('Hips', (x * .078, -.05, -.035), (.1, .105, .1), c.dark)
        if not hips:
            continue
        s.poly('Hips', (x * .075, -.03, -.13), (8, 180 - x * 20, 0), [(-.07, .06), (.068, .07), (.076, -.02), (.02, -.095), (-.055, -.075)], .014, B, peak=.024, bevel=.009, **R_)
        s.poly('Hips', (x * .15 * waist, .0, .02), (0, x * 84, x * -8), [(-.075, .07), (.07, .075), (.066, -.05), (.0, -.12), (-.06, -.06)], .014, B, peak=.022, bevel=.009, **R_)
    s.ell('Spine', (0, .08, -.005), (.135 * waist, .18, .105), c.dark)
    if abs_:
        for i, y in enumerate((-.02, .052, .124, .196)):
            for x in (1, -1):
                w = .056 + .008 * i
                s.poly('Spine', (x * (.004 + w * .5) * min(1.15, waist), y, .108 + .007 * i), (-2, x * 16, 0), [(-w * .5, .033), (w * .5, .038), (w * .62, -.01), (w * .34, -.036), (-w * .5, -.032)], .014, c.base if i % 2 else c.lite, peak=.013, bevel=.007, **R_)
        for x in (1, -1):
            for i in range(4):
                s.poly('Spine', (x * (.112 + .011 * i) * waist, -.0 + .064 * i, .05), (0, x * 62, x * 12), [(-.05, .03), (.05, .036), (.046, -.02), (-.04, -.034)], .013, c.low, peak=.012, bevel=.006, **R_)
    for i in range(3):
        s.poly('Spine', (0, .0 + .075 * i, -.108 - .008 * i), (0, 180, 0), [(-.08 - .012 * i, .034), (0, .046), (.08 + .012 * i, .034), (.06, -.026), (0, -.042), (-.06, -.026)], .014, c.low if i % 2 else B, peak=.016, bevel=.007, **R_)
    s.ell('Chest', (0, .08, -.008), (.185 * W, .19, .135 * D), c.dark)
    s.cap('Chest', (0, -.06, 0), (0, -.1, 0), .07 * waist + .075 * W, .125 * waist, c.dark)
    for x in (1, -1):
        # Ngực: mảng lớn cắt chéo, cạnh vát sáng
        s.poly('Chest', (x * .092 * W, .12, .125 * D), (-13, x * 25, x * -4), [(x * -.09 * W, .07), (x * .01, .1), (x * .125 * W, .074), (x * .134 * W, -.015), (x * .06 * W, -.088), (x * -.088 * W, -.062)], .026 * bulk, c.base, peak=.03 * bulk, bevel=.012, rim=c.rim, rim_w=.014)
        s.poly('Chest', (x * .16 * W, .0, .05 * D), (4, x * 62, x * -10), [(-.075, .08), (.06, .09), (.07, -.03), (.0, -.1), (-.06, -.06)], .018, c.low, peak=.02, bevel=.008, **R_)
        for i in range(stripes):
            y = .146 - i * .037
            s.horn('Chest', [(x * .036, y - .02, .172 * D + .008 * bulk), (x * .092 * W, y - .004 + .004 * i, .182 * D + .012 * bulk), (x * (.166 - .012 * i) * W, y + .028 - .004 * i, .128 * D + .01 * bulk)], .0105, .002, c.trim, n=4, sides=4, root=1., **R_)
        # Cơ thang nối cổ xuống vai, trước và sau
        s.cap('Chest', (x * .03, .27, -.03), (x * .185 * W, .205, -.02), .068 * bulk, .062 * bulk, c.dark)
        s.poly('Chest', (x * .1 * W, .262, .02), (-62, x * 14, x * -14), [(x * -.07, .05), (x * .075, .05), (x * .095, -.03), (x * -.055, -.06)], .014, c.lite, peak=.016, bevel=.007, **R_)
        s.poly('Chest', (x * .095 * W, .13, -.128 * D), (8, 180 - x * 20, 0), [(-.095 * W, .12), (.09 * W, .13), (.105 * W, .0), (.02, -.14), (-.08 * W, -.08)], .026 * bulk, B, peak=.034, bevel=.011, rim=c.rim, rim_w=.013)
        s.poly('Chest', (x * .15 * W, -.01, -.08 * D), (0, 180 - x * 55, 0), [(-.07, .08), (.06, .08), (.055, -.06), (.0, -.1), (-.06, -.05)], .016, c.low, peak=.018, bevel=.008, **R_)
    for i in range(4):
        s.poly('Chest', (0, .215 - i * .08, -.166 * D + .004 * i), (6, 180, 0), [(0, .05), (.036, .0), (0, -.05), (-.036, .0)], .016, c.trim if i == 0 else c.dark, peak=.026, bevel=.006, **R_)
    s.cap('Neck', (0, -.03, -.01), (0, .09, .01), .08 * bulk, .07, c.dark)
    if belt:
        s.cyl('Hips', (0, .058, 0), (0, .098, 0), .166 * waist, .162 * waist, c.ink, bevel=.008, n=16, **R_)
        for x in (0, .1, -.1):
            s.poly('Hips', (x * waist, .062 - abs(x) * .1, .163 * waist - abs(x) * .42), (0, x * 330, x * -60), [(-.05, .034), (.05, .034), (.044, -.026), (0, -.07 if x == 0 else -.05), (-.044, -.026)], .012, c.trim if x == 0 else c.base, peak=.016, bevel=.006, **R_)
        s.poly('Hips', (0, -.09, .125), (-6, 0, 0), [(-.05, .09), (.05, .09), (.04, -.05), (0, -.11), (-.04, -.05)], .013, c.low, peak=.018, bevel=.007, **R_)
    if core:
        gem(s, c, 'Chest', (0, .125, .186 * D + .012 * bulk), (-8, 0, 0), .04)


def arm(s, c, A=1., F=1., H=1., claw=1., ends=('L', 'R'), fingers=4, petals=5, ring=True, claw_mat=None, plate=None, spread=1., shoulder=None, thin=False, flare=1., cap=True, upper=None):
    """Vai cầu có tấm che, bắp tay hai tông, ống giáp cẳng tay loe về khuỷu, vòng cổ tay, bàn tay vuốt."""
    P, k = plate or c.base, upper or c   # `upper`: bảng màu riêng cho vai và bắp tay (cẳng tay, bàn tay theo `c`)
    for S, x in SIDES:
        if S not in ends:
            continue
        U, L, N = f'UpperArm_{S}', f'LowerArm_{S}', f'Hand_{S}'
        s.ell(U, (x * .02, .0, 0), (.104 * A, .1 * A, .106 * A), k.dark if cap else shoulder or k.base)
        if cap:   # ba múi giáp ôm vai
            for g, w in ((8, 1.), (62, .92), (-46, .92)):
                r = np.radians(g)
                s.poly(U, (x * (.03 + .088 * np.cos(r)) * A, .034 * A, np.sin(r) * .1 * A), (0, x * (90 - g), x * -4), [(-.066 * A * w, .045 * A), (0, .085 * A), (.066 * A * w, .045 * A), (.07 * A * w, -.03 * A), (0, -.1 * A), (-.07 * A * w, -.03 * A)], .015 * A, shoulder or (k.base if g == 8 else k.lite), bend=(2.2 / A, 1.6 / A), peak=.022 * A, bevel=.009, rim=k.rim if g == 8 else None, rim_w=.012, **R_)
        s.cap(U, (0, -.02, 0), (0, -.3, 0), .06 * A, .046 * (A + F) / 2, k.dark)
        if not thin:
            s.ell(U, (0, -.165, .02 * A), (.062 * A, .1, .062 * A), k.low)
            s.ell(U, (x * .012, -.15, -.028 * A), (.06 * A, .105, .054 * A), k.dark)
            s.poly(U, (x * .045 * A, -.165, .03 * A), (0, x * 58, 0), [(-.04 * A, .07), (.045 * A, .075), (.045 * A, -.03), (0, -.085), (-.04 * A, -.04)], .013, P if upper is None else k.base, peak=.018, bevel=.007, **R_)
            s.poly(U, (x * .03 * A, -.17, -.066 * A), (0, 180 - x * 30, 0), [(-.04 * A, .07), (.042 * A, .07), (.036 * A, -.05), (0, -.08), (-.036 * A, -.05)], .012, k.low, peak=.016, bevel=.006, **R_)
        s.ell(L, (0, .0, 0), .052 * F, c.dark)
        s.cap(L, (0, .01, 0), (0, -.265, 0), .046 * F, .034 * F, c.dark)
        s.poly(L, (0, .004, -.05 * F), (6, 180, 0), [(0, .06), (.036, .012), (0, -.055), (-.036, .012)], .013, c.lite, peak=.024, bevel=.006, **R_)
        for i in range(petals):
            a = (i / petals) * 360 + (90 if x > 0 else -90)
            r = np.radians(a)
            u = np.array([np.sin(r), 0, np.cos(r)])
            w = 2.65 / petals * .055 * F * 1.12
            top, bot = (.068 * flare) * F, .046 * F
            s.poly(L, tuple(u * (top + bot) / 2 + np.array([0, -.115, 0])), (np.degrees(np.arctan2(top - bot, .2)), a, 0), [(-w, .056), (-w * .6, .104), (0, .135), (w * .6, .104), (w, .056), (w * .72, -.1), (-w * .72, -.1)], .011, P if i % 2 == 0 else c.lite, bend=(3, 0), peak=.015, bevel=.007, rim=c.rim if i % 2 == 0 else None, rim_w=.008 * F ** .5, **R_)
            q = np.radians(a + 180 / petals)
            v = np.array([np.sin(q), 0, np.cos(q)])
            s.crack(L, [v * (top + .001) + (0, -.02, 0), v * (top + bot) / 2 * 1.03 + (0, -.1, 0), v * (bot + .001) + (0, -.2, 0)], .0085 * F ** .5, c.trim)
        if ring:
            s.cyl(L, (0, -.213, 0), (0, -.24, 0), .054 * F, .054 * F, c.trim, bevel=.006, n=12, **R_)
            s.cyl(L, (0, -.24, 0), (0, -.264, 0), .044 * F, .042 * F, c.ink, bevel=.004, n=10, **R_)
        hand(s, c, N, x, H, claw, fingers, claw_mat or c.claw, spread, P)


def hand(s, c, N, x, H=1., claw=1., fingers=4, cm=None, spread=1., P=None):
    """Bàn tay sẫm, tấm giáp mu tay, đốt ngón vuông cạnh, vuốt lưỡi liềm lớn vươn ra trước."""
    cm, P = cm or c.claw, P or c.base
    claw = claw * forge.CLAW
    slab(s, N, (0, -.05 * H, .0), (.04 * H, .052 * H, .02 * H), (0, 0, 0), c.dark, .009, taper=.82, k=.004)
    s.poly(N, (0, -.046 * H, .021 * H), (-3, 0, 0), [(-.03 * H, .042 * H), (.03 * H, .042 * H), (.042 * H, -.02 * H), (0, -.052 * H), (-.042 * H, -.02 * H)], .007 * H, P, bend=(4, 0), peak=.011 * H, bevel=.004, rim=c.rim, rim_w=.006 * H, **R_)
    for i in range(fingers):
        u = (i - (fingers - 1) / 2) / max(1, (fingers - 1) / 2)
        fx, l = x * u * .031 * H, (1.06 - .12 * u * u) * H
        a = u * .17 * spread * x
        pts = [np.array([fx, -.096 * H, .002])]
        for g, seg in zip((8, 24, 40), (.042, .032, .02)):
            g = np.radians(g)
            pts.append(pts[-1] + np.array([np.sin(a) * np.cos(g), -np.cos(g) * np.cos(a), -np.sin(g)]) * seg * l)
        r = (.0128 if fingers == 4 else .0155) * H
        for j in range(3):
            s.cap(N, pts[j], pts[j + 1], r * (1.02 - .08 * j), r * (.96 - .08 * j), c.dark if j else c.low, .0015)
        k = pts[0] + np.array([0, .0, .012 * H])
        s.poly(N, tuple((pts[0] + pts[1]) / 2 + np.array([0, 0, r * .85])), (-8, 0, np.degrees(-a)), [(-r * .8, .02 * H), (r * .8, .02 * H), (r * .7, -.012 * H), (0, -.024 * H), (-r * .7, -.012 * H)], .005 * H, P, .001, peak=.006 * H, bevel=.002, **R_)
        e, d = pts[3], pts[3] - pts[2]
        d = d / np.linalg.norm(d)
        up = np.array([0, d[2], -d[1]])
        up = up if up[2] > 0 else -up
        cl = [pts[2] * .4 + pts[3] * .6 + up * r * .25, e + d * .03 * claw * H + up * .008 * claw * H, e + d * .07 * claw * H + up * .002 * claw * H, e + d * .108 * claw * H - up * .026 * claw * H]
        s.horn(N, cl, r * 1.22, .0011, cm, .0015, n=8, power=.72, flat=.72, axis=(1, 0, 0), **R_)
    t = [np.array(q) * H for q in ((-x * .03, -.024, -.004), (-x * .058, -.05, -.018), (-x * .07, -.082, -.034))]
    s.cap(N, t[0], t[1], .0165 * H, .015 * H, c.low, .003)
    s.cap(N, t[1], t[2], .0145 * H, .013 * H, c.dark, .002)
    d = (t[2] - t[1]) / np.linalg.norm(t[2] - t[1])
    s.horn(N, [t[1] * .3 + t[2] * .7, t[2] + d * .032 * claw * H, t[2] + d * .058 * claw * H + np.array([x * .014, 0, -.006]) * claw * H], .0152 * H, .0011, cm, .0015, n=6, power=.72, **R_)


def leg(s, c, T=1., Cf=1., foot=1., claw=1., claws=True, knee=True, plate=None, skirt=True, gemk=False):
    """Đùi có tấm trước, vảy hông, tấm sau; gối tấm năm cạnh; ống giáp sáu mặt thon về cổ chân; bàn chân to ba vuốt."""
    P = plate or c.base
    for S, x in SIDES:
        U, L, F = f'UpperLeg_{S}', f'LowerLeg_{S}', f'Foot_{S}'
        s.cap(U, (0, .01, 0), (0, -.43, 0), .106 * T, .066 * T, c.dark)
        s.ell(U, (x * .016, -.17, .022), (.084 * T, .17, .092 * T), c.dark)
        if skirt:
            s.poly(U, (x * .018, -.2, .1 * T), (-7, x * 10, 0), [(-.055 * T, .1), (0, .125), (.058 * T, .1), (.062 * T, -.04), (0, -.15), (-.052 * T, -.05)], .014, P, bend=(3, 0), peak=.022, bevel=.009, rim=c.rim, rim_w=.011, **R_)
            s.poly(U, (x * .012, -.21, -.092 * T), (9, 180 - x * 8, 0), [(-.055 * T, .1), (.055 * T, .1), (.05 * T, -.07), (0, -.125), (-.05 * T, -.07)], .013, c.low, bend=(3, 0), peak=.02, bevel=.008, **R_)
        for i in range(3 if skirt else 0):
            y = -.08 - .09 * i
            s.poly(U, (x * (.1 - .008 * i) * T, y, .01), (0, x * 82, x * -6), [(-.062, .044), (.056, .056), (.066, -.014), (.0, -.07), (-.062, -.03)], .012, P if i % 2 == 0 else c.lite, bend=(1.6, 0), peak=.018, bevel=.007, **R_)
        s.ell(L, (0, .0, 0), (.066 * T, .07, .068 * T), c.dark)
        s.tube(L, [(0, .0, -.004), (0, -.07, -.004), (0, -.16, -.006), (0, -.29, -.006), (0, -.36, -.004)], [.058 * T, .074 * Cf, .083 * Cf, .062 * Cf, .055 * Cf], P, 6)
        s.poly(L, (0, -.15, -.078 * Cf), (-6, 180, 0), [(-.045 * Cf, .08), (0, .11), (.045 * Cf, .08), (.036 * Cf, -.08), (0, -.13), (-.036 * Cf, -.08)], .013, c.low, peak=.022, bevel=.008, **R_)
        s.poly(L, (0, -.19, .076 * Cf), (4, 0, 0), [(-.034 * Cf, .1), (.034 * Cf, .1), (.04 * Cf, -.03), (0, -.15), (-.04 * Cf, -.03)], .009, c.ink, peak=.013, bevel=.004, edge=2.6, **R_)
        s.poly(L, (0, -.185, .094 * Cf), (4, 0, 0), [(0, .075), (.0135, .0), (0, -.1), (-.0135, .0)], .007, c.glow, bevel=.0035, edge=1., **R_)
        s.cyl(L, (0, -.35, -.004), (0, -.385, -.004), .064 * Cf, .066 * Cf, c.trim, bevel=.007, n=12, **R_)
        if knee:
            s.poly(L, (0, .016, .07 * T), (-6, 0, 0), [(-.06, .04), (0, .082), (.06, .04), (.046, -.05), (0, -.08), (-.046, -.05)], .016, c.lite, peak=.032, bevel=.008, rim=c.rim, rim_w=.011, **R_)
            if gemk:
                gem(s, c, L, (0, .008, .112 * T), (-6, 0, 0), .019, 1.4)
        s.cap(F, (0, .05, -.006), (0, -.01, -.012), .046 * Cf, .052 * foot, c.dark)
        s.ell(F, (0, -.026, -.02), (.05 * foot, .046, .05 * foot), c.dark)
        s.poly(F, (0, .0, -.062 * foot), (8, 180, 0), [(-.044 * foot, .035), (0, .06), (.044 * foot, .035), (.05 * foot, -.045), (-.05 * foot, -.045)], .014, P, bend=(4, 0), peak=.016, bevel=.007, **R_)
        s.poly(F, (0, -.012, .045), (-66, 0, 0), [(-.046 * foot, .062 * foot), (0, .085 * foot), (.046 * foot, .062 * foot), (.06 * foot, -.045), (0, -.07), (-.06 * foot, -.045)], .022, P, peak=.03, bevel=.012, **R_)
        slab(s, F, (0, -.06, .022), (.046 * foot, .011, .08 * foot), (0, 0, 0), c.ink, .005)
        if claws:
            for i in (-1, 0, 1):
                p = np.array([i * .04 * foot, -.034, .112 * foot - abs(i) * .014])
                s.ell(F, p, (.026 * foot, .029, .04 * foot), c.lite)
                s.horn(F, [p + (0, .004, .014), p + (i * .005, .01, .05 * claw), p + (i * .01, -.026, .094 * claw)], .021 * foot, .0012, c.claw, n=5, power=.75, **R_)


def skull(s, c, r, B, rows=3):
    """Gáy và sau đầu: sống giáp dọc chính giữa, hai bên hai lớp tấm xếp chéo, không để đầu trọc."""
    for i in range(rows):
        a = np.radians(28 + 40 * i)
        s.poly('Head', (0, .125 + np.cos(a) * .112 * r, -.02 - np.sin(a) * .124 * r), (-(28 + 40 * i), 180, 0), [(-.03 * r, .035), (0, .06), (.03 * r, .035), (.034 * r, -.02), (0, -.065), (-.034 * r, -.02)], .015, c.lite, peak=.024, bevel=.007, **R_)
    for x in (1, -1):
        for i, (e, g) in enumerate(((34, 38), (4, 40), (-30, 36))):
            u, v = np.radians(e), np.radians(180 - x * g)
            n = np.array([np.sin(v) * np.cos(u), np.sin(u), np.cos(v) * np.cos(u)])
            s.poly('Head', tuple(np.array([0, .125, -.02]) + n * np.array([.108, .114, .122]) * r), (-e, 180 - x * g, x * 24), [(-.05 * r, .03), (0, .06), (.05 * r, .035), (.052 * r, -.025), (0, -.07), (-.05 * r, -.03)], .013, B if i % 2 == 0 else c.low, peak=.02, bevel=.008, **R_)
        s.poly('Head', (x * .1 * r, .13, -.03), (0, x * 94, x * 6), [(-.05, .05), (.04, .055), (.05, .0), (.0, -.08), (-.045, -.045)], .012, B, peak=.018, bevel=.007, **R_)


def head(s, c, r=1., jaw=1., teeth=True, crest=True, snout=True, brow=1., cheek=True, tusk=0., ears=0., eye_w=1., eye_y=.122, mask=None, back=True):
    """Đầu cắt mảng: mày chữ V đè lên dải mắt đen, mắt xếch sáng, mõm sẫm, hàm răng gọn, má giáp."""
    H, B, Lm = 'Head', mask or c.base, c.lite
    if back:
        skull(s, c, r, B)
    s.ell(H, (0, .13, -.02), (.106 * r, .112 * r, .122 * r), B, .008)
    s.ell(H, (0, .06, .02), (.088 * r, .07, .09 * r), c.dark, .008)
    # Dải mắt đen lõm
    s.poly(H, (0, eye_y - .002, .108 * r), (4, 0, 0), [(-.1 * r, .03), (0, .016), (.1 * r, .03), (.096 * r, -.022), (.03, -.034), (-.03, -.034), (-.096 * r, -.022)], .014, c.ink, .002, bend=(5.5, 0), bevel=.003, **R_)
    for x in (1, -1):
        s.poly(H, (x * .046 * r, eye_y - .001, .1185 * r), (2, x * 30, x * 16), [(x * -.032 * eye_w, -.009), (x * -.008, .0085), (x * .034 * eye_w, .0145), (x * .024, -.0035), (x * .0, -.0125)], .006, c.eye, .001, bevel=.0015, **R_)
        # Mày xếch, dày, cạnh trên sáng
        s.poly(H, (x * .05 * r, eye_y + .036, .108 * r), (-22, x * 28, x * 17), [(x * -.056 * r, -.021), (x * .0, -.02), (x * .068 * r, -.006), (x * .072 * r, .026 * brow), (x * .01, .04 * brow), (x * -.056 * r, .024 * brow)], .013, Lm, .002, peak=.013, bevel=.005, **R_)
        if cheek:
            s.poly(H, (x * .084 * r, .072, .06), (0, x * 56, x * 6), [(x * -.05, .036), (x * .03, .058), (x * .058, .02), (x * .03, -.05), (x * -.03, -.066), (x * -.052, -.02)], .013, B, .002, peak=.014, bevel=.005, **R_)
        if ears:
            s.horn(H, [(x * .1 * r, .15, -.03), (x * (.13 + .05 * ears) * r, .18 + .03 * ears, -.07), (x * (.14 + .11 * ears) * r, .22 + .08 * ears, -.12)], .032, .002, B, .003, n=5, flat=.5, axis=(0, 0, 1), sides=4, **R_)
    if crest:
        s.poly(H, (0, .196, .098 * r), (-36, 0, 0), [(0, -.056), (.034, -.012), (.026, .062), (0, .094), (-.026, .062), (-.034, -.012)], .012, B, .002, peak=.02, bevel=.005, **R_)
    if snout:
        s.poly(H, (0, .083, .134 * r), (-8, 0, 0), [(-.024, .02), (.024, .02), (.036, -.012), (.02, -.026), (-.02, -.026), (-.036, -.012)], .02, c.dark, .003, peak=.012, bevel=.005, **R_)
    if teeth:
        w = .056 * jaw
        slab(s, H, (0, .03, .072 * r), (w * 1.12, .034, .054), (0, 0, 0), c.ink, .014, taper=1.06)
        n = 7
        for i in range(n):
            u = (i - (n - 1) / 2) / ((n - 1) / 2)
            px, pz, a = u * w, .072 * r + .057 - .022 * u * u, u * 34
            big = 1.45 if abs(i - 3) == 2 else 1
            for up in (1, -1):
                y = .054 if up > 0 else .006
                h = .0235 * big
                s.poly(H, (px, y - up * h * .42, pz), (0, a, 0), [(-w * .15, up * h * .5), (w * .15, up * h * .5), (w * .06, up * -h * .3), (0, up * -h * .56), (-w * .06, up * -h * .3)], .0055, c.tooth, .0008, bevel=.0015, **R_)
        slab(s, H, (0, -.018, .064 * r), (w * 1.18, .021, .064), (6, 0, 0), B, .012, taper=1.08)
        s.poly(H, (0, -.02, .128 * r), (10, 0, 0), [(-.026, .016), (.026, .016), (.016, -.022), (0, -.034), (-.016, -.022)], .009, Lm, .002, peak=.01, bevel=.004, **R_)
        for x in (1, -1):
            slab(s, H, (x * w * 1.2, .012, .03), (.013, .042, .05), (0, 0, x * -4), B, .008)
            if tusk:
                s.horn(H, [(x * w * .98, -.012, .118 * r), (x * w * 1.22, .018, .15 * r), (x * w * 1.12, .018 + .055 * tusk, .152 * r)], .0165, .0012, c.claw, .002, n=7, **R_)


def spikes(s, bone, pts, mat, r=.03, n=7, k=.004, **o):
    """Gai lớn: mỗi mục (gốc, giữa, ngọn[, độ to])."""
    for q in pts:
        z = q[3] if len(q) > 3 else 1
        s.horn(bone, q[:3], r * z, .0014, mat, k, n=n, power=.85, sides=5, **{**R_, **o})


# ───────────── Quái Trùm ─────────────

def boss():
    """Chúa quỷ khổng lồ: sừng vòng rực vạch lửa, vương miện, giáp vai ba tầng chông, lõi lửa lớn trong móng kẹp, khe dung nham, cánh, đuôi giáo."""
    s = Sculpt()
    c = C(0xc01f30, 0x2a0a18, 0xff9a30, 0xff5a14, (0x7a1a10, 0xffb84a), rough=.4, eye=0xfff0b8, rim=0xffa838)
    hornm = Mat(0x14090f, 0x5e2a2c, rough=.34)
    black = Mat(0x1c0f1a, 0x46283a, rough=.36, metal=.35)
    gold = Mat(0x9a4a10, 0xffb648, rough=.3, metal=.55)
    lava = Mat(0xff4a0a, 0xffc040, rough=.4, glow=1.)
    torso(s, c, W=1.42, D=1.24, waist=1.2, bulk=1.35, core=False, stripes=0)
    # Lõi lửa trong khung vàng, sáu móng kẹp, khe dung nham toả ra khắp ngực
    s.poly('Chest', (0, .115, .232), (-8, 0, 0), [(0, .16), (.085, .07), (.1, 0), (.06, -.09), (0, -.15), (-.06, -.09), (-.1, 0), (-.085, .07)], .02, black, peak=.01, bevel=.008, rim=gold, rim_w=.02, **R_)
    gem(s, c, 'Chest', (0, .118, .258), (-8, 0, 0), .05, 1.45, frame=hornm)
    for x in (1, -1):
        for y0, y1, w in ((.235, .19, .15), (.12, .12, .19), (.0, .045, .15)):
            s.horn('Chest', [(x * w, y0, .2), (x * w * .68, (y0 + y1) / 2 + .006, .275), (x * .042, y1, .285)], .025, .002, c.claw, n=5, sides=5, **R_)
        for pts in ([(.1, .2, .238), (.17, .225, .215), (.21, .2, .185), (.27, .22, .13)], [(.115, .1, .24), (.17, .08, .228), (.21, .1, .2), (.265, .07, .14)], [(.09, .03, .235), (.14, -.01, .215), (.17, .0, .19), (.21, -.05, .14)]):
            s.crack('Chest', [(x * p[0], p[1], p[2]) for p in pts], .0105, lava)
        s.poly('Chest', (x * .15, .235, .14), (-38, x * 26, x * -8), [(x * -.1, .035), (x * .12, .065), (x * .14, -.01), (x * .03, -.055), (x * -.1, -.035)], .015, black, peak=.02, bevel=.007, rim=gold, rim_w=.012, **R_)
    for S, x in SIDES:
        U, L, T, K = f'UpperArm_{S}', f'LowerArm_{S}', f'UpperLeg_{S}', f'LowerLeg_{S}'
        # Giáp vai ba tầng úp, viền vàng, chông lớn
        for j, (r, y, dx, m) in enumerate(((.19, .055, .045, c.base), (.176, -.015, .062, black), (.158, -.08, .068, c.base))):
            s.shell(U, (x * dx, y - .03, 0), (r, r * .82, r * 1.1), .016, m, rot=(0, 0, x * (-28 + 5 * j)), cuts=[(0, -1, 0, -.006), (-x, 0, 0, .1)], rim=gold, rim_w=.02, **R_)
        spikes(s, U, [((x * .04, .15, z), (x * (.13 + .04 * l), .17 + .13 * l, z * 1.5), (x * (.12 + .07 * l), .17 + .33 * l, z * 2. - .02), l) for z, l in ((.1, .8), (.0, 1.3), (-.1, 1.05))], hornm, .046, n=7)
        spikes(s, U, [((x * .16, .06 - .07 * i, .0), (x * .26, .1 - .07 * i, .0), (x * .32, .19 - .08 * i, -.02), .9 - .15 * i) for i in range(2)], c.claw, .04, n=6)
        gem(s, c, U, (x * .1, .07, .19), (-14, x * 26, 0), .028, 1.35)
        spikes(s, L, [((x * .075, -.02 - .062 * i, -.03), (x * .15, .0 - .06 * i, -.07), (x * .2, .1 - .058 * i, -.12), 1.05 - .1 * i) for i in range(3)], c.claw, .034)
        for a in (20, 95):
            q = np.radians(x * a)
            s.crack(L, [(np.sin(q) * .118, -.02, np.cos(q) * .118), (np.sin(q + .15) * .112, -.08, np.cos(q + .15) * .112), (np.sin(q - .1) * .096, -.13, np.cos(q - .1) * .096), (np.sin(q) * .082, -.2, np.cos(q) * .082)], .01, lava)
        s.crack(T, [(x * .05, -.08, .15), (x * .02, -.15, .165), (x * .05, -.2, .155), (x * .02, -.28, .135)], .01, lava)
        s.poly(T, (x * .04, -.06, .13), (-14, x * 20, x * 4), [(-.08, .1), (.085, .1), (.095, -.04), (.01, -.17), (-.08, -.06)], .015, black, bend=(2, 0), peak=.022, bevel=.008, rim=gold, rim_w=.013, **R_)
        spikes(s, K, [((x * .02, .03, .1), (x * .03, .07, .16), (x * .03, .16, .18), .8)], c.claw, .034, n=5)
        spikes(s, K, [((x * .07, -.12 - .1 * i, -.03), (x * .13, -.09 - .1 * i, -.06), (x * .16, .0 - .1 * i, -.1), .8 - .1 * i) for i in range(2)], hornm, .034, n=5)
    # Găng đỏ thẫm viền vàng, khe dung nham, vuốt đen ngọn đỏ rực (Cuồng Thi là tay lửa màu cam)
    g = C(0xc8142a, 0x1e0610, 0xffb648, 0xff5a14, (0x160810, 0xff2a1c), metal=.2, rough=.34, rim=0xffb03a)
    arm(s, g, A=1.42, F=1.66, H=1.62, claw=1.5, petals=5, flare=1.12, cap=False, shoulder=c.dark, upper=c)
    for S, x in SIDES:
        N = f'Hand_{S}'
        for a, b in ((.0, -.052), (.03, -.03), (-.03, -.03)):   # khe dung nham tỏa trên mu bàn tay
            s.crack(N, [(a * .4, -.012, .058), (a * 1.1, (b - .012) * .9, .062), (a * 1.5, b * 1.62, .047)], .011, lava)
        for i in range(4):   # gai vàng trên khớp ngón
            u = (i - 1.5) / 1.5
            s.horn(N, [(x * u * .05, -.142 + .012 * u * u, .022), (x * u * .054, -.15 + .012 * u * u, .062), (x * u * .06, -.176 + .012 * u * u, .088)], .0125, .0012, gold, .001, n=6, sides=5, **R_)
    leg(s, c, T=1.42, Cf=1.55, foot=1.5, claw=1.25, gemk=True)
    s.poly('Hips', (0, .055, .2), (-4, 0, 0), [(-.085, .055), (0, .08), (.085, .055), (.07, -.045), (0, -.12), (-.07, -.045)], .018, black, peak=.01, bevel=.008, rim=gold, rim_w=.016, **R_)
    gem(s, c, 'Hips', (0, .058, .222), (-4, 0, 0), .03, 1.2)
    s.poly('Hips', (0, -.17, .19), (-9, 0, 0), [(-.075, .15), (.075, .15), (.068, -.08), (0, -.23), (-.068, -.08)], .013, c.base, peak=.022, bevel=.007, rim=gold, rim_w=.013, **R_)
    head(s, c, r=1.14, jaw=1.25, tusk=1., brow=1.35, eye_w=1.25, crest=False, back=False)
    H = 'Head'
    skull(s, c, 1.14, black)
    for x in (1, -1):
        P = [(x * .06, .2, .0), (x * .17, .225, -.04), (x * .31, .31, -.03), (x * .35, .5, .05), (x * .25, .68, .15)]
        s.horn(H, P, .074, .002, hornm, n=11, power=.78, sides=6, flute=.0, **R_)
        s.horn(H, [P[0], (x * .11, .212, -.018), (x * .17, .228, -.036)], .082, .076, gold, n=3, sides=6, **R_)
        q = spline(P, 22)
        for t in (7, 10, 13, 16):   # vạch lửa ôm sừng
            d = unit3(q[t + 1] - q[t])
            rr = .002 + .072 * (1 - t / 22) ** .78 + .004
            s.cyl(H, q[t] - d * .009, q[t] + d * .009, rr * 1.03, rr, lava, bevel=.003, n=12, **R_)
        spikes(s, H, [((x * .1, .16, -.05), (x * .21, .16, -.12), (x * .29, .29, -.19))], hornm, .044, n=7)
        spikes(s, H, [((x * .112, .05, .03), (x * .17, .02, .06), (x * .18, -.02, .15), .8)], hornm, .038, n=6)
    # Vương miện: vành vàng, năm chông lửa
    for x, l in ((0, 1.25), (.05, .95), (-.05, .95), (.095, .7), (-.095, .7)):
        s.poly(H, (x, .222 - abs(x) * .16, .118 - abs(x) * .62), (-20, x * 420, x * -40), [(-.026, -.022), (.026, -.022), (.03, .012), (0, .04 + .1 * l), (-.03, .012)], .01, gold, peak=.014, bevel=.005, **R_)
        s.crack(H, [(x * 1.02, .215 - abs(x) * .16, .14 - abs(x) * .62), (x * 1.06, .25 - abs(x) * .16, .134 - abs(x) * .62), (x * 1.1, .27 + .05 * l - abs(x) * .16, .118 - abs(x) * .62)], .006, lava)
    gem(s, c, H, (0, .2, .142), (-18, 0, 0), .017, 1.4)
    # Lưng: chông dung nham lớn dần
    spikes(s, 'Chest', [((0, y, -.19), (0, y + .06, -.32), (0, y + .22 * l, -.42), l) for y, l in ((.27, 1.15), (.15, 1.05), (.03, .85))], hornm, .052, n=7)
    spikes(s, 'Spine', [((0, .08, -.12), (0, .11, -.22), (0, .22, -.29), .7)], hornm, .052, n=6)
    for x in (1, -1):
        s.crack('Chest', [(x * .05, .25, -.215), (x * .1, .18, -.225), (x * .08, .12, -.222), (x * .14, .04, -.2)], .011, lava)
    # Cánh: nan sừng, màng rực dần ra mép
    sway = lambda L, t: np.clip((np.abs(L[:, 0]) - .15) / .5, 0, 1) * .5
    web = Mat(0x3e0a16, 0xff5a1e, rough=.55, glow=0., glow2=.35)
    for x in (1, -1):
        root, elbow = np.array([x * .11, .22, -.17]), np.array([x * .44, .72, -.42])
        s.horn('Chest', [root, (x * .29, .52, -.34), elbow], .054, .036, c.base, n=5, sides=6, flex=sway, **R_)
        s.horn('Chest', [elbow - (0, .02, 0), elbow + np.array([x * .05, .13, .04]), elbow + np.array([x * .01, .3, .05])], .042, .0015, c.claw, n=6, sides=5, flex=sway, **R_)
        tips = [np.array([x * .95, .42, -.58]), np.array([x * .82, .0, -.56]), np.array([x * .55, -.3, -.46])]
        for i, T in enumerate(tips):
            s.horn('Chest', [elbow, (elbow + T) / 2 + np.array([x * .07, .09, -.04]), T], .032 - .003 * i, .002, hornm, n=7, sides=5, flex=sway, **R_)
        fan = [elbow, *tips, np.array([x * .15, -.02, -.2])]
        for i in range(3):
            membrane(s, 'Chest', fan[0], fan[i + 1], fan[i + 2], web, sway, seed=i + 7, th=.006)
    tail = [(0, -.02, -.12), (0, -.18, -.3), (.03, -.44, -.44), (.0, -.66, -.62), (-.05, -.64, -.86), (-.03, -.46, -1.02)]
    wag = lambda L, t: np.clip((-L[:, 2] - .15) / .7, 0, 1)
    s.horn('Hips', tail, .085, .02, c.dark, n=12, sides=6, flex=wag, **R_)
    tp = spline(tail, 14)
    for i in range(1, 14):
        k = 1 - i / 17
        d = unit3(tp[i + 1] - tp[i])
        up = unit3(np.cross(d, (1., 0, 0)))
        up = up if up[1] - up[2] > 0 else -up
        s.horn('Hips', [tp[i] - d * .03, tp[i] + up * .06 * k, tp[i] + d * .08 + up * .13 * k], .062 * k, .002, c.base if i % 2 else black, n=3, sides=4, flex=wag, **R_)
    d = unit3(tp[-1] - tp[-2])
    s.horn('Hips', [tp[-1] - d * .02, tp[-1] + d * .07, tp[-1] + d * .24], .075, .002, c.claw, n=5, sides=4, flat=.3, axis=(1, 0, 0), flex=wag, **R_)
    return s


# ───────────── Đột Biến ─────────────

def mutant():
    """Thú vai u lệch: tay phải khổng lồ bọc mai và ba vuốt lưỡi hái, tay trái nhỏ nhanh, bờm gai xương."""
    s = Sculpt(facet=True)
    c = C(0x1c8c9a, 0x0b1c2c, 0xf6e8c4, 0x48f0ff, (0x8a7a60, 0xfff6dc), rough=.5)
    torso(s, c, W=1.14, D=1.08, waist=1.02, bulk=1.12)
    arm(s, c, A=.92, F=1.02, H=1.02, claw=1.05, ends=('L',))
    arm(s, c, A=1.62, F=2.05, H=1.86, claw=1.45, ends=('R',), fingers=3, petals=5, flare=1.12)
    leg(s, c, T=1.08, Cf=1.12, foot=1.2)
    U, L, N = 'UpperArm_R', 'LowerArm_R', 'Hand_R'
    # Mai vai phải ba tầng chồng, gai xương mọc ra ngoài
    for j, (r, y, dx) in enumerate(((.17, .03, -.03), (.155, -.045, -.05), (.136, -.11, -.055))):
        s.shell(U, (dx, y - .02, 0), (r, r * .82, r * 1.05), .014, c.base if j % 2 == 0 else c.low, .002, rot=(0, 0, 26 - 4 * j), cuts=[(0, -1, 0, -.006), (1, 0, 0, .1)], **R_)
        s.shell(U, (dx, y - .02, 0), (r + .006, r * .82 + .006, r * 1.05 + .006), .008, c.trim, .001, rot=(0, 0, 26 - 4 * j), cuts=[(0, 1, 0, .012), (0, -1, 0, -.004), (1, 0, 0, .1)], **R_)
    spikes(s, U, [((-.08, .08, z), (-.16, .16, z * 1.3), (-.24 - .02 * l, .27 * l + .04, z * 1.6 - .03), l) for z, l in ((.08, .85), (.0, 1.2), (-.085, .95))], c.claw, .042, n=8)
    spikes(s, L, [((-.085, -.03 - .07 * i, -.03), (-.17, .0 - .068 * i, -.07), (-.235, .1 - .066 * i, -.13), 1 - .1 * i) for i in range(3)], c.claw, .04)
    gem(s, c, L, (.02, -.11, .13), (2, 8, 0), .028, 1.6)
    spikes(s, 'UpperArm_L', [((.05, .05, z), (.09, .11, z * 1.2), (.11, .19, z * 1.4 - .02), .8) for z in (.045, -.045)], c.claw, .03)
    spikes(s, 'Chest', [((0, y, -.13), (0, y + .05, -.22), (0, y + .16 * l, -.27), l) for y, l in ((.25, 1.), (.16, .9), (.07, .75))], c.claw, .034)
    head(s, c, r=.98, jaw=1.12, tusk=1.25, ears=.7, crest=True)
    for i, (y, z, l) in enumerate(((.235, .06, .8), (.25, .0, 1.), (.235, -.065, 1.05), (.19, -.12, .95))):
        s.poly('Head', (0, y, z), (-58 - 26 * i, 0, 0), [(-.036, -.02), (.036, -.02), (.028, .05), (0, .1 * l), (-.028, .05)], .012, c.lite if i % 2 else c.base, .002, peak=.02, bevel=.005, **R_)
    return s


# ───────────── Thiết Giáp ─────────────

def armored():
    """Tượng thép: vai khối vuông khổng lồ, mũ trụ khe sáng, cẳng tay là khiên, chân cột."""
    s = Sculpt(facet=True)
    c = C(0xb2bfca, 0x1c232c, 0xf2f6fa, 0x9fe0ff, (0x9aa8b4, 0xffffff), metal=.45, rough=.36, eye=0xe8faff, rim=0xffffff)
    navy = Mat(0x1f3550, 0x33547a, rough=.36, metal=.4)
    torso(s, c, W=1.22, D=1.14, waist=1.2, bulk=1.2, stripes=2)
    arm(s, c, A=1.2, F=1.4, H=1.32, claw=.72, petals=4, flare=1.06)
    leg(s, c, T=1.24, Cf=1.6, foot=1.35, claws=False, gemk=True)
    for x in (1, -1):
        s.poly('Chest', (x * .118, .2, .13), (-30, x * 24, x * -4), [(x * -.09, .035), (x * .105, .05), (x * .12, -.02), (x * -.085, -.035)], .014, navy, .002, peak=.012, bevel=.007, **R_)
    for S, x in SIDES:
        U, L, F = f'UpperArm_{S}', f'LowerArm_{S}', f'Foot_{S}'
        slab(s, U, (x * .062, .062, 0), (.128, .06, .142), (0, 0, x * -20), c.base, .022, taper=.8)
        slab(s, U, (x * .075, -.008, 0), (.138, .022, .152), (0, 0, x * -20), navy, .01)
        slab(s, U, (x * .072, -.052, 0), (.124, .03, .136), (0, 0, x * -20), c.lite, .013)
        slab(s, U, (x * .1, .128, 0), (.062, .032, .1), (0, 0, x * -20), navy, .012, taper=.7)
        gem(s, c, U, (x * .07, .05, .152), (0, x * 6, x * -20), .026, 1.3)
        a = x * 62
        q = np.radians(a)
        s.poly(L, (np.sin(q) * .11, -.115, np.cos(q) * .11), (0, a, 0), [(-.075, .13), (0, .2), (.075, .13), (.082, -.03), (0, -.17), (-.082, -.03)], .015, c.base, .002, bend=(1.5, 0), peak=.022, bevel=.008, **R_)
        s.poly(L, (np.sin(q) * .137, -.11, np.cos(q) * .137), (0, a, 0), [(-.036, .075), (0, .115), (.036, .075), (.038, -.02), (0, -.095), (-.038, -.02)], .009, navy, .002, peak=.012, bevel=.004, **R_)
        gem(s, c, L, (np.sin(q) * .156, -.1, np.cos(q) * .156), (0, a, 0), .017, 1.6)
        slab(s, F, (0, -.026, .05), (.072, .042, .125), (0, 0, 0), c.base, .02, taper=.82)
        slab(s, F, (0, -.034, .135), (.062, .034, .048), (0, 0, 0), navy, .016, taper=.8)
    slab(s, 'Hips', (0, .075, 0), (.182, .034, .142), (0, 0, 0), navy, .014)
    gem(s, c, 'Hips', (0, .075, .155), (0, 0, 0), .026, 1.1)
    s.poly('Hips', (0, -.07, .142), (-6, 0, 0), [(-.066, .1), (.066, .1), (.052, -.07), (0, -.13), (-.052, -.07)], .013, c.base, .002, peak=.018, bevel=.006, **R_)
    # Mũ trụ: hộp vát, che kín, khe mắt chữ V, song miệng
    H = 'Head'
    slab(s, 'Neck', (0, .035, -.01), (.12, .05, .11), (0, 0, 0), c.dark, .02, taper=.85)
    s.ell(H, (0, .115, -.005), (.108, .125, .122), c.base, .004)
    skull(s, c, 1.04, c.base)
    slab(s, H, (0, .2, -.008), (.106, .04, .118), (-4, 0, 0), navy, .024, taper=.72)
    s.poly(H, (0, .12, .112), (3, 0, 0), [(-.098, .034), (0, .018), (.098, .034), (.092, -.018), (.03, -.032), (-.03, -.032), (-.092, -.018)], .014, c.ink, .002, bend=(5, 0), bevel=.003, **R_)
    for x in (1, -1):
        s.poly(H, (x * .047, .1215, .1235), (2, x * 28, x * 15), [(x * -.032, -.008), (x * -.008, .009), (x * .036, .0145), (x * .024, -.004), (x * .0, -.012)], .006, c.eye, .001, bevel=.0015, **R_)
        s.poly(H, (x * .052, .05, .1), (4, x * 34, 0), [(x * -.056, .036), (x * .05, .05), (x * .06, -.02), (x * .015, -.082), (x * -.05, -.07)], .015, c.lite, .002, peak=.014, bevel=.006, **R_)
        s.poly(H, (x * .05, .165, .105), (-20, x * 26, x * 10), [(x * -.056, -.018), (x * .064, -.014), (x * .066, .026), (x * -.056, .03)], .013, c.lite, .002, peak=.008, bevel=.005, **R_)
        for i in range(3):
            slab(s, H, (x * (.018 + .019 * i), .034, .128 - .01 * i), (.0045, .03 - .004 * i, .014), (0, x * 30, 0), c.ink, .001)
        s.cyl(H, (x * .1, .11, -.01), (x * .128, .11, -.01), .04, .034, navy, .002, .008, **R_)
        s.cyl(H, (x * .126, .11, -.01), (x * .131, .11, -.01), .018, .016, c.glow, .001, .002, **R_)
    s.poly(H, (0, .235, .02), (0, 90, 0), [(-.13, -.05), (-.105, .03), (.0, .05), (.11, .02), (.13, -.05)], .012, c.trim, .002, bevel=.004, **R_)
    gem(s, c, H, (0, .192, .122), (-14, 0, 0), .015, 1.6)
    return s


# ───────────── Ẩn Ảnh ─────────────

def shade():
    """Sát thủ bóng: mũ trùm nhọn, mặt nạ che miệng, áo choàng xẻ, thân mảnh, lưỡi bọ ngựa dài sau khuỷu."""
    s = Sculpt(facet=True)
    c = C(0x7a35c8, 0x190c2c, 0xe0a0ff, 0xd85cff, (0x6a30a8, 0xf6dcff), rough=.46, eye=0xffeaff, rim=0xe088ff)
    cloth = Mat(0x2c1650, 0x522690, rough=.8, det='cloth')
    lining = Mat(0x150a24, 0x2a1548, rough=.85, det='cloth')
    edge = Mat(0x5a20a0, 0xf4c4ff, rough=.2, metal=.2, glow=0., glow2=.6)
    torso(s, c, W=.86, D=.88, waist=.8, bulk=.78)
    arm(s, c, A=.72, F=.84, H=1.04, claw=1.6, petals=4, spread=1.25, claw_mat=edge)
    leg(s, c, T=.82, Cf=.86, foot=.95, claw=1.1)
    for S, x in SIDES:
        L = f'LowerArm_{S}'
        s.horn(L, [(x * .04, -.2, -.02), (x * .075, -.06, -.06), (x * .095, .12, -.12), (x * .07, .3, -.21)], .036, .0014, edge, .003, n=12, power=.7, flat=.34, axis=(1, 0, 0), sides=4, **R_)
        s.horn(L, [(x * .04, -.15, -.03), (x * .072, -.09, -.11), (x * .072, .01, -.17)], .02, .0014, edge, .003, n=7, flat=.4, axis=(1, 0, 0), sides=4, **R_)
        spikes(s, f'UpperArm_{S}', [((x * .03, .05, z), (x * .07, .13, z * 1.2), (x * .1, .24, z * 1.4 - .03), .8) for z in (.03, -.04)], c.claw, .03)
    # Áo choàng ngắn trên vai + hai vạt dài xẻ sau
    s.shell('Chest', (0, .13, -.015), (.222, .165, .165), .009, cloth, .004, cuts=[(0, -1, 0, -.02)])
    s.horn('Chest', [(np.sin(a) * .222, .148, np.cos(a) * .166 - .015) for a in np.linspace(.5, 5.78, 15)], .008, .008, c.trim, .001, n=28, sides=4)
    sway = lambda L, t: np.clip(t, 0, 1) ** 1.5
    hang = lambda L, t: {'Chest': np.clip(1 - t * 2.2, 0, 1), 'Spine': np.clip(1 - np.abs(t - .4) * 3, 0, 1), 'Hips': np.clip(t * 2.2 - .7, 0, 1)}
    s.skirt('Chest', .16, -.66, .19, .3, cloth, folds=7, amp=.03, rag=.22, th=.006, arc=(105, 176), depth=.8, seed=4, cz=-.015, flex=sway, wf=hang)
    s.skirt('Chest', .16, -.66, .19, .3, cloth, folds=7, amp=.03, rag=.22, th=.006, arc=(184, 255), depth=.8, seed=5, cz=-.015, flex=sway, wf=hang)
    s.poly('Hips', (0, -.12, .125), (-5, 0, 0), [(-.06, .17), (.06, .17), (.05, -.12), (0, -.24), (-.05, -.12)], .008, cloth, .002, peak=.008, bevel=.003, flex=lambda L, t: np.clip(-L[:, 1] / .5, 0, 1))
    s.cyl('Hips', (0, .062, 0), (0, .096, 0), .138, .134, c.trim, .002, .006, **R_)
    # Đầu: mặt nạ trong mũ trùm nhọn
    H = 'Head'
    head(s, c, r=.86, teeth=False, snout=False, crest=False, cheek=False, eye_y=.116, back=False)
    s.poly(H, (0, .055, .088), (6, 0, 0), [(-.066, .045), (0, .062), (.066, .045), (.05, -.05), (0, -.085), (-.05, -.05)], .016, c.dark, .003, bend=(6, 0), peak=.03, bevel=.005, **R_)
    for x in (1, -1):
        s.horn(H, [(x * .012, .072, .127), (x * .036, .058, .114), (x * .058, .05, .086)], .0055, .0015, c.trim, .001, n=4, sides=4, **R_)
    s.shell(H, (0, .125, -.015), (.122, .152, .14), .011, c.base, .003, rot=(-6, 0, 0), cuts=[(0, -1, 0, .125), (0, -.25, .97, .062)])
    s.horn(H, [(0, .235, -.02), (0, .3, -.09), (0, .285, -.2)], .07, .004, c.base, .02, n=7, flex=lambda L, t: t * .4)
    s.horn(H, [(-.082, -.015, .06), (-.098, .09, .072), (-.066, .205, .062), (0, .252, .05), (.066, .205, .062), (.098, .09, .072), (.082, -.015, .06)], .0125, .0125, c.trim, .002, n=18, sides=4)
    gem(s, c, H, (0, .215, .082), (-28, 0, 0), .017, 1.5)
    for x in (1, -1):   # hai dải mũ rủ trước ngực
        s.poly('Chest', (x * .088, .1, .135), (-6, x * 14, x * 4), [(-.026, .17), (.026, .17), (.03, -.12), (0, -.19), (-.03, -.12)], .007, lining, .002, bevel=.003, flex=lambda L, t: np.clip((.12 - L[:, 1]) / .4, 0, 1) * .5)
    return s


# ───────────── Dược Thi ─────────────

def healer():
    """Bình độc sống: bụng tròn có cửa kính dịch xanh, mặt nạ phòng độc ống dẫn, hai bình lưng, chuỗi bọng sáng."""
    s = Sculpt(facet=True)
    c = C(0x86a83c, 0x1c2c22, 0xe2ff8a, 0xa8ff2c, (0x6a8a30, 0xf2ffb8), rough=.42, eye=0xfaffd0, rim=0xe0b050)
    rub = Mat(0x14201e, 0x28403a, rough=.5)
    brass = Mat(0x8a6420, 0xe0b050, rough=.34, metal=.6)
    ooze = Mat(0x7fe010, 0xe4ff80, rough=.18, glow=.75)
    torso(s, c, W=1.06, D=1.1, waist=1.24, belly=1., bulk=1., core=False, abs_=False, stripes=2)
    s.ell('Spine', (0, .06, .1), (.23, .2, .172), c.base, .01, round=True)
    # Cửa kính trên bụng: vành đồng tám ốc, dịch sáng
    s.cyl('Spine', (0, .055, .2), (0, .055, .284), .118, .108, brass, .003, .01, **R_)
    s.cyl('Spine', (0, .055, .262), (0, .055, .3), .088, .088, c.ink, .001, .002, op='cut')
    s.ell('Spine', (0, .055, .258), (.092, .092, .03), ooze, .002, round=True, **R_)
    for i in range(8):
        a = i * .7854 + .39
        s.cyl('Spine', (np.sin(a) * .101, .055 + np.cos(a) * .101, .274), (np.sin(a) * .101, .055 + np.cos(a) * .101, .294), .0105, .009, c.dark, .001, .002, **R_)
    for p, r in (((.035, .085, .278), .016), ((-.03, .03, .28), .02), ((-.02, .1, .28), .011), ((.03, .02, .281), .01)):
        s.ell('Spine', p, r, Mat(0xe8ffa0, glow=.9), .003, round=True, **R_)
    for x in (1, -1):
        s.cyl('Chest', (x * .082, -.13, -.2), (x * .082, .24, -.21), .068, .068, ooze, .002, .02, **R_)
        for y in (-.14, .05, .21):
            s.cyl('Chest', (x * .082, y, -.2 - .0 * y), (x * .082, y + .045, -.2 - .0 * y), .077, .077, brass, .002, .008, **R_)
        s.cyl('Chest', (x * .082, .25, -.21), (x * .082, .305, -.21), .04, .03, rub, .002, .006, **R_)
        s.horn('Chest', [(x * .082, .3, -.21), (x * .15, .39, -.13), (x * .17, .33, .03), (x * .1, .275, .13), (x * .05, .31, .19)], .02, .019, rub, .002, n=16, round=True, ridge=.004, rings=22)
    s.poly('Chest', (0, .08, -.17), (0, 180, 0), [(-.13, .17), (.13, .17), (.11, -.17), (-.11, -.17)], .014, c.dark, .003, bevel=.005, **R_)
    arm(s, c, A=1.08, F=1.16, H=1.26, claw=.95, petals=5, flare=1.08)
    leg(s, c, T=1.14, Cf=1.2, foot=1.3, claw=.9)
    for S, x in SIDES:
        U, L = f'UpperArm_{S}', f'LowerArm_{S}'
        for i, (p, r) in enumerate((((x * .075, .06, .05), .043), ((x * .1, .035, -.02), .048), ((x * .055, .085, -.045), .04), ((x * .03, .098, .02), .034))):
            s.ell(U, p, r * 1.13, c.dark, .003, round=True, **R_)
            s.ell(U, tuple(np.array(p) + np.array([x * .4, .75, .1]) * r * .34), r * .95, ooze, .002, round=True, **R_)
        for i in range(3):
            p = np.array([x * .078, -.05 - .055 * i, -.01])
            s.ell(L, p, .032 - .003 * i, c.dark, .003, round=True, **R_)
            s.ell(L, p + (x * .009, .004, .002), .027 - .003 * i, ooze, .002, round=True, **R_)
    # Đầu: mặt nạ phòng độc
    H = 'Head'
    head(s, c, r=1., teeth=False, snout=False, ears=.55, brow=1.15)
    s.poly(H, (0, .06, .1), (4, 0, 0), [(-.08, .035), (0, .05), (.08, .035), (.062, -.05), (0, -.075), (-.062, -.05)], .018, rub, .003, bend=(5, 0), peak=.012, bevel=.006, **R_)
    s.cyl(H, (0, .048, .11), (0, .04, .178), .054, .058, rub, .002, .006, **R_)
    s.cyl(H, (0, .0405, .172), (0, .0385, .192), .064, .06, brass, .002, .006, **R_)
    s.cyl(H, (0, .038, .184), (0, .037, .2), .045, .045, c.ink, .001, .002, op='cut')
    for i in range(4):
        slab(s, H, (0, .0385, .186), (.047, .0055, .006), (0, 0, i * 45), brass, .001)
    gem(s, c, H, (0, .0385, .192), (0, 0, 0), .014, 1.2)
    for x in (1, -1):
        s.cyl(H, (x * .06, .022, .125), (x * .098, .0, .15), .029, .032, brass, .002, .005, **R_)
        s.horn(H, [(x * .07, .02, .12), (x * .13, -.02, .1), (x * .135, -.07, .0), (x * .1, -.07, -.1)], .02, .02, rub, .002, n=12, round=True, ridge=.004, rings=16)
    return s


# ───────────── Hắc Vụ ─────────────

def mist():
    """Thầy tế khói: mặt nạ xương hươu gạc lớn, áo choàng dài xanh than, chuỗi bùa, ống khói trên vai."""
    s = Sculpt(facet=True)
    c = C(0x2c3044, 0x090b12, 0xd8e6f0, 0xbfeaff, (0x6a7488, 0xffffff), rough=.5, eye=0xeafcff, tooth=0xe8e2d0, rim=0xe6dcc4)
    bone = Mat(0xb6a98c, 0xf6eedb, rough=.45)
    boned = Mat(0x6e6452, 0xc6b999, rough=.5)
    robe = Mat(0x1c2234, 0x3b4766, rough=.85, det='cloth')
    robed = Mat(0x11141f, 0x262e44, rough=.88, det='cloth')
    iron = Mat(0x2c3444, 0x66738c, rough=.4, metal=.5)
    torso(s, c, W=1., D=.98, waist=.94, bulk=.92, belt=False, hips=False)
    arm(s, c, A=.88, F=.94, H=1.16, claw=1.15, petals=4, plate=c.base)
    leg(s, c, T=.88, Cf=.95, foot=1.05, skirt=False)
    for S, x in SIDES:
        U, L = f'UpperArm_{S}', f'LowerArm_{S}'
        for j, r in enumerate((.128, .112)):
            s.shell(U, (x * .02, -.01 - .05 * j, 0), (r, r * .82, r * 1.02), .01, robe if j == 0 else c.base, .003, rot=(0, 0, x * -24), cuts=[(0, -1, 0, -.004), (-x, 0, 0, .08)], **R_)
        s.skirt(L, .03, -.17, .062, .125, robe, folds=6, amp=.016, rag=.08, th=.006, depth=1., seed=3, flex=lambda L_, t: t * .4)
        for px, pz, h, r in ((.115, -.125, .32, .042), (.19, -.075, .22, .034)):
            a, b = np.array([x * px, .15, pz]), np.array([x * px * 1.25, .15 + h, pz - .06])
            s.cyl('Chest', a, b, r, r * 1.1, iron, .003, .004, **R_)
            d = (b - a) / np.linalg.norm(b - a)
            for q in (.35, .94):
                s.cyl('Chest', a + (b - a) * q - d * .014, a + (b - a) * q + d * .014, r * 1.3, r * 1.3, c.trim, .001, .004, **R_)
            s.cyl('Chest', b - d * .05, b + d * .03, r * .84, r * .84, c.ink, .001, .001, op='cut')
            s.cyl('Chest', b - d * .06, b - d * .03, r * .84, r * .84, c.glow, .001, .002, **R_)
    s.shell('Chest', (0, .12, -.01), (.24, .15, .175), .011, robe, .004, cuts=[(0, -1, 0, .0)])
    s.horn('Chest', [(np.sin(a) * .238, .118, np.cos(a) * .176 - .01) for a in np.linspace(.42, 5.86, 15)], .009, .009, c.trim, .001, n=28, sides=4)
    hang = lambda L, t: np.clip(t, 0, 1) ** 1.4 * .7

    def legs(L, t):
        side = np.clip(L[:, 0] / .14, -1, 1)
        low = np.clip((t - .25) / .6, 0, 1)
        return {'Hips': 1 - low * .55, 'UpperLeg_L': low * np.clip(.5 + side * .5, 0, 1), 'UpperLeg_R': low * np.clip(.5 - side * .5, 0, 1)}
    s.skirt('Hips', .14, -.78, .158, .31, robe, folds=9, amp=.026, rag=.12, th=.007, arc=(26, 334), depth=.82, seed=11, flex=hang, wf=legs)
    s.poly('Hips', (0, -.2, .15), (-5, 0, 0), [(-.07, .28), (.07, .28), (.06, -.2), (0, -.34), (-.06, -.2)], .008, robed, .002, peak=.008, bevel=.003, flex=lambda L, t: np.clip(-L[:, 1] / .6, 0, 1), wf=lambda L, t: {'Hips': np.ones(len(t))})
    s.poly('Hips', (0, -.22, .165), (-5, 0, 0), [(0, .12), (.03, .04), (0, -.05), (-.03, .04)], .006, c.trim, .001, bevel=.002, wf=lambda L, t: {'Hips': np.ones(len(t))}, flex=.2)
    s.cyl('Hips', (0, .07, 0), (0, .108, 0), .178, .172, boned, .002, .007, **R_)
    for i in range(7):
        a = (i - 3) * .36
        s.poly('Hips', (np.sin(a) * .186, .045, np.cos(a) * .168), (0, np.degrees(a), 0), [(-.014, .035), (.014, .035), (.017, -.01), (0, -.045), (-.017, -.01)], .008, bone, .001, peak=.008, bevel=.002, **R_)
    H = 'Head'
    s.shell(H, (0, .105, -.05), (.125, .145, .125), .011, robe, .003, cuts=[(0, -1, 0, .1), (0, .35, .94, .055)])
    s.ell(H, (0, .118, -.015), (.092, .1, .1), boned, .004)
    # Mặt nạ hươu: trán, sống mũi dài vát, má, hai hốc mắt đen có mắt xếch
    s.poly(H, (0, .172, .07), (-30, 0, 0), [(-.068, -.03), (0, -.05), (.068, -.03), (.056, .05), (0, .085), (-.056, .05)], .016, bone, .003, peak=.02, bevel=.006, **R_)
    s.poly(H, (0, .062, .128), (-34, 0, 0), [(-.036, .09), (.036, .09), (.045, .03), (.03, -.075), (.0, -.09), (-.03, -.075), (-.045, .03)], .022, bone, .003, peak=.026, bevel=.007, **R_)
    s.poly(H, (0, .12, .094), (4, 0, 0), [(-.098, .03), (0, .012), (.098, .03), (.09, -.026), (.04, -.034), (0, -.01), (-.04, -.034), (-.09, -.026)], .015, c.ink, .001, bend=(6, 0), bevel=.003, **R_)
    s.poly(H, (0, .1, .13), (-34, 0, 0), [(-.02, .062), (.02, .062), (.03, .0), (.018, -.06), (-.018, -.06), (-.03, .0)], .015, bone, .002, peak=.018, bevel=.005, **R_)
    for x in (1, -1):
        s.poly(H, (x * .056, .118, .104), (2, x * 34, x * 17), [(x * -.03, -.008), (x * -.008, .009), (x * .034, .0145), (x * .022, -.004), (x * .0, -.012)], .006, c.eye, .001, bevel=.0015, **R_)
        s.poly(H, (x * .062, .06, .075), (0, x * 50, x * -8), [(x * -.045, .032), (x * .035, .036), (x * .03, -.02), (x * -.03, -.05)], .012, boned, .002, peak=.012, bevel=.004, **R_)
        s.poly(H, (x * .0125, .0, .183), (-60, x * 10, x * -8), [(-.006, .016), (.006, .016), (.007, -.014), (-.005, -.014)], .008, c.ink, .001, bevel=.001, **R_)
        P = [(x * .055, .19, -.02), (x * .14, .27, -.06), (x * .24, .38, -.05), (x * .27, .52, .02), (x * .21, .63, .07)]
        s.horn(H, P, .034, .003, boned, .004, n=12, power=.8, **R_)
        for a, b, d in (((.14, .27, -.06), (.16, .34, .02), (.15, .43, .075)), ((.215, .355, -.052), (.3, .385, -.09), (.375, .47, -.09)), ((.265, .47, -.0), (.335, .515, .02), (.375, .6, .02))):
            s.horn(H, [(x * q[0], q[1], q[2]) for q in (a, b, d)], .021, .002, bone, .003, n=6, **R_)
    slab(s, H, (0, -.012, .115), (.03, .013, .05), (24, 0, 0), boned, .006, taper=1.1)
    gem(s, c, H, (0, .186, .1), (-30, 0, 0), .015, 1.5)
    return s


# ───────────── Vượn Dịch ─────────────

def shag(s, bone, a, b, r0, r1, n, l, mats, seed, back=(0, -1, 0), arc=(-180, 180), w=.042):
    """Lông thành mảng nhọn lớn xếp lớp (như lá), không ra sợi vụn."""
    rs = np.random.RandomState(seed)
    a, b, bk = (np.array(v, float) for v in (a, b, back))
    for i in range(n):
        t = i / max(1, n - 1)
        g = np.radians(arc[0] + (arc[1] - arc[0]) * ((i * .618034 + .13 * seed) % 1))
        o = np.array([np.sin(g), 0, np.cos(g)])
        p = a + (b - a) * t + o * (r0 + (r1 - r0) * t) * .9
        L = l * (.85 + .3 * rs.rand())
        s.horn(bone, [p, p + (o * .5 + bk * .5) * L * .55, p + (o * .5 + bk) * L], w * (.85 + .3 * rs.rand()), .0015, mats[i % len(mats)], .003, n=4, power=.7, flat=.42, axis=o, sides=4)


def ape():
    """Khỉ đột chiến: vai lưng bờm lông mảng lớn, hai cẳng tay khổng lồ bọc giáp vàng, mõm to nanh ngược."""
    s = Sculpt(facet=True)
    c = C(0xc08c1e, 0x2c1a0e, 0xffe27a, 0xffdc3a, (0xb88420, 0xfff2b8), rough=.5, rim=0xffe27a)
    fur = [Mat(0x5a3420, 0x8c5830, rough=.75, det='fur'), Mat(0x3c2018, 0x6e4226, rough=.75, det='fur'), Mat(0x7a4a28, 0xc08a4a, rough=.75, det='fur')]
    gold = Mat(0xa86a18, 0xffcc58, rough=.3, metal=.6)
    torso(s, c, W=1.3, D=1.24, waist=1.12, bulk=1.36)
    arm(s, c, A=1.42, F=1.78, H=1.56, claw=.85, petals=5, flare=1.1)
    leg(s, c, T=1.06, Cf=1.06, foot=1.3, claw=.8, skirt=False)
    shag(s, 'Chest', (0, .3, -.05), (0, .0, -.05), .15, .185, 26, .15, fur, 1, back=(0, -1, -.35), arc=(85, 275), w=.05)
    shag(s, 'Chest', (0, .3, -.02), (0, .25, .0), .17, .2, 12, .13, fur, 2, back=(0, -.9, 0), arc=(-120, 120), w=.045)
    shag(s, 'Hips', (0, .05, 0), (0, -.03, 0), .15, .155, 16, .15, fur, 4, w=.05)
    for S, x in SIDES:
        U, L, T = f'UpperArm_{S}', f'LowerArm_{S}', f'UpperLeg_{S}'
        shag(s, U, (x * .02, .09, 0), (x * .015, -.12, 0), .1, .1, 17, .13, fur, 5, w=.044)
        shag(s, T, (0, -.02, 0), (0, -.3, 0), .098, .075, 14, .12, fur, 6, w=.042)
        spikes(s, U, [((x * .06, .1, z), (x * .12, .18, z * 1.2), (x * .16, .3, z * 1.4 - .03), 1.) for z in (.045, -.055)], c.claw, .036)
        spikes(s, L, [((x * .09, -.04 - .075 * i, -.035), (x * .15, -.02 - .07 * i, -.075), (x * .19, .07 - .07 * i, -.125), .9 - .1 * i) for i in range(2)], c.claw, .038)
        s.cyl(L, (0, -.03, 0), (0, .01, 0), .118, .112, gold, .002, .008, **R_)
        for i in range(4):   # đốt nắm đấm bọc vàng
            s.poly(f'Hand_{S}', ((i - 1.5) * .034, -.142, .034), (-20, 0, 0), [(-.014, .018), (.014, .018), (.012, -.012), (0, -.024), (-.012, -.012)], .009, gold, .001, peak=.012, bevel=.003, **R_)
    s.cyl('Hips', (0, .062, 0), (0, .11, 0), .172, .168, gold, .002, .009, **R_)
    gem(s, c, 'Hips', (0, .086, .172), (0, 0, 0), .028, 1.1)
    head(s, c, r=1.12, jaw=1.32, tusk=1.5, brow=1.3, crest=False)
    shag(s, 'Head', (0, .25, -.02), (0, .06, -.05), .06, .115, 18, .13, fur, 11, back=(0, -.75, -.55), arc=(72, 288), w=.044)
    for i, (y, z) in enumerate(((.225, .075), (.262, .02), (.26, -.05))):
        s.horn('Head', [(0, y - .03, z), (0, y + .03, z - .01), (0, y + .085, z - .07)], .042, .002, fur[2 if i % 2 else 0], .003, n=5, flat=.5, axis=(1, 0, 0), sides=4, **R_)
    return s


# ───────────── Cuồng Thi ─────────────

def frenzy():
    """Quỷ lửa sổng xích (thân đen than, lửa xanh ma trơi; quả bom xung lực cùng màu): bờm lửa từ trán xuống lưng, vai phừng ngọn lửa, còng sắt đứt xích, ngực nứt chữ X rực."""
    s = Sculpt(facet=True)
    c = C(0x34343e, 0x08080c, 0x9cc4ff, 0x2f9bff, (0x1a5cff, 0xd6f0ff), rough=.36, metal=.25, eye=0xe8f6ff)
    flame = Mat(0x1c62ff, 0xb4e6ff, rough=.4, glow=.4, glow2=.75)
    iron = Mat(0x3a3c46, 0x8a909c, rough=.32, metal=.6)
    torso(s, c, W=1.08, D=1., waist=.92, bulk=1.08, stripes=0, core=False)
    # Ngực: vết nứt chữ X rực
    for x in (1, -1):
        s.horn('Chest', [(x * .115, .215, .13), (x * .05, .155, .176), (0, .115, .184), (x * -.045, .07, .172), (x * -.085, .01, .13)], .0145, .003, c.glow, .001, n=8, sides=4, **R_)
        s.horn('Chest', [(x * .12, .216, .122), (x * .05, .155, .168), (0, .115, .176), (x * -.045, .07, .164), (x * -.09, .008, .122)], .023, .008, c.ink, .001, n=8, sides=4, **R_)
    gem(s, c, 'Chest', (0, .115, .187), (-6, 0, 0), .034, 1.35)
    arm(s, c, A=1.12, F=1.2, H=1.16, claw=1.3, petals=4, spread=1.4, ring=False, claw_mat=flame)
    leg(s, c, T=1.04, Cf=1.1, foot=1.15, claw=1.1)
    for S, x in SIDES:
        U, L, K = f'UpperArm_{S}', f'LowerArm_{S}', f'LowerLeg_{S}'
        spikes(s, U, [((x * .04, .05, z), (x * (.1 + .02 * l), .08 + .09 * l, z * 1.3 - .01), (x * (.09 + .06 * l), .08 + .24 * l, z * 1.5 - .06), l) for z, l in ((.06, .85), (.0, 1.25), (-.065, 1.))], flame, .04, n=8, flex=lambda L_, t: t * .3)
        for i in range(4):   # lưỡi lửa bốc dọc sống cẳng tay
            z = -.02 - .04 * i
            s.horn(L, [(x * .02, z, .056), (x * .03, z + .035, .092 + .006 * i), (x * .012, z + .1, .112 + .008 * i)], .024 - .002 * i, .0015, flame, .001, n=7, sides=5, flex=lambda L_, t: t * .3, **R_)
        s.horn(f'Hand_{S}', [(0, -.045, .024), (0, -.03, .062), (0, .012, .086)], .02, .0015, flame, .001, n=7, sides=5, flex=lambda L_, t: t * .3, **R_)
        for y in (-.17, -.235):
            s.cyl(L, (0, y, 0), (0, y - .02, 0), .064, .064, iron, .001, .005, **R_)
        s.cyl(L, (0, -.185, 0), (0, -.24, 0), .058, .058, Mat(0x24262e, 0x4a4e5a, rough=.4, metal=.6), .001, .004, **R_)
        for i in range(4 if x > 0 else 3):
            q = np.array([x * .072, -.21, -.02]) + np.array([x * .027, -.004, -.022]) * i
            u, v = np.array([x * .021, .0, -.016]), (np.array([0, .016, 0]) if i % 2 == 0 else np.array([.011, 0, .0105]))
            s.horn(L, [q + u * np.cos(w) + v * np.sin(w) for w in np.linspace(0, 6.283, 9)], .0065, .0065, iron, .0008, n=10, sides=4, **R_)
        s.cyl(K, (0, -.345, 0), (0, -.385, 0), .08, .082, iron, .001, .006, **R_)
        for i in range(2):
            s.horn(f'UpperLeg_{S}', [(x * .09, -.05 - .1 * i, .05), (x * .06, -.075 - .1 * i, .092), (x * .0, -.07 - .1 * i, .1)], .0085, .002, c.glow, .001, n=5, sides=4, **R_)
    for b, ys, l in (('Chest', (.25, .17, .09, .01), 1.), ('Spine', (.1,), .7)):
        for i, y in enumerate(ys):
            for x in ((.035, -.035) if i % 2 == 0 else (0,)):
                a, q = np.array([x, y, -.13 + .02 * (b == 'Spine')]), l * (1.1 - .1 * i)
                s.horn(b, [a, a + np.array([x * .7, .06, -.09]) * q, a + np.array([x * 1.6, .2, -.15]) * q], .034, .0015, flame, .003, n=6, sides=5, flex=lambda L_, t: t * .3, **R_)
    s.cyl('Hips', (0, .06, 0), (0, .1, 0), .152, .148, iron, .002, .007, **R_)
    head(s, c, r=1., jaw=1.12, ears=1., brow=1.2)
    for i in range(6):
        t = i / 5
        for x in ((0,) if i % 2 == 0 else (.034, -.034)):
            a = np.array([x, .24 - .15 * t ** 1.6, .075 - .2 * t])
            s.horn('Head', [a, a + (x * .6, .085 * (1 - .5 * t), -.03 - .05 * t), a + (x * 1.3, .17 * (1 - .45 * t), -.11 - .06 * t)], .034, .0015, flame, .003, n=6, flat=.7, axis=(1, 0, 0), sides=5, flex=lambda L_, t_: t_ * .3, **R_)
    return s


BEASTS = {'boss': boss, 'mutant': mutant, 'armored': armored, 'shade': shade, 'healer': healer, 'mist': mist, 'ape': ape, 'frenzy': frenzy}

"""Hình từng con quái Đại Dịch. Mỗi con có thân, đầu, tay, lưng riêng; giữ nét nhận ra của bản cũ, nâng theo ảnh mới của người dùng."""
import numpy as np
from sdf import Mat, Sculpt

SIDES = [('L', 1), ('R', -1)]
INK = 0x0c0a0e


def lerp(a, b, t):
    A, B = np.array([(a >> 16) & 255, (a >> 8) & 255, a & 255]), np.array([(b >> 16) & 255, (b >> 8) & 255, b & 255])
    c = np.round(A + (B - A) * t).astype(int)
    return int(c[0]) << 16 | int(c[1]) << 8 | int(c[2])


class M:
    """Bộ chất của một con."""

    def __init__(self, skin, dark, glow, horn=(0x3a2a22, 0xd9c8a0), plate=(0x2a2a30, 0x60606a), det='skin', rough=.62, plate_metal=.3, plate_rough=.45, eye=None, hot=None):
        self.skin = Mat(lerp(dark, skin, .85), skin, rough=rough, det=det)
        self.lite = Mat(skin, lerp(skin, 0xffffff, .12), rough=rough, det=det)
        self.mid = Mat(lerp(skin, dark, .3), rough=rough, det=det)
        self.dark = Mat(lerp(skin, dark, .75), rough=rough + .1, det=det)
        self.ink = Mat(INK, rough=.9)
        self.horn = Mat(horn[0], horn[1], rough=.42, det='bone')
        self.claw = Mat(horn[0], horn[1], rough=.3, det='bone')
        self.plate = Mat(plate[0], plate[1], rough=plate_rough, metal=plate_metal, det='plate')
        self.edge = Mat(lerp(plate[1], 0xffffff, .25), rough=plate_rough - .1, metal=plate_metal, det='plate')
        g = glow
        self.glow = Mat(g, hot or lerp(g, 0xffffff, .45), rough=.4, glow=.9)
        self.eye = Mat(eye or lerp(g, 0xffffff, .55), rough=.3, glow=1.)
        self.tooth = Mat(0xa89668, 0xefe4c4, rough=.35, det='bone')
        self.gum = Mat(0x4a1418, rough=.4)


def torso(s, m, W=1., D=1., waist=1., belly=0., abs_=True, gaunt=0., bulk=1., hips=1.):
    """Hông, bụng, ngực, lưng, cổ. W: bề ngang vai ngực; gaunt: gầy trơ xương sườn."""
    s.ell('Hips', (0, -.005, 0), (.155 * hips, .115, .112), m.dark, .04)
    for x in (1, -1):
        s.ell('Hips', (x * .075 * hips, -.05, -.055), (.082 * hips, .1, .075), m.dark, .03)
    s.ell('Spine', (0, .09, -.005), (.128 * waist, .17, .098), m.mid, .05)
    if belly:
        s.ell('Spine', (0, .03, .06 + belly * .05), (.13 + belly * .09, .13 + belly * .07, .1 + belly * .09), m.skin, .05)
    if abs_:
        for i, y in enumerate((-.03, .045, .118, .185)):
            for x in (1, -1):
                s.ell('Spine', (x * (.036 + .002 * i), y, .088 + .008 * i), (.036, .033, .026), m.lite, .012)
        for x in (1, -1):
            for i in range(3):
                s.ell('Spine', (x * (.09 + .012 * i) * waist, .03 + .06 * i, .046), (.032, .05, .045), m.skin, .03, rot=(0, 0, x * 20))
    s.ell('Chest', (0, .075, -.005), (.17 * W, .185, .13 * D), m.skin, .05)
    for x in (1, -1):
        s.ell('Chest', (x * .082 * W, .135, .088 * D), (.095 * W, .068, .052 * bulk), m.lite, .014, rot=(0, x * 16, x * -12))
        s.ell('Chest', (x * .15 * W, .05, -.035), (.06 * bulk, .16, .085 * D), m.skin, .03, rot=(0, 0, x * -14))
        s.ell('Chest', (x * .075 * W, .1, -.105 * D), (.075 * W, .14, .05 * bulk), m.skin, .02)
        s.cap('Chest', (x * .02, .27, -.035), (x * .19 * W, .205, -.025), .058 * bulk, .05 * bulk, m.skin, .035)
        s.cap('Chest', (x * .025, .222, .075), (x * .16 * W, .235, .03), .018, .02, m.lite, .02)
        for i in range(3):   # răng cưa sườn
            s.ell('Chest', (x * (.122 + .014 * i) * W, -.03 + .05 * i, .068 * D), (.026, .022, .05), m.skin, .024, rot=(0, x * 30, x * 30))
        if gaunt:
            for i in range(5):
                y = .15 - .045 * i
                s.horn('Chest', [(x * .02, y, .125 * D), (x * .11 * W, y + .012, .1 * D), (x * .165 * W, y + .03, .0), (x * .09 * W, y + .05, -.115)], .012, .009, m.lite if gaunt < 2 else m.tooth, .012, n=10)
    s.cap('Neck', (0, -.03, -.012), (0, .09, .012), .07 * bulk, .062 * bulk, m.mid, .04)
    for x in (1, -1):
        s.cap('Neck', (x * .07, .075, -.01), (x * .02, -.045, .055), .018, .02, m.skin, .016)


def arm(s, m, A=1., F=1., H=1., claw=1., ends=('L', 'R'), spread=1., curl=1., fingers=4, claw_mat=None, skin=None, tendon=True, thin=False, finger_r=1., nail=.0125, flat=.7):
    """Tay: vai, bắp, cẳng, bàn tay 5 ngón vuốt cong. A: bắp tay, F: cẳng tay, H: bàn tay."""
    cm, k = claw_mat or m.claw, skin or m.skin
    for S, x in SIDES:
        if S not in ends:
            continue
        U, L, N = f'UpperArm_{S}', f'LowerArm_{S}', f'Hand_{S}'
        s.ell(U, (x * .008, -.015, 0), (.075 * A, .085 * A, .08 * A), k, .035)
        s.ell(U, (x * .03 * A, -.06, .012), (.05 * A, .1 * A, .062 * A), m.lite, .015)
        s.cap(U, (0, 0, 0), (0, -.3, 0), .048 * A, .04 * (A + F) / 2, m.mid, .03)
        if not thin:
            s.ell(U, (-x * .006, -.17, .034 * A), (.044 * A, .1, .045 * A), m.lite, .014)
            s.ell(U, (x * .012, -.15, -.034 * A), (.048 * A, .115, .043 * A), k, .014)
        s.cap(L, (0, 0, 0), (0, -.262, 0), .043 * F, .029 * F, m.mid, .025)
        s.ell(L, (x * .02 * F, -.075, .012), (.041 * F, .105, .046 * F), m.lite, .014, rot=(0, 0, x * 5))
        s.ell(L, (-x * .018 * F, -.085, -.01), (.037 * F, .1, .042 * F), k, .014, rot=(0, 0, -x * 4))
        s.cap(L, (0, .01, -.03 * F), (0, -.035, -.044 * F), .02 * F, .012 * F, m.lite, .014)
        if tendon:
            for i in (-1, 0, 1):
                s.cap(L, (i * .012 * F, -.13, .034 * F), (i * .011 * F, -.258, .026 * F), .008 * F, .006 * F, m.lite, .008)
        hand(s, m, N, x, H, claw, cm, k, spread, curl, fingers, finger_r, nail, flat)


def hand(s, m, N, x, H, claw, cm, k, spread=1., curl=1., fingers=4, fr=1., nail=.0125, flat=.7):
    """Lòng bàn tay quay về −Z, ngón cái phía −x. Ngón hơi co, vuốt móc."""
    s.ell(N, (0, -.05 * H, .002), (.043 * H, .058 * H, .023 * H), k, .02)
    s.ell(N, (-x * .026 * H, -.04 * H, -.012 * H), (.021 * H, .034 * H, .019 * H), m.mid, .014)
    s.ell(N, (x * .024 * H, -.045 * H, -.012 * H), (.016 * H, .036 * H, .016 * H), m.mid, .012)
    lens = {4: [1, 1.1, 1.04, .84], 3: [1.05, 1.15, 1]}[fingers]
    for i in range(fingers):
        u = (i - (fingers - 1) / 2) / (fingers - 1) * 2
        fx = -x * -u * .034 * H
        l, z = lens[i] * H, .004
        a = u * .16 * spread * x
        p = np.array([fx, -.094 * H + abs(u) * .008, z])
        ang = np.radians([4 + 6 * curl, 8 + 20 * curl, 16 + 34 * curl, 22 + 42 * curl])   # co nhẹ: vuốt vươn ra trước, nhìn từ sau tay vẫn thấy
        pts = [p]
        for j, seg in enumerate((.046, .036, .024)):
            d = np.array([np.sin(a) * np.cos(ang[j]), -np.cos(ang[j]) * np.cos(a), -np.sin(ang[j])])
            pts.append(pts[-1] + d * seg * l)
        r = .0118 * H * fr
        s.cap(N, (fx * .75, -.045 * H, .014 * H), p, .006 * H, .008 * H, m.lite, .01)
        for j in range(3):
            s.cap(N, pts[j], pts[j + 1], r * (1.02 - .1 * j), r * (.94 - .1 * j), k if j else m.lite, .005)
            s.ell(N, pts[j] + np.array([0, 0, r * .25]), r * (1.16 - .1 * j), m.lite, .006)
        # vuốt: gốc từ mu đốt cuối, móc xuống lòng
        e, d = pts[3], pts[3] - pts[2]
        d = d / np.linalg.norm(d)
        up = np.array([0, d[2], -d[1]])
        up = up if up[2] > 0 else -up
        c = [pts[2] + (pts[3] - pts[2]) * .35 + up * r * .5, e + up * r * .55 + d * .012 * claw, e + d * .046 * claw * H + up * .001 * claw, e + d * .076 * claw * H - up * .018 * claw * H]
        s.horn(N, c, nail * H * fr ** .5, .0012, cm, .003, n=8, power=.8, flat=flat, axis=(1, 0, 0), rigid=True)
    # ngón cái
    t = [np.array(q) * H for q in ((-x * .03, -.022, -.008), (-x * .058, -.05, -.026), (-x * .068, -.082, -.044), (-x * .06, -.104, -.062))]
    for j in range(3):
        s.cap(N, t[j], t[j + 1], .0155 * H * fr ** .5 * (1 - .12 * j), .0138 * H * fr ** .5 * (1 - .12 * j), k, .007)
    s.horn(N, [t[2] * .35 + t[3] * .65, t[3] + np.array([x * .008, -.022, -.012]) * claw, t[3] + np.array([x * .026, -.034, -.034]) * claw], nail * 1.05 * H, .0012, cm, .003, n=6, power=.8, rigid=True)


def leg(s, m, T=1., C=1., foot=1., claw=1., toes=3, skin=None, claw_mat=None, shoe=False):
    k, cm = skin or m.skin, claw_mat or m.claw
    for S, x in SIDES:
        U, L, F = f'UpperLeg_{S}', f'LowerLeg_{S}', f'Foot_{S}'
        s.cap(U, (0, .01, 0), (0, -.44, 0), .085 * T, .052 * T, m.mid, .04)
        s.ell(U, (x * .022, -.17, .034), (.056 * T, .165, .058 * T), k, .016)
        s.ell(U, (-x * .026, -.2, .034), (.045 * T, .14, .05 * T), m.lite, .016)
        s.ell(U, (-x * .03, -.33, .036), (.03 * T, .06, .032 * T), m.lite, .014)
        s.ell(U, (0, -.2, -.04), (.06 * T, .16, .05 * T), k, .02)
        s.ell(L, (0, .005, .034 * T), (.036 * T, .042, .028 * T), m.lite, .014)
        s.cap(L, (0, 0, 0), (0, -.41, -.008), .05 * T, .032 * C, m.mid, .025)
        s.ell(L, (x * .018, -.115, -.03), (.037 * C, .11, .043 * C), k, .014)
        s.ell(L, (-x * .018, -.125, -.028), (.034 * C, .115, .04 * C), m.lite, .014)
        s.cap(L, (0, -.03, .026), (0, -.38, .02), .024 * C, .016 * C, m.lite, .014)
        s.cap(F, (0, .02, -.012), (0, -.03, -.035), .036 * C, .03 * foot, m.mid, .02)
        s.ell(F, (0, -.028, .045), (.044 * foot, .034, .085), k, .025)
        for i in range(toes):
            u = i - (toes - 1) / 2
            p = [(u * .026 * foot, -.02, .08), (u * .036 * foot, -.022, .125), (u * .042 * foot, -.044, .16 - abs(u) * .012)]
            s.horn(F, p, .02 * foot, .015 * foot, m.lite, .01, n=5)
            s.horn(F, [p[2], (u * .046 * foot, -.044, .185 - abs(u) * .012), (u * .05 * foot, -.066, .185 + .035 * claw - abs(u) * .012)], .0135 * foot, .0015, cm, .003, n=6, rigid=True)


def eyes(s, m, y, z, dx=.036, w=.022, h=.009, tilt=18, deep=.012, mat=None):
    for x in (1, -1):
        s.ell('Head', (x * dx, y, z), (w * 1.35, h * 2.3, .02), m.ink, .008, rot=(0, x * 18, x * tilt), op='cut')
        s.ell('Head', (x * dx, y, z - deep), (w, h, .012), mat or m.eye, .002, rot=(0, x * 18, x * tilt), rigid=True)


def teeth(s, m, y, z, w, n, l, up=True, r=.0065, curve=.35, bone='Head', big=(), mat=None, lean=.0):
    """Hàng răng nhọn theo vòm hàm."""
    for i in range(n):
        u = (i - (n - 1) / 2) / max(1, (n - 1) / 2)
        a = u * 1.15
        px, pz = np.sin(a) * w, z - (1 - np.cos(a)) * w * curve * 2.2
        k = l * (1.9 if i in big or (n - 1 - i) in big else 1) * (1 - .25 * abs(u))
        d = -1 if up else 1
        s.horn(bone, [(px, y, pz), (px * 1.02, y + d * k * .6, pz + .004 + lean), (px * .97, y + d * k, pz + lean * .5)], r * (1.5 if i in big or (n - 1 - i) in big else 1), .0008, mat or m.tooth, .002, n=5, rigid=True)


def spikes_back(s, m, pts, r, mat, bone='Chest', k=.01, **o):
    for p, l, up in pts:
        a = np.array(p, float)
        s.horn(bone, [a, a + np.array([0, .35 * up, -.6]) * l, a + np.array([0, 1 * up, -.8]) * l], r, .0015, mat, k, rigid=True, **o)


# ───────────── Quái Trùm ─────────────

def boss():
    """Chúa quỷ dung nham: hai cặp sừng, vương miện gai, giáp đá núi lửa, lò lửa giữa ngực, cánh xương gãy, đuôi gai."""
    s = Sculpt()
    m = M(0x8e1c22, 0x2a080c, 0xff4a14, horn=(0x120c0e, 0x4a2a22), plate=(0x17131a, 0x3a323c), plate_metal=.55, plate_rough=.36, det='lava', eye=0xffd070, hot=0xffc860)
    ember = Mat(0xff3a08, 0xffb040, rough=.4, glow=.95)
    tip = Mat(0x1a0f10, 0xff7a20, rough=.3, det='bone', glow=0., glow2=.75)
    gold = Mat(0x8a4a18, 0xd88a30, rough=.32, metal=.85, det='plate')
    torso(s, m, W=1.26, D=1.14, waist=1.3, bulk=1.25, hips=1.16)
    # Lò lửa: hốc ngực hình thoi, lõi rực, bốn mấu xương kẹp quanh
    s.poly('Chest', (0, .105, .165), (-4, 0, 0), [(0, .095), (.058, .02), (0, -.1), (-.058, .02)], .035, m.ink, .012, op='cut')
    s.ell('Chest', (0, .1, .125), (.052, .085, .03), ember, .004, rigid=True)
    for x in (1, -1):
        for y0, y1, w in ((.2, .15, .085), (.115, .1, .1), (.03, .045, .085)):
            s.horn('Chest', [(x * w * 1.25, y0, .12), (x * w * .75, (y0 + y1) / 2 + .004, .182), (x * .014, y1, .19)], .02, .003, m.horn, .004, n=8, rigid=True)
        # Giáp ngực vát, mép đồng nung
        s.poly('Chest', (x * .118, .15, .166), (-10, x * 24, x * -8), [(x * -.075, .055), (x * .085, .075), (x * .11, .0), (x * .03, -.085), (x * -.07, -.05)], .011, m.plate, .003, bend=(2.2, 1.), peak=.012, bevel=.005, rigid=True)
        s.poly('Chest', (x * .124, .157, .16), (-10, x * 24, x * -8), [(x * -.085, .066), (x * .095, .088), (x * .125, -.002), (x * .03, -.1), (x * -.08, -.06)], .007, gold, .002, bend=(2.2, 1.), bevel=.003, rigid=True)
    # Bụng: ba lá giáp xếp
    for i in range(3):
        y = .15 - i * .072
        s.poly('Spine', (0, y, .142 - .004 * i), (8, 0, 0), [(-.1 + i * .012, .035), (0, .02), (.1 - i * .012, .035), (.075 - i * .01, -.025), (0, -.055), (-.075 + i * .01, -.025)], .008, m.plate, .003, bend=(4.5, 0), peak=.01, rigid=True)
    # Vai: ba tầng vảy đá + gai sừng lớn
    for S, x in SIDES:
        U = f'UpperArm_{S}'
        for j, (r, y, dx) in enumerate(((.142, .035, .02), (.128, -.02, .035), (.112, -.075, .042))):
            cut = [(0, -1, 0, -.012), (-x, 0, 0, .075)]
            s.shell(U, (x * dx, y - .02, 0), (r, r * .82, r * 1.06), .011, m.plate if j != 1 else m.plate, .003, rot=(0, 0, x * (-28 + 4 * j)), cuts=cut, rigid=True)
            s.shell(U, (x * dx, y - .02, 0), (r + .008, r * .82 + .008, r * 1.06 + .008), .0055, gold, .002, rot=(0, 0, x * (-28 + 4 * j)), cuts=[(0, 1, 0, .032), (0, -1, 0, -.012), (-x, 0, 0, .075)], rigid=True)
        for i, (z, l) in enumerate(((.062, .8), (0, 1.25), (-.07, 1.))):
            s.horn(U, [(x * .045, .075, z), (x * .1 * (1 + .3 * l), .15 * l + .03, z * 1.4), (x * .1 * l, .27 * l + .02, z * 1.7 - .02)], .032, .002, m.horn, .006, n=10, ridge=.004, rings=9, rigid=True)
        s.ell(U, (x * .125, -.0, .055), (.018, .026, .018), ember, .003, rigid=True)
    arm(s, m, A=1.3, F=1.35, H=1.28, claw=1.45, claw_mat=tip, curl=.9, nail=.0145)
    for S, x in SIDES:
        L, N = f'LowerArm_{S}', f'Hand_{S}'
        # Cẳng tay: giáp đá ba mảnh, lưỡi vây, mạch lửa giữa khe
        for a, w in ((0, .05), (100, .042), (-100, .042)):
            c = np.radians(a)
            s.poly(L, (np.sin(c) * .058, -.115, np.cos(c) * .062), (0, a, 0), [(-w * .7, .085), (0, .125), (w * .7, .085), (w * .8, -.06), (0, -.125), (-w * .8, -.06)], .01, m.plate, .003, bend=(5, .3), peak=.014, bevel=.005, rigid=True)
        for i in range(3):
            s.horn(L, [(x * .045, -.035 - i * .062, -.03), (x * .095, -.02 - i * .062, -.06), (x * .125, .04 - i * .06, -.105)], .022, .0015, tip, .004, n=8, flat=.6, axis=(0, 1, 0), rigid=True)
        for a in (50, -50, 180):
            c = np.radians(a)
            s.cap(L, (np.sin(c) * .058, -.03, np.cos(c) * .06), (np.sin(c) * .044, -.215, np.cos(c) * .048), .0085, .006, ember, .003, rigid=True)
        s.shell(L, (0, -.232, 0), (.056, .05, .058), .009, gold, .002, cuts=[(0, 1, 0, .018), (0, -1, 0, .018)], rigid=True)
        s.poly(N, (0, -.05, .034), (-6, 0, 0), [(-.038, .05), (.038, .05), (.044, -.02), (0, -.062), (-.044, -.02)], .007, m.plate, .003, bend=(5, 0), peak=.012, rigid=True)
        for i in range(4):
            s.horn(N, [((i - 1.5) * .0265, -.108, .012), ((i - 1.5) * .028, -.112, .04), ((i - 1.5) * .029, -.092, .062)], .01, .001, m.horn, .003, n=5, rigid=True)
    leg(s, m, T=1.5, C=1.66, foot=1.5, claw=1.4, claw_mat=tip)
    for S, x in SIDES:
        U, L, F = f'UpperLeg_{S}', f'LowerLeg_{S}', f'Foot_{S}'
        s.poly(U, (x * .035, -.15, .1), (-4, x * 22, 0), [(-.06, .1), (.06, .11), (.07, -.04), (.0, -.15), (-.06, -.06)], .01, m.plate, .003, bend=(4, .4), peak=.014, rigid=True)
        s.poly(U, (x * .118, -.12, -.005), (0, x * 90, 0), [(-.07, .1), (.07, .1), (.06, -.07), (0, -.15), (-.06, -.07)], .01, m.plate, .003, bend=(4, .3), peak=.012, rigid=True)
        s.poly(L, (0, -.18, .078), (3, 0, 0), [(-.05, .13), (0, .09), (.05, .13), (.052, -.03), (.018, -.2), (-.018, -.2), (-.052, -.03)], .01, m.plate, .003, bend=(7, .1), peak=.016, rigid=True)
        s.horn(L, [(0, -.01, .06), (0, .035, .105), (0, .12, .125)], .034, .002, m.horn, .006, n=8, ridge=.003, rings=6, rigid=True)
        s.cap(L, (x * .05, -.06, .035), (x * .036, -.32, .03), .008, .005, ember, .003, rigid=True)
        s.horn(L, [(x * .02, -.1, -.06), (x * .03, -.08, -.11), (x * .035, -.0, -.15)], .02, .0015, m.horn, .005, n=6, rigid=True)
    # Thắt lưng và khố giáp
    s.shell('Hips', (0, .085, 0), (.18, .08, .13), .015, gold, .003, cuts=[(0, 1, 0, .024), (0, -1, 0, .024)], rigid=True)
    s.ell('Hips', (0, .085, .135), (.034, .034, .018), m.plate, .003, rigid=True)
    s.ell('Hips', (0, .085, .147), (.018, .02, .012), ember, .002, rigid=True)
    for i, (x, w, l) in enumerate(((0, .056, .27), (.1, .046, .2), (-.1, .046, .2))):
        s.poly('Hips', (x, -.02 - l * .4, .125 - abs(x) * .35), (-7, x * 260, x * -40), [(-w, l * .45), (w, l * .45), (w * .95, -l * .2), (0, -l * .55), (-w * .95, -l * .2)], .008, m.plate, .003, bend=(2, 0), peak=.012, rigid=True)
    # Đầu quỷ: sọ dài thấp phủ giáp xương đen, gò má nhọn, mõm há, hai cặp sừng, vương miện gai
    H = 'Head'
    bone_d = Mat(0x1c1416, 0x4c3a36, rough=.4, metal=.15, det='bone')
    s.ell(H, (0, .12, -.03), (.088, .088, .112), m.dark, .03)
    s.ell(H, (0, .078, .055), (.052, .052, .07), m.skin, .025)
    s.ell(H, (0, .012, .05), (.044, .026, .068), m.mid, .012, rot=(10, 0, 0))
    s.horn(H, [(0, -.008, .1), (0, -.03, .125), (0, -.066, .13)], .018, .0015, m.horn, .008, n=6, rigid=True)      # cằm gai
    s.poly(H, (0, .168, .052), (-52, 0, 0), [(-.068, -.03), (0, -.062), (.068, -.03), (.058, .06), (.02, .13), (-.02, .13), (-.058, .06)], .008, bone_d, .004, bend=(5, 1.5), peak=.016, rigid=True)
    for x in (1, -1):
        s.horn(H, [(x * .012, .132, .118), (x * .055, .15, .1), (x * .1, .188, .03), (x * .12, .235, -.05)], .021, .002, bone_d, .006, n=10, rigid=True)   # mày xếch
        s.horn(H, [(x * .03, .08, .112), (x * .066, .088, .078), (x * .1, .115, .0), (x * .118, .14, -.07)], .019, .002, bone_d, .008, n=9, rigid=True)      # gò má
        s.horn(H, [(x * .036, .012, .085), (x * .066, .022, .045), (x * .084, .05, -.02)], .017, .006, bone_d, .008, n=7, rigid=True)                         # quai hàm
        s.ell(H, (x * .012, .09, .125), (.0055, .012, .014), m.ink, .004, op='cut', rot=(0, 0, x * -20))
        s.horn(H, [(x * .062, .015, .045), (x * .1, -.0, .02), (x * .128, -.03, .045), (x * .11, -.06, .105)], .02, .0015, m.horn, .008, n=8, ridge=.002, rings=7, rigid=True)
    s.ell(H, (0, .045, .108), (.041, .024, .05), m.ink, .006, op='cut')
    s.ell(H, (0, .045, .062), (.03, .017, .022), ember, .003, rigid=True)
    teeth(s, m, .068, .124, .038, 8, .024, True, big=(1,), r=.0056)
    teeth(s, m, .02, .114, .035, 7, .021, False, big=(1,), r=.0054)
    eyes(s, m, .116, .1, dx=.034, w=.021, h=.0062, tilt=30, deep=.006, mat=ember)
    for x in (1, -1):   # sừng chính
        P = [(x * .06, .175, .005), (x * .14, .215, -.02), (x * .225, .3, -.01), (x * .245, .43, .045), (x * .175, .55, .11)]
        s.horn(H, P, .046, .002, m.horn, .012, n=16, ridge=.007, rings=17, power=.85, rigid=True)
        s.horn(H, [(px + x * .012, py - .004, pz + .034 * (1 - i / 4.2)) for i, (px, py, pz) in enumerate(P)][:4], .008, .002, ember, .003, n=10, rigid=True)
        s.horn(H, [(x * .08, .15, -.05), (x * .16, .16, -.1), (x * .215, .24, -.16), (x * .2, .34, -.19)], .028, .0015, m.horn, .01, n=10, ridge=.004, rings=11, rigid=True)
    for i, (x, l) in enumerate(((0, 1.), (.036, .72), (-.036, .72), (.066, .5), (-.066, .5))):
        s.horn(H, [(x, .178, .07 - abs(x) * .4), (x * 1.25, .22 + .03 * l, .075 - abs(x) * .5), (x * 1.45, .215 + .115 * l, .045 - abs(x) * .5)], .018, .0012, gold if i == 0 else m.horn, .004, n=6, flat=.7, axis=(1, 0, 0), rigid=True)
    s.ell(H, (0, .185, .094), (.011, .019, .009), m.eye, .002, rigid=True)
    # Lưng: hàng gai sống lưng, cánh xương rách, đuôi
    spikes_back(s, m, [((0, .24, -.12), .19, 1.1), ((0, .15, -.145), .22, .95), ((0, .05, -.14), .19, .8)], .028, m.horn, ridge=.003, rings=7)
    spikes_back(s, m, [((0, .13, -.1), .15, .6), ((0, .02, -.1), .12, .5)], .024, m.horn, bone='Spine')
    sway = lambda L, t: np.clip((np.abs(L[:, 0]) - .12) / .4, 0, 1) * .55
    web = Mat(0x3a0a10, 0x7a1a18, rough=.75, det='skin', glow=.0, glow2=.12)
    for x in (1, -1):
        root, elbow = np.array([x * .09, .2, -.12]), np.array([x * .3, .47, -.3])
        s.horn('Chest', [root, (x * .2, .36, -.24), elbow], .036, .026, m.dark, .015, n=8, flex=sway)
        s.horn('Chest', [elbow, elbow + np.array([x * .02, .09, .03]), elbow + np.array([x * .01, .2, .02])], .024, .0015, m.horn, .006, n=7, ridge=.003, rings=8, flex=sway)
        tips = [np.array([x * .56, .2, -.42]), np.array([x * .47, -.06, -.4]), np.array([x * .31, -.23, -.34])]
        for i, T in enumerate(tips):
            mid = (elbow + T) / 2 + np.array([x * .045, .055, -.03])
            s.horn('Chest', [elbow, mid, T], .02 - .002 * i, .002, m.horn, .006, n=10, flex=sway)
        fan = [elbow, *tips, np.array([x * .12, .0, -.17]), root]
        for i in range(len(fan) - 2):   # màng rách giữa các nan
            a, b, c = fan[0], fan[i + 1], fan[i + 2]
            membrane(s, 'Chest', a, b, c, web, sway, seed=i + (7 if x > 0 else 7))
    tail = [(0, -.02, -.09), (0, -.17, -.24), (.03, -.42, -.36), (.0, -.62, -.52), (-.05, -.6, -.72), (-.03, -.46, -.84)]
    wag = lambda L, t: np.clip((-L[:, 2] - .15) / .6, 0, 1)
    s.horn('Hips', tail, .062, .012, m.skin, .03, n=22, ridge=.006, rings=20, flex=wag)
    from sdf import spline
    tp = spline(tail, 22)
    for i in range(3, 20, 3):
        a = tp[i]
        s.horn('Hips', [a, a + np.array([0, .04, .0]), a + np.array([0, .075 - .002 * i, -.03])], .015, .001, m.horn, .004, n=5, flex=wag)
    s.poly('Hips', tuple(tp[-1] + np.array([0, .035, -.03])), (-40, 0, 0), [(0, .1), (.045, .01), (.02, -.035), (-.02, -.035), (-.045, .01)], .008, tip, .004, peak=.012, flex=wag)
    return s


def membrane(s, bone, a, b, c, mat, flex, seed=0, th=.0045):
    """Màng tam giác mỏng, mép ngoài rách, võng nhẹ."""
    a, b, c = (np.array(q, np.float32) for q in (a, b, c))
    n = np.cross(b - a, c - a)
    n = (n / np.linalg.norm(n)).astype(np.float32)
    A = np.linalg.inv(np.stack([b - a, c - a, n], 1)).astype(np.float32)
    rs = np.random.RandomState(seed)
    ph = rs.rand(4) * 6.28
    L = max(np.linalg.norm(b - a), np.linalg.norm(c - a))

    def f(p):
        q = (p - a) @ A.T
        u, v, w = q[:, 0], q[:, 1], q[:, 2]
        r, t = u + v, v / np.maximum(u + v, 1e-4)
        edge = .93 - .2 * np.sin(np.pi * np.clip(t, 0, 1)) - .09 * np.abs(np.sin(t * 9 + ph[0])) - .05 * np.abs(np.sin(t * 23 + ph[1]))
        e = np.maximum(np.maximum(-u, -v) * L * .8, (r - edge) * L * .8)
        sag = .02 * np.sin(np.pi * np.clip(t, 0, 1)) * r
        d = np.maximum(np.abs(w - sag) - th, e)
        return d, np.clip(r, 0, 1)
    lo, hi = np.minimum(np.minimum(a, b), c) - .025, np.maximum(np.maximum(a, b), c) + .025
    s.add(f, lo, hi, bone, mat, .004, flex=flex)


# ───────── Đồ dùng chung ─────────

def tufts(s, bone, path, r, n, l, mat, mat2, seed, back=(0, -1, 0), arc=(-180, 180), k=.006, thick=.013, out=.55, flat=.55):
    """Chùm lông nhọn mọc quanh một trục: `path` (điểm đầu, cuối), bán kính r (đầu, cuối), ngả theo `back`."""
    rs = np.random.RandomState(seed)
    a, b, bk = np.array(path[0], float), np.array(path[1], float), np.array(back, float)
    for i in range(n):
        t = (i + rs.rand()) / n
        g = np.radians(arc[0] + (arc[1] - arc[0]) * ((i * .618034 + rs.rand() * .15) % 1))
        o = np.array([np.sin(g), 0, np.cos(g)])
        p = a + (b - a) * t + o * (r[0] + (r[1] - r[0]) * t) * .86
        L = l * (.7 + .6 * rs.rand())
        j = (rs.rand(3) - .5) * .35
        s.horn(bone, [p, p + (o * out + bk * .5 + j) * L * .5, p + (o * out * .75 + bk * 1.0 + j) * L], thick * (.8 + .5 * rs.rand()), .0012, mat if i % 3 else mat2, k, n=4, power=.8, flat=flat, axis=o)


def pants(s, m, cloth, T=1., hips=1., low=-.36, rag=.09, seed=1):
    """Quần rách ngang gối."""
    s.ell('Hips', (0, -.03, 0), (.178 * hips, .135, .138), cloth, .02)
    for x in (1, -1):
        s.ell('Hips', (x * .078 * hips, -.055, -.055), (.1 * hips, .118, .098), cloth, .03)
    rs = np.random.RandomState(seed)
    for S, x in SIDES:
        U = f'UpperLeg_{S}'
        for y0, y1, r0, r1 in ((0, -.18, .112, .1), (-.18, low, .1, .082)):
            s.cap(U, (x * .006, y0, .004), (0, y1, .004), r0 * T, r1 * T, cloth, .015)
        for i in range(9):
            a = i / 9 * 6.283 + rs.rand() * .4
            o = np.array([np.sin(a), 0, np.cos(a)]) * .07 * T
            s.horn(U, [o + (0, low + .02, .004), o * 1.06 + (0, low - .05, .004), o * 1.1 + (0, low - .05 - rag * rs.rand(), .004)], .026, .002, cloth, .01, n=4, flat=.4, axis=(np.sin(a), 0, np.cos(a)))
        for i in range(5):   # nếp gấp
            y = -.05 - i * .062
            s.horn(U, [(-x * .08 * T, y, .05), (0, y - .014, .1 * T), (x * .085 * T, y + .02, .04)], .009, .004, cloth, .012, n=6)


def blisters(s, bone, pts, mat, shell, seed=0):
    for i, (p, r) in enumerate(pts):
        p = np.array(p, float)
        s.ell(bone, p, r * 1.08, shell, .014)
        s.ell(bone, p * np.array([1, 1, 1]) + (p / (np.linalg.norm(p) + 1e-6)) * r * .3, r * .86, mat, .004)


# ───────────── Đột Biến ─────────────

def mutant():
    """Nửa người bị biến dạng: tay phải khổng lồ mọc lưỡi xương, vai u bướu hổ phách, sườn trái hở, hàm trễ một bên."""
    s = Sculpt()
    m = M(0xa9684c, 0x3b1a1c, 0xffa21e, horn=(0x6a5238, 0xf0e2bc), rough=.55, eye=0xffc24a)
    amber = Mat(0xd86a08, 0xffc040, rough=.22, glow=.55, det='slime')
    raw = Mat(0x6e2420, 0x8e3a2c, rough=.4, det='slime')
    cloth = Mat(0x2a2620, 0x453d30, rough=.92, det='cloth')
    torso(s, m, W=1.1, D=1.06, waist=1.02, bulk=1.12)
    pants(s, m, cloth, T=1.02)
    arm(s, m, A=.92, F=.9, H=.98, claw=1.2, ends=('L',))
    arm(s, m, A=1.75, F=2.1, H=1.72, claw=1.6, ends=('R',), nail=.0135, finger_r=1.12)
    leg(s, m, T=1., C=1.02, foot=1.1, claw=1.1)
    U, L, N = 'UpperArm_R', 'LowerArm_R', 'Hand_R'
    s.ell(U, (-.03, .045, 0), (.135, .125, .13), m.skin, .05)
    s.ell('Chest', (-.13, .235, -.03), (.11, .085, .1), m.skin, .05)
    blisters(s, U, [((-.1, .12, .05), .04), ((-.13, .06, -.03), .045), ((-.06, .14, -.05), .036), ((-.125, .015, .07), .032), ((-.02, .15, .06), .028)], amber, raw)
    blisters(s, 'Chest', [((-.1, .3, -.06), .034), ((-.17, .27, .05), .028), ((-.06, .22, -.13), .036)], amber, raw)
    for i, (p, l) in enumerate((((-.12, .1, .03), 1.), ((-.14, .05, -.06), .85), ((-.1, .1, -.1), .7))):
        a = np.array(p)
        s.horn(U, [a, a + np.array([-.1, .09, -.03]) * l, a + np.array([-.17, .23, -.06]) * l], .036 * l, .002, m.horn, .014, n=9, ridge=.004, rings=8, rigid=True)
    # Lưỡi xương mọc dọc cẳng tay phải, gân nổi
    for i in range(4):
        y = -.02 - i * .06
        s.horn(L, [(-.06, y, -.05), (-.125, y + .02, -.09), (-.17, y + .1, -.15 - .008 * i)], .034 - .003 * i, .002, m.horn, .012, n=9, flat=.5, axis=(0, 1, 0), ridge=.002, rings=6, rigid=True)
    for a, r in ((35, .008), (-30, .007), (90, .009), (-75, .007)):
        c = np.radians(a)
        s.horn(L, [(np.sin(c) * .082, -.02, np.cos(c) * .088), (np.sin(c + .3) * .092, -.1, np.cos(c + .3) * .094), (np.sin(c) * .066, -.24, np.cos(c) * .062)], r, .005, raw, .007, n=9)
    blisters(s, L, [((.07, -.07, .05), .026), ((.055, -.125, .066), .02), ((-.03, -.03, .095), .024)], amber, raw)
    s.horn(N, [(0, -.03, .035), (0, -.04, .08), (0, -.015, .12)], .026, .002, m.horn, .01, n=7, rigid=True)
    for i in range(4):
        s.horn(N, [((i - 1.5) * .036, -.15, .02), ((i - 1.5) * .038, -.155, .058), ((i - 1.5) * .039, -.128, .088)], .014, .0015, m.horn, .006, n=5, rigid=True)
    # Sườn trái hở, ruột sáng hổ phách
    s.ell('Chest', (.1, .005, .1), (.068, .1, .06), raw, .012, op='cut')
    s.ell('Chest', (.085, .005, .06), (.055, .085, .04), amber, .006)
    for i in range(4):
        y = .075 - i * .046
        s.horn('Chest', [(.03, y + .008, .135), (.095, y, .152), (.158, y + .016, .085), (.172, y + .03, .02)], .0125, .008, m.tooth, .005, n=9)
    # Đầu: lệch trái, sọ lồi, một mắt to, hàm dưới trễ răng lòi
    H = 'Head'
    s.ell(H, (.006, .13, -.015), (.086, .1, .1), m.skin, .03)
    s.ell(H, (-.05, .178, -.03), (.058, .056, .062), m.lite, .03)
    s.ell(H, (0, .078, .05), (.062, .05, .062), m.skin, .025)
    s.ell(H, (.012, -.004, .052), (.062, .032, .07), m.mid, .014, rot=(12, 0, 10))
    s.cap(H, (.05, .018, .0), (.055, .07, -.02), .02, .02, m.skin, .015); s.cap(H, (-.05, .012, .0), (-.05, .07, -.02), .018, .02, m.skin, .015)
    s.cap(H, (-.072, .156, .062), (.072, .148, .064), .0165, .0165, m.lite, .014)
    s.ell(H, (.004, .034, .1), (.052, .03, .05), m.gum, .006, op='cut')
    teeth(s, m, .062, .112, .046, 8, .021, True, big=(1,), r=.0062)
    teeth(s, m, .006, .116, .05, 8, .03, False, big=(0, 2), r=.0078)
    for x in (1, -1):
        s.ell(H, (x * .012, .087, .113), (.0065, .011, .012), m.ink, .004, op='cut')
        for j in range(2):   # dây thịt nối hàm
            s.cap(H, (x * (.044 + .008 * j), .056, .072 - .03 * j), (x * (.05 + .008 * j), .008, .075 - .03 * j), .0045, .004, raw, .005)
    s.ell(H, (-.036, .116, .098), (.03, .026, .024), m.ink, .008, op='cut'); s.ell(H, (-.036, .116, .082), .019, m.eye, .002, rigid=True); s.ell(H, (-.036, .116, .1015), (.004, .012, .004), m.ink, .001, rigid=True)
    s.ell(H, (.038, .12, .1), (.024, .015, .02), m.ink, .006, op='cut', rot=(0, 0, 14)); s.ell(H, (.038, .12, .088), (.016, .008, .012), m.eye, .002, rigid=True)
    blisters(s, H, [((-.075, .2, -.05), .024), ((-.03, .23, -.06), .02)], amber, raw)
    spikes_back(s, m, [((-.02, .2, -.125), .14, .9), ((-.01, .12, -.14), .15, .7), ((0, .03, -.13), .12, .6)], .026, m.horn, ridge=.003, rings=6)
    return s


# ───────────── Thiết Giáp ─────────────

def armored():
    """Tượng đá bọc thép: khối vai vuông, mũ sắt khe sáng, cẳng tay là khiên, chân cột đình."""
    s = Sculpt()
    m = M(0x47525e, 0x161c26, 0x7fd0ff, horn=(0x5a6672, 0xd4dee6), plate=(0x5c6b7a, 0x9fb0be), det='stone', rough=.8, plate_metal=.72, plate_rough=.42, hot=0xe4f6ff)
    rock = Mat(0x4a525c, 0x767f88, rough=.88, det='stone')
    dark = Mat(0x1c222c, 0x2c3440, rough=.55, metal=.6, det='plate')
    trim = Mat(0xa8b4be, 0xe6edf2, rough=.3, metal=.85, det='plate')
    ice = Mat(0x38a8ff, 0xc8f0ff, rough=.3, glow=.95)
    claw = Mat(0x6c7884, 0xe8f0f6, rough=.25, metal=.7, det='bone')
    torso(s, m, W=1.18, D=1.12, waist=1.25, bulk=1.2, hips=1.15, abs_=False)
    arm(s, m, A=1.22, F=1.3, H=1.28, claw=.85, claw_mat=claw, finger_r=1.28, nail=.0165, flat=1., tendon=False)
    leg(s, m, T=1.25, C=1.5, foot=1.35, claw=.8, claw_mat=claw, toes=0)
    P, R = m.plate, dict(rigid=True)
    # Ngực: hai tấm lớn chồng, khe sáng chữ V
    for x in (1, -1):
        s.poly('Chest', (x * .108, .13, .165), (-6, x * 20, 0), [(x * -.09, .1), (x * .1, .105), (x * .135, .03), (x * .1, -.09), (x * -.05, -.125), (x * -.09, -.06)], .02, P, .003, bend=(1.6, .8), peak=.014, bevel=.009, **R)
        s.poly('Chest', (x * .115, .152, .185), (-6, x * 20, 0), [(x * -.07, .052), (x * .07, .058), (x * .085, .0), (x * -.05, -.032)], .012, rock, .003, bend=(1.6, .8), peak=.008, bevel=.006, **R)
        s.cap('Chest', (x * .012, .0, .19), (x * .012, .19, .176), .007, .006, ice, .002, **R)
        for px, py in ((.05, .205), (.19, .19), (.175, .07)):
            s.ell('Chest', (x * px, py, .184 - px * .28), .0105, trim, .002, **R)
        s.poly('Spine', (x * .066, .1, .122), (4, x * 20, 0), [(x * -.066, .08), (x * .085, .08), (x * .07, -.075), (x * -.066, -.09)], .014, dark, .003, bend=(2, 0), peak=.01, bevel=.006, **R)
        s.poly('Chest', (x * .1, .13, -.15), (0, 180 - x * 14, 0), [(-.11, .13), (.11, .13), (.1, -.12), (0, -.17), (-.1, -.12)], .02, P, .003, bend=(1, .4), peak=.014, bevel=.009, **R)
    s.poly('Chest', (0, .1, -.176), (0, 180, 0), [(-.045, .15), (.045, .15), (.055, -.15), (0, -.2), (-.055, -.15)], .018, rock, .004, peak=.02, bevel=.007, **R)
    for i in range(4):
        s.ell('Chest', (0, .2 - .07 * i, -.205), (.02, .014, .012), ice, .002, **R)
    # Vai: khối hộp vát ba tầng
    for S, x in SIDES:
        U, L, N, T, K, F = (f'{b}_{S}' for b in ('UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot'))
        for j, (y, w, h, d, mt) in enumerate(((.06, .115, .05, .125, P), (-.005, .135, .036, .142, dark), (-.062, .125, .038, .13, P))):
            slab(s, U, (x * (.035 + .012 * j), y, 0), (w, h, d), (0, 0, x * -24), mt, .014, taper=.82 if j == 0 else 1)
        slab(s, U, (x * .07, .112, 0), (.034, .05, .1), (0, 0, x * -24), rock, .01, taper=.6)
        s.cap(U, (x * .155, -.02, -.07), (x * .155, -.02, .07), .007, .007, ice, .002, **R)
        # Khiên cẳng tay
        for a, w, h in ((20 * x, .062, .15), (100 * x, .06, .15), (-70 * x, .05, .135)):
            c = np.radians(a)
            s.poly(L, (np.sin(c) * .066, -.115, np.cos(c) * .07), (0, a, 0), [(-w * .8, h * .86), (0, h * 1.06), (w * .8, h * .86), (w, -.02), (w * .8, -h * .92), (-w * .8, -h * .92), (-w, -.02)], .014, P, .003, bend=(2.5, 0), peak=.016, bevel=.007, **R)
        s.poly(L, (np.sin(np.radians(60 * x)) * .088, -.12, np.cos(np.radians(60 * x)) * .09), (0, 60 * x, 0), [(-.028, .15), (0, .185), (.028, .15), (.03, -.1), (0, -.14), (-.03, -.1)], .012, rock, .003, peak=.016, bevel=.006, **R)
        s.shell(L, (0, -.245, 0), (.068, .05, .07), .013, trim, .002, cuts=[(0, 1, 0, .016), (0, -1, 0, .016)], **R)
        s.cap(L, (x * .025, -.035, .094), (x * .02, -.2, .08), .0065, .0055, ice, .002, **R)
        slab(s, N, (0, -.05, .034), (.05, .05, .013), (-4, 0, 0), P, .008, taper=.9)
        s.poly(N, (0, -.05, .049), (-4, 0, 0), [(0, .03), (.02, 0), (0, -.03), (-.02, 0)], .004, ice, .002, **R)
        for i in range(4):
            slab(s, N, ((i - 1.5) * .0265, -.112, .02), (.012, .016, .012), (20, 0, 0), dark, .004)
        slab(s, T, (x * .02, -.14, .07), (.078, .125, .034), (-3, x * 12, 0), P, .014, taper=.86)
        slab(s, T, (x * .095, -.13, -.005), (.03, .14, .085), (0, 0, x * -3), dark, .012, taper=.9)
        slab(s, K, (0, -.2, .045), (.068, .15, .036), (2, 0, 0), P, .014, taper=1.12)
        slab(s, K, (x * .06, -.2, -.01), (.022, .15, .06), (0, 0, 0), dark, .01)
        slab(s, K, (-x * .055, -.2, -.01), (.02, .15, .055), (0, 0, 0), dark, .01)
        slab(s, K, (0, -.22, -.06), (.05, .13, .024), (0, 0, 0), P, .012)
        s.poly(K, (0, .02, .072), (-4, 0, 0), [(-.05, .045), (0, .075), (.05, .045), (.052, -.03), (0, -.065), (-.052, -.03)], .015, rock, .003, bend=(4, 2), peak=.02, bevel=.007, **R)
        s.cap(K, (0, -.09, .088), (0, -.3, .083), .0065, .005, ice, .002, **R)
        slab(s, F, (0, -.022, .035), (.066, .046, .115), (0, 0, 0), dark, .016, taper=.86)
        slab(s, F, (0, -.026, .118), (.06, .038, .05), (0, 0, 0), P, .014, taper=.8)
        slab(s, F, (0, .028, .035), (.05, .03, .052), (-14, 0, 0), P, .01, taper=.9)
        slab(s, F, (0, -.06, .05), (.07, .012, .122), (0, 0, 0), rock, .005)
        for i in (-1, 1):
            slab(s, F, (i * .03, -.034, .172), (.02, .024, .018), (0, 0, 0), trim, .008, taper=.7)
    slab(s, 'Hips', (0, .06, 0), (.185, .05, .14), (0, 0, 0), dark, .02)
    slab(s, 'Hips', (0, .06, .142), (.05, .042, .014), (0, 0, 0), trim, .008)
    s.poly('Hips', (0, .06, .162), (0, 0, 0), [(0, .026), (.024, 0), (0, -.026), (-.024, 0)], .005, ice, .002, **R)
    s.poly('Hips', (0, -.08, .128), (-6, 0, 0), [(-.066, .1), (.066, .1), (.05, -.08), (0, -.13), (-.05, -.08)], .014, P, .003, peak=.014, bevel=.006, **R)
    # Mũ sắt: khối vát, khe mắt chữ T sáng, mào giữa, không thấy cổ
    H = 'Head'
    s.ell(H, (0, .1, -.01), (.09, .1, .1), dark, .02)
    slab(s, 'Neck', (0, .03, -.01), (.125, .05, .11), (0, 0, 0), dark, .02, taper=.85)
    s.shell(H, (0, .11, -.01), (.108, .128, .122), .014, P, .003, cuts=[(0, -1, 0, .03)], **R)
    for x in (1, -1):
        s.poly(H, (x * .058, .062, .098), (0, x * 32, 0), [(x * -.05, .058), (x * .06, .072), (x * .066, -.03), (x * .02, -.09), (x * -.05, -.065)], .013, P, .003, bend=(2, 0), peak=.01, bevel=.005, **R)
        s.poly(H, (x * .05, .168, .1), (-16, x * 26, x * 6), [(x * -.052, -.028), (x * .062, -.03), (x * .07, .02), (x * .03, .06), (x * -.052, .055)], .012, rock, .003, bend=(2, 2), peak=.01, bevel=.005, **R)
        slab(s, H, (x * .11, .1, -.02), (.018, .05, .045), (0, 0, 0), trim, .008)
        for i in range(3):
            s.cap(H, (x * (.026 + .016 * i), .01, .112 - .008 * i), (x * (.026 + .016 * i), .042, .118 - .008 * i), .0032, .0032, m.ink, .002, **R)
        s.poly(H, (x * .034, .122, .121), (0, x * 18, x * 8), [(x * -.03, -.007), (x * .032, -.007), (x * .036, .008), (x * -.03, .006)], .006, m.eye, .002, **R)
    s.poly(H, (0, .22, .015), (0, 90, 0), [(-.13, -.03), (-.09, .045), (.03, .055), (.11, .01), (.12, -.05)], .012, trim, .003, bevel=.004, **R)
    return s


def slab(s, bone, c, half, rot, mat, r=.01, taper=1., k=.003, **o):
    """Khối vát cạnh, đầu trên thu lại theo `taper`."""
    from sdf import euler
    C, R, h3 = np.array(c, np.float32), euler(*rot).astype(np.float32), np.array(half, np.float32)

    def f(p):
        q = (p - C) @ R
        w = 1 + (taper - 1) * np.clip((q[:, 1] + h3[1]) / (2 * h3[1]), 0, 1)
        e = np.stack([np.abs(q[:, 0]) / w - h3[0], np.abs(q[:, 1]) - h3[1], np.abs(q[:, 2]) / w - h3[2]], 1) + r
        # vát 45 độ thay vì bo tròn: cạnh thép sắc
        m = e.max(1)
        ch = np.maximum(np.maximum(e[:, 0] + e[:, 1], e[:, 1] + e[:, 2]), e[:, 0] + e[:, 2]) * .7071
        return np.maximum(m, ch) - r, np.clip(.5 + .5 * q[:, 1] / h3[1], 0, 1)
    e = np.abs(R) @ (h3 * max(1, taper))
    o.setdefault('rigid', True)
    s.add(f, C - e, C + e, bone, mat, k, **o)


# ───────────── Ẩn Ảnh ─────────────

def shade():
    """Bóng ma gầy: mũ trùm rỗng chỉ có mắt sáng, áo choàng rách, tay quấn băng, lưỡi bọ ngựa dọc cẳng tay."""
    s = Sculpt()
    m = M(0x5b3a86, 0x150c22, 0xd050ff, horn=(0x2a1a3c, 0xc8a0e8), rough=.6, eye=0xf0a0ff, hot=0xf8c8ff)
    cloth = Mat(0x1a1226, 0x3a2654, rough=.95, det='cloth')
    clothd = Mat(0x120c1c, 0x281a3c, rough=.95, det='cloth')
    wrap = Mat(0x3a2c4e, 0x64527e, rough=.9, det='cloth')
    edge = Mat(0x3a1a58, 0xe080ff, rough=.18, metal=.2, det='bone', glow=0., glow2=.8)
    torso(s, m, W=.86, D=.86, waist=.74, bulk=.72, hips=.82, gaunt=1)
    arm(s, m, A=.68, F=.72, H=1.02, claw=2.0, claw_mat=edge, thin=True, finger_r=.74, nail=.0095, spread=1.3)
    leg(s, m, T=.76, C=.76, foot=.85, claw=1.3)
    for S, x in SIDES:
        U, L = f'UpperArm_{S}', f'LowerArm_{S}'
        for i in range(6):   # băng quấn
            y = -.03 - i * .038
            s.shell(L, (0, y, 0), (.038 - .0016 * i, .05, .04 - .0016 * i), .0055, wrap, .003, rot=(18 if i % 2 else -16, 0, x * (14 if i % 2 else -10)), cuts=[(0, 1, 0, .016), (0, -1, 0, .014)])
        s.horn(L, [(x * .036, -.03, .01), (x * .05, -.1, .016), (x * .045, -.19, .02)], .0045, .003, m.glow, .002, n=6, rigid=True)
        # Lưỡi bọ ngựa: gốc cổ tay, cong qua khuỷu chĩa ra sau lên trên
        s.horn(L, [(x * .034, -.215, -.02), (x * .062, -.08, -.055), (x * .075, .09, -.1), (x * .06, .24, -.17)], .03, .0015, edge, .006, n=14, power=.75, flat=.3, axis=(1, 0, 0), rigid=True)
        s.horn(L, [(x * .034, -.16, -.03), (x * .062, -.1, -.1), (x * .066, .0, -.15)], .016, .0015, edge, .005, n=8, flat=.35, axis=(1, 0, 0), rigid=True)
        for i in range(3):
            a = [(x * .01, .03 - i * .03, .06 - i * .06), (x * .07, -.03 - .03 * i, .07 - .07 * i), (x * .06, -.13 - .05 * i, .06 - .065 * i)]
            s.horn(U, a, .05 - .004 * i, .004, cloth if i % 2 else clothd, .012, n=7, flat=.45, axis=(x, .3, 0), flex=lambda L_, t: t * .5)
    # Áo choàng: vai, thân hở trước, vạt dài rách bay
    s.shell('Chest', (0, .13, -.015), (.225, .165, .165), .008, cloth, .006, cuts=[(0, -1, 0, -.02)])
    sway = lambda L, t: np.clip(t, 0, 1) ** 1.5
    legw = lambda b: (lambda L, t: {b: np.ones(len(t)), 'Spine': np.clip(.6 - t, 0, 1)})
    s.skirt('Chest', .16, -.62, .19, .3, cloth, folds=9, amp=.03, rag=.3, th=.005, arc=(62, 298), depth=.78, seed=4, cz=-.015, flex=sway, wf=lambda L, t: {'Chest': np.clip(1 - t * 2.2, 0, 1), 'Spine': np.clip(1 - np.abs(t - .4) * 3, 0, 1), 'Hips': np.clip(t * 2.2 - .7, 0, 1)})
    s.skirt('Hips', .1, -.42, .125, .2, clothd, folds=7, amp=.022, rag=.24, th=.005, arc=(-178, 178), depth=.82, seed=9, flex=lambda L, t: t * .7, wf=lambda L, t: {'Hips': np.ones(len(t))})
    s.shell('Hips', (0, .085, 0), (.13, .06, .108), .009, wrap, .003, cuts=[(0, 1, 0, .018), (0, -1, 0, .018)])
    # Mũ trùm nhọn, mặt là khoảng tối, hai mắt xếch, ba khe sáng ở má
    H = 'Head'
    s.ell(H, (0, .1, -.01), (.07, .1, .08), m.ink, .02)
    s.shell(H, (0, .12, -.012), (.115, .152, .135), .009, cloth, .005, rot=(-6, 0, 0), cuts=[(0, -1, 0, .13)])
    s.horn(H, [(0, .235, -.03), (0, .285, -.09), (0, .28, -.18)], .062, .004, cloth, .03, n=8, flex=lambda L, t: t * .4)
    s.ell(H, (0, .092, .115), (.066, .112, .075), m.ink, .012, op='cut')
    s.horn(H, [(-.07, .0, .09), (-.078, .1, .105), (-.04, .195, .112), (0, .222, .118), (.04, .195, .112), (.078, .1, .105), (.07, .0, .09)], .0125, .0125, clothd, .006, n=20)
    s.ell(H, (0, .1, .02), (.062, .098, .05), m.ink, .006)
    for x in (1, -1):
        s.horn(H, [(x * .01, .108, .073), (x * .03, .12, .072), (x * .056, .142, .054)], .0088, .0015, m.eye, .001, n=6, rigid=True)
        for i in range(3):
            s.horn(H, [(x * .012, .07 - i * .018, .071 - .002 * i), (x * .036, .078 - i * .02, .062 - .003 * i)], .0032, .001, m.glow, .001, n=3, rigid=True)
    s.horn('Chest', [(0, .19, .108), (0, .09, .12), (0, -.03, .112)], .006, .003, m.glow, .002, n=6, rigid=True)
    s.poly('Chest', (0, .165, .128), (-10, 0, 0), [(0, .034), (.02, 0), (0, -.044), (-.02, 0)], .006, m.glow, .002, peak=.008, rigid=True)
    return s


# ───────────── Dược Thi ─────────────

def healer():
    """Xác bụng phệ sũng độc: bụng lộ nồi độc sáng, mặt nạ phòng độc hai kính tròn, ống dẫn về bình lưng, mụn mủ xanh, tay nhớt."""
    s = Sculpt()
    m = M(0x6f8a45, 0x24301a, 0x9cff20, horn=(0x4c5230, 0xd6dca0), det='slime', rough=.5, eye=0xc8ff60, hot=0xeaff9a)
    ooze = Mat(0x58b808, 0xc8ff50, rough=.14, glow=.6, det='slime')
    shellm = Mat(0x46582c, 0x5e7638, rough=.35, det='slime')
    rub = Mat(0x14181a, 0x2c3230, rough=.6, det='cloth')
    brass = Mat(0x5a4a20, 0xb89440, rough=.38, metal=.8, det='plate')
    cloth = Mat(0x222a1a, 0x3a4628, rough=.92, det='cloth')
    torso(s, m, W=1.02, D=1.12, waist=1.35, belly=1., bulk=.95, hips=1.18, abs_=False)
    s.ell('Spine', (0, .06, .1), (.225, .195, .165), m.skin, .05)
    pants(s, m, cloth, T=1.12, hips=1.24, low=-.3)
    arm(s, m, A=1.05, F=1.06, H=1.2, claw=.72, finger_r=1.3, nail=.012, tendon=False, spread=1.35, curl=.8)
    leg(s, m, T=1.1, C=1.15, foot=1.25, claw=.7)
    # Bụng: ô tròn lộ dịch độc, viền da khâu
    s.ell('Spine', (0, .055, .25), (.105, .105, .05), shellm, .01, op='cut')
    s.ell('Spine', (0, .055, .195), (.1, .1, .055), ooze, .004)
    s.horn('Spine', [(np.sin(a) * .108, .055 + np.cos(a) * .108, .245 - .012 * np.sin(a) ** 2) for a in np.linspace(0, 6.283, 13)], .0145, .0145, m.dark, .008, n=26)
    for i in range(8):
        a = i / 8 * 6.283 + .2
        s.cap('Spine', (np.sin(a) * .094, .055 + np.cos(a) * .094, .25), (np.sin(a) * .128, .055 + np.cos(a) * .128, .238), .006, .006, brass, .002, rigid=True)
    for p, r in (((.05, .09, .24), .02), ((-.04, .03, .243), .026), ((.02, .0, .24), .014), ((-.03, .1, .238), .013)):
        s.ell('Spine', p, r, ooze, .008)
    # Bình độc và ống dẫn trên lưng
    for x in (1, -1):
        s.cyl('Chest', (x * .078, -.12, -.19), (x * .078, .25, -.2), .064, .064, ooze, .003, .02, rigid=True)
        for y in (-.09, .07, .225):
            s.shell('Chest', (x * .078, y, -.195), (.072, .05, .072), .009, brass, .002, cuts=[(0, 1, 0, .014), (0, -1, 0, .014)], rigid=True)
        s.cyl('Chest', (x * .078, .24, -.2), (x * .078, .285, -.2), .045, .026, brass, .004, .006, rigid=True)
        s.horn('Chest', [(x * .078, .27, -.2), (x * .13, .35, -.13), (x * .15, .3, .02), (x * .085, .262, .12), (x * .045, .3, .17)], .017, .016, rub, .004, n=22, ridge=.004, rings=30)
    s.poly('Chest', (0, .08, -.17), (0, 180, 0), [(-.12, .16), (.12, .16), (.1, -.16), (-.1, -.16)], .012, brass, .004, bevel=.004, rigid=True)
    blisters(s, 'Chest', [((.17, .22, .06), .036), ((.2, .16, -.02), .03), ((-.19, .2, .02), .04), ((-.15, .255, -.05), .03), ((.12, .05, .15), .024), ((-.14, .09, .13), .028)], ooze, shellm)
    for S, x in SIDES:
        U, L, N = f'UpperArm_{S}', f'LowerArm_{S}', f'Hand_{S}'
        blisters(s, U, [((x * .055, .035, .035), .038), ((x * .07, -.03, -.03), .034), ((x * .03, .05, -.045), .03), ((x * .056, -.11, .03), .022)], ooze, shellm)
        blisters(s, L, [((x * .042, -.05, .02), .027), ((x * .03, -.105, .036), .019), ((x * .04, -.15, .006), .023), ((x * .012, -.19, .034), .014), ((-x * .02, -.06, .044), .016)], ooze, shellm)
        blisters(s, N, [((x * .018, -.045, .022), .0125), ((-x * .008, -.065, .024), .0095), ((x * .004, -.028, .024), .008)], ooze, shellm)
        for i in range(3):   # màng ngón
            u = (i - 1) * .023 * 1.2
            s.ell(N, (u, -.108, -.004), (.012, .026, .006), ooze, .006)
        for i, (px, l) in enumerate(((.03, .05), (-.02, .035), (.01, .06))):   # nhớt nhỏ giọt
            s.horn(L, [(x * px, -.16 - .03 * i, -.026), (x * px, -.17 - .03 * i, -.045), (x * px, -.175 - .03 * i, -.045 - l)], .009, .004, ooze, .008, n=5)
        s.shell(L, (0, -.24, 0), (.042, .04, .043), .009, rub, .003, cuts=[(0, 1, 0, .016), (0, -1, 0, .016)])
    # Đầu: trọc, nọng cổ, mặt nạ phòng độc
    H = 'Head'
    s.ell(H, (0, .125, -.015), (.094, .1, .102), m.skin, .03)
    s.ell('Neck', (0, .03, .03), (.105, .06, .09), m.mid, .04)
    s.ell(H, (0, .07, .055), (.074, .07, .06), rub, .008)
    s.shell(H, (0, .11, 0), (.1, .1, .108), .006, rub, .003, rot=(12, 0, 0), cuts=[(0, 1, 0, .012), (0, -1, 0, .012)])
    s.cap(H, (0, .045, .1), (0, .032, .158), .042, .047, rub, .008, rigid=True)
    s.cyl(H, (0, .033, .165), (0, .03, .2), .05, .05, brass, .003, .005, rigid=True)
    s.cyl(H, (0, .03, .196), (0, .0295, .203), .038, .038, m.ink, .001, .001, rigid=True)
    for i in range(5):
        s.cap(H, (-.028 + .014 * i, .008 - .004 * (2 - abs(i - 2)), .204), (-.028 + .014 * i, .052 + .004 * (2 - abs(i - 2)), .205), .0032, .0032, brass, .001, rigid=True)
    for x in (1, -1):
        s.cyl(H, (x * .036, .125, .08), (x * .046, .13, .125), .037, .035, brass, .004, .005, rigid=True)
        s.cyl(H, (x * .0455, .1298, .121), (x * .0465, .1302, .128), .027, .026, m.eye, .001, .003, rigid=True)
        s.horn(H, [(x * .045, .03, .13), (x * .1, .01, .1), (x * .13, -.04, .02), (x * .11, -.05, -.1)], .015, .015, rub, .004, n=16, ridge=.0035, rings=22)
    blisters(s, H, [((.05, .205, -.02), .026), ((-.03, .22, -.05), .032), ((-.075, .18, -.02), .02), ((.02, .215, -.075), .02)], ooze, shellm)
    return s


# ───────────── Hắc Vụ ─────────────

def mist():
    """Thầy tế khói: sọ hươu gạc lớn, áo tro dài chấm đất, chuỗi xương, ống khói trên vai, tay xương trơ."""
    s = Sculpt()
    m = M(0x4a4f58, 0x101318, 0xa8e4ff, horn=(0x4a4238, 0xd9d0ba), rough=.7, eye=0xc8f2ff, hot=0xf0fcff)
    bone = Mat(0x8c8470, 0xe2dac4, rough=.5, det='bone')
    old = Mat(0x4e463a, 0xa89c84, rough=.6, det='bone')
    ash = Mat(0x1c1f24, 0x3c424a, rough=.96, det='cloth')
    ashd = Mat(0x121418, 0x292d34, rough=.96, det='cloth')
    iron = Mat(0x23262a, 0x565c62, rough=.5, metal=.7, det='plate')
    torso(s, m, W=.98, D=.96, waist=.9, bulk=.85, gaunt=1)
    arm(s, m, A=.78, F=.66, H=1.12, claw=1.15, claw_mat=m.horn, thin=True, finger_r=.72, nail=.0105, skin=bone, tendon=False)
    leg(s, m, T=.88, C=.85, foot=1., claw=1.)
    for S, x in SIDES:
        U, L, N = f'UpperArm_{S}', f'LowerArm_{S}', f'Hand_{S}'
        # Hai xương cẳng tay lộ ra, đốt tay nổi
        for dx in (1, -1):
            s.cap(L, (dx * .014, -.06, .004), (dx * .016, -.258, .002), .0115, .0125, bone, .004)
        for i in range(4):
            s.cap(N, ((i - 1.5) * .012, -.015, .012), ((i - 1.5) * .0235 * 1.12, -.1, .012), .0075, .0085, bone, .003)
        # Ống tay áo rách loe
        s.skirt(L, .03, -.13, .056, .094, ash, folds=7, amp=.014, rag=.09, th=.0045, depth=1., seed=3, flex=lambda L_, t: t * .5)
        s.skirt(U, .03, -.31, .072, .066, ashd, folds=7, amp=.012, rag=.04, th=.006, depth=1., seed=5)
        s.horn(L, [(np.sin(a) * .032, -.225, np.cos(a) * .032) for a in np.linspace(0, 6.283, 9)], .0055, .0055, iron, .001, n=18)
        for i in range(4):
            a = i * 1.57 + .5
            s.horn(L, [(np.sin(a) * .034, -.228, np.cos(a) * .034), (np.sin(a) * .04, -.262, np.cos(a) * .04)], .0068, .0015, bone, .002, n=3, rigid=True)
        s.shell(U, (x * .008, -.012, 0), (.096, .084, .1), .008, ash, .012, rot=(0, 0, x * -20), cuts=[(0, -1, 0, .03)])
        # Ống khói sắt trên vai
        for i, (px, pz, h, r) in enumerate(((.1, -.125, .33, .036), (.17, -.08, .24, .03), (.045, -.16, .2, .028))):
            a, b = np.array([x * px, .16, pz]), np.array([x * px * 1.22, .16 + h, pz - .05])
            s.cyl('Chest', a, b, r, r * 1.08, iron, .004, .003, rigid=True)
            d = (b - a) / np.linalg.norm(b - a)
            for q in (.45, .98):
                s.cyl('Chest', a + (b - a) * q - d * .011, a + (b - a) * q + d * .011, r * 1.24, r * 1.24, old, .002, .004, rigid=True)
            s.cyl('Chest', b - d * .05, b + d * .03, r * .82, r * .82, m.ink, .002, .001, op='cut')
            s.ell('Chest', b - d * .045, r * .84, m.glow, .002, rigid=True)
    # Áo tro dài: khoác vai, vạt trước sau chấm cổ chân
    s.shell('Chest', (0, .12, -.01), (.235, .15, .17), .009, ash, .006, cuts=[(0, -1, 0, .02)])
    hang = lambda L, t: np.clip(t, 0, 1) ** 1.4 * .8

    def legs(L, t):
        side = np.clip(L[:, 0] / .14, -1, 1)
        low = np.clip((t - .25) / .6, 0, 1)
        return {'Hips': 1 - low * .55, 'UpperLeg_L': low * np.clip(.5 + side * .5, 0, 1), 'UpperLeg_R': low * np.clip(.5 - side * .5, 0, 1)}
    s.skirt('Hips', .17, -.76, .155, .3, ash, folds=11, amp=.03, rag=.2, th=.006, arc=(28, 332), depth=.8, seed=11, flex=hang, wf=legs)
    s.skirt('Hips', .16, -.6, .15, .24, ashd, folds=9, amp=.022, rag=.24, th=.005, depth=.8, seed=13, flex=hang, wf=legs)
    s.skirt('Chest', .17, -.3, .215, .235, ashd, folds=9, amp=.02, rag=.2, th=.005, arc=(20, 340), depth=.78, seed=17, flex=lambda L, t: t * .3, wf=lambda L, t: {'Chest': np.clip(1.2 - t * 1.3, 0, 1), 'Spine': np.clip(t * 1.3 - .2, 0, 1)})
    s.shell('Hips', (0, .09, 0), (.168, .07, .136), .01, old, .003, cuts=[(0, 1, 0, .014), (0, -1, 0, .014)])
    for i in range(7):   # chuỗi xương thắt lưng
        a = (i - 3) * .28
        s.horn('Hips', [(np.sin(a) * .176, .085, np.cos(a) * .146), (np.sin(a) * .185, .04, np.cos(a) * .158), (np.sin(a) * .186, -.01 - .02 * (i % 2), np.cos(a) * .155)], .011, .002, bone, .002, n=5, rigid=True)
    for i in range(9):   # chuỗi cổ
        a = (i - 4) * .3
        p = np.array([np.sin(a) * .14, .19 - .06 * np.cos(a), .1 + .062 * np.cos(a)])
        s.ell('Chest', p, (.0135, .0135, .0135), old, .002, rigid=True)
        if i % 2 == 0:
            s.horn('Chest', [p, p + (0, -.035, .006), p + (0, -.062 - .02 * (i == 4), -.002)], .01, .0015, bone, .002, n=4, rigid=True)
    # Sọ hươu dài, hốc mắt sâu, gạc lớn
    H = 'Head'
    s.shell(H, (0, .1, -.045), (.112, .13, .115), .009, ash, .005, cuts=[(0, -1, 0, .1), (0, .5, .87, .03)])
    s.ell(H, (0, .115, -.02), (.08, .092, .09), bone, .02)
    s.cap(H, (0, .1, .03), (0, .018, .148), .054, .03, bone, .025)
    s.ell(H, (0, -.004, .165), (.031, .021, .024), bone, .014)
    s.cap(H, (0, .03, .03), (0, -.03, .11), .034, .019, old, .01)
    for x in (1, -1):
        s.horn(H, [(x * .036, .152, .07), (x * .068, .15, .05), (x * .088, .118, .012)], .018, .008, bone, .01, n=6)
        s.horn(H, [(x * .03, .06, .1), (x * .062, .082, .05), (x * .082, .09, -.02)], .012, .008, bone, .008, n=6)
        s.ell(H, (x * .046, .115, .062), (.024, .026, .03), m.ink, .008, op='cut', rot=(0, x * 38, x * 20))
        s.ell(H, (x * .043, .115, .05), .0125, m.eye, .001, rigid=True)
        s.ell(H, (x * .011, .02, .172), (.006, .02, .016), m.ink, .004, op='cut', rot=(-38, 0, x * -12))
        s.cap(H, (x * .012, .085, .1), (x * .014, .035, .148), .003, .003, m.ink, .003, op='cut')
        P = [(x * .05, .18, -.02), (x * .13, .26, -.06), (x * .22, .37, -.05), (x * .245, .5, .02), (x * .19, .6, .07)]
        s.horn(H, P, .027, .003, old, .012, n=16, ridge=.003, rings=15, power=.8, rigid=True)
        for a, b, c in (((.13, .26, -.06), (.15, .32, .02), (.14, .4, .07)), ((.2, .345, -.052), (.28, .37, -.09), (.35, .44, -.09)), ((.24, .45, -.01), (.31, .49, .02), (.35, .57, .02)), ((.085, .215, -.04), (.07, .27, .02), (.05, .31, .055))):
            s.horn(H, [(x * q[0], q[1], q[2]) for q in (a, b, c)], .016, .0018, old, .008, n=8, rigid=True)
        for i in range(5):
            s.horn(H, [(x * (.028 - .002 * i), .012 + .017 * i, .15 - .02 * i), (x * (.029 - .002 * i), -.004 + .017 * i, .152 - .02 * i)], .0052, .0012, m.tooth, .002, n=3, rigid=True)
    for i in range(6):   # bờm vải rách sau gáy
        a = (i - 2.5) * .36 + np.pi
        s.horn(H, [(np.sin(a) * .09, .06, np.cos(a) * .1 - .02), (np.sin(a) * .13, -.06, np.cos(a) * .13 - .03), (np.sin(a) * .13, -.2 - .03 * (i % 3), np.cos(a) * .14 - .03)], .036, .004, ashd, .012, n=6, flat=.35, axis=(np.sin(a), 0, np.cos(a)), flex=lambda L, t: t * .5)
    return s


# ───────────── Vượn Dịch ─────────────

def ape():
    """Khỉ đột chiến: ngực trần chai sạn, vai lưng phủ lông rậm, tay to dài chống đất, mặt gồ mõm lớn nanh dài, vết sẹo sáng."""
    s = Sculpt()
    m = M(0x5e4a40, 0x1a1210, 0xffb428, horn=(0x4a3c2a, 0xe8d6a8), rough=.6, eye=0xffc850)
    fur = Mat(0x2a1c14, 0x6e4e34, rough=.9, det='fur')
    fur2 = Mat(0x1c120e, 0x4e3626, rough=.9, det='fur')
    fur3 = Mat(0x3a2618, 0x8e6a48, rough=.9, det='fur')
    scar = Mat(0xff8a10, 0xffd070, rough=.35, glow=.9)
    torso(s, m, W=1.28, D=1.22, waist=1.2, bulk=1.35, hips=1.05)
    arm(s, m, A=1.5, F=1.62, H=1.42, claw=.8, finger_r=1.32, nail=.0135, flat=1., tendon=False)
    leg(s, m, T=1.05, C=.95, foot=1.3, claw=.7, skin=fur)
    s.ell('Chest', (0, .2, -.06), (.23, .12, .13), fur, .05)
    s.ell('Hips', (0, -.02, -.01), (.17, .13, .135), fur2, .03)
    # Lông vai, lưng, hông, tay, chân
    tufts(s, 'Chest', [(0, .29, -.05), (0, .02, -.04)], (.17, .19), 95, .13, fur, fur3, 1, back=(0, -1, -.25), arc=(75, 285), thick=.02)
    tufts(s, 'Chest', [(0, .28, 0), (0, .2, 0)], (.2, .23), 40, .12, fur2, fur, 2, back=(0, -.8, 0), arc=(-180, 180), thick=.019)
    tufts(s, 'Spine', [(0, .2, 0), (0, -.02, 0)], (.13, .15), 34, .1, fur2, fur, 3, arc=(80, 280), thick=.018)
    tufts(s, 'Hips', [(0, .06, 0), (0, -.1, 0)], (.15, .15), 44, .13, fur2, fur, 4, thick=.02)
    for S, x in SIDES:
        U, L, N, T, K = (f'{b}_{S}' for b in ('UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg'))
        s.ell(U, (x * .025, .015, 0), (.125, .12, .125), fur, .04)
        tufts(s, U, [(x * .02, .07, 0), (x * .01, -.24, 0)], (.09, .08), 62, .12, fur, fur3, 5, thick=.0185)
        tufts(s, L, [(0, .02, 0), (0, -.2, 0)], (.072, .052), 58, .085, fur, fur3, 6, thick=.0145, arc=(-125, 125) if x > 0 else (-125, 125))
        tufts(s, L, [(x * .03, .0, 0), (x * .03, -.21, 0)], (.055, .045), 22, .11, fur2, fur3, 7, thick=.016, arc=(40, 150) if x > 0 else (-150, -40))
        tufts(s, N, [(0, -.0, .012), (0, -.055, .012)], (.04, .034), 12, .042, fur2, fur, 8, thick=.0085, arc=(-70, 70))
        tufts(s, T, [(0, 0, 0), (0, -.36, 0)], (.095, .068), 44, .1, fur2, fur, 9, thick=.018)
        tufts(s, K, [(0, -.02, 0), (0, -.28, 0)], (.062, .045), 30, .085, fur2, fur, 10, thick=.015)
        for i in range(3):   # sẹo sáng trên ngực và vai
            s.horn('Chest', [(x * .04, .19 - i * .035, .172), (x * .1, .172 - i * .037, .178), (x * .165, .185 - i * .04, .135)], .0065, .002, scar, .002, n=8, rigid=True)
        s.shell(L, (0, -.222, 0), (.056, .05, .058), .009, Mat(0x3a2a1c, 0x7a5a38, rough=.7, det='cloth'), .003, cuts=[(0, 1, 0, .02), (0, -1, 0, .02)])
        for i in range(3):
            a = (i - 1) * .7
            s.horn(L, [(np.sin(a) * .06, -.222, np.cos(a) * .062), (np.sin(a) * .078, -.222, np.cos(a) * .08), (np.sin(a) * .088, -.2, np.cos(a) * .092)], .0115, .0015, m.horn, .003, n=4, rigid=True)
    # Đầu: mào sọ cao, mày dày, mõm rộng, nanh dưới chĩa lên
    H = 'Head'
    s.ell(H, (0, .125, -.02), (.1, .1, .11), fur2, .03)
    s.ell(H, (0, .19, -.045), (.05, .075, .085), fur, .03)
    s.ell(H, (0, .075, .06), (.078, .07, .06), m.skin, .025)
    s.ell(H, (0, .035, .1), (.07, .05, .056), m.lite, .02)
    s.ell(H, (0, -.012, .072), (.062, .034, .062), m.mid, .012)
    s.cap(H, (-.07, .142, .078), (.07, .142, .078), .024, .024, m.lite, .014)
    s.ell(H, (0, .148, .098), (.04, .016, .02), m.lite, .012)
    s.ell(H, (0, .082, .13), (.036, .018, .022), m.dark, .01)
    s.ell(H, (0, .012, .135), (.056, .014, .04), m.gum, .005, op='cut')
    teeth(s, m, .02, .146, .05, 8, .013, True, big=(1,), r=.0066)
    teeth(s, m, .004, .14, .052, 6, .014, False, r=.007)
    for x in (1, -1):
        s.ell(H, (x * .017, .08, .15), (.0085, .0075, .012), m.ink, .004, op='cut')
        s.horn(H, [(x * .046, -.004, .112), (x * .054, .032, .138), (x * .05, .078, .136)], .0135, .001, m.tooth, .003, n=7, rigid=True)
        s.ell(H, (x * .1, .11, -.01), (.014, .032, .026), m.skin, .008)
        for i in range(2):
            s.horn(H, [(x * .03, .075 - .02 * i, .118 - .01 * i), (x * .06, .07 - .024 * i, .104 - .012 * i), (x * .074, .085 - .03 * i, .07)], .004, .0015, scar, .002, n=5, rigid=True)
    eyes(s, m, .114, .098, dx=.035, w=.017, h=.008, tilt=14, deep=.006)
    tufts(s, H, [(0, .26, -.045), (0, .06, -.03)], (.045, .1), 60, .1, fur, fur3, 11, back=(0, -.75, -.4), arc=(62, 298), thick=.016)
    tufts(s, H, [(0, .25, -.03), (0, .235, -.03)], (.03, .04), 12, .07, fur, fur3, 12, back=(0, .6, -.5), arc=(-180, 180), thick=.015)
    for x in (1, -1):
        tufts(s, H, [(x * .06, .06, .02), (x * .05, -.02, .03)], (.03, .03), 10, .08, fur2, fur3, 13, arc=(30, 140) if x > 0 else (-140, -30), thick=.014)
    return s


# ───────────── Cuồng Thi ─────────────

def frenzy():
    """Tử tù bốc cháy: cơ bắp khô nứt than hồng, bờm gai lửa dọc sống lưng, hàm toác rực, cổ tay còn còng xích đứt."""
    s = Sculpt()
    m = M(0x8a3320, 0x240c0a, 0xff5a10, horn=(0x1a0c0a, 0x5a2a1c), det='lava', rough=.66, eye=0xffb040, hot=0xffd070)
    fire = Mat(0xff3000, 0xffc040, rough=.4, glow=1.)
    spike = Mat(0x1c0e0c, 0xff7a18, rough=.35, det='bone', glow=0., glow2=1.)
    iron = Mat(0x26262a, 0x6a6a70, rough=.45, metal=.85, det='plate')
    char = Mat(0x1a1012, 0x33201e, rough=.8, det='stone')
    cloth = Mat(0x1e1614, 0x3e2a22, rough=.95, det='cloth')
    torso(s, m, W=1.08, D=.98, waist=.86, bulk=1.08, hips=.94, gaunt=1)
    pants(s, m, cloth, T=.98, hips=.96, low=-.26, rag=.13)
    arm(s, m, A=1.14, F=1.16, H=1.1, claw=1.35, claw_mat=spike, curl=.75, spread=1.4)
    leg(s, m, T=1., C=1.06, foot=1.08, claw=1.2, claw_mat=spike)
    # Vết nứt lửa lớn giữa ngực
    s.horn('Chest', [(.0, .2, .15), (.02, .13, .152), (-.015, .06, .15), (.012, -.02, .135)], .022, .008, m.ink, .008, n=10, op='cut')
    s.horn('Chest', [(.0, .2, .128), (.02, .13, .132), (-.015, .06, .128), (.012, -.02, .114)], .02, .008, fire, .003, n=10, rigid=True)
    for x in (1, -1):
        for a in ([(.01, .13, .146), (.06, .165, .15), (.12, .15, .135)], [(.0, .08, .146), (.05, .055, .142), (.1, .07, .118)], [(.01, .19, .138), (.05, .225, .11), (.1, .235, .07)]):
            s.horn('Chest', [(x * p[0], p[1], p[2]) for p in a], .0085, .002, fire, .003, n=8, rigid=True)
        for i in range(3):   # vảy than trên vai
            U = 'UpperArm_L' if x > 0 else 'UpperArm_R'
            s.shell(U, (x * (.012 + .012 * i), .0 - .045 * i, 0), (.098 - .006 * i, .075, .1 - .006 * i), .008, char, .004, rot=(0, 0, x * -26), cuts=[(0, -1, 0, -.02), (-x, 0, 0, .05)], rigid=True)
            s.horn(U, [(x * .06, .06 - .045 * i, -.03 + .03 * i), (x * .11, .1 - .04 * i, -.05 + .025 * i), (x * .14, .17 - .045 * i, -.09 + .02 * i)], .024, .0015, spike, .006, n=8, rigid=True)
    # Bờm gai lửa: từ trán dọc sống lưng xuống hông
    for i in range(7):
        t = i / 6
        for x in ((0,) if i % 2 else (.022, -.022)):
            a = np.array([x, .235 - .16 * t, .05 - .15 * np.sin(t * 1.9)])
            s.horn('Head', [a, a + (x * .6, .06 * (1 - t) + .01, -.05 - .03 * t), a + (x * 1.4, .1 * (1 - t) + .02, -.13 - .04 * t)], .021, .0015, spike, .008, n=7, flat=.7, axis=(1, 0, 0), rigid=True, flex=lambda L, t_: t_ * .25)
    for b, ys, l in (('Chest', (.25, .19, .13, .07, .01, -.05), 1.), ('Spine', (.1, .03), .7)):
        for i, y in enumerate(ys):
            for x in (.03, -.03):
                a = np.array([x, y, -.125 + .02 * (b == 'Spine')])
                L = l * (1 - .08 * i)
                s.horn(b, [a, a + np.array([x * .7, .06, -.075]) * L, a + np.array([x * 1.6, .16, -.13]) * L], .023, .0015, spike, .008, n=8, rigid=True, flex=lambda L_, t: t * .25)
    # Còng sắt và xích đứt
    for S, x in SIDES:
        L = f'LowerArm_{S}'
        s.shell(L, (0, -.205, 0), (.052, .055, .053), .0125, iron, .002, cuts=[(0, 1, 0, .03), (0, -1, 0, .03)], rigid=True)
        for y in (-.178, -.232):
            s.shell(L, (0, y, 0), (.056, .055, .057), .0125, iron, .002, cuts=[(0, 1, 0, .006), (0, -1, 0, .006)], rigid=True)
        for a in (0, 180):
            c = np.radians(a)
            s.ell(L, (np.sin(c) * .066, -.205, np.cos(c) * .066), .0095, iron, .002, rigid=True)
        for i in range(4 if x > 0 else 3):   # mắt xích treo phía mu, xoay xen kẽ
            c = np.array([x * .062, -.205, -.018]) + np.array([x * .024, .004, -.02]) * i
            u, v = (np.array([x * .017, .0, -.013]), np.array([0, .0125, 0])) if i % 2 == 0 else (np.array([x * .017, .0, -.013]), np.array([.009, 0, .0085]))
            s.horn(L, [c + u * np.cos(q) + v * np.sin(q) for q in np.linspace(0, 6.283, 9)], .0048, .0048, iron, .0008, n=14, rigid=True)
        s.horn(L, [(x * .022, .0, .05), (x * .03, -.07, .056), (x * .012, -.15, .044)], .0075, .003, fire, .003, n=8, rigid=True)
        s.shell(f'LowerLeg_{S}', (0, -.36, 0), (.054, .05, .056), .012, iron, .002, cuts=[(0, 1, 0, .02), (0, -1, 0, .02)], rigid=True)
    # Đầu: sọ hẹp, má lõm, hàm toác tới mang tai, họng lửa
    H = 'Head'
    s.ell(H, (0, .135, -.015), (.078, .092, .098), m.skin, .03)
    s.ell(H, (0, .09, .05), (.054, .05, .058), m.skin, .022)
    s.ell(H, (0, -.022, .05), (.05, .026, .07), m.mid, .012, rot=(22, 0, 0))
    for x in (1, -1):
        s.cap(H, (x * .046, -.006, .02), (x * .062, .062, -.02), .015, .02, m.skin, .012)
        s.horn(H, [(x * .012, .143, .098), (x * .046, .153, .088), (x * .086, .18, .03)], .0165, .004, m.lite, .008, n=7)
        s.horn(H, [(x * .03, .092, .096), (x * .062, .1, .06), (x * .08, .125, -.01)], .015, .005, m.lite, .01, n=7)
        s.ell(H, (x * .011, .092, .11), (.006, .012, .012), m.ink, .004, op='cut')
        s.horn(H, [(x * .05, .19, .03), (x * .09, .235, -.0), (x * .125, .25, -.06), (x * .135, .3, -.12)], .022, .0015, spike, .008, n=9, rigid=True)
        for j in range(3):   # dây thịt cháy ở khoé miệng
            s.cap(H, (x * (.04 + .006 * j), .052, .074 - .026 * j), (x * (.042 + .006 * j), -.004, .07 - .026 * j), .0038, .0038, m.dark, .004)
    s.ell(H, (0, .028, .09), (.044, .04, .055), m.ink, .006, op='cut')
    s.ell(H, (0, .026, .045), (.036, .032, .024), fire, .003, rigid=True)
    teeth(s, m, .066, .11, .042, 9, .022, True, big=(2,), r=.0056)
    teeth(s, m, -.008, .108, .042, 8, .024, False, big=(1,), r=.0056)
    eyes(s, m, .122, .095, dx=.034, w=.02, h=.0075, tilt=28, deep=.006)
    return s


ZOMBIES = {'boss': boss, 'mutant': mutant, 'armored': armored, 'shade': shade, 'healer': healer, 'mist': mist, 'ape': ape, 'frenzy': frenzy}
ALL = {**ZOMBIES}
# Mức chi tiết lúc nướng ảnh (bake.py): Quái Trùm to và hay nhìn gần nên dày gấp đôi
BAKE = {'boss': {'tris': 16000, 'size': 2048, 'fp_tris': 9000}, 'mutant': {'two': True, 'fp_tris': 15000}, 'ape': {'tris': 14000, 'fp_tris': 10000}, 'mist': {'tris': 12500}, 'shade': {'tris': 12000, 'ember': (.8, .3, 1.)}}

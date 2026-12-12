"""Khu B Sai Gon (Cho) - ban 2026-12-12 (lan 2) theo yeu cau nguoi dung:

* Chi con 4 sap chu L o 4 goc mot hinh vuong 20 x 20 m giua cho + 1 sap tron o tam hinh vuong.
* Giua moi canh hinh vuong chua loi vao rong 6 m.
* Sap = quay go thap (phia trong hinh vuong) + ke treo hang cao 2,2 m phia ngoai + bat che: che tam nhin nhung
  DAN XUYEN DUOC (va cham 'penetrable').
* Bo cot be tong, tu dong, bao gao, quay tinh tien cua ban truoc.
* Thap dong ho tren buc cao: phong chan thap co cua phia tay (ban len tu cho / bac thang) va cua so phia bac
  (ban len tu le dong, nem luu dan vao duoc).

Toa do trong cho: m, tinh tu goc tay bac mai cho (rong 32 m theo x, sau 36 m theo z).
"""
import math
from glb import hexc
import map_v2 as m

# hinh vuong 4 sap chu L: tam, canh, do dai moi canh chu L, do sau sap
SQ_C = (16.0, 18.0)
SQ_SIDE = 20.0
L_ARM = 7.0
SAP_D = 1.2
TRON_R = 1.8           # ban kinh sap tron o tam

COUNTER_H, RACK_H, TARP_Y = 0.9, 2.2, 2.4
RACK_D = 0.35

GOODS = [hexc(h) for h in ('#e8c547', '#d9452e', '#7fb540', '#f08a24', '#c94f7c', '#8a5a2b', '#3f7cc0', '#e6e0d2')]
CLOTH = [hexc(h) for h in ('#b23a48', '#2f6690', '#d9a441', '#3a7d44', '#8e5572', '#c8553d', '#5c6b73', '#e4d6a7')]


def sap_run(x0, z0, x1, z1, front, rng):
    """mot day sap: quay phia `front` (+1/-1 theo truc ngan), ke treo hang phia sau, bat che tren.
    Va cham: quay, ke, bat - deu 'penetrable' (go): sung truong ban xuyen duoc, tam nhin bi ke chan."""
    vis = m.vis
    along_x = (x1 - x0) >= (z1 - z0)
    L = (x1 - x0) if along_x else (z1 - z0)
    D = (z1 - z0) if along_x else (x1 - x0)
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    def P(u, v):           # u doc theo day, v theo truc ngan (+ = phia quay)
        return (cx + u, cz + v * front) if along_x else (cx + v * front, cz + u)
    def S(lu, lv):         # kich thuoc theo (u, v) -> (x, z)
        return (lu, lv) if along_x else (lv, lu)
    def box(u, y, v, lu, ly, lv, col, mat='env', skip=None):
        (x, z), (sx, sz) = P(u, v), S(lu, lv)
        if skip: vis.box((x, y, z), (sx, ly, sz), col, mat=mat, skip=skip)
        else: vis.box((x, y, z), (sx, ly, sz), col, mat=mat)
    def col(u, y, v, lu, ly, lv):
        (x, z), (sx, sz) = P(u, v), S(lu, lv)
        m.col((x, y, z), (sx, ly, sz), 'sap', {'penetrable': True})
    wood = m.C['wood']
    cd = D - RACK_D                       # sau quay
    vq = D / 2 - cd / 2                   # tam quay (phia truoc)
    vr = -D / 2 + RACK_D / 2              # tam ke (phia sau)
    # quay
    box(0, COUNTER_H / 2, vq, L - 0.04, COUNTER_H, cd - 0.02, m.shade(wood, 0.78), skip=('-y',))
    box(0, COUNTER_H + 0.025, vq + 0.03, L, 0.05, cd + 0.04, wood)
    # hang bay tren quay: ro, mam, hop
    n = max(1, int(L / 0.62))
    for i in range(n):
        u = -L / 2 + (i + 0.5) * L / n
        g = rng.choice(GOODS)
        if rng.random() < 0.5:
            box(u, COUNTER_H + 0.11, vq, 0.48, 0.12, min(0.5, cd - 0.1), hexc('#5d4a35'))
            for q in range(3):
                (x, z) = P(u - 0.12 + q * 0.12, vq + rng.uniform(-0.1, 0.1))
                vis.sphere((x, COUNTER_H + 0.22, z), 0.075, g, seg=6, rings=3, mat='env')
        else:
            box(u, COUNTER_H + 0.05 + 0.09, vq, 0.4, 0.18, min(0.4, cd - 0.15), g)
    # ke treo hang (che tam nhin)
    box(0, RACK_H / 2, vr, L, RACK_H, RACK_D, m.shade(wood, 0.6), skip=('-y',))
    for k in range(int(L / 0.5)):
        u = -L / 2 + (k + 0.5) * L / int(L / 0.5)
        y0 = rng.uniform(1.0, 1.25); h = rng.uniform(0.6, 0.95)
        box(u, y0 + h / 2, vr + RACK_D / 2 + 0.025, 0.42, h, 0.04, rng.choice(CLOTH), mat='cloth')
    box(0, 1.0, vr + RACK_D / 2 + 0.02, L, 0.04, 0.06, m.C['steel'], mat='metal')        # thanh treo
    # cot + bat che
    for su in (-L / 2 + 0.05, L / 2 - 0.05):
        box(su, TARP_Y / 2, D / 2 - 0.05, 0.06, TARP_Y, 0.06, m.C['steel'], mat='metal', skip=('-y',))
    tarp = rng.choice(m.AWN)
    box(0, TARP_Y, 0.15, L + 0.1, 0.04, D + 0.3, tarp, mat='cloth')
    for k in range(int(L / 1.1)):
        u = -L / 2 + (k + 0.5) * L / int(L / 1.1)
        box(u, TARP_Y + 0.025, 0.15, 0.45, 0.02, D + 0.3, m.C['white'], mat='cloth')
    # va cham
    col(0, COUNTER_H / 2, vq, L, COUNTER_H, cd)
    col(0, RACK_H / 2, vr, L, RACK_H, RACK_D)
    col(0, TARP_Y, 0.15, L, 0.1, D + 0.3)             # khong cho dung len quay (dau cham bat)


def sap_tron(x, z, rng):
    """sap tron o tam: quay go tron thap + ke tron treo hang o giua (che tam nhin) + du bat tron.
    Va cham (hop): quay, ke giua, du - deu 'penetrable'."""
    vis = m.vis; wood = m.C['wood']
    R = TRON_R
    vis.cyl((x, 0.0, z), (x, COUNTER_H, z), R, m.shade(wood, 0.78), seg=16, mat='env')
    vis.cyl((x, COUNTER_H, z), (x, COUNTER_H + 0.05, z), R + 0.05, wood, seg=16, mat='env')
    # hang bay quanh mat quay
    n = 10
    for i in range(n):
        a = 2 * math.pi * i / n
        px, pz = x + math.cos(a) * (R - 0.3), z + math.sin(a) * (R - 0.3)
        g = rng.choice(GOODS)
        if i % 2: vis.sphere((px, COUNTER_H + 0.13, pz), 0.08, g, seg=6, rings=3, mat='env')
        else: vis.box((px, COUNTER_H + 0.14, pz), (0.3, 0.18, 0.3), g, mat='env')
    # ke tron giua: treo vai quanh
    RK = 0.8
    vis.cyl((x, COUNTER_H, z), (x, RACK_H, z), RK, m.shade(wood, 0.6), seg=12, mat='env')
    for i in range(12):
        a = 2 * math.pi * (i + 0.5) / 12
        vis.box((x + math.cos(a) * (RK + 0.03), 1.55, z + math.sin(a) * (RK + 0.03)), (0.36, 0.7, 0.36), rng.choice(CLOTH), mat='cloth')
    # cot giua + du bat
    vis.cyl((x, RACK_H, z), (x, TARP_Y + 0.6, z), 0.06, m.C['steel'], seg=6, mat='metal')
    tarp = rng.choice(m.AWN)
    vis.cyl((x, TARP_Y, z), (x, TARP_Y + 0.6, z), R + 0.5, tarp, r1=0.15, seg=16, mat='cloth')
    # va cham
    m.col((x, COUNTER_H / 2, z), (2 * R * 0.9, COUNTER_H, 2 * R * 0.9), 'sap', {'penetrable': True})
    m.col((x, RACK_H / 2, z), (2 * RK, RACK_H, 2 * RK), 'sap', {'penetrable': True})
    m.col((x, TARP_Y + 0.05, z), (2 * R + 0.6, 0.1, 2 * R + 0.6), 'sap', {'penetrable': True})


def market_layout():
    """4 sap chu L + 1 sap tron -> ([(x0, z0, x1, z1, front)], (x, z) tam sap tron), toa do trong cho.
    front: +1 quay ve +z / +x (vao trong hinh vuong o canh bac / tay), -1 nguoc lai."""
    cx, cz = SQ_C; h = SQ_SIDE / 2; A, D = L_ARM, SAP_D
    x0, x1, z0, z1 = cx - h, cx + h, cz - h, cz + h
    runs = [
        (x0, z0, x0 + A, z0 + D, 1), (x0, z0 + D, x0 + D, z0 + A, 1),            # goc tay bac
        (x1 - A, z0, x1, z0 + D, 1), (x1 - D, z0 + D, x1, z0 + A, -1),           # goc dong bac
        (x0, z1 - D, x0 + A, z1, -1), (x0, z1 - A, x0 + D, z1 - D, 1),           # goc tay nam
        (x1 - A, z1 - D, x1, z1, -1), (x1 - D, z1 - A, x1, z1 - D, -1),          # goc dong nam
    ]
    return runs, (cx, cz)


def build_market(X0, Z0, rng):
    """X0, Z0: goc tay bac mai cho (m)"""
    runs, (tx, tz) = market_layout()
    for (a0, b0, a1, b1, front) in runs:
        sap_run(X0 + a0, Z0 + b0, X0 + a1, Z0 + b1, front, rng)
    sap_tron(X0 + tx, Z0 + tz, rng)


def clock_tower(x0, z0, x1, z1, y0, R):
    """Thap dong ho tren buc cao y0. Phong chan thap (cao 3 m) co cua phia tay va cua so phia bac:
    - ban len duoc tu 2 huong: tu cho / bac thang (tay) va tu le dong (bac);
    - cua so bac (be cua so cao 1,1 m tren san phong) de phe Cong nem luu dan vao."""
    vis = m.vis
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    W, T, ROOM, H = x1 - x0, 0.3, 3.0, 18.0
    wall, trim = hexc('#e2d6b4'), hexc('#cbbd96')
    door = (cz - 0.7, cz + 0.7, 2.2)                   # cua tay: z0..z1, cao
    win = (cx - 0.7, cx + 0.7, 1.1, 2.3)               # cua so bac: x0..x1, be, dinh (tren san phong)
    def piece(c, s, name='thap'):
        vis.box(c, s, wall, mat='env'); m.col(c, s, name)
    yc = y0 + ROOM / 2
    # tuong nam, dong (dac)
    piece((cx, yc, z1 - T / 2), (W, ROOM, T)); piece((x1 - T / 2, yc, cz), (T, ROOM, W - 2 * T))
    # tuong tay co cua
    piece((x0 + T / 2, yc, (z0 + T + door[0]) / 2), (T, ROOM, door[0] - z0 - T))
    piece((x0 + T / 2, yc, (door[1] + z1 - T) / 2), (T, ROOM, z1 - T - door[1]))
    piece((x0 + T / 2, y0 + (door[2] + ROOM) / 2, cz), (T, ROOM - door[2], door[1] - door[0]))
    # tuong bac co cua so
    piece(((x0 + win[0]) / 2, yc, z0 + T / 2), (win[0] - x0, ROOM, T))
    piece(((win[1] + x1) / 2, yc, z0 + T / 2), (x1 - win[1], ROOM, T))
    piece((cx, y0 + win[2] / 2, z0 + T / 2), (win[1] - win[0], win[2], T))
    piece((cx, y0 + (win[3] + ROOM) / 2, z0 + T / 2), (win[1] - win[0], ROOM - win[3], T))
    # lot tuong trong phong mau toi: nhin tu ngoai, cua va cua so hien ro la o trong
    dark, e = hexc('#4a4236'), 0.012
    ix0, ix1, iz0, iz1 = x0 + T, x1 - T, z0 + T, z1 - T
    vis.box((cx, yc, iz1 - e), (ix1 - ix0, ROOM, 0.02), dark, mat='env')
    vis.box((ix1 - e, yc, cz), (0.02, ROOM, iz1 - iz0), dark, mat='env')
    for (a, b) in ((iz0, door[0]), (door[1], iz1)):
        vis.box((ix0 + e, yc, (a + b) / 2), (0.02, ROOM, b - a), dark, mat='env')
    vis.box((ix0 + e, y0 + (door[2] + ROOM) / 2, cz), (0.02, ROOM - door[2], door[1] - door[0]), dark, mat='env')
    for (a, b) in ((ix0, win[0]), (win[1], ix1)):
        vis.box(((a + b) / 2, yc, iz0 + e), (b - a, ROOM, 0.02), dark, mat='env')
    vis.box((cx, y0 + win[2] / 2, iz0 + e), (win[1] - win[0], win[2], 0.02), dark, mat='env')
    vis.box((cx, y0 + (win[3] + ROOM) / 2, iz0 + e), (win[1] - win[0], ROOM - win[3], 0.02), dark, mat='env')
    vis.box((cx, y0 + ROOM - e, cz), (ix1 - ix0, 0.02, iz1 - iz0), dark, mat='env')
    # khung cua, khung cua so, bau cua so
    for dz in (door[0], door[1]): vis.box((x0 - 0.03, y0 + door[2] / 2, dz), (0.08, door[2], 0.12), trim, mat='env')
    vis.box((x0 - 0.03, y0 + door[2] + 0.06, cz), (0.08, 0.12, door[1] - door[0] + 0.12), trim, mat='env')
    vis.box((cx, y0 + win[2] - 0.04, z0 - 0.06), (win[1] - win[0] + 0.2, 0.08, 0.2), trim, mat='env')
    vis.box((cx, y0 + win[3] + 0.05, z0 - 0.04), (win[1] - win[0] + 0.2, 0.1, 0.12), trim, mat='env')
    # tran phong + than thap phia tren (dac)
    yb = y0 + ROOM
    vis.box((cx, yb + 0.1, cz), (W, 0.2, W), trim, mat='env'); m.col((cx, yb + 0.1, cz), (W, 0.2, W), 'thap')
    vis.box((cx, (yb + 0.2 + H) / 2, cz), (W - 0.3, H - yb - 0.2, W - 0.3), wall, mat='env')
    m.col((cx, (yb + 0.2 + H) / 2, cz), (W - 0.3, H - yb - 0.2, W - 0.3), 'thap')
    for sx in (-W / 2 + 0.3, W / 2 - 0.3):
        for sz in (-W / 2 + 0.3, W / 2 - 0.3):
            vis.box((cx + sx, (yb + H) / 2, cz + sz), (0.6, H - yb, 0.6), trim, mat='env', skip=('-y',))
    # mat dong ho 4 phia + mai
    for yaw in (0, 90, 180, 270):
        M = m.ry(yaw, (cx, 0, cz))
        vis.tplane((0, 14.0), 2.4, 2.4, R['clock'], 'sign', M=M, z=W / 2 + 0.02)
        vis.box((0, 14.0, W / 2 - 0.02), (2.8, 2.8, 0.06), hexc('#6a5a3a'), M=M, mat='env')
    vis.cyl((cx, H, cz), (cx, H + 3.5, cz), 2.9, hexc('#8e2b22'), r1=0.0, seg=4, mat='env', phase=math.pi / 4)
    # trong phong: ghe go + chong bao (vat xuyen duoc) cho phe Thu nup
    vis.box((x1 - 0.8, y0 + 0.25, z1 - 0.8), (0.8, 0.5, 0.8), m.C['wood'], mat='env')
    m.col((x1 - 0.8, y0 + 0.25, z1 - 0.8), (0.8, 0.5, 0.8), 'crates', {'penetrable': True})

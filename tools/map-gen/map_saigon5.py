"""Sai Gon - ban thi dau v5 (nguoi dung 2026-12-11). Bac = -Z = hang 0; luoi 42 x 42 o, moi o 4 m.

Ban ve goc (168 x 135 m) chep vao luoi theo toa do o cua ban ve, lui xuong RO hang cho khu choi nam giua luoi.
  * Xuat phat Tan cong o bac (giua), Phong thu o nam (giua)
  * A - Ben cang Song (tay nam): san chu L rong; 2026-12-12 them vua phai do ben cang (dao container chong giua san
      chan tam nhin Kho hang <-> Doc len A, pallet + xe nang o cua Doc len A, bao tai o cua Kho hang, thung thap ven
      song), van con vai huong dau xa; cau tau chia ra song (cho nup lieu)
      loi vao Cong: Dai lo -> Khuc gay -> Doc len A (chinh), Cau thang bo ke -> Bo ke (phu); Thu vao qua Kho hang
  * C - Ben kenh (giua nam): san da nho (bo cot lon o giua theo nguoi dung 2026-12-12); Ban cong cao 1,8 m phia bac nhin qua kenh ra giua
      loi vao Cong: Nga tu kenh -> Cau kenh (chinh), Ham duoi -> Loi B-C (phu); Thu: Hem C, San sau
  * B - Cho (dong nam): sap xep chu chi duoi mai cho (cho_b.py); Thap dong ho tren buc cao 1,8 m (chot giu cua Thu,
      co cua tay + cua so bac de phe Cong ban len / nem luu)
      loi vao Cong: Ham duoi -> Hem len B (chinh), Hem ca (phu); Thu: Cua sau B, Ngo thu B (tu C)
"""
import os
import numpy as np
from glb import *
import citykit as K1
import citykit2 as K
import map_v2 as m
import map_saigon as S
import map_saigon2 as S2
import vn_props2 as P
import cho_b as CB

OUT = os.environ.get('MAP_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets', 'map')

N = 42
RO = 4          # hang 0 cua ban ve = hang RO cua luoi
H_BAN_CONG = 1.8
H_THAP = 1.8

def layout():
    c = K.City(N, 55)
    def cv(r0, r1, c0, c1, ch, h=0.0): c.carve(r0 + RO, r1 + RO, c0, c1, ch, h)
    def rp(r0, r1, c0, c1, axis, a, b, style='stairs'): c.ramp_(r0 + RO, r1 + RO, c0, c1, axis, a, b, style)
    def cov(r0, r1, c0, c1, clear): c.cover(r0 + RO, r1 + RO, c0, c1, 'i', 0.0, clear)
    # ---------------- xuat phat Tan cong (bac)
    cv(1, 4, 17, 25, 'T')
    cv(3, 3, 14, 16, '.'); cv(4, 4, 15, 16, '.')                 # T -> Goc dai lo
    cv(3, 4, 26, 27, '.')                                         # T -> Cua doi
    cv(5, 5, 19, 22, '.')                                         # T -> Quang truong giua
    # ---------------- tay: Goc dai lo, Dai lo, Khuc gay, Doc len A
    cv(1, 2, 5, 14, 'r')                                          # Goc dai lo
    cv(3, 10, 5, 7, 'r')                                          # Dai lo
    cv(11, 11, 5, 10, 'r')                                        # Khuc gay
    cv(12, 12, 8, 10, '.'); cv(13, 17, 9, 10, '.')                # Doc len A
    # ---------------- giua: Quang truong, Pho giua, Nga tu kenh, Cau thang bo ke, Bo ke
    cv(6, 9, 17, 24, 'p')                                         # Quang truong giua
    cv(10, 13, 18, 20, '.')                                       # Pho giua
    cv(14, 17, 17, 25, 'p')                                       # Nga tu kenh
    cv(14, 15, 12, 16, '.')                                       # Cau thang bo ke
    cv(16, 21, 13, 13, '.'); cv(20, 21, 12, 12, '.')              # Bo ke, mo vao A o hang 20-21
    # ---------------- kenh, cau kenh, ban cong
    cv(18, 19, 14, 21, 'w'); cv(18, 19, 24, 25, 'w')              # Kenh
    cv(18, 19, 22, 23, 'b')                                       # Cau kenh
    cv(20, 21, 22, 23, '.')                                       # dau cau -> C
    cv(20, 21, 15, 21, '.', H_BAN_CONG)                           # Ban cong (cao)
    rp(21, 21, 18, 19, 'r', H_BAN_CONG, 0.0)                      # cau thang Ban cong -> C
    # ---------------- A: Ben cang Song (chu L) + song + cau tau
    # San cang chu L; vung dat bom (gach cheo tren ban ve) chi o goc tay bac cua san
    cv(18, 23, 1, 11, 'p'); cv(24, 28, 1, 5, 'p')
    cv(18, 23, 2, 7, 'A')
    cv(24, 28, 6, 11, 'w')                                        # Song
    cv(24, 27, 8, 9, 'b')                                         # Cau tau
    cv(23, 28, 12, 13, '.')                                       # Kho hang (Thu -> A o hang 23)
    # ---------------- C: Ben kenh
    cv(22, 26, 17, 23, 'C')
    cv(24, 28, 15, 16, 'h')                                       # Hem C
    cv(27, 28, 12, 20, '.')                                       # San sau
    # ---------------- dong: Cua doi, Ham tren, Ham duoi, Loi B-C, Hem len B, Hem ca
    cv(1, 2, 27, 36, '.')                                         # Cua doi
    cov(3, 9, 30, 31, 3.2)                                        # Ham tren (co mai)
    cov(10, 11, 26, 31, 3.0)                                      # Ham duoi (co mai)
    cv(12, 21, 26, 26, 'h'); cv(22, 22, 24, 26, 'h')              # Loi B-C -> C
    cv(12, 17, 28, 29, 'h')                                       # Hem len B
    cv(3, 8, 35, 36, 'h'); cv(9, 10, 35, 38, 'h'); cv(11, 17, 37, 38, 'h')   # Hem ca
    # ---------------- B: Cho + Thap dong ho
    # Cho; vung dat bom = luoi sap (gach cheo tren ban ve), le dong va thap dong ho ngoai vung
    cv(18, 26, 29, 40, 'p')
    cv(18, 26, 30, 36, 'B')
    cv(25, 26, 38, 40, 'p', H_THAP)                               # buc cao duoi chan thap dong ho
    rp(25, 26, 37, 37, 'c', 0.0, H_THAP)                          # bac len buc
    cv(26, 26, 24, 26, 'h'); cv(24, 25, 26, 28, 'h')              # Ngo thu B (C -> B)
    cv(27, 28, 36, 37, '.')                                       # Cua sau B
    cv(29, 29, 19, 37, '.')                                       # pho Cho (Thu -> Cua sau B)
    # ---------------- xuat phat Phong thu (nam)
    cv(30, 32, 17, 24, 'D')
    return c

THEME = dict(S2.THEME)
THEME['floor'] = dict(S2.THEME['floor'], C=hexc('#a89878'))
# kenh / song loi duoc nhu ho Ha Noi (nguoi dung 2026-12-12): mep bo thap la go da buoc qua roi nhay xuong nuoc,
# lan can cau thap 0,8 m nhay qua duoc
THEME.update(wade=True, bridge_rail_h=0.8)

def floors(r, c, rng):
    if r >= 33 + RO or r < 1 + RO: return rng.choice([4, 5, 5, 6])      # vanh ngoai bac / nam: chung cu cao
    return rng.choice([2, 3, 3, 4, 4])
THEME['floors'] = floors

def X(c): return K.cx(c)
def Z(r): return K.cz(r + RO)      # hang theo ban ve

def bao_tai(x0, z, n, layers=2, axis='x'):
    """bo bao tai xep thanh tuong thap (moi bao 0,6 x 0,9 x 0,4 m), dan xuyen duoc"""
    vis = m.vis
    for k in range(layers):
        off = 0.3 if k % 2 else 0.0
        for i in range(n - (k % 2)):
            u = x0 + off + i * 0.6 + 0.3
            c = hexc('#d8cfb2') if (i + k) % 3 else hexc('#c4b48c')
            p = (u, 0.2 + k * 0.4, z) if axis == 'x' else (z, 0.2 + k * 0.4, u)
            sz = (0.58, 0.4, 0.9) if axis == 'x' else (0.9, 0.4, 0.58)
            vis.box(p, sz, c, mat='env', skip=('-y',))
    L, h = n * 0.6, layers * 0.4
    cc = (x0 + L / 2, h / 2, z) if axis == 'x' else (z, h / 2, x0 + L / 2)
    m.col(cc, (L, h, 0.9) if axis == 'x' else (0.9, h, L), 'crates', {'penetrable': True})

def pallets(x, z, w, d, n):
    """chong pallet go (moi tam 0,15 m), dan xuyen duoc"""
    vis = m.vis
    for k in range(n):
        y = k * 0.15
        vis.box((x, y + 0.13, z), (w, 0.04, d), hexc('#a07a4c'), mat='env')
        for sx in (-w / 2 + 0.1, 0.0, w / 2 - 0.1): vis.box((x + sx, y + 0.055, z), (0.12, 0.11, d), hexc('#7a5634'), mat='env', skip=('-y',))
    m.col((x, n * 0.075, z), (w, n * 0.15, d), 'crates', {'penetrable': True})

def forklift(x, z, yaw):
    """xe nang hang: than vang, cot nang, cang nang ha thap; che ngang hong"""
    vis = m.vis; M = m.ry(yaw, (x, 0, z))
    yel, dark = hexc('#d8a628'), hexc('#2a2a2a')
    vis.box((0, 0.75, 0.2), (1.2, 0.9, 2.0), yel, M=M, mat='metal')
    vis.box((0, 1.5, 0.75), (1.1, 0.6, 0.6), m.shade(yel, 0.8), M=M, mat='metal')        # doi trong
    for sx in (-0.5, 0.5):
        vis.box((sx, 1.55, -0.1), (0.06, 1.6, 0.06), dark, M=M, mat='metal')          # khung mui
        vis.box((sx, 1.4, -0.95), (0.1, 2.8, 0.1), dark, M=M, mat='metal')            # cot nang
        vis.box((sx * 0.7, 0.1, -1.65), (0.12, 0.06, 1.2), dark, M=M, mat='metal')    # cang
    vis.box((0, 2.35, 0.35), (1.1, 0.06, 1.0), dark, M=M, mat='metal')                # mui
    vis.box((0, 1.0, 0.1), (0.4, 0.1, 0.4), dark, M=M, mat='env')                     # ghe
    for sx in (-0.62, 0.62):
        for sz in (-0.4, 0.85): vis.cyl((sx - 0.1, 0.3, sz), (sx + 0.1, 0.3, sz), 0.3, dark, seg=10, M=M, mat='metal')
    m.col((x, 0.9, z), m.rot_aabb(1.3, 1.8, 2.3, yaw), 'vehicle')

def props():
    vis = m.vis; R = m.R; rng = m.rng; at = K.at
    wood, styro = hexc('#7a5234'), m.C['styro']
    # ---------------- A: Ben cang Song (it vat che, dau tam xa)
    S.container(X(3) + 2.0, Z(19) + 2.0, 90, hexc('#8a3a2c'), 1)
    m.crates(X(6) + 2.0, Z(21), 2.4, 1.2, 1.6, wood)
    m.crates(X(10) + 2.0, Z(19) - 0.6, 2.4, 1.4, 1.6, wood)
    S.container(X(2), Z(25) + 1.0, 0, hexc('#3a5a78'), 1)
    m.crates(X(4), Z(27), 2.0, 2.0, 1.4, styro)
    m.crates(X(8) + 2.0, Z(26), 2.2, 1.6, 1.2, wood)                 # tren cau tau: cho nup lieu
    for c_ in (6, 7, 10, 11): S.bollard(X(c_), Z(23) + 1.6)
    # dao container giua san (chan tam nhin Kho hang <-> Doc len A va Bo ke -> diem dat bom): 1 cot chong 2, 1 nam ngang
    S.container(-46.0, 13.0, 0, hexc('#2d5a7a'), 2)
    S.container(-50.0, 20.5, 90, hexc('#a05a2a'), 1)
    # cua Doc len A: chong pallet + xe nang (che dau tien cho phe Cong buoc ra san)
    pallets(-50.6, 6.4, 1.2, 1.0, 7)
    pallets(-50.6, 7.6, 1.2, 1.0, 5)
    forklift(-38.6, 5.6, 90)
    # cua Kho hang: tuong bao tai thap (phe Thu nup khi chiem lai)
    bao_tai(-41.6, 22.4, 5, 3)
    # ven song: thung hang thap ngoi nup luc dat / go bom
    m.crates(-66.0, 25.6, 1.8, 1.0, 1.0, styro)
    m.crates(-58.4, 25.4, 1.4, 1.2, 1.2, wood)
    S.crane(X(4), Z(18) + 1.0)
    S.boat(X(6) + 1.0, Z(26), 0, 8.0); S.boat(X(11), Z(26) + 1.0, 0, 6.5, hexc('#6a3a2c'))
    # chữ khu: game sơn giữa ô viền (src/world/sitePaint.ts)
    # ---------------- tay
    m.crates(X(13), Z(2), 1.4, 1.4, 1.6, wood)                       # Goc dai lo
    m.crates(X(5), Z(5) + 1.0, 2.0, 2.4, 1.6, styro)                  # Dai lo
    for r in (4, 8): S.tall_tree(X(7) + 1.3, Z(r), rng)
    m.car(X(6), Z(9), 4, hexc('#3c6a5a'))
    m.crates(X(9) + 2.0, Z(14), 2.2, 1.4, 1.2, wood)                 # Doc len A
    # ---------------- giua
    S.container(X(18) + 1.0, Z(7), 0, hexc('#4a6a3a'), 1)            # Quang truong giua
    m.crates(X(24) - 0.6, Z(8), 2.4, 2.4, 1.6, wood)
    m.crates(X(20), Z(9) + 1.0, 2.4, 1.2, 1.2, styro)
    for (r, c_) in ((6, 21), (9, 23)): S.tall_tree(X(c_), Z(r), rng)
    m.crates(X(19), Z(12), 1.6, 1.6, 1.4, wood)                       # Pho giua
    S.container(X(18) + 1.0, Z(15), 90, hexc('#8a6a2c'), 1)          # Nga tu kenh
    m.crates(X(23) + 1.0, Z(15) + 1.0, 2.4, 2.4, 1.6, wood)
    m.crates(X(13) + 1.0, Z(15) - 0.6, 2.0, 1.4, 1.2, styro)          # Cau thang bo ke
    S.ca_phe_bet(X(24) + 1.4, Z(14), 4, step=(0, 0.9))
    for (x, z) in ((X(17) - 1.6, Z(16)), (X(25) + 1.6, Z(16))): m.lamp(x, z)
    # ---------------- Ban cong, C
    at(H_BAN_CONG, m.crates, X(16) + 1.0, Z(20), 2.4, 1.2, 1.2, wood)
    m.crates(X(17), Z(22), 1.6, 1.6, 1.4, wood); m.crates(X(17), Z(26), 1.6, 1.6, 1.4, styro)
    m.crates(X(22) + 1.0, Z(25) + 1.0, 1.4, 2.8, 2.0, wood)
    # chữ khu: game sơn giữa ô viền (src/world/sitePaint.ts)
    S.boat(X(16), Z(18) + 2.0, 90, 6.0, hexc('#4a6a5a'))
    # ---------------- phia Thu: Kho hang, Hem C, San sau, Cho
    m.crates(X(12) + 1.0, Z(26), 1.6, 2.4, 1.6, wood)
    m.crates(X(15) + 1.0, Z(26), 1.4, 1.4, 1.2, styro)
    m.crates(X(16) + 1.0, Z(28), 1.6, 1.6, 1.4, wood)
    m.crates(X(24), Z(27) + 2.4, 1.4, 1.4, 1.2, wood)
    m.crates(X(27), Z(29) - 0.4, 1.4, 1.4, 1.4, styro)
    for x in (X(30), X(34)): m.motorbike(x, Z(29) + 1.0, 0, rng.choice(m.SIGNS))
    # ---------------- dong: Cua doi, Ham tren, Ham duoi, Hem len B, Hem ca
    m.crates(X(28), Z(2) - 0.6, 1.6, 1.6, 1.4, wood)
    m.crates(X(30) + 2.0, Z(5) + 1.0, 2.2, 1.4, 1.2, styro)
    m.crates(X(29), Z(13) + 1.0, 2.0, 1.4, 1.4, wood)
    m.crates(X(28), Z(15) + 1.4, 1.6, 1.4, 1.4, styro)
    m.crates(X(35) + 2.0, Z(4), 2.2, 1.4, 1.2, wood)
    m.crates(X(37) + 2.0, Z(13) + 1.4, 2.2, 1.4, 1.2, styro)
    for r in (6, 14): m.laundry(X(35) - 2.0, Z(r), X(36) + 2.0, Z(r) + 0.6, 4.4)
    K.door_pair((X(27) + X(26)) / 2, 0.0, Z(3) + 2.0, 0, hexc('#3a5a78'), w=8.0, h=3.6, open_a=70, open_b=-14)
    # ---------------- B: luoi sap cho + mai cho + thap dong ho
    at(0.0, S.market_hall, 18 + RO, 26 + RO, 29, 36)
    # 4 sap chu L thanh hinh vuong + 1 sap tron o tam (xem cho_b.py)
    CB.build_market(X(29) - 2.0, Z(18) - 2.0, rng)
    # thap dong ho dung tren buc cao (goc dong nam buc), phong chan thap co cua tay + cua so bac
    CB.clock_tower(X(40) + 2.0 - 4.4, Z(26) + 2.0 - 4.4, X(40) + 2.0, Z(26) + 2.0, H_THAP, R)
    # chữ khu: game sơn giữa ô viền (src/world/sitePaint.ts)
    # ---------------- bien ten pho
    for (y, x, z, yaw, k) in ((0.0, X(5) - 1.4, Z(3), 90, 0), (0.0, X(17) - 1.6, Z(14), 90, 1), (0.0, X(13) - 1.6, Z(24), 90, 2),
                              (0.0, X(28) - 1.6, Z(12), 90, 3), (0.0, X(35) - 1.6, Z(3), 90, 4), (0.0, X(19) - 1.6, Z(29), 90, 5)):
        at(y, m.street_plate, x, z, yaw, R['street'][k])
    for r in (4, 8): m.pole(X(5) + 0.4, Z(r))
    for (a, b) in zip(m.POLES[:-1], m.POLES[1:]): m.wire((a[0] + 0.6, a[1] - 0.6, a[2]), (b[0] + 0.6, b[1] - 0.6, b[2]), sag=0.8)

def themed():
    """doi song pho Sai Gon - thua, de duong ngam con doc duoc"""
    at = K.at; R = m.R
    # cờ trên tường nhà: game dựng (cột chéo + lá cờ bay theo gió) — src/world/wallFlags.ts
    P.hu_tieu_go(X(20) + 1.0, Z(11), 90, R['shop'][0])
    P.nuoc_mia(X(22), Z(29) + 0.6, 0)
    P.plastic_chairs_cafe(X(13), Z(28) + 0.9, 3, 0)
    P.bougainvillea(X(13) + 2.1, 4.2, Z(17), 3.0, None, 'z')
    at(H_BAN_CONG, P.bougainvillea, X(15) - 2.1, 3.6 + 1.8, Z(20), 3.0, None, 'z')

def main():
    city = layout()
    png, R, im = K1.build_atlas(S.SIGNS)
    K1.bind(city, THEME, R); K.use(city)
    import shopfront; m.SHOP_KINDS = shopfront.KINDS['sai_gon']
    n = K.connectivity(); print('reachable cells', n)
    K.ground(THEME); K.buildings(THEME); K.building_collision(); props(); themed()
    o = lambda r, c: (r + RO, c)
    callouts = {'Goc dai lo': o(1, 9), 'Dai lo': o(6, 6), 'Khuc gay': o(11, 8), 'Doc len A': o(14, 9),
                'Ben cang': o(20, 5), 'Song': o(26, 7), 'Cau tau': o(25, 8),
                'Quang truong giua': o(7, 20), 'Pho giua': o(11, 19), 'Nga tu kenh': o(15, 21), 'Cau thang bo ke': o(14, 13),
                'Bo ke': o(18, 13), 'Kenh': o(18, 17), 'Cau kenh': o(19, 22), 'Ban cong': o(20, 18),
                'Ben kenh': o(24, 18), 'Kho hang': o(25, 12), 'Hem C': o(25, 15), 'San sau': o(28, 17),
                'Cua doi': o(1, 30), 'Ham tren': o(5, 30), 'Ham duoi': o(10, 27), 'Loi B-C': o(18, 26), 'Hem len B': o(14, 28),
                'Hem ca': o(5, 35), 'Cho': o(21, 33), 'Thap dong ho': o(25, 39), 'Ngo thu B': o(25, 27), 'Cua sau B': o(28, 36)}
    return K.save('map_sai_gon_bien_ben_cang', 'Sai Gon', png, callouts,
                  {'A': 'Khu A - Ben cang Song', 'B': 'Khu B - Cho + thap dong ho', 'C': 'Khu C - Ben kenh'}, OUT,
                  # vung dat bom thu nho (nguoi dung 2026-12-12: khu bom to qua), son do quanh vung o trong game
                  plant={'A': (-72.0, 12.0, -56.0, 28.0), 'B': (40.0, 14.0, 56.0, 30.0), 'C': (-12.0, 23.0, 4.0, 37.0)})

if __name__ == '__main__':
    main()

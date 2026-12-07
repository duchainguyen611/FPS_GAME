"""Pho Co Ha Noi v3 - tight old quarter, many corners, close fights (north = -Z = row 0).
  * Defender spawn on a raised street (1.2 m) at the top; three ways down into the market (site A):
    stairs, a sloping street, and stairs up to a 3 m balcony overlooking the market
  * Site A: market in the middle of the old quarter
  * West: winding alley from the attacker spawn, through-house (covered) into the market,
    low dark storehouse cellar into the narrow alley that ends in the market
  * Mid: banyan square, street east to site B, zig-zag alley down to the attacker spawn
  * Site B: lakeside with a raised terrace (1.2 m) reached from the defender side, red bridge to the island tower
  * South: railway street with a parked train, turning north into site B"""
import math, os
import numpy as np
from glb import *
import citykit as K1
import citykit2 as K
import map_v2 as m
import map_hanoi as H
import vn_props2 as P

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'map')

def layout():
    c = K.City(32, 63)
    # ---------------- defender side (raised 1.2 m)
    c.carve(2, 4, 15, 21, 'D', 1.2)                              # defender spawn
    c.carve(3, 4, 10, 14, '.', 1.2)                              # upper street west
    c.carve(3, 4, 22, 28, '.', 1.2)                              # upper street east
    c.carve(5, 9, 27, 28, '.', 1.2)                              # street down the east side to the terrace
    c.ramp_(5, 8, 10, 11, 'r', 1.2, 0.0, 'stairs')               # stairs down into the market
    c.ramp_(5, 8, 15, 16, 'r', 1.2, 0.0)                         # sloping street into the market
    c.carve(5, 5, 18, 19, '.', 1.2)
    c.ramp_(6, 8, 18, 19, 'r', 1.2, 3.0, 'stairs')               # stairs up to the balcony
    c.carve(9, 11, 18, 19, '.', 3.0)                             # balcony (3 m) overlooking the market
    # ---------------- site A
    c.carve(9, 15, 10, 17, 'A', 0.0)
    # ---------------- west: winding alley, through-house, cellar, narrow alley
    c.carve(12, 13, 2, 7, 'h', 0.0)
    c.carve(14, 24, 2, 3, 'h', 0.0)                              # winding alley (ngo quanh co)
    c.cover(12, 13, 8, 9, 'i', 0.0, 3.2)                         # through-house into the market
    c.cover(20, 21, 4, 9, 'c', 0.0, 2.6)                         # low dark storehouse cellar
    c.carve(16, 21, 10, 11, 'h', 0.0)                            # narrow alley up into the market
    # ---------------- mid
    c.carve(16, 16, 14, 15, '.', 0.0)                            # market -> square
    c.carve(17, 20, 13, 18, 'p', 0.0)                            # banyan square
    c.carve(18, 19, 19, 21, '.', 0.0)                            # square -> site B
    c.carve(21, 21, 16, 17, '.', 0.0)
    c.carve(22, 23, 12, 17, '.', 0.0)                            # zig-zag alley
    c.carve(24, 25, 12, 13, '.', 0.0)
    c.carve(26, 27, 8, 12, '.', 0.0)
    # ---------------- attacker spawn
    c.carve(25, 29, 2, 7, 'T', 0.0)
    # ---------------- site B: lake, island, bridge, terrace
    c.carve(13, 21, 22, 29, 'B', 0.0)
    c.carve(15, 19, 24, 28, 'w')
    c.carve(16, 18, 26, 27, 'B', 0.0)                            # island
    c.carve(17, 17, 24, 25, 'b', 0.0)                            # red bridge
    c.carve(10, 11, 22, 29, 'B', 1.2)                            # terrace (part of the site)
    c.ramp_(12, 12, 22, 23, 'r', 1.2, 0.0, 'stairs')
    c.ramp_(12, 12, 28, 29, 'r', 1.2, 0.0, 'stairs')
    # ---------------- railway street
    c.carve(28, 29, 8, 27, 'k', 0.0)
    # dãy nhà mép đông khu B hạ thấp: nhìn ra Hồ Gươm, Tháp Rùa ngoài bản đồ
    c.low = {(r, cc) for r in range(9, 23) for cc in (30, 31)}
    c.carve(22, 27, 26, 27, 'k', 0.0)
    return c

THEME = dict(H.THEME)
THEME.update(retain=hexc('#8f8676'), floor=dict(H.THEME['floor'], R=hexc('#8f877a'), c=hexc('#6f6a60')),
             ceiling=hexc('#a89f8c'))
# Hồ Gươm: lội được (đáy −0,65 m, gờ đá thấp quanh bờ); lan can cầu Thê Húc thấp hơn (nhảy qua xuống hồ được)
THEME.update(wade=True, bridge_rail_h=0.8)

def floors(r, c, rng):
    if 5 <= r <= 16 and 8 <= c <= 20: return 4                   # tall houses around the market
    if 12 <= r <= 21 and 20 <= c <= 30: return 4                  # around the lake
    return rng.choice([2, 3, 3, 3])
THEME['floors'] = floors

def turned(yaw, pivot, fn, *a, **k):
    """run a prop function built along z and turn it (multiples of 90 deg) about pivot (x, z)"""
    main = m.vis; n0 = len(m.cols)
    tmp = Builder(); m.vis = tmp
    try: fn(*a, **k)
    finally: m.vis = main
    px, pz = pivot
    M = mat4((px, 0, pz)) @ m.ry(yaw) @ mat4((-px, 0, -pz))
    main.merge(tmp, M=M)
    swap = round(yaw / 90) % 2 == 1
    for i in range(n0, len(m.cols)):
        c, s, nm, ex = m.cols[i]
        c2 = (M @ np.array([c[0], c[1], c[2], 1.0]))[:3]
        s2 = np.array([s[2], s[1], s[0]]) if swap else s
        m.cols[i] = (c2, s2, nm, ex)

def props():
    vis = m.vis; R = m.R; rng = m.rng; cx, cz = K.cx, K.cz; at = K.at
    # ---------------- site A market (stalls leave lanes to every entrance)
    for i, sx in enumerate((cx(11), cx(13) + 0.5, cx(15) + 1.0)):
        for k, sz in enumerate((cz(10) + 0.5, cz(12) + 0.5, cz(14) + 0.5)):
            if (i, k) in ((1, 1), (0, 0)): continue
            m.stall(sx, sz, 0 if (i + k) % 2 else 90, rng)
    m.letter('A', cx(13) + 2, cz(12) + 0.5, 3.6, hexc('#9a3a2c'))
    m.bao_gao(cx(17) + 0.6, cz(11)); m.non_la(cx(17) + 0.6, 0.85, cz(11))
    m.crates(cx(17) + 0.5, cz(15) + 0.5, 1.2, 1.2, 1.6, m.C['styro']); m.crates(cx(10) - 0.5, cz(14) + 0.6, 1.2, 2.4, 1.2, hexc('#7a5234'))
    lz = cz(9) - 1.6; wz = cz(8) + K.CELL/2 if hasattr(K, 'CELL') else cz(8) + 2.0     # facade face behind the lanterns
    vis.cyl((cx(11) - 0.3, 4.95, lz), (cx(11) + 3*3.2 + 0.3, 4.95, lz), 0.015, m.C['steel'], seg=5, mat='metal')   # rod along the facade
    for k in range(4):
        m.lantern(cx(11) + k*3.2, 4.2, lz)
        if k: vis.box((cx(11) + k*3.2, 4.95, (lz + wz)/2), (0.03, 0.03, abs(lz - wz) + 0.02), m.C['steel'], mat='metal')   # arm into the wall
    # balcony: planters on the back side, bench
    for k in range(3): at(3.0, m.crates, cx(19) + 1.2, cz(9) - 1.0 + k*3.0, 0.8, 0.8, 0.8, hexc('#6b5238'))
    at(3.0, m.bench, cx(19) + 1.3, cz(11) + 0.5, -90)
    # ---------------- through-house: one partition + shop clutter
    vis.box((cx(8) + 2.0, 1.6, cz(12) - 0.8), (0.25, 3.2, 2.4), hexc('#cdbd9a'), mat='env', skip=('-y',))
    m.col((cx(8) + 2.0, 1.6, cz(12) - 0.8), (0.25, 3.2, 2.4), 'wall')
    m.crates(cx(8) - 0.8, cz(13) + 1.0, 1.2, 1.2, 1.2, hexc('#7a5234')); m.motorbike(cx(9) + 0.6, cz(13) + 1.2, 90, m.C['blue'])
    # ---------------- cellar: barrels and sacks in the dark
    for (c_, dz) in ((5, -1.1), (6, 1.1), (7, -1.2), (8, 1.0)):
        x = cx(c_) + 0.5; z = cz(20) + 2 + dz
        vis.cyl((x, 0, z), (x, 0.9, z), 0.35, hexc('#6a4a30'), r1=0.32, seg=10, mat='env')
        m.col((x, 0.45, z), (0.7, 0.9, 0.7), 'barrel', {'penetrable': True})
    m.bao_gao(cx(4) - 0.6, cz(21) + 0.4, 2)
    # ---------------- winding alley / narrow alley
    for r in (15, 19, 22): m.laundry(cx(2) - 2.0, cz(r) - 0.6, cx(3) + 2.0, cz(r) + 0.6, 4.2)   # hooked into both walls
    for r in (17, 19): m.laundry(cx(10) - 2.0, cz(r) - 0.6, cx(11) + 2.0, cz(r) + 0.6, 4.2)
    m.motorbike(cx(3) + 1.0, cz(16), 0, rng.choice(m.SIGNS)); H.xe_hoa(cx(2) - 0.8, cz(22), 10)
    m.motorbike(cx(5), cz(12) - 1.2, 90, rng.choice(m.SIGNS))
    m.crates(cx(11) + 1.0, cz(17), 1.2, 1.2, 1.2, m.C['styro'])
    P.gate(cx(2) + 2.0, 0.0, cz(23) + 2.0, 0, hexc('#b89a68'), w=8.0, h=5.4, hole_w=6.0, spring=3.0)   # old city gate (o cua o)
    K.arch(cx(5), 0.0, cz(12) + 2.0, 90, hexc('#b89a68'), w=8.0, h=5.0, hole_w=6.0, spring=2.8)
    # ---------------- mid square
    mx, mz = (cx(15) + cx(16))/2, (cz(18) + cz(19))/2
    H.cay_da(mx, mz - 1.0)
    m.bench(cx(13) - 0.5, cz(18), 90); m.bench(cx(18) + 0.5, cz(17) + 0.5, -90)
    H.bia_hoi(cx(18), cz(20) + 0.6); m.quan_coc(cx(13) + 0.2, cz(20) + 0.8)
    H.xich_lo(cx(14), cz(17) - 0.6, 80)
    # door pair at the square -> B street
    K.door_pair(cx(20), 0.0, (cz(18) + cz(19))/2, 90, hexc('#3f5e4a'), w=8.0, h=3.6, open_a=65, open_b=-20)
    # zig-zag alley
    m.crates(cx(17) + 0.5, cz(23) + 0.8, 1.2, 1.2, 1.6, m.C['styro']); m.motorbike(cx(12) - 0.8, cz(25) + 1.0, 0, rng.choice(m.SIGNS))
    # ---------------- site B: terrace, promenade, bridge, island, willows
    H.pavilion((cx(26) + cx(27))/2, cz(17))
    for (r, c_) in ((13, 22), (13, 29), (21, 22), (21, 29), (20, 25)): H.willow(cx(c_) + rng.uniform(-0.6, 0.6), cz(r) + rng.uniform(-0.6, 0.6))
    for (x, z, yaw) in ((cx(23) - 0.6, cz(16), 90), (cx(29) + 0.6, cz(16), -90)): m.bench(x, z, yaw)
    m.letter('B', cx(23) + 2, cz(20), 3.0, hexc('#a0702c'))
    for (x, z) in ((cx(22) - 1.0, cz(14)), (cx(29) + 1.0, cz(20)), (cx(25), cz(21) + 1.0)): m.lamp(x, z)
    for k in range(3): at(1.2, m.crates, cx(24) + k*3.0, cz(11) + 1.0, 0.6, 0.6, 0.9, hexc('#6b5238'))   # terrace planters (low cover)
    at(1.2, m.crates, cx(25) + 2.0, cz(10), 1.2, 1.2, 1.2, hexc('#7a5234'))
    at(1.2, H.xe_hoa, cx(28), cz(7), 0)
    # ---------------- railway street: parked train along x, poles and wires
    turned(90, (cx(17), cz(28)), H.train, cx(17), cz(28) - 4.9, 2)
    m.quan_coc(cx(25), cz(29) + 0.6); m.quan_coc(cx(10), cz(29) + 0.6)
    for (x, z) in ((cx(10), cz(29) + 1.7), (cx(16), cz(29) + 1.7), (cx(22), cz(29) + 1.7), (cx(27) + 1.7, cz(29) + 1.7),
                   (cx(27) + 1.7, cz(25)), (cx(27) + 1.7, cz(22))): m.pole(x, z)
    for (a, b) in zip(m.POLES[:-1], m.POLES[1:]): m.wire((a[0], a[1] - 0.6, a[2]), (b[0], b[1] - 0.6, b[2]), sag=0.7)
    # ---------------- T spawn / D spawn
    for x in (cx(3), cx(6)): m.motorbike(x, cz(29) + 1.0, 0, rng.choice(m.SIGNS))
    for x in (cx(15) - 1.0, cx(21) + 1.0): at(1.2, m.motorbike, x, cz(2) - 1.0, 180, rng.choice(m.SIGNS))
    m.banh_mi_cart(cx(6), cz(25) - 0.8, 15, R['shop'][24])
    # ---------------- signs / banners / plates / decals
    bx, bz = cx(14), (cz(22) + cz(23))/2                          # banner across the zig-zag alley
    vis.tplane((0, 4.6), 7.8, 0.95, R['banner'][0], 'sign', M=m.ry(90, (bx, 0, bz)), z=0.0)   # tied to both poles
    for z in (bz - 3.9, bz + 3.9): vis.cyl((bx, 0, z), (bx, 5.2, z), 0.06, m.C['steel'], seg=6, mat='metal')
    rx_ = (cx(26) + cx(27))/2                                     # banner over the railway into B
    vis.tplane((0, 4.6), 7.8, 0.95, R['banner'][1], 'sign', M=m.ry(0, (rx_, 0, cz(22) - 2.0)), z=0.0)
    for x in (rx_ - 3.9, rx_ + 3.9): vis.cyl((x, 0, cz(22) - 2.0), (x, 5.2, cz(22) - 2.0), 0.06, m.C['steel'], seg=6, mat='metal')
    for (y, x, z, yaw, k) in ((1.2, cx(12) + 1.0, cz(3) - 1.4, 0, 0), (1.2, cx(26), cz(3) - 1.4, 0, 1), (0.0, cx(2) - 1.4, cz(14), 90, 3),
                              (0.0, cx(10) - 1.4, cz(19), 90, 2), (0.0, cx(19), cz(18) - 1.4, 0, 7), (0.0, cx(12) - 1.4, cz(24), 90, 5),
                              (0.0, cx(27) + 1.4, cz(24), 90, 6), (0.0, cx(9), cz(26) - 1.4, 0, 4)):
        at(y, m.street_plate, x, z, yaw, R['street'][k])
    vis.tplane((0, 2.6), 5.0, 0.625, R['decal'][6], 'decal', M=m.ry(90, (cx(2) - 2.0, 0, cz(18))), z=0.02)
    vis.tplane((0, 4.0), 5.0, 0.625, R['decal'][7], 'decal', M=m.ry(-90, (cx(27) + 2.0, 0, cz(26))), z=0.02)
    vis.tplane((0, 2.4), 3.6, 0.45, R['decal'][2], 'decal', M=m.ry(180, (cx(20), 0, cz(29) + 2.0)), z=0.02)
    for (x, h, z) in m.POLES: m.loa_phuong(x, h - 1.0, z)

def themed():
    """Ha Noi details - kept sparse so sight lines stay readable"""
    cx, cz = K.cx, K.cz; at = K.at
    mx, mz = (cx(15) + cx(16))/2, (cz(18) + cz(19))/2
    P.mieu(mx, mz + 2.6, 0)                                       # shrine under the banyan
    P.cay_bang(cx(13) - 0.6, cz(17) - 0.6); P.cay_bang(cx(17) + 0.6, cz(23) + 1.0)
    # Hang Ma star lanterns strung across the street to B
    for k, c_ in enumerate((19, 20, 21)):
        m.wire((cx(c_), 4.6, cz(18) - 2.0), (cx(c_), 4.6, cz(19) + 2.0), sag=0.4)
        P.star_lantern(cx(c_), 3.7, (cz(18) + cz(19))/2 + (-1.2 if k % 2 else 1.2), P.RED if k % 2 else P.YEL)
    # flags on the houses
    P.flag(cx(15) - 2.0, 4.4, cz(6), 90); P.flag(cx(16) + 2.0, 4.4, cz(7), -90)
    P.flag(cx(26) - 2.0, 4.4, cz(24), 90); at(1.2, P.flag, cx(27) - 2.0, 3.6, cz(6), 90)
    # bougainvillea over the balcony railing, tea corner and cart on the attacker side
    at(3.0, P.bougainvillea, cx(18) - 2.15, 1.0, cz(10), 7.0, None, 'z')
    P.plastic_chairs_cafe(cx(9), cz(27) + 1.0, 3, 0)
    P.ba_gac(cx(3) + 0.8, cz(13) + 0.4, 90, [hexc('#c9b99a'), hexc('#9a6a42')])

def main():
    city = layout()
    png, R, im = K1.build_atlas(H.SIGNS)
    K1.bind(city, THEME, R); K.use(city)
    import shopfront; m.SHOP_KINDS = shopfront.KINDS['ha_noi']   # cửa hàng bày đúng thứ ghi trên biển
    n = K.connectivity(); print('reachable cells', n)
    K.ground(THEME); K.buildings(THEME); K.building_collision(); props(); themed()
    callouts = {'Cho Pho Co': (13, 13), 'Cau thang cho': (6, 10), 'Doc pho': (6, 15), 'Cau thang ban cong': (6, 18), 'Ban cong': (10, 18),
                'Ngo tren': (3, 12), 'Ngo san thuong': (6, 27), 'Nha xuyen': (12, 8), 'Ngo quanh co': (18, 2), 'Ham kho': (20, 6),
                'Ngo hep': (18, 10), 'Cay da': (18, 15), 'Cua B': (18, 20), 'Ngo zic zac': (24, 12),
                'San thuong ho': (10, 25), 'Bo ho': (14, 23), 'Cau do': (17, 24), 'Dao giua ho': (17, 26),
                'Pho duong tau': (28, 17), 'Ngo tau': (24, 26)}
    return K.save('map_ha_noi', 'Pho Co Ha Noi', png, callouts, {'A': 'Khu A - Cho Pho Co', 'B': 'Khu B - Bo Ho (co san thuong)'}, OUT)

if __name__ == '__main__':
    main()

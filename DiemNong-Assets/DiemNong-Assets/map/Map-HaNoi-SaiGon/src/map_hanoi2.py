"""Pho Co Ha Noi v2 - original layout with an indoor, vertical old-quarter feel:
  * Defender spawn on top of a sloping street; the street runs down to a banyan-tree square in the middle
  * Site A: old-quarter market, overlooked by a second-floor balcony reached by stairs from a light-well courtyard
  * Through-house: a covered ground-floor passage (nha ong xuyen) from mid into the market
  * Cellar route: from the attacker side a street climbs, then stairs drop into a low dark storehouse cellar (ham kho)
    that opens into the market
  * Upper rooms: a covered first-floor corridor from the raised west street to the square, ending in stairs down
  * Site B: lakeside with a raised terrace, stairs down to the promenade, red bridge to the island pavilion
  * East: railway street with a parked train; arches over the alleys."""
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
    c = K.City(32, 61)
    c.carve(2, 3, 12, 19, 'D', 1.2)
    c.ramp_(4, 7, 15, 16, 'r', 1.2, 0.0)                         # sloping street D -> mid
    c.carve(8, 14, 15, 16, '.', 0.0)
    c.carve(15, 21, 12, 19, 'p', 0.0)                            # banyan square
    c.carve(4, 4, 5, 12, '.', 1.2)                               # D -> A upper street
    c.ramp_(5, 5, 5, 6, 'r', 1.2, 0.0, 'stairs')                 # stairs down into the market
    c.carve(6, 12, 2, 9, 'A', 0.0)                               # site A market
    c.carve(6, 8, 10, 11, '.', 3.0)                              # balcony (overlooks the market)
    c.ramp_(9, 11, 10, 11, 'r', 3.0, 0.0, 'stairs')              # balcony stairs
    c.carve(12, 12, 10, 11, '.', 0.0)                            # light-well courtyard (gieng troi)
    c.cover(13, 14, 8, 14, 'i', 0.0, 3.2)                        # through-house passage mid -> market
    c.carve(26, 27, 2, 11, '.', 0.0)                             # attacker west street
    c.ramp_(23, 25, 2, 3, 'r', 1.2, 0.0)                         # climbing street
    c.carve(19, 22, 2, 3, 'h', 1.2)                              # raised alley
    c.ramp_(17, 18, 2, 3, 'r', 0.0, 1.2, 'stairs')               # stairs down to the cellar
    c.cover(13, 16, 2, 3, 'c', 0.0, 2.6)                         # low storehouse cellar -> market
    c.cover(20, 21, 4, 9, 'i', 1.2, 3.0)                         # upper rooms corridor
    c.ramp_(20, 21, 10, 11, 'c', 1.2, 0.0, 'stairs')             # stairs down to the square
    c.carve(28, 29, 12, 19, 'T', 0.0)
    c.carve(22, 27, 15, 16, '.', 0.0)                            # T -> square
    c.carve(4, 5, 19, 29, '.', 1.2); c.carve(5, 5, 21, 29, 'B', 1.2)   # B terrace (part of the site)
    c.carve(6, 12, 21, 29, 'B', 0.0)                             # lake promenade
    c.ramp_(6, 6, 21, 22, 'r', 1.2, 0.0, 'stairs'); c.ramp_(6, 6, 28, 29, 'r', 1.2, 0.0, 'stairs')
    c.carve(8, 11, 23, 28, 'w'); c.carve(9, 10, 26, 27, 'B', 0.0); c.carve(9, 10, 23, 25, 'b', 0.0)
    c.carve(13, 14, 19, 22, '.', 0.0)                            # mid -> B
    c.carve(26, 27, 19, 29, '.', 0.0)                            # T -> railway
    c.carve(13, 25, 28, 29, 'k', 0.0)                            # railway street
    c.carve(23, 23, 17, 27, 'h', 0.0)                            # side alley railway <-> T route
    return c

THEME = dict(H.THEME)
THEME.update(retain=hexc('#8f8676'), floor=dict(H.THEME['floor'], R=hexc('#8f877a'), c=hexc('#6f6a60')),
             ceiling=hexc('#a89f8c'))

def floors(r, c, rng):
    if 11 <= r <= 16 and 7 <= c <= 14: return 4
    if 17 <= r <= 22 and 3 <= c <= 10: return 4
    return rng.choice([2, 3, 3, 3])
THEME['floors'] = floors

def props():
    vis = m.vis; R = m.R; rng = m.rng; cx, cz = K.cx, K.cz; at = K.at
    # ---------------- site A market (stalls leave lanes), balcony furniture
    for i, sx in enumerate((cx(3), cx(5) + 0.5, cx(7) + 1.0)):
        for k, sz in enumerate((cz(7) + 0.5, cz(9) + 0.5, cz(11) + 0.5)):
            if (i, k) == (1, 1): continue
            m.stall(sx, sz, 0 if (i + k) % 2 else 90, rng)
    m.letter('A', cx(5) + 2, cz(9) + 0.5, 3.6, hexc('#9a3a2c'))
    m.bao_gao(cx(9), cz(6)); m.non_la(cx(2) - 0.5, 1.0, cz(6) - 0.5)
    m.crates(cx(9) + 0.5, cz(12) + 0.5, 1.2, 1.2, 1.6, m.C['styro']); m.crates(cx(2) - 0.5, cz(9), 1.2, 2.4, 1.2, hexc('#7a5234'))
    for k in range(3): at(3.0, m.crates, cx(11) + 1.2, cz(6) - 1.0 + k*2.2, 0.8, 0.8, 0.8, hexc('#6b5238'))   # flower pots on the balcony
    at(3.0, m.bench, cx(11) + 1.3, cz(8), -90)
    for k in range(4): m.lantern(cx(3) + k*3.2, 4.2, cz(6) - 1.6)
    # ---------------- through-house passage: partitions forming rooms (cover) + shop shelves
    for c_ in (9, 11, 13):
        vis.box((cx(c_) + 2.0, 1.6, cz(13) - 1.2), (0.25, 3.2, 1.6), hexc('#cdbd9a'), mat='env', skip=('-y',))
        m.col((cx(c_) + 2.0, 1.6, cz(13) - 1.2), (0.25, 3.2, 1.6), 'wall')
        vis.box((cx(c_) + 2.0, 1.6, cz(14) + 1.2), (0.25, 3.2, 1.6), hexc('#cdbd9a'), mat='env', skip=('-y',))
        m.col((cx(c_) + 2.0, 1.6, cz(14) + 1.2), (0.25, 3.2, 1.6), 'wall')
    m.crates(cx(10), cz(14) + 0.8, 1.2, 1.2, 1.2, hexc('#7a5234')); m.motorbike(cx(12), cz(13) - 0.8, 90, m.C['blue'])
    # ---------------- cellar: barrels and sacks in the dark
    for (r, dx) in ((13, -1.1), (14, 1.1), (15, -1.2), (16, 1.0)):
        vis.cyl((cx(2) + 2 + dx, 0, cz(r)), (cx(2) + 2 + dx, 0.9, cz(r)), 0.35, hexc('#6a4a30'), r1=0.32, seg=10, mat='env')
        m.col((cx(2) + 2 + dx, 0.45, cz(r)), (0.7, 0.9, 0.7), 'barrel', {'penetrable': True})
    m.bao_gao(cx(2) + 0.3, cz(15) + 0.5, 2)
    # ---------------- upper rooms corridor
    for c_ in (5, 7):
        at(1.2, lambda x=cx(c_) + 2.0: (m.vis.box((x, 1.5, cz(20) - 1.3), (0.25, 3.0, 1.4), hexc('#cdbd9a'), mat='env', skip=('-y',)),
                                        m.col((x, 1.5, cz(20) - 1.3), (0.25, 3.0, 1.4), 'wall')))
    at(1.2, m.crates, cx(6), cz(21) + 0.8, 1.2, 1.2, 1.2, hexc('#7a5234'))
    # ---------------- climbing street / raised alley
    for r in (19, 21): at(1.2, m.laundry, cx(2) - 1.9, cz(r) - 0.6, cx(3) + 1.9, cz(r) + 0.6, 4.2)
    at(1.2, m.motorbike, cx(3) + 1.0, cz(20), 0, rng.choice(m.SIGNS)); at(1.2, H.xe_hoa, cx(2) - 0.8, cz(22), 10)
    P.gate(cx(2) + 2.0, 0.0, cz(25) + 2.0, 0, hexc('#b89a68'), w=8.0, h=5.4, hole_w=6.0, spring=3.0)   # old city gate (o cua o)
    K.arch(cx(2) + 2.0, 1.2, cz(19) - 2.0, 0, hexc('#b89a68'), w=8.0, h=5.0, hole_w=6.0, spring=2.8)
    # ---------------- mid square + sloping street
    H.cay_da((cx(15) + cx(16))/2, cz(18))
    for (x, z, yaw) in ((cx(12) - 0.5, cz(16), 90), (cx(19) + 0.5, cz(19), -90)): m.bench(x, z, yaw)
    H.bia_hoi(cx(17), cz(15) - 0.6); m.quan_coc(cx(13), cz(21) + 0.6)
    H.xich_lo(cx(18), cz(21), 30); H.xich_lo(cx(12) + 0.6, cz(19), -20)
    for r in (5, 6): at(0.0, m.motorbike, cx(16) + 1.3, cz(r) + 0.5, 0, rng.choice(m.SIGNS))
    K.door_pair((cx(15) + cx(16))/2, 0.0, cz(11) + 2.0, 0, hexc('#3f5e4a'), w=8.0, h=3.6, open_a=65, open_b=-20)
    # ---------------- site B: terrace, promenade, bridge, island, willows
    H.pavilion((cx(26) + cx(27))/2, (cz(9) + cz(10))/2)
    for (r, c_) in ((7, 22), (7, 29), (12, 22), (12, 26), (12, 29)): H.willow(cx(c_) + rng.uniform(-0.6, 0.6), cz(r) + rng.uniform(-0.6, 0.6))
    for (x, z, yaw) in ((cx(24), cz(7) - 0.6, 0), (cx(27), cz(12) + 0.8, 180)): m.bench(x, z, yaw)
    m.letter('B', cx(22), cz(10), 3.0, hexc('#a0702c'))
    for (x, z) in ((cx(21) - 1.0, cz(9)), (cx(29) + 1.0, cz(11)), (cx(25), cz(12) + 1.0)): m.lamp(x, z)
    for k in range(4): at(1.2, m.crates, cx(23) + k*2.0, cz(5) + 1.2, 0.6, 0.6, 0.9, hexc('#6b5238'))   # terrace planters (low cover)
    at(1.2, H.xe_hoa, cx(20), cz(4), 90)
    # ---------------- railway street
    H.train(cx(28), cz(15), cars=2)
    for r in (21, 24): m.quan_coc(cx(28) - 1.2, cz(r))
    for r in (14, 19, 24): m.pole(cx(29) + 1.7, cz(r))
    for (a, b) in zip(m.POLES[:-1], m.POLES[1:]): m.wire((a[0] - 0.6, a[1] - 0.6, a[2]), (b[0] - 0.6, b[1] - 0.6, b[2]), sag=0.7)
    # ---------------- T spawn / D spawn
    for x in (cx(13), cx(18)): m.motorbike(x, cz(29) + 1.0, 0, rng.choice(m.SIGNS))
    for x in (cx(13), cx(18)): at(1.2, m.motorbike, x, cz(2) - 1.0, 180, rng.choice(m.SIGNS))
    m.banh_mi_cart(cx(14), cz(28) - 0.5, 15, R['shop'][24])
    m.crates(cx(16) - 1.4, cz(24), 1.2, 1.2, 1.6, m.C['styro']); m.crates(cx(21), cz(13) + 0.6, 1.2, 1.2, 1.2, m.C['styro'])
    # ---------------- signs / banners / plates
    vis.tplane((0, 4.6), 7.6, 0.95, R['banner'][0], 'sign', M=m.ry(180, ((cx(15) + cx(16))/2, 0, cz(23))), z=0.0)
    for x in ((cx(15) + cx(16))/2 - 3.9, (cx(15) + cx(16))/2 + 3.9): vis.cyl((x, 0, cz(23)), (x, 5.2, cz(23)), 0.06, m.C['steel'], seg=6, mat='metal')
    vis.tplane((0, 4.6), 7.6, 0.95, R['banner'][1], 'sign', M=m.ry(0, ((cx(28) + cx(29))/2, 0, cz(13) - 2.0)), z=0.0)
    for (y, x, z, yaw, k) in ((1.2, cx(4) + 1.0, cz(4) - 1.4, 0, 0), (0.0, cx(28) - 1.4, cz(13) + 1.2, 0, 4), (0.0, cx(15) - 1.6, cz(9), 0, 1),
                              (1.2, cx(3) + 1.4, cz(22), 90, 3), (0.0, cx(22) - 1.4, cz(13) + 1.4, 90, 2), (0.0, cx(14) - 1.6, cz(14) + 1.4, 90, 7),
                              (0.0, cx(4) + 1.4, cz(26) - 1.4, 0, 5), (0.0, cx(20), cz(23) - 1.4, 90, 6)):
        at(y, m.street_plate, x, z, yaw, R['street'][k])
    vis.tplane((0, 2.6), 5.0, 0.625, R['decal'][6], 'decal', M=m.ry(90, (cx(2) - 2.0, 0, cz(10))), z=0.02)
    vis.tplane((0, 4.0), 5.0, 0.625, R['decal'][7], 'decal', M=m.ry(-90, (cx(29) + 2.0, 0, cz(9))), z=0.02)
    vis.tplane((0, 2.4), 3.6, 0.45, R['decal'][2], 'decal', M=m.ry(-90, (cx(28) - 2.0, 0, cz(19))), z=0.02)
    for (x, h, z) in m.POLES: m.loa_phuong(x, h - 1.0, z)

def themed():
    """Ha Noi details - kept sparse so sight lines stay readable"""
    cx, cz = K.cx, K.cz; at = K.at
    mx = (cx(15) + cx(16))/2
    P.mieu(mx, cz(18) + 3.4, 0)                                   # shrine under the banyan
    P.cay_bang(cx(19) + 0.8, cz(15) + 0.4); P.cay_bang(cx(12) + 0.6, cz(21) + 1.0)
    # Hang Ma star lanterns strung across the mid street
    for k, r in enumerate((9, 10, 11, 12)):
        P.m.wire((cx(15) - 2.0, 4.6, cz(r)), (cx(16) + 2.0, 4.6, cz(r)), sag=0.4)
        P.star_lantern(mx + (-1.2 if k % 2 else 1.2), 3.7, cz(r), P.RED if k % 2 else P.YEL)
    # flags on the houses
    P.flag(cx(15) - 2.0, 4.4, cz(9), 90); P.flag(cx(16) + 2.0, 4.4, cz(12), -90)
    P.flag(cx(28) - 2.0, 4.4, cz(17), 90); at(1.2, P.flag, cx(12) - 2.0, 3.6, cz(4), 90)
    # bougainvillea over the balcony edge, bird-cage tea corner on the attacker street
    at(3.0, P.bougainvillea, cx(10) - 2.15, 1.0, cz(7), 7.0, None, 'z')
    P.plastic_chairs_cafe(cx(6), cz(27) + 1.0, 3, 0)
    P.ba_gac(cx(9), cz(26) - 0.6, 90, [hexc('#c9b99a'), hexc('#9a6a42')])

def main():
    city = layout()
    png, R, im = K1.build_atlas(H.SIGNS)
    K1.bind(city, THEME, R); K.use(city)
    n = K.connectivity(); print('reachable cells', n)
    K.ground(THEME); K.buildings(THEME); K.building_collision(); props(); themed()
    callouts = {'Cho Pho Co': (9, 5), 'Cau thang cho': (5, 5), 'Ban cong': (7, 10), 'Gieng troi': (12, 10), 'Nha xuyen': (13, 11),
                'Ham kho': (14, 2), 'Doc pho': (24, 2), 'Ngo tren': (20, 2), 'Phong tren': (20, 6), 'Cay da': (18, 15),
                'Doc canh sat': (5, 15), 'San thuong ho': (5, 24), 'Bo ho': (7, 25), 'Cau do': (9, 24), 'Dao giua ho': (9, 26),
                'Pho duong tau': (19, 28), 'Ngo tau': (23, 22), 'Cua B': (13, 21)}
    return K.save('map_ha_noi', 'Pho Co Ha Noi', png, callouts, {'A': 'Khu A - Cho Pho Co', 'B': 'Khu B - Bo Ho (co san thuong)'}, OUT)

if __name__ == '__main__':
    main()

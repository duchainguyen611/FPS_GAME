"""Sai Gon v2 - original layout with a classic three-lane flow and real height changes:
  * Defender spawn on a raised plaza between the two sites
  * Long: T exit -> double doors -> long straight boulevard -> ramp UP onto the raised port (site A)
  * Short: from mid, stairs/ramp UP to an elevated embankment walkway (bo ke) that drops into site A
  * Mid: long street with double doors near the defender side, a canal bridge, side door to B
  * Tunnels: upper covered passage through an old apartment block -> stairs down -> site B (market + clock tower);
             a lower passage branching to mid
Sandy, sun-bleached palette (old Saigon ochre walls, stone, dust)."""
import math, os
import numpy as np
from glb import *
import citykit as K1
import citykit2 as K
import map_v2 as m
import map_saigon as S
import vn_props2 as P

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'map')

def layout():
    c = K.City(32, 51)
    c.carve(1, 2, 20, 30, 'w')                                  # river
    c.carve(3, 5, 12, 18, 'D', 1.2)                             # defender spawn (raised plaza)
    c.carve(3, 8, 21, 29, 'A', 1.8)                             # site A: raised river port
    c.ramp_(3, 4, 19, 20, 'c', 1.2, 1.8)                        # CT -> A
    c.carve(3, 9, 2, 9, 'B', 0.0)                               # site B: market
    c.ramp_(4, 5, 10, 11, 'c', 0.0, 1.2, 'stairs')              # CT -> B stairs
    c.carve(8, 26, 14, 15, '.', 0.0)                            # mid
    c.ramp_(6, 7, 14, 15, 'r', 1.2, 0.0)                        # CT -> mid ramp
    c.carve(9, 10, 10, 13, '.', 0.0)                            # B side door -> mid
    c.ramp_(12, 13, 16, 18, 'c', 0.0, 1.8, 'stairs')            # mid -> short (stairs up)
    c.carve(9, 13, 19, 20, '.', 1.8); c.carve(9, 9, 21, 21, '.', 1.8)   # elevated embankment walkway -> A
    c.carve(17, 18, 7, 13, 'w'); c.carve(17, 18, 16, 24, 'w'); c.carve(17, 18, 14, 15, 'b', 0.0)   # canal + bridge
    c.carve(27, 29, 11, 20, 'T', 0.6)
    c.ramp_(25, 26, 14, 15, 'r', 0.0, 0.6)                      # T -> mid
    c.carve(27, 28, 21, 25, '.', 0.6)                           # T -> long exit (double doors)
    c.carve(11, 28, 26, 28, 'r', 0.6)                           # long boulevard
    c.ramp_(9, 10, 26, 28, 'r', 1.8, 0.6)                       # long -> A ramp up
    c.carve(27, 28, 3, 10, '.', 0.6)                            # T -> tunnels
    c.cover(16, 26, 3, 4, 'i', 0.6, 3.2)                        # upper tunnel (apartment passage)
    c.ramp_(13, 15, 3, 4, 'r', 0.0, 0.6, 'stairs')              # tunnel stairs down toward B
    c.carve(10, 12, 3, 4, 'h', 0.0)                             # alley into B
    c.cover(21, 22, 5, 11, 'i', 0.6, 3.0)                       # lower tunnel
    c.ramp_(21, 22, 12, 13, 'c', 0.6, 0.0)                      # lower tunnel -> mid
    return c

SAND = dict(asphalt=hexc('#6d665a'), paving=hexc('#b9a888'), paving2=hexc('#aa9878'), concrete=hexc('#bfae8c'),
            curb=hexc('#c9b994'), roof=hexc('#a8987a'), white=hexc('#e6dcc6'), red=hexc('#8e3b2a'), blue=hexc('#3a5a78'),
            green=hexc('#4a6248'), dark=hexc('#2f2b26'), glass=hexc('#3a4a4c'))
THEME = dict(S.THEME)
THEME.update(
    C=SAND,
    walls=[hexc(h) for h in ('#d9c08a', '#e0cfa2', '#cfb57e', '#d6c7a6', '#c9b28a', '#e2d6b8', '#c4a873', '#d8c49a', '#bfa880')],
    floor={'.': hexc('#7a7062'), 'r': hexc('#736a5d'), 'h': hexc('#a89676'), 'i': hexc('#9a8c74'), 'A': hexc('#a3967c'),
           'B': hexc('#b5a582'), 'p': hexc('#b9a888'), 'D': hexc('#b9a888'), 'T': hexc('#b9a888'), 'k': hexc('#8a7c66'),
           'R': hexc('#a69676'), 'c': hexc('#8a7c66')},
    retain=hexc('#b8a37c'), water=hexc('#5d6a58'), water_bed=hexc('#3a3a30'), embank=hexc('#9a8a6c'), rail=hexc('#3a3a36'),
    bridge=hexc('#9a8a6c'), bridge_rail=hexc('#4a5a48'), ceiling=hexc('#c2b28e'), passage_h=17.0,
    awn=[hexc('#8e3b2a'), hexc('#3a5a78'), hexc('#4a6248'), hexc('#8a6a3a')],
    signs=[hexc('#8e3b2a'), hexc('#3a5a78'), hexc('#4a6248'), hexc('#8a6a2c'), hexc('#2f5a5c')],
)

def floors(r, c, rng):
    if 15 <= r <= 27 and 1 <= c <= 6: return rng.choice([5, 5, 6])
    return rng.choice([2, 3, 3, 4, 4])
THEME['floors'] = floors

def props():
    vis = m.vis; R = m.R; rng = m.rng; cx, cz = K.cx, K.cz; at = K.at
    # ---------------- site A: raised port
    at(1.8, S.container, cx(23), cz(5), 0, hexc('#8a3a2c'), 2)
    at(1.8, S.container, cx(27) + 1.0, cz(7), 90, hexc('#3a5a78'), 1)
    at(1.8, S.container, cx(29), cz(4) + 0.5, 0, hexc('#4a6248'), 1)
    at(1.8, S.crane, cx(26), cz(4) - 0.6)
    for c in range(21, 30, 2): at(1.8, S.bollard, cx(c), cz(3) - 1.6)
    S.boat(cx(23), cz(1) + 2.0, 90, 9.0); S.boat(cx(28) + 1.0, cz(2) - 0.5, 90, 7.0, hexc('#6a3a2c'))
    at(1.8, m.crates, cx(25), cz(8) + 0.6, 2.4, 1.2, 1.2, hexc('#7a5234')); at(1.8, m.crates, cx(21) + 0.6, cz(6), 1.2, 1.2, 1.6, hexc('#7a5234'))
    at(1.8, m.crates, cx(29), cz(8), 1.2, 1.2, 1.2, hexc('#7a5234'))
    at(1.8, m.letter, 'A', cx(25), cz(6), 3.6, hexc('#9a3a2c'))
    # ---------------- defender plaza
    for x in (cx(13), cx(17)): at(1.2, m.motorbike, x, cz(3) - 0.8, 180, rng.choice(m.SIGNS))
    at(1.2, m.banh_mi_cart, cx(16), cz(4), 90, R['shop'][2])
    at(1.2, m.crates, cx(12) + 0.6, cz(5) + 0.6, 1.2, 1.2, 1.2, m.C['styro'])
    # ---------------- site B: market hall + clock tower
    S.market_hall(4, 7, 3, 8)
    for i, sx in enumerate((cx(3), cx(5) + 1.0, cx(7) + 1.5)):
        for k, sz in enumerate((cz(4) + 1.0, cz(6) + 1.5)): m.stall(sx, sz, 0 if (i + k) % 2 else 90, rng)
    S.clock_tower(10, 6)
    m.letter('B', cx(4), cz(8) + 1.0, 3.2, hexc('#a0702c'))
    m.bao_gao(cx(2) - 0.5, cz(9)); m.bao_gao(cx(9), cz(3)); m.crates(cx(9) + 0.6, cz(8), 1.2, 1.2, 1.6, m.C['styro'])
    m.ganh_hang(cx(8), cz(9), 0); m.non_la(cx(2), 1.0, cz(3))
    # ---------------- mid: double doors near the defender side, canal bridge, coffee stools, side door to B
    K.door_pair((cx(14) + cx(15))/2, 0.0, cz(10) + 2.0, 0, hexc('#3a5a78'), w=8.0, h=3.6, open_a=62, open_b=-18)
    K.door_pair(cx(10) - 2.0, 0.0, (cz(9) + cz(10))/2, 90, hexc('#4a6248'), w=8.0, h=3.4, open_a=75, open_b=-5)
    for c_ in (9, 20): S.boat(cx(c_), (cz(17) + cz(18))/2, 90, 6.5, hexc('#4a6a5a'))
    S.ca_phe_bet(cx(14) - 1.6, cz(20), 6, step=(0, 0.9)); S.ca_phe_bet(cx(15) + 1.6, cz(13), 5, step=(0, 0.9))
    m.crates(cx(15) + 1.0, cz(22), 1.2, 1.2, 1.2, m.C['styro']); m.crates(cx(14) - 1.0, cz(15), 1.2, 1.2, 1.6, hexc('#7a5234'))
    for (x, z) in ((cx(14) - 1.6, cz(16)), (cx(15) + 1.6, cz(19) + 1.0)): m.lamp(x, z)
    # ---------------- short: elevated walkway (bo ke) with planters
    for r in (10, 12): at(1.8, m.crates, cx(20) + 1.2, cz(r), 1.0, 1.0, 1.0, hexc('#8a7a5a'))
    at(1.8, m.lamp, cx(19) - 1.6, cz(11))
    # ---------------- long: T exit double doors, trees, cars, bus stop
    K.door_pair(cx(24) - 2.0, 0.6, (cz(27) + cz(28))/2, 90, hexc('#3a5a78'), w=8.0, h=3.6, open_a=70, open_b=-14)
    for r in range(12, 26, 3): at(0.6, S.tall_tree, cx(26) - 1.3, cz(r), rng); at(0.6, S.tall_tree, cx(28) + 1.3, cz(r) + 1.5, rng)
    at(0.6, P.ba_gac, cx(26) - 0.2, cz(15), 4); at(0.6, m.car, cx(26) + 0.4, cz(23), 10, hexc('#3c6a5a'))
    at(0.6, S.bus_stop, cx(28) + 0.6, cz(19), -90)
    for r in (13, 21): at(0.6, m.motorbike, cx(28) + 1.0, cz(r), 90, rng.choice(m.SIGNS))
    at(0.6, m.barrier, cx(27), cz(12), 0); at(0.6, m.crates, cx(26) - 0.6, cz(11) + 1.0, 1.2, 1.2, 1.2, hexc('#7a5234'))
    # ---------------- tunnels + alley
    for r in (17, 20, 24): at(0.6, m.motorbike, cx(3) - 1.0, cz(r), rng.uniform(-8, 8), rng.choice(m.SIGNS))
    for c_ in (7, 10): at(0.6, m.motorbike, cx(c_), cz(21) - 0.9, 90, rng.choice(m.SIGNS))
    for r in (10, 12): m.laundry(cx(3) - 1.9, cz(r) - 0.6, cx(4) + 1.9, cz(r) + 0.6, 4.4)
    m.quan_coc(cx(4) + 0.6, cz(11))
    # ---------------- T spawn
    for x in (cx(11), cx(20)): at(0.6, m.motorbike, x, cz(29) + 1.0, 0, rng.choice(m.SIGNS))
    at(0.6, m.banh_mi_cart, cx(15), cz(28) - 0.5, 10, R['shop'][8]); at(0.6, m.ve_so_cart, cx(19), cz(28), 200)
    # ---------------- signage
    vis.tplane((0, 5.2), 7.6, 0.95, R['banner'][0], 'sign', M=m.ry(180, ((cx(14) + cx(15))/2, 0, cz(24))), z=0.0)
    for x in ((cx(14) + cx(15))/2 - 3.9, (cx(14) + cx(15))/2 + 3.9): vis.cyl((x, 0, cz(24)), (x, 5.8, cz(24)), 0.06, m.C['steel'], seg=6, mat='metal')
    vis.tplane((0, 6.4), 7.6, 0.95, R['banner'][1], 'sign', M=m.ry(180, ((cx(26) + cx(28))/2, 0, cz(11))), z=0.0)
    for x in ((cx(26) + cx(28))/2 - 3.9, (cx(26) + cx(28))/2 + 3.9): vis.cyl((x, 0.6, cz(11)), (x, 7.0, cz(11)), 0.06, m.C['steel'], seg=6, mat='metal')
    for (y, x, z, yaw, k) in ((0.6, cx(26) - 1.4, cz(26), 0, 0), (1.8, cx(21) + 1.4, cz(3) + 1.4, 0, 5), (0.0, cx(14) - 1.6, cz(12), 0, 1),
                              (0.6, cx(4) + 1.4, cz(27) - 1.4, 0, 4), (0.0, cx(4) + 1.4, cz(11), 90, 2), (0.0, cx(14) - 1.6, cz(19) + 1.4, 90, 6),
                              (0.0, cx(10), cz(9) - 1.4, 90, 7), (1.8, cx(19) - 1.4, cz(9) - 1.2, 90, 3)):
        at(y, m.street_plate, x, z, yaw, R['street'][k])
    vis.tplane((0, 4.4), 5.0, 0.625, R['decal'][6], 'decal', M=m.ry(-90, (cx(30) - 2.0, 0, cz(6))), z=0.02)
    vis.tplane((0, 2.8), 5.0, 0.625, R['decal'][7], 'decal', M=m.ry(90, (cx(2) - 2.0, 0, cz(6))), z=0.02)
    for r in (13, 18, 23): at(0.6, m.pole, cx(28) + 1.7, cz(r))
    for (a, b) in zip(m.POLES[:2], m.POLES[1:3]): m.wire((a[0] - 0.6, a[1] + 0.6 - 0.6, a[2]), (b[0] - 0.6, b[1], b[2]), sag=0.8)

def themed():
    """Sai Gon street life - kept sparse so sight lines stay readable"""
    cx, cz = K.cx, K.cz; at = K.at; R = m.R
    # flags on the boulevard facades
    for z in (cz(14), cz(22)): P.flag(cx(28) + 2.0, 4.8, z, -90)
    P.flag(cx(26) - 2.0, 4.8, cz(18), 90)
    # chuong cop balconies on the apartment walls (T -> tunnels street, boulevard west side)
    for x in (cx(6), cx(9) + 1.0):
        for y in (3.9, 7.3): P.cage_balcony(x, y, cz(27) - 2.0, 0, 3.0)
    for z in (cz(20), cz(25)): P.cage_balcony(cx(26) - 2.0, 4.2, z, 90, 3.0)
    # food carts
    P.hu_tieu_go(cx(14) - 1.0, cz(23), 90, R['shop'][0])
    at(0.6, P.nuoc_mia, cx(12), cz(28) - 0.4, 0)
    at(0.6, P.plastic_chairs_cafe, cx(7), cz(28) + 0.9, 3, 0)
    # bougainvillea over the walkway wall and the B alley
    at(1.8, P.bougainvillea, cx(19) - 2.1, 3.6, cz(10), 3.2, None, 'z')
    P.bougainvillea(cx(3) - 2.1, 4.2, cz(11), 3.0, None, 'z')
    P.bird_cage(cx(15) + 1.2, 2.2, cz(13) - 0.6)

def main():
    city = layout()
    png, R, im = K1.build_atlas(S.SIGNS)
    K1.bind(city, THEME, R); K.use(city)
    n = K.connectivity(); print('reachable cells', n)
    K.ground(THEME); K.buildings(THEME); K.building_collision(); props(); themed()
    callouts = {'Ben cang': (5, 25), 'Cau cang': (3, 22), 'Doc cang': (9, 27), 'Dai lo': (18, 27), 'Cua dai lo': (27, 24),
                'Bo ke': (11, 19), 'Cau thang bo ke': (12, 17), 'Giua': (15, 14), 'Cua giua': (11, 14), 'Cau kenh': (17, 14),
                'Cho': (6, 5), 'Thap dong ho': (9, 6), 'Cua hong B': (9, 11), 'Ham tren': (21, 3), 'Ham duoi': (21, 8),
                'Cau thang ham': (14, 3), 'Hem chung cu': (11, 3), 'San canh sat': (4, 15)}
    return K.save('map_sai_gon', 'Sai Gon', png, callouts, {'A': 'Khu A - Ben Cang (tren cao)', 'B': 'Khu B - Cho'}, OUT)

if __name__ == '__main__':
    main()

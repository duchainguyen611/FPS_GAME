"""Sai Gon v3 - three bomb sites, all close to the defender spawn (north = -Z = row 0).
  * Defender spawn on a raised plaza (1.2 m) at the top
  * Site A: raised river port (1.8 m) north-east; stairs from the defender plaza, ramp up from the long boulevard,
    and the high embankment walkway (bo ke) from the middle square
  * Site B: market with the clock tower (1.2 m) north-west; raised street from the defender plaza,
    stairs up from the alley (hem len B), short ramp from site C (loi B-C)
  * Site C: canal wharf (ground level) just below the defender plaza; stairs down from the plaza, open to the mid street
  * Middle: big square; canal bridge east to the 56 m boulevard; side street west to the tunnels
  * Tunnels: upper covered passage (north-south) and lower covered passage (east-west) from the attacker side
  * Attacker spawn bottom; double-door street east to the boulevard corner"""
import math, os
import numpy as np
from glb import *
import citykit as K1
import citykit2 as K
import map_v2 as m
import map_saigon as S
import map_saigon2 as S2
import vn_props2 as P

# Ghi thẳng vào thư mục bản đồ của game (đặt MAP_OUT để ghi chỗ khác)
OUT = os.environ.get('MAP_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets', 'map')

def layout():
    c = K.City(32, 53)
    c.carve(2, 2, 22, 29, 'w')                                  # river
    # ---------------- defender side
    c.carve(3, 5, 13, 18, 'D', 1.2)                             # defender spawn (raised plaza)
    c.carve(4, 5, 9, 12, '.', 1.2)                              # plaza -> B
    c.carve(4, 5, 19, 20, '.', 1.2)                             # plaza -> A
    c.ramp_(4, 5, 21, 21, 'c', 1.2, 1.8, 'stairs')              # stairs up into A
    c.ramp_(6, 7, 13, 14, 'r', 1.2, 0.0, 'stairs')              # stairs down into C
    c.ramp_(6, 8, 16, 17, 'r', 1.2, 0.0)                        # mid ramp (doc giua)
    # ---------------- sites
    c.carve(3, 8, 22, 29, 'A', 1.8)                             # A: raised river port
    c.carve(3, 8, 2, 8, 'B', 1.2)                               # B: market + clock tower
    c.carve(8, 12, 10, 14, 'C', 0.0)                            # C: canal wharf
    c.carve(9, 10, 8, 8, '.', 1.2)                              # B <-> C (loi B-C)
    c.ramp_(9, 10, 9, 9, 'c', 1.2, 0.0, 'stairs')
    # ---------------- west: alley up to B, tunnels
    c.ramp_(9, 10, 4, 5, 'r', 1.2, 0.0, 'stairs')               # alley stairs up into B
    c.carve(11, 14, 4, 5, 'h', 0.0)                             # hem len B
    c.cover(15, 26, 4, 5, 'i', 0.0, 3.2)                        # upper tunnel
    c.cover(22, 23, 6, 12, 'i', 0.0, 3.0)                       # lower tunnel
    c.carve(27, 28, 4, 7, '.', 0.0)                             # T -> tunnels
    c.carve(16, 17, 6, 11, '.', 0.0)                            # side street tunnel -> square
    # ---------------- middle
    c.carve(9, 12, 15, 17, '.', 0.0)                            # mid street below the plaza
    c.carve(13, 13, 16, 17, '.', 0.0)
    c.carve(13, 13, 12, 13, '.', 0.0)                           # C -> square
    c.carve(14, 21, 12, 21, 'p', 0.0)                           # middle square
    c.carve(22, 25, 13, 14, '.', 0.0)                           # T -> square
    # ---------------- east: embankment walkway, canal, boulevard
    c.carve(9, 9, 20, 22, '.', 1.8); c.carve(10, 11, 20, 21, '.', 1.8)   # bo ke (high walkway into A)
    c.ramp_(12, 13, 20, 21, 'r', 1.8, 0.0, 'stairs')            # stairs up from the square
    c.carve(15, 16, 22, 25, 'w'); c.carve(19, 20, 22, 25, 'w')  # canal
    c.carve(17, 18, 22, 25, 'b', 0.0)                           # canal bridge
    c.carve(11, 24, 26, 28, 'r', 0.0)                           # long boulevard (56 m)
    c.carve(25, 28, 25, 28, 'r', 0.0)                           # boulevard corner
    c.ramp_(9, 10, 26, 28, 'r', 1.8, 0.0)                       # ramp up into A
    c.carve(27, 28, 16, 24, '.', 0.0)                           # double-door street
    # ---------------- attacker spawn
    c.carve(26, 29, 8, 15, 'T', 0.0)
    # dãy nhà bờ sông phía bắc bến cảng (khu A) hạ thấp: nhìn qua sông Sài Gòn thấy Landmark 81, cầu Ba Son
    c.low = {(r, cc) for r in range(0, 3) for cc in range(19, 32)}
    return c

THEME = dict(S2.THEME)
THEME['floor'] = dict(S2.THEME['floor'], C=hexc('#a89878'))

def floors(r, c, rng):
    if 14 <= r <= 27 and 0 <= c <= 3: return rng.choice([5, 5, 6])          # apartment block over the tunnels
    if 18 <= r <= 26 and 6 <= c <= 12: return rng.choice([4, 5])
    return rng.choice([2, 3, 3, 4, 4])
THEME['floors'] = floors

def props():
    vis = m.vis; R = m.R; rng = m.rng; cx, cz = K.cx, K.cz; at = K.at
    # ---------------- site A: raised port
    at(1.8, S.container, cx(24), cz(5) + 1.0, 0, hexc('#8a3a2c'), 2)
    at(1.8, S.container, cx(27) + 1.0, cz(7), 90, hexc('#3a5a78'), 1)
    at(1.8, S.container, cx(29), cz(4) + 0.5, 0, hexc('#4a6248'), 1)
    at(1.8, S.crane, cx(26), cz(4) - 0.6)
    for c_ in range(22, 30, 2): at(1.8, S.bollard, cx(c_), cz(3) - 1.6)
    S.boat(cx(25), cz(2), 90, 9.0); S.boat(cx(28) + 0.5, cz(2), 90, 6.0, hexc('#6a3a2c'))
    at(1.8, m.crates, cx(22) + 0.6, cz(7) + 0.6, 1.2, 1.2, 1.6, hexc('#7a5234'))
    at(1.8, m.crates, cx(29), cz(8), 1.2, 1.2, 1.2, hexc('#7a5234'))
    at(1.8, m.letter, 'A', cx(26), cz(5) + 1.0, 3.6, hexc('#9a3a2c'))
    # ---------------- defender plaza
    for x in (cx(13), cx(18)): at(1.2, m.motorbike, x, cz(3) - 0.8, 180, rng.choice(m.SIGNS))
    at(1.2, m.banh_mi_cart, cx(16), cz(3) - 0.6, 90, R['shop'][2])
    at(1.2, m.crates, cx(12) + 0.6, cz(4) - 1.0, 1.2, 1.2, 1.2, m.C['styro'])
    # ---------------- site B: market hall (raised) + clock tower
    at(1.2, S.market_hall, 4, 7, 3, 7)
    for (sx, sz, yaw) in ((cx(3), cz(4) + 1.0, 0), (cx(5) + 0.5, cz(4) + 1.0, 90), (cx(3), cz(6) + 1.5, 90), (cx(7), cz(7) - 0.5, 0)):
        at(1.2, m.stall, sx, sz, yaw, rng)
    S.clock_tower(9, 7)
    at(1.2, m.letter, 'B', cx(5) + 1.0, cz(6) + 0.5, 3.2, hexc('#a0702c'))
    at(1.2, m.bao_gao, cx(2) - 0.5, cz(8)); at(1.2, m.crates, cx(8) + 0.6, cz(3) - 0.6, 1.2, 1.2, 1.6, m.C['styro'])
    at(1.2, m.non_la, cx(2) - 0.5, 0.85, cz(8))
    # ---------------- site C: canal wharf (goods, crates, a small container)
    S.container(cx(12), cz(10), 90, hexc('#8a6a2c'), 1)
    m.crates(cx(10) + 0.4, cz(8) + 0.4, 1.2, 2.4, 1.6, hexc('#7a5234')); m.crates(cx(14) + 0.6, cz(12) + 0.6, 1.2, 1.2, 1.2, m.C['styro'])
    m.bao_gao(cx(10), cz(12)); m.ganh_hang(cx(13), cz(8) + 1.4, 0)
    m.letter('C', cx(11), cz(11) + 0.5, 3.0, hexc('#9a3a2c'))
    # chắn đường ngắm thẳng sân cảnh sát -> khu C -> quảng trường -> khu ăn trộm (cột 13): đống hàng trên bến
    m.crates(-11.2, -16.5, 2.4, 1.4, 2.4, hexc('#7a5234')); m.crates(-8.7, -16.5, 2.6, 1.4, 2.0, m.C['styro'])
    # ---------------- mid street + square (cover in the open square)
    S.ca_phe_bet(cx(15) - 1.4, cz(10), 5, step=(0, 0.9)); m.crates(cx(17) + 1.0, cz(11), 1.2, 1.2, 1.6, hexc('#7a5234'))
    S.container(cx(15), cz(16) + 1.0, 90, hexc('#3a5a78'), 1)
    S.container(cx(19) + 1.0, cz(19), 0, hexc('#8a3a2c'), 1)
    S.container(-9.0, cz(18), 90, hexc('#4a6a3a'), 1)            # nằm ngang giữa quảng trường: cắt đường ngắm 2 khu xuất phát
    m.crates(cx(13), cz(19) + 0.6, 2.4, 1.2, 1.2, hexc('#7a5234')); m.crates(cx(17), cz(20), 1.2, 1.2, 1.6, m.C['styro'])
    for (r, c_) in ((14, 12), (21, 21), (21, 12)): S.tall_tree(cx(c_) + 0.4, cz(r) + 0.4, rng)
    for (x, z) in ((cx(12) - 1.6, cz(16)), (cx(21) + 1.6, cz(15))): m.lamp(x, z)
    P.ba_gac(cx(18), cz(14) + 0.4, 90, [hexc('#c9b99a'), hexc('#9a6a42')])
    # canal boats, embankment planters
    S.boat(cx(23) + 2.0, cz(15) + 2.0, 90, 6.5, hexc('#4a6a5a')); S.boat(cx(23) + 2.0, cz(19) + 2.0, 90, 6.0)
    for r in (10, 11): at(1.8, m.crates, cx(21) + 1.2, cz(r), 1.0, 1.0, 1.0, hexc('#8a7a5a'))
    at(1.8, m.lamp, cx(20) - 1.6, cz(10))
    # ---------------- side street / tunnels / alley
    for c_ in (7, 10): m.laundry(cx(c_) - 0.6, cz(16) - 2.0, cx(c_) + 0.6, cz(17) + 2.0, 4.4)   # hooked into both walls
    m.motorbike(cx(8), cz(16) - 1.0, 90, rng.choice(m.SIGNS)); m.quan_coc(cx(10), cz(17) + 1.0)
    for r in (17, 20, 25): m.motorbike(cx(4) - 1.0, cz(r), rng.uniform(-8, 8), rng.choice(m.SIGNS))
    for c_ in (8, 11): m.motorbike(cx(c_), cz(22) - 0.9, 90, rng.choice(m.SIGNS))
    for r in (11, 13): m.laundry(cx(4) - 2.0, cz(r) - 0.6, cx(5) + 2.0, cz(r) + 0.6, 4.4)
    m.quan_coc(cx(5) + 0.6, cz(12))
    # ---------------- boulevard: trees, car, bus stop, cart
    for r in range(12, 25, 3): S.tall_tree(cx(26) - 1.3, cz(r), rng); S.tall_tree(cx(28) + 1.3, cz(r) + 1.5, rng)
    P.ba_gac(cx(26) - 0.2, cz(15), 4); m.car(cx(27) + 0.4, cz(22), 10, hexc('#3c6a5a'))
    S.bus_stop(cx(28) + 0.6, cz(19), -90)
    for r in (13, 21): m.motorbike(cx(28) + 1.0, cz(r), 90, rng.choice(m.SIGNS))
    m.barrier(cx(27), cz(12), 0); m.crates(cx(26) - 0.6, cz(11) + 1.0, 1.2, 1.2, 1.2, hexc('#7a5234'))
    m.crates(cx(25), cz(26), 1.2, 1.2, 1.6, m.C['styro'])
    # ---------------- double-door street, T spawn
    K.door_pair(cx(19), 0.0, (cz(27) + cz(28))/2, 90, hexc('#3a5a78'), w=8.0, h=3.6, open_a=70, open_b=-14)
    # thùng hàng chồng sát tường đông của phố T -> quảng trường (chừa lối 3,6 m phía tây), che tầm nhìn từ sân cảnh sát
    m.crates(-7.8, 37.0, 1.2, 1.2, 2.4, m.C['styro']); m.crates(-5.6, 37.0, 3.2, 1.2, 2.0, hexc('#7a5234'))
    for x in (cx(9), cx(14)): m.motorbike(x, cz(29) + 1.0, 0, rng.choice(m.SIGNS))
    m.banh_mi_cart(cx(15) + 1.0, cz(26) - 0.8, 10, R['shop'][8]); m.ve_so_cart(cx(8) - 0.5, cz(26) - 0.6, 200)
    # ---------------- signage
    bx = (cx(13) + cx(14))/2                                       # banner over T -> square street
    for yw in (180, 0): vis.tplane((0, 5.2), 7.8, 0.95, R['banner'][0], 'sign', M=m.ry(yw, (bx, 0, cz(24))), z=0.01)   # tied to both poles, two-sided
    for x in (bx - 3.9, bx + 3.9): vis.cyl((x, 0, cz(24)), (x, 5.8, cz(24)), 0.06, m.C['steel'], seg=6, mat='metal')
    for yw in (180, 0): vis.tplane((0, 6.4), 7.8, 0.95, R['banner'][1], 'sign', M=m.ry(yw, (cx(27), 0, cz(11))), z=0.01)
    for x in (cx(27) - 3.9, cx(27) + 3.9): vis.cyl((x, 0, cz(11)), (x, 7.0, cz(11)), 0.06, m.C['steel'], seg=6, mat='metal')
    for (y, x, z, yaw, k) in ((0.0, cx(26) - 1.4, cz(25), 0, 0), (1.8, cx(22) + 1.4, cz(3) - 1.0, 0, 5), (0.0, cx(15) - 1.6, cz(9), 0, 1),
                              (0.0, cx(4) - 1.4, cz(27) - 1.4, 0, 4), (0.0, cx(4) - 1.4, cz(12), 90, 2), (0.0, cx(12) - 1.6, cz(13), 90, 6),
                              (1.2, cx(9), cz(4) - 0.4, 90, 7), (1.8, cx(20) - 1.4, cz(9) - 1.2, 90, 3)):
        at(y, m.street_plate, x, z, yaw, R['street'][k])
    vis.tplane((0, 4.4), 5.0, 0.625, R['decal'][6], 'decal', M=m.ry(-90, (cx(28) + 2.0, 0, cz(17))), z=0.02)
    vis.tplane((0, 2.8), 5.0, 0.625, R['decal'][7], 'decal', M=m.ry(90, (cx(4) - 2.0, 0, cz(12))), z=0.02)
    for r in (13, 18, 23): m.pole(cx(28) + 1.7, cz(r))
    for (a, b) in zip(m.POLES[:-1], m.POLES[1:]): m.wire((a[0] - 0.6, a[1] - 0.6, a[2]), (b[0] - 0.6, b[1] - 0.6, b[2]), sag=0.8)

def themed():
    """Sai Gon street life - kept sparse so sight lines stay readable"""
    cx, cz = K.cx, K.cz; at = K.at; R = m.R
    for z in (cz(14), cz(22)): P.flag(cx(28) + 2.0, 4.8, z, -90)
    P.flag(cx(26) - 2.0, 4.8, cz(18), 90)
    # chuong cop balconies on the apartment walls
    for x in (cx(10), cx(12) + 1.0):
        for y in (3.9, 7.3): P.cage_balcony(x, y, cz(29) + 2.0, 180, 3.0)
    for z in (cz(21), cz(24)): P.cage_balcony(cx(26) - 2.0, 4.2, z, 90, 3.0)   # on house walls (row 20 is the canal)
    P.hu_tieu_go(cx(14) + 1.0, cz(23), 90, R['shop'][0])
    P.nuoc_mia(cx(21), cz(28) + 0.6, 0)
    P.plastic_chairs_cafe(cx(6), cz(28) + 0.9, 3, 0)
    at(1.8, P.bougainvillea, cx(20) - 2.1, 3.6, cz(10), 3.2, None, 'z')
    P.bougainvillea(cx(4) - 2.1, 4.2, cz(12), 3.0, None, 'z')
    P.bird_cage(cx(17) + 1.2, 2.2, cz(9) - 0.6)

def main():
    city = layout()
    png, R, im = K1.build_atlas(S.SIGNS)
    K1.bind(city, THEME, R); K.use(city)
    import shopfront; m.SHOP_KINDS = shopfront.KINDS['sai_gon']   # cửa hàng bày đúng thứ ghi trên biển
    n = K.connectivity(); print('reachable cells', n)
    K.ground(THEME); K.buildings(THEME); K.building_collision(); props(); themed()
    callouts = {'Ben cang': (5, 25), 'Song': (3, 25), 'Doc len A': (9, 27), 'Dai lo': (18, 27), 'Goc dai lo': (26, 26), 'Cua doi': (27, 19),
                'Bo ke': (10, 20), 'Cau thang bo ke': (13, 20), 'Cau kenh': (17, 23), 'Quang truong giua': (17, 16), 'Doc giua': (7, 16),
                'Pho giua': (11, 16), 'Ben kenh': (10, 12), 'Loi B-C': (9, 9), 'Cho': (5, 5), 'Thap dong ho': (8, 7),
                'Hem len B': (12, 4), 'Ham tren': (19, 4), 'Ham duoi': (22, 9), 'Pho hong': (16, 8), 'San canh sat': (4, 15)}
    return K.save('map_sai_gon', 'Sai Gon', png, callouts,
                  {'A': 'Khu A - Ben Cang (tren cao)', 'B': 'Khu B - Cho + thap dong ho', 'C': 'Khu C - Ben kenh'}, OUT)

if __name__ == '__main__':
    main()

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

# Ghi thẳng vào thư mục bản đồ của game (đặt MAP_OUT để ghi chỗ khác)
OUT = os.environ.get('MAP_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets', 'map')

def layout():
    """Bố cục "bản thi đấu thử" theo phác thảo người dùng 2026-12-09 (Bắc = −Z = hàng 0, 1 ô = 4 m)."""
    c = K.City(32, 63)
    # ---------------- phía Cảnh sát (nâng 1,2 m)
    c.carve(2, 4, 13, 19, 'D', 1.2)                              # xuất phát Cảnh sát
    c.carve(2, 3, 4, 12, '.', 1.2)                               # Dốc phố (phố trên, tây)
    c.carve(4, 4, 9, 12, '.', 1.2)
    c.carve(3, 4, 20, 28, '.', 1.2)                              # Ngõ sân thượng (đông)
    c.carve(5, 8, 27, 28, '.', 1.2)                              # xuống sân thượng hồ
    c.ramp_(4, 8, 4, 5, 'r', 1.2, 0.0)                           # dốc xuống chợ (tây)
    c.ramp_(5, 8, 9, 10, 'r', 1.2, 0.0, 'stairs')                # Cầu thang chợ
    c.ramp_(5, 8, 12, 13, 'r', 1.2, 3.0, 'stairs')               # cầu thang lên ban công
    c.carve(9, 12, 12, 13, '.', 3.0)                             # Ban công 3 m nhìn xuống chợ
    # Ngõ canh: từ chỗ Cảnh sát đi thẳng xuống, lên cầu thang tới gờ 2 m bên sườn đông Cây đa (chỉ nhảy xuống);
    # giữa ngõ có lối ngang sang sân thượng hồ (Thủ xoay B <-> giữa nhanh) - 2026-12-12 cân thời gian ra giữa
    c.carve(5, 11, 19, 20, 'h', 1.2)
    c.carve(9, 10, 21, 21, 'h', 1.2)                             # lối ngang Ngõ canh -> Sân thượng hồ
    c.ramp_(12, 13, 19, 20, 'r', 1.2, 2.0, 'stairs')
    c.carve(14, 16, 18, 20, 'h', 2.0)                            # gờ cao 2 m: chỉ nhảy xuống
    for r in range(14, 17): c.no_rail.add((r, 18, 'W'))          # mép tây -> Cây đa
    # ---------------- khu A
    c.carve(9, 15, 4, 11, 'A', 0.0)
    # ---------------- tây: ngõ quanh co, nhà xuyên, hầm kho, ngõ hẹp
    c.carve(13, 26, 2, 3, 'h', 0.0)                              # Ngõ quanh co
    c.carve(27, 28, 2, 11, 'h', 0.0)                             # hẻm dưới tới chỗ Ăn trộm (nối Ngõ quanh co)
    c.cover(16, 17, 4, 5, 'i', 0.0, 3.2)                         # Nhà xuyên (cửa gỗ đôi vào chợ)
    c.cover(20, 21, 4, 7, 'c', 0.0, 2.6)                         # Hầm kho thấp, tối
    c.carve(16, 21, 8, 9, 'h', 0.0)                              # Ngõ hẹp
    # ---------------- giữa
    # Cây đa nằm giữa hai chỗ xuất phát (2026-12-12: trước ở sát chỗ Ăn trộm, Công ra giữa 6 s, Thủ 15 s)
    c.carve(16, 16, 11, 12, 'h', 0.0)                            # Ngõ cửa nam (Cây đa -> góc đông nam chợ)
    c.carve(14, 18, 13, 17, 'p', 0.0)                            # Cây đa
    # Ngõ zíc zắc: chỗ Ăn trộm -> tây -> đông -> lên Cây đa; giữa đường rẽ đông ra Cửa B
    c.carve(25, 25, 12, 13, '.', 0.0)
    c.carve(23, 24, 12, 18, '.', 0.0)
    c.carve(19, 22, 17, 18, '.', 0.0)
    c.carve(20, 21, 19, 23, '.', 0.0)                            # Cửa B
    # ---------------- xuất phát Ăn trộm
    c.carve(26, 29, 12, 18, 'T', 0.0)
    # ---------------- khu B: hồ, đảo (nước bao quanh), cầu đỏ, sân thượng
    c.carve(12, 19, 22, 29, 'B', 0.0)
    c.carve(14, 17, 24, 28, 'w')
    c.carve(15, 16, 26, 27, 'B', 0.0)                            # đảo
    c.carve(15, 15, 24, 25, 'b', 0.0)                            # cầu đỏ
    c.carve(9, 10, 22, 29, 'B', 1.2)                             # Sân thượng hồ
    c.ramp_(11, 11, 22, 23, 'r', 1.2, 0.0, 'stairs')
    c.ramp_(11, 11, 28, 29, 'r', 1.2, 0.0, 'stairs')
    # ---------------- đường tàu
    c.carve(28, 29, 19, 28, 'k', 0.0)                            # Phố đường tàu
    c.carve(20, 27, 27, 28, 'k', 0.0)                            # Ngõ tàu
    # dãy nhà mép đông khu B hạ thấp: nhìn ra Hồ Gươm, Tháp Rùa ngoài bản đồ
    c.low = {(r, cc) for r in range(8, 21) for cc in (30, 31)}
    return c

THEME = dict(H.THEME)
THEME.update(retain=hexc('#8f8676'), floor=dict(H.THEME['floor'], R=hexc('#8f877a'), c=hexc('#6f6a60')),
             ceiling=hexc('#a89f8c'))
# Hồ Gươm: lội được (đáy −0,65 m, gờ đá thấp quanh bờ); lan can cầu Thê Húc thấp hơn (nhảy qua xuống hồ được)
THEME.update(wade=True, bridge_rail_h=0.8)

def floors(r, c, rng):
    if 5 <= r <= 17 and 1 <= c <= 14: return 4                   # tall houses around the market
    if 11 <= r <= 20 and 20 <= c <= 30: return 4                  # around the lake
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
    # ---------------- khu A: sạp chợ chừa lối tới mọi cửa vào
    for i, sx in enumerate((cx(5), cx(7) + 0.5, cx(9) + 1.0)):
        for k, sz in enumerate((cz(10) + 0.5, cz(12) + 0.5, cz(14) + 0.5)):
            if (i, k) in ((1, 1), (0, 0)): continue
            m.stall(sx, sz, 0 if (i + k) % 2 else 90, rng)
    # chữ khu: game sơn giữa ô viền (src/world/sitePaint.ts)
    m.bao_gao(cx(11) + 0.6, cz(10)); m.non_la(cx(11) + 0.6, 0.85, cz(10))
    m.crates(cx(11) + 0.5, cz(14) + 0.2, 1.2, 1.2, 1.6, m.C['styro']); m.crates(cx(4) - 0.5, cz(11) + 0.6, 1.2, 2.4, 1.2, hexc('#7a5234'))
    lz = cz(9) - 1.6; wz = cz(8) + 2.0                            # đèn lồng trước mặt nhà phía bắc chợ (giữa dốc và cầu thang)
    vis.cyl((cx(6) - 0.3, 4.95, lz), (cx(6) + 2*3.2 + 0.3, 4.95, lz), 0.015, m.C['steel'], seg=5, mat='metal')
    for k in range(3):
        m.lantern(cx(6) + k*3.2, 4.2, lz)
        if k: vis.box((cx(6) + k*3.2, 4.95, (lz + wz)/2), (0.03, 0.03, abs(lz - wz) + 0.02), m.C['steel'], mat='metal')
    # ban công: chậu cây phía sau, ghế
    for k in range(4): at(3.0, m.crates, cx(13) + 1.2, cz(9) - 1.0 + k*3.6, 0.8, 0.8, 0.8, hexc('#6b5238'))
    at(3.0, m.bench, cx(13) + 1.3, cz(11) + 0.5, -90)
    # ---------------- nhà xuyên: cửa gỗ đôi phía chợ, đồ đạc trong nhà
    K.door_pair((cx(4) + cx(5))/2, 0.0, cz(16) - 2.0, 0, hexc('#7a3c1c'), w=8.0, h=3.0, open_a=70, open_b=-15)
    m.crates(cx(5) + 1.1, cz(17) + 1.1, 1.0, 1.0, 1.2, hexc('#7a5234'))
    # ---------------- hầm kho: thùng gỗ, bao tải trong bóng tối
    for (c_, dz) in ((4, -1.1), (5, 1.1), (6, -1.2), (7, 1.0)):
        x = cx(c_) + 0.5; z = cz(20) + 2 + dz
        vis.cyl((x, 0, z), (x, 0.9, z), 0.35, hexc('#6a4a30'), r1=0.32, seg=10, mat='env')
        m.col((x, 0.45, z), (0.7, 0.9, 0.7), 'barrel', {'penetrable': True})
    m.bao_gao(cx(4) - 0.6, cz(21) + 0.4, 2)
    # ---------------- ngõ quanh co / ngõ hẹp
    for r in (15, 19, 24): m.laundry(cx(2) - 2.0, cz(r) - 0.6, cx(3) + 2.0, cz(r) + 0.6, 4.2)   # móc vào hai tường
    for r in (17, 19): m.laundry(cx(8) - 2.0, cz(r) - 0.6, cx(9) + 2.0, cz(r) + 0.6, 4.2)
    m.motorbike(cx(3) + 1.0, cz(25), 0, rng.choice(m.SIGNS)); H.xe_hoa(cx(2) - 0.8, cz(21), 10)
    m.motorbike(cx(6), cz(28) + 0.8, 90, rng.choice(m.SIGNS))
    m.crates(cx(9) + 1.0, cz(18), 1.2, 1.2, 1.2, m.C['styro'])
    P.gate(cx(2) + 2.0, 0.0, cz(22) + 2.0, 0, hexc('#b89a68'), w=8.0, h=5.4, hole_w=6.0, spring=3.0)   # cổng ô (ô cửa ô)
    # ---------------- Cây đa
    mx, mz = cx(15), cz(16)
    H.cay_da(mx, mz - 1.0)
    m.bench(cx(13) - 0.5, cz(17), 90); m.bench(cx(17) + 0.5, cz(17) + 0.5, -90)
    # Bàn ghế và thùng bia sát tường phía nam, bên cạnh cây ở góc tây nam.
    H.bia_hoi(-8.0, 11.0)
    m.quan_coc(cx(14) + 0.2, cz(14) - 0.8)
    # Xích lô sát gờ đông Cây đa, chừa khoảng đáp cách sạp trên gờ.
    H.xich_lo(6.55, -5.7, 80)
    # cửa đôi giữa Cây đa và phố sang B
    K.door_pair(cx(20), 0.0, (cz(20) + cz(21))/2, 90, hexc('#3f5e4a'), w=8.0, h=3.6, open_a=65, open_b=-20)
    # gờ: vài thùng cho Cảnh sát nấp trước khi nhảy
    at(2.0, m.crates, cx(20) + 1.0, cz(15), 1.2, 1.2, 1.0, hexc('#7a5234'))
    # ngõ zíc zắc
    # Sát tường phía nam, bên trái sạp hàng, chừa lối ở khúc ngoặt.
    m.crates(7.6, 35.3, 1.2, 1.2, 1.6, m.C['styro'])
    m.motorbike(cx(12) - 0.8, cz(24) + 1.0, 0, rng.choice(m.SIGNS))
    # ---------------- khu B: sân thượng, bờ hồ, cầu, đảo, liễu
    H.pavilion((cx(26) + cx(27))/2, (cz(15) + cz(16))/2)
    # Move toward the promenade interior; leave extra space beside the southeast lamp.
    for r, c, dx, dz in ((12, 22, 2, 2), (12, 29, -2, 2),
                         (19, 29, -3.2, -2), (18, 22, 2, -1)):
        H.willow(cx(c) + dx + rng.uniform(-0.6, 0.6), cz(r) + dz + rng.uniform(-0.6, 0.6))
    for (x, z, yaw) in ((cx(23) - 0.6, cz(16), 90), (cx(29) + 0.6, cz(16), -90)): m.bench(x, z, yaw)
    # chữ khu: game sơn giữa ô viền (src/world/sitePaint.ts)
    for (x, z) in ((cx(22), cz(14)), (cx(29), cz(19) - 1.6), (cx(25), cz(19))):
        m.lamp(x, z)
    for k in range(3): at(1.2, m.crates, cx(24) + k*3.0, cz(10) + 1.0, 0.6, 0.6, 0.9, hexc('#6b5238'))   # chậu cây sân thượng (che thấp)
    at(1.2, m.crates, cx(25) + 2.0, cz(9), 1.2, 1.2, 1.2, hexc('#7a5234'))
    at(1.2, H.xe_hoa, cx(28), cz(7), 0)
    # ---------------- phố đường tàu: tàu đỗ dọc phố, cột điện, dây
    turned(90, (cx(23), cz(28)), H.train, cx(23), cz(28) - 4.9, 1)
    m.quan_coc(cx(26), cz(29) + 0.6); m.quan_coc(cx(19) + 0.5, cz(29) + 0.6)
    for x, z in ((cx(20), cz(29)), (cx(25), cz(29)), (cx(28) - 0.4, cz(29)),
                 (cx(28) - 0.4, cz(25)), (cx(28) - 0.4, cz(21))):
        m.pole(x, z)
    for (a, b) in zip(m.POLES[:-1], m.POLES[1:]): m.wire((a[0], a[1] - 0.6, a[2]), (b[0], b[1] - 0.6, b[2]), sag=0.7)
    # ---------------- chỗ xuất phát
    for x in (cx(13), cx(17)): m.motorbike(x, cz(29) + 1.0, 0, rng.choice(m.SIGNS))
    for x in (cx(14) - 1.0, cx(19) + 1.0): at(1.2, m.motorbike, x, cz(2) - 1.0, 180, rng.choice(m.SIGNS))
    m.banh_mi_cart(cx(17), cz(26) - 0.8, 15, R['shop'][24])
    # ---------------- biển, băng rôn, biển tên phố, vết dán
    # Băng rôn ngang ngõ 8 m: treo dưới ban công tầng 1 (sàn ban công 3,4 m chìa 1,1 m, cũ treo 4,6 m bị ban công cắt
    # mất hai đầu chữ), trên mái hiên (2,45 m); hai mặt; dây buộc bốn góc vào mặt tiền hai bên
    BAN = dict(w=7.0, h=0.875, y=2.89, wall=4.0)
    def bang_ron(x0, z0, rect):
        w, h, y = BAN['w'], BAN['h'], BAN['y']
        for M in (m.ry(0, (x0, 0, z0)), m.ry(180, (x0, 0, z0))):
            vis.tplane((0, y), w, h, rect, 'sign', M=M, z=0.01)
        for sx in (-1, 1):
            for yy in (y - h/2 + 0.04, y + h/2 - 0.04):
                vis.cyl((x0 + sx*w/2, yy, z0), (x0 + sx*(BAN['wall'] - 0.17), yy + 0.04, z0), 0.012, m.C['dark'], seg=4, mat='metal')
    bang_ron(cx(17) + 2.0, cz(22), R['banner'][0])                # ngõ zíc zắc
    bang_ron((cx(27) + cx(28))/2, cz(20), R['banner'][1])         # đường tàu vào B
    for (y, x, z, yaw, k) in ((1.2, cx(8) + 1.0, cz(2) + 0.5, 0, 0), (1.2, cx(26), cz(3) - 1.4, 0, 1), (0.0, cx(2) - 1.4, cz(14), 90, 3),
                              (0.0, cx(8) - 1.4, cz(19), 90, 2), (0.0, cx(21), cz(20) - 1.4, 0, 7), (0.0, cx(12) + 0.3, cz(25), 90, 5),
                              (0.0, cx(28) + 1.4, cz(24), 90, 6), (0.0, cx(21), cz(29) + 1.4, 180, 4)):
        at(y, m.street_plate, x, z, yaw, R['street'][k])
    vis.tplane((0, 2.6), 5.0, 0.625, R['decal'][6], 'decal', M=m.ry(90, (cx(2) - 2.0, 0, cz(18))), z=0.02)
    vis.tplane((0, 4.0), 5.0, 0.625, R['decal'][7], 'decal', M=m.ry(-90, (cx(28) + 2.0, 0, cz(26))), z=0.02)
    vis.tplane((0, 2.4), 3.6, 0.45, R['decal'][2], 'decal', M=m.ry(180, (cx(22), 0, cz(29) + 2.0)), z=0.02)
    for (x, h, z) in m.POLES: m.loa_phuong(x, h - 1.0, z)

def themed():
    """Ha Noi details - kept sparse so sight lines stay readable"""
    cx, cz = K.cx, K.cz; at = K.at
    mx, mz = cx(15), cz(16)
    P.mieu(mx, mz + 2.6, 0)                                       # miếu dưới gốc đa
    P.cay_bang(cx(13) - 0.6, cz(18) + 0.6)
    # đèn lồng ngôi sao Hàng Mã giăng ngang phố sang B
    z0, z1 = cz(20) - 2.0, cz(21) + 2.0
    # The gate spans column 20. Hang lanterns on the two clear spans only.
    for c in (19, 21):
        x = cx(c)
        m.wire((x, 4.6, z0), (x, 4.6, z1), sag=0.4)
        for i, vertex in enumerate((2, 3, 4)):
            t = vertex / 6
            hook = 4.6 - 4 * 0.4 * t * (1 - t)
            P.star_lantern(x, hook - 0.58, z0 + (z1 - z0) * t,
                           P.RED if i == 1 else P.YEL, yaw=(-9, 5, 12)[i], hanger=0.58)
    # cờ trên tường nhà: game dựng (cột chéo + lá cờ bay theo gió) — src/world/wallFlags.ts
    # hoa giấy rủ qua lan can ban công, góc trà đá và xe ba gác phía Ăn trộm
    at(3.0, P.bougainvillea, cx(12) - 2.15, 1.0, cz(10), 7.0, None, 'z')
    P.plastic_chairs_cafe(cx(7), cz(28) + 1.2, 3, 0)
    P.ba_gac(cx(3) + 0.8, cz(26) - 0.4, 90, [hexc('#c9b99a'), hexc('#9a6a42')])

def main():
    city = layout()
    png, R, im = K1.build_atlas(H.SIGNS)
    K1.bind(city, THEME, R); K.use(city)
    m.HIDE_SHOP_AT[:] = [(18.0, 16.0)]   # nhà thuốc sát cánh cửa đôi ngõ B (người dùng 2026-12-21)
    import shopfront; m.SHOP_KINDS = shopfront.KINDS['ha_noi']   # cửa hàng bày đúng thứ ghi trên biển
    n = K.connectivity(); print('reachable cells', n)
    K.ground(THEME); K.buildings(THEME); K.building_collision(); props(); themed()
    callouts = {'Cho Pho Co': (12, 7), 'Doc pho': (3, 7), 'Cau thang cho': (6, 9), 'Cau thang ban cong': (6, 12), 'Ban cong': (10, 12),
                'Ngo san thuong': (6, 27), 'Ngo canh': (9, 19), 'Go cao': (15, 19), 'Nha xuyen': (16, 4), 'Ngo quanh co': (19, 2),
                'Ham kho': (20, 5), 'Ngo hep': (18, 8), 'Ngo cua nam': (16, 11), 'Cay da': (16, 15), 'Cua B': (20, 21),
                'Ngo zic zac': (23, 14), 'San thuong ho': (9, 25), 'Bo ho': (13, 23), 'Cau do': (15, 24), 'Dao giua ho': (15, 26),
                'Pho duong tau': (28, 22), 'Ngo tau': (24, 27)}
    return K.save('map_ha_noi_cot_dien', 'Pho Co Ha Noi', png, callouts, {'A': 'Khu A - Cho Pho Co', 'B': 'Khu B - Bo Ho (co san thuong)'}, OUT,
                  # vung dat bom thu nho (nguoi dung 2026-12-12): A giua cho; B bao quanh ho (2026-12-13: bo + cau + dao, duoi nuoc khong dat duoc - game.ts)
                  plant={'A': (-40.0, -22.0, -24.0, -6.0), 'B': (29.0, -16.0, 54.5, 11.0, 42.0, -12.0)})

if __name__ == '__main__':
    main()

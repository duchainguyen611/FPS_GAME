"""Map 'Sai Gon' - original layout with a classic three-lane flow: a long open boulevard (sniper lane) to the
river port (site A), a short route over the canal promenade to A, a covered passage through an old apartment
block (chung cu) to the market hall (site B), and a central canal with a bridge.  128 x 128 m."""
import math, os
import numpy as np
from glb import *
import citykit as K
import map_v2 as m

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'map')

def layout():
    c = K.City(32, 33)
    c.carve(2, 3, 11, 18, 'D')
    c.carve(1, 2, 21, 30, 'w')                                      # Saigon river (north edge)
    c.carve(3, 10, 22, 30, 'A')                                     # site A: ben cang (river port)
    c.carve(3, 3, 19, 21, '.')                                      # defender -> A
    c.carve(4, 10, 1, 9, 'B')                                       # site B: cho (market hall)
    c.carve(2, 3, 5, 10, '.')                                       # defender -> B
    c.carve(4, 27, 14, 15, '.')                                     # mid street
    c.carve(14, 14, 10, 19, '.'); c.carve(17, 17, 10, 19, '.')      # canal promenades
    c.carve(15, 16, 6, 24, 'w'); c.carve(15, 16, 14, 15, 'b')       # canal + bridge
    c.carve(11, 12, 16, 23, '.')                                    # short route mid -> A
    c.carve(7, 8, 10, 13, '.')                                      # B <-> mid
    c.carve(28, 29, 10, 21, 'T')
    c.carve(26, 27, 21, 28, '.'); c.carve(11, 27, 26, 28, 'r')      # long boulevard -> A
    for rc in ((20, 26), (20, 28), (21, 26), (21, 28)): c.wall(*rc)  # gate choke on the boulevard
    c.carve(26, 27, 3, 10, '.')                                     # attacker -> passage
    c.carve(18, 25, 3, 4, 'i')                                      # covered passage (chung cu)
    c.carve(11, 17, 3, 4, 'h')                                      # apartment alley -> B
    c.carve(21, 21, 5, 13, 'i')                                     # lower passage -> mid
    return c

C = dict(asphalt=hexc('#4b4c4d'), paving=hexc('#a69c8c'), paving2=hexc('#988e7e'), concrete=hexc('#aea696'),
         grass=hexc('#5e7444'), curb=hexc('#b9b2a2'), roof=hexc('#8f8981'), white=hexc('#e0dcd2'),
         red=hexc('#8e2b22'), blue=hexc('#2d4f78'), green=hexc('#3b5f40'))
THEME = dict(
    C=C,
    walls=[hexc(h) for h in ('#e0cf9e', '#e6dfcb', '#d3c7a8', '#c9cfc4', '#d9c3b6', '#c3ccd0', '#d8c08a', '#e2ddd0', '#cbbd9c', '#c6bfae')],
    signs=[hexc('#8e2b22'), hexc('#2d4f78'), hexc('#3b5f40'), hexc('#8a6a2c'), hexc('#2f5a5c')],
    awn=[hexc('#8e2b22'), hexc('#2d4f78'), hexc('#3b5f40'), hexc('#7d6a45'), hexc('#5e6b73')],
    floor={'.': hexc('#4b4c4d'), 'r': hexc('#47494b'), 'h': hexc('#988e7e'), 'i': hexc('#8f8a80'), 'A': hexc('#8d8a84'),
           'B': hexc('#a39a8a'), 'p': hexc('#a69c8c'), 'D': hexc('#a69c8c'), 'T': hexc('#a69c8c'), 'k': hexc('#7d766a')},
    tile_B=True, water=hexc('#5a6b5c'), water_bed=hexc('#2f3631'), embank=hexc('#8a8478'), rail=hexc('#33403a'),
    bridge=hexc('#8f8a80'), bridge_rail=hexc('#3f5e4a'), sleeper=hexc('#5a4634'), ceiling=hexc('#bdb6a6'), passage_h=17.0,
    ground_types=['shop', 'shop', 'shutter', 'gate', 'house', 'wall'],
    inner_h=[8.5, 10.2, 13.6, 17.0],
)

def floors(r, c, rng):
    if 16 <= r <= 27 and 1 <= c <= 6: return rng.choice([5, 5, 6])          # old apartment blocks (chung cu)
    if c >= 29 or c <= 1: return rng.choice([3, 4, 5])
    return rng.choice([2, 3, 3, 4, 4, 5])

def roof(x, z, H, rng, faces):
    m.roof_items(x, z, H, rng)
    if rng.random() < 0.25:     # rooftop garden / bougainvillea
        for k in range(3):      # bushes sit in brick planters on the roof slab
            px, pz = x - 1.2 + k*1.2, z + rng.uniform(-1, 1)
            m.vis.box((px, H + 0.2, pz), (1.0, 0.4, 1.0), hexc('#8a5a3c'), mat='env', skip=('-y',))
            m.vis.sphere((px, H + 0.75, pz), 0.6, rng.choice([hexc('#3e6533'), hexc('#b0486a')]), seg=6, rings=3, mat='env')

def deco(M, floors_, wall, rng, gt, nb):
    """window security cages (chuong cop) and hanging plants on upper floors"""
    vis = m.vis
    for f in range(1, floors_):
        y0 = f*m.FLOOR
        if rng.random() < 0.35:
            vis.box((0, y0 + 0.05, 0.45), (2.2, 0.06, 0.9), hexc('#3a3d3f'), M=M, mat='metal')
            vis.box((0, y0 + 2.6, 0.45), (2.2, 0.06, 0.9), hexc('#3a3d3f'), M=M, mat='metal')
            for k in range(9): vis.box((-1.05 + k*0.2625, y0 + 1.32, 0.9), (0.03, 2.55, 0.03), hexc('#3a3d3f'), M=M, mat='metal', skip=('-y', '+y'))
            if rng.random() < 0.5:
                vis.sphere((rng.uniform(-0.8, 0.8), y0 + 0.4, 0.6), 0.35, rng.choice([hexc('#3e6533'), hexc('#b0486a'), hexc('#4a7340')]),
                           seg=6, rings=3, M=M, mat='env')

THEME.update(floors=floors, roof=roof, deco=deco)

SIGNS = dict(
    shops=[('HỦ TIẾU NAM VANG', 'Hủ tiếu khô - Mì xá xíu'), ('CƠM TẤM', 'Sườn bì chả - Ốp la'), ('BÁNH MÌ', 'Thịt nguội - Xíu mại - Ốp la'),
           ('CÀ PHÊ SỮA ĐÁ', 'Cà phê vợt - Bạc xỉu'), ('BÁNH XÈO', 'Bánh xèo miền Tây'), ('ỐC', 'Ốc hương - Sò điệp nướng'),
           ('SINH TỐ', 'Sinh tố - Nước ép'), ('CHÈ', 'Chè Thái - Chè khúc bạch'), ('BÁNH TRÁNG TRỘN', 'Bánh tráng nướng - Cuốn'),
           ('BỘT CHIÊN', 'Bột chiên trứng - Hột vịt lộn'), ('BÚN BÒ HUẾ', 'Bún bò - Bánh canh cua'), ('PHỞ', 'Phở tái nạm gầu'),
           ('BÚN THỊT NƯỚNG', 'Chả giò - Nem nướng'), ('GỎI CUỐN', 'Gỏi cuốn - Bò bía'), ('NƯỚC MÍA', 'Nước mía - Tắc - Sầu riêng'),
           ('TRÀ SỮA', 'Trà sữa - Trà trái cây'), ('XÔI', 'Xôi mặn - Xôi gà'), ('LẨU MẮM', 'Lẩu mắm - Cá kho tộ'),
           ('CÁ VIÊN CHIÊN', 'Bò viên - Cá viên'), ('BÁNH CANH', 'Bánh canh cua - Ghẹ'), ('VỰA TRÁI CÂY', 'Trái cây miền Tây'),
           ('TẠP HÓA', 'Nước ngọt - Mì gói - Gạo'), ('SỬA XE', 'Vá vỏ - Thay nhớt'), ('NHÀ THUỐC', 'Thuốc tây - Thiết bị y tế'),
           ('TIỆM VÀNG', 'Vàng bạc đá quý'), ('ĐIỆN THOẠI', 'Sửa điện thoại - Sim số'), ('ĐIỆN MÁY', 'Quạt - Tủ lạnh - Máy lạnh'),
           ('THỜI TRANG', 'Quần áo - Giày dép'), ('KHÁCH SẠN', 'Phòng đẹp - Giá rẻ'), ('KARAOKE', 'Phòng VIP - Âm thanh hay'),
           ('VÉ SỐ', 'Xổ số kiến thiết'), ('CẦM ĐỒ', 'Cầm đồ - Cho vay'), ('BIA', 'Bia lạnh - Mồi nhậu'),
           ('LẨU DÊ', 'Dê nướng - Dê tái chanh'), ('BÁNH FLAN', 'Flan - Rau câu'), ('CƠM GÀ', 'Cơm gà xối mỡ'),
           ('MÌ VỊT TIỀM', 'Mì vịt - Hủ tiếu vịt'), ('SÂM BỔ LƯỢNG', 'Sâm bổ lượng - Nước sâm'), ('HỚT TÓC', 'Cắt tóc - Lấy ráy tai'),
           ('RỬA XE', 'Rửa xe máy - Xe hơi')],
    sign_bg=[(126, 40, 34), (37, 54, 90), (44, 84, 56), (140, 104, 36), (90, 62, 40), (32, 86, 88), (92, 34, 46), (64, 70, 78)],
    gate=('CHỢ SÀI GÒN', 'Thành phố Hồ Chí Minh'),
    gate_bg=(46, 70, 60),
    banners=[('SÀI GÒN - HÒN NGỌC VIỄN ĐÔNG', (150, 30, 26), (245, 215, 80)),
             ('BẾN CẢNG - KHU VỰC BỐC XẾP HÀNG HÓA', (40, 60, 90), (245, 215, 80))],
    streets=['ĐƯỜNG LÊ LỢI', 'ĐƯỜNG HÀM NGHI', 'HẺM 76', 'BẾN NGHÉ', 'HẺM CHUNG CƯ', 'ĐƯỜNG BẾN CẢNG', 'KÊNH NHIÊU LỘC', 'ĐƯỜNG CHỢ CŨ'],
    decals=[('KHOAN CẮT BÊ TÔNG', '09xx.xxx.xxx', (25, 25, 25)), ('RÚT HẦM CẦU', '09xx.xxx.xxx', (25, 40, 120)),
            ('CẤM ĐẬU XE', 'Trước cửa nhà', (150, 25, 25)), ('SỬA ỐNG NƯỚC', 'Thông cống nghẹt', (25, 25, 25)),
            ('CẤM XẢ RÁC', 'Phạt tiền', (150, 25, 25)), ('NHẬN CHỞ HÀNG', 'Xe ba gác - Giá rẻ', (25, 40, 120)),
            ('KHU A', '', (150, 25, 25)), ('KHU B', '', (150, 25, 25))],
    papers=['CHO THUÊ NHÀ', 'BÁN NHÀ CHÍNH CHỦ', 'CHO THUÊ PHÒNG', 'CẦN SANG QUÁN'],
    numbers=['12', '18A', '24', '31', '36/2', '44', '52', '57', '63B', '68', '72', '81', '86', '93', '107', '135'],
)

# ------------------------------------------------------------------ Sai Gon props
def container(x, z, yaw, col_, stack=1):
    vis = m.vis; M = m.ry(yaw, (x, 0, z))
    for s in range(stack):
        y = 1.3 + s*2.6                       # stacked boxes rest on each other
        vis.box((0, y, 0), (2.44, 2.6, 6.06), col_ if s == 0 else shade(col_, 0.85), M=M, mat='metal')
        for k in range(12): vis.box((1.23, y, -2.75 + k*0.5), (0.02, 2.4, 0.18), shade(col_, 0.8), M=M, mat='metal')
        for k in range(12): vis.box((-1.23, y, -2.75 + k*0.5), (0.02, 2.4, 0.18), shade(col_, 0.8), M=M, mat='metal')
    m.col((x, 1.3*stack, z), m.rot_aabb(2.44, 2.62*stack, 6.06, yaw), 'container')

def crane(x, z):
    vis = m.vis
    for sx in (-3.0, 3.0):
        for sz in (-2.0, 2.0):
            vis.box((x + sx, 7.0, z + sz), (0.5, 14.0, 0.5), hexc('#b08a2a'), mat='metal', skip=('-y',))
            m.col((x + sx, 7.0, z + sz), (0.5, 14.0, 0.5), 'crane')
    vis.box((x, 14.2, z), (7.0, 0.8, 4.6), hexc('#b08a2a'), mat='metal')
    vis.box((x, 14.8, z - 9.0), (1.2, 1.0, 22.0), hexc('#b08a2a'), mat='metal')                # boom over the river
    vis.box((x, 16.0, z + 1.0), (2.4, 2.0, 2.4), hexc('#8a8478'), mat='metal')
    vis.cyl((x, 14.3, z - 14.0), (x, 8.0, z - 14.0), 0.04, hexc('#2a2a2a'), seg=4, mat='metal', caps=False)
    vis.box((x, 7.8, z - 14.0), (1.0, 0.4, 1.0), hexc('#2a2a2a'), mat='metal')

def boat(x, z, yaw, L=8.0, col_=None):
    vis = m.vis; M = m.ry(yaw, (x, 0, z))
    col_ = col_ or hexc('#3a5a6a')
    vis.prism([(-L/2, 0.0), (L/2 - 1.2, 0.0), (L/2, 0.6), (L/2, 0.9), (-L/2, 0.9)], -1.1, 1.1, col_, M=M @ m.mat4((0, -0.5, 0)), mat='env')
    vis.box((0, 0.42, 0), (2.0, 0.06, L - 1.4), hexc('#7a5a3a'), M=M, mat='env')
    vis.box((0, 1.05, -L/4), (1.8, 1.2, L/3), hexc('#d8d2c2'), M=M, mat='env')
    vis.box((0, 1.7, -L/4), (2.0, 0.08, L/3 + 0.4), hexc('#8e2b22'), M=M, mat='env')
    for sx in (-1, 1): vis.box((sx*1.11, 0.35, L/2 - 1.4), (0.02, 0.22, 0.4), hexc('#f0f0e8'), M=M, mat='env')     # painted eyes
    for sx in (-1, 1): vis.box((sx*1.12, 0.35, L/2 - 1.4), (0.02, 0.1, 0.12), hexc('#1a1a1a'), M=M, mat='env')

def bollard(x, z):
    m.vis.cyl((x, 0, z), (x, 0.5, z), 0.18, hexc('#2a2a2a'), r1=0.14, seg=8, mat='metal')
    m.vis.cyl((x, 0.5, z), (x, 0.58, z), 0.24, hexc('#2a2a2a'), seg=8, mat='metal')
    m.col((x, 0.29, z), (0.44, 0.58, 0.44), 'pole')

def tall_tree(x, z, rng):
    """cay dau: very tall straight trunk with a high canopy, typical of old Saigon boulevards"""
    vis = m.vis; h = rng.uniform(13, 16)
    vis.cyl((x, 0, z), (x, h, z), 0.45, hexc('#8a7a66'), r1=0.28, seg=8, mat='env')
    for k in range(5):
        a = k*2*math.pi/5 + rng.uniform(0, 1)
        vis.sphere((x + 1.6*math.cos(a), h + 0.5 + (k % 2)*0.8, z + 1.6*math.sin(a)), 2.2, rng.choice([hexc('#3e6533'), hexc('#4a7340')]), seg=7, rings=4, mat='env')
    vis.box((x, 0.04, z), (1.4, 0.08, 1.4), hexc('#6a5a44'), mat='env')
    m.col((x, h/2, z), (0.9, h, 0.9), 'tree')

def clock_tower(r, c):
    vis = m.vis; x, z = K.cx(c), K.cz(r)
    H = 18.0
    vis.box((x, H/2, z), (4.3, H, 4.3), hexc('#e2d6b4'), mat='env', skip=('-y',))
    for sx in (-1.95, 1.95):
        for sz in (-1.95, 1.95): vis.box((x + sx, H/2, z + sz), (0.6, H, 0.6), hexc('#cbbd96'), mat='env', skip=('-y',))
    for yaw in (0, 90, 180, 270):
        M = m.ry(yaw, (x, 0, z))
        vis.tplane((0, 14.0), 2.4, 2.4, m.R['clock'], 'sign', M=M, z=2.215)
        vis.box((0, 14.0, 2.18), (2.8, 2.8, 0.06), hexc('#6a5a3a'), M=M, mat='env')
        vis.box((0, 9.0, 2.17), (1.0, 2.2, 0.04), hexc('#34474f'), M=M, mat='glass')
    vis.cyl((x, H, z), (x, H + 3.5, z), 2.9, hexc('#8e2b22'), r1=0.0, seg=4, mat='env', phase=math.pi/4)

def market_hall(r0, r1, c0, c1):
    """open-sided roof over the market (site B)"""
    vis = m.vis
    x0, x1 = K.cx(c0) - 2, K.cx(c1) + 2; z0, z1 = K.cz(r0) - 2, K.cz(r1) + 2
    for x in np.linspace(x0 + 0.6, x1 - 0.6, 4):
        for z in (z0 + 0.6, z1 - 0.6):
            vis.box((x, 2.9, z), (0.45, 5.8, 0.45), hexc('#3b5f40'), mat='metal', skip=('-y',)); m.col((x, 2.9, z), (0.45, 5.8, 0.45), 'column')
    cxm, czm = (x0 + x1)/2, (z0 + z1)/2
    vis.box((cxm, 5.9, czm), (x1 - x0 + 1.0, 0.2, z1 - z0 + 1.0), hexc('#6f7a72'), mat='metal')
    vis.prism([(-(z1 - z0)/2 - 0.5, 0), ((z1 - z0)/2 + 0.5, 0), (0, 1.8)], x0 - 0.5, x1 + 0.5, hexc('#5f6a62'),
              M=m.mat4((0, 6.0, czm)), mat='metal')
    vis.box((cxm, 4.9, z1 - 0.4), (6.2, 1.6, 0.3), hexc('#2e463c'), mat='env')
    vis.tplane((cxm, 4.9), 6.0, 1.5, m.R['gate'], 'sign', z=z1 - 0.24)

def bus_stop(x, z, yaw):
    vis = m.vis; M = m.ry(yaw, (x, 0, z))
    for sx in (-1.4, 1.4): vis.box((sx, 1.3, -0.5), (0.1, 2.6, 0.1), hexc('#3a3d3f'), M=M, mat='metal', skip=('-y',))
    vis.box((0, 2.65, 0), (3.2, 0.1, 1.4), hexc('#2d4f78'), M=M, mat='metal')
    vis.box((0, 1.4, -0.55), (3.0, 1.6, 0.04), hexc('#7c98a8'), M=M, mat='glass')
    vis.box((0, 0.45, -0.3), (2.4, 0.08, 0.4), hexc('#9aa0a4'), M=M, mat='metal')
    for sx in (-1.0, 1.0): vis.box((sx, 0.205, -0.3), (0.06, 0.41, 0.3), hexc('#3a3d3f'), M=M, mat='metal', skip=('-y',))   # bench legs
    m.col((x, 1.3, z), m.rot_aabb(3.2, 2.6, 1.4, yaw), 'shelter')

def ca_phe_bet(x, z, n, step=(0.9, 0), rng=None):
    """sidewalk coffee: rows of low plastic stools facing the street"""
    rng = rng or m.rng; vis = m.vis
    for i in range(n):
        sx, sz = x + step[0]*i, z + step[1]*i
        colr = rng.choice([m.C['plastic_red'], m.C['plastic_blue']])
        vis.box((sx, 0.26, sz), (0.28, 0.04, 0.28), colr, mat='env')
        vis.cyl((sx, 0.0, sz), (sx, 0.24, sz), 0.15, colr, r1=0.12, seg=6, mat='env', caps=False)
        if i % 3 == 0: vis.cyl((sx + 0.3, 0.0, sz + 0.3), (sx + 0.3, 0.42, sz + 0.3), 0.18, hexc('#3a3d3f'), r1=0.16, seg=6, mat='env')
    x1, z1 = x + step[0]*(n - 1), z + step[1]*(n - 1)
    x0_, x1_ = min(x, x1) - 0.16, max(x, x1) + 0.5; z0_, z1_ = min(z, z1) - 0.16, max(z, z1) + 0.5
    m.col(((x0_ + x1_)/2, 0.21, (z0_ + z1_)/2), (x1_ - x0_, 0.42, z1_ - z0_), 'stall')   # ghe coc + ban (import-map tach sat hinh)

def props():
    vis = m.vis; R = m.R; rng = m.rng; cx, cz = K.cx, K.cz
    # --- site A: river port
    container(cx(24), cz(5), 0, hexc('#8a3a2c'), 2); container(cx(27) + 1.0, cz(8), 90, hexc('#2d4f78'), 1)
    container(cx(29), cz(4) + 1.0, 0, hexc('#3b5f40'), 1); container(cx(23), cz(9) + 0.5, 90, hexc('#8a6a2c'), 1)
    crane(cx(26) + 2.0, cz(4) - 0.5)
    for c in range(22, 31, 2): bollard(cx(c), cz(3) - 1.6)
    boat(cx(23), cz(1) + 2.0, 90, 9.0); boat(cx(28) + 1.0, cz(2) - 0.5, 90, 7.0, hexc('#6a3a2c'))
    m.crates(cx(26), cz(10) + 0.5, 2.4, 1.2, 1.2, hexc('#7a5234')); m.crates(cx(30), cz(9), 1.2, 1.2, 1.6, hexc('#7a5234'))
    m.letter('A', cx(26), cz(7), 4.0, hexc('#9a3a2c'))
    vis.tplane((0, 4.8), 7.6, 0.95, R['banner'][1], 'sign', M=m.ry(0, ((cx(26) + cx(27))/2 + 2, 0, cz(11) - 2.0)), z=0.0)
    for x in ((cx(26) + cx(27))/2 + 2 - 3.9, (cx(26) + cx(27))/2 + 2 + 3.9): vis.cyl((x, 0, cz(11) - 2.0), (x, 5.3, cz(11) - 2.0), 0.06, m.C['steel'], seg=6, mat='metal')
    # --- site B: market hall + clock tower
    market_hall(5, 8, 3, 8)
    for i, sx in enumerate((cx(3), cx(5) + 1.0, cx(7) + 1.5)):
        for k, sz in enumerate((cz(5) + 1.0, cz(7) + 1.5)):
            m.stall(sx, sz, 0 if (i + k) % 2 else 90, rng)
    clock_tower(11, 6)
    m.letter('B', cx(2), cz(9) + 1.0, 3.2, hexc('#a0702c'))
    m.bao_gao(cx(1), cz(5)); m.bao_gao(cx(9), cz(10)); m.crates(cx(8) + 1.0, cz(4), 1.2, 1.2, 1.6, m.C['styro'])
    m.ganh_hang(cx(2), cz(7), 90); m.non_la(cx(9), 1.0, cz(9))
    # --- long boulevard: tall trees, taxis, xe om, bus stop
    for r in range(12, 27, 3):
        if r in (20, 21): continue
        tall_tree(cx(26) - 1.2, cz(r), rng); tall_tree(cx(28) + 1.2, cz(r) + 1.5, rng)
    m.car(cx(27), cz(14), 180, hexc('#e8e4da')); m.car(cx(26), cz(24), 0, hexc('#3c7a5a'))
    bus_stop(cx(28) + 0.6, cz(17), -90)
    for r in (12, 13, 23, 25): m.motorbike(cx(28) + 1.0, cz(r), 90 + rng.uniform(-10, 10), rng.choice(m.SIGNS))
    # gate choke frame on the boulevard
    gz = (cz(20) + cz(21))/2
    for sx in (-1.9, 1.9):
        vis.box((cx(27) + sx, 2.8, gz), (0.3, 5.6, 8.0), hexc('#5a6a62'), mat='metal')
    vis.box((cx(27), 5.7, gz), (4.2, 0.3, 8.0), hexc('#5a6a62'), mat='metal')
    for k in range(5): vis.box((cx(27) - 1.6 + k*0.8, 2.7, cz(20) - 1.7), (0.05, 5.2, 0.05), hexc('#2f3a36'), mat='metal')   # open gate leaf
    # --- mid: canal, bridge, boats, sidewalk coffee
    for (c) in (8, 20): boat(cx(c), (cz(15) + cz(16))/2, 90, 6.5, hexc('#4a6a5a'))
    ca_phe_bet(cx(10), cz(14) - 1.4, 8); ca_phe_bet(cx(17), cz(17) + 1.4, 7)
    m.banh_mi_cart(cx(12), cz(14) - 0.4, 0, R['shop'][8]); m.banh_mi_cart(cx(18) + 1.0, cz(17), 180, R['shop'][2])
    for (x, z) in ((cx(10), cz(17) + 1.4), (cx(19), cz(14) - 1.4), (cx(13), cz(17) + 1.4)): m.lamp(x, z)
    m.crates(cx(14) + 1.2, cz(9), 1.2, 1.2, 1.2, hexc('#7a5234')); m.crates(cx(15) - 1.2, cz(23), 1.2, 1.2, 1.6, m.C['styro'])
    m.crates(cx(19), cz(11) + 0.5, 1.2, 2.4, 1.2, m.C['styro']); m.barrier(cx(21), cz(12) + 1.0, 0)
    # --- covered passage + apartment alley
    for r in (19, 22, 24): m.motorbike(cx(3) - 1.0, cz(r), rng.uniform(-8, 8), rng.choice(m.SIGNS))
    for r in (12, 14, 16): m.laundry(cx(3) - 1.9, cz(r) - 0.6, cx(4) + 1.9, cz(r) + 0.6, 4.4)
    m.quan_coc(cx(4) + 0.6, cz(13)); m.ve_so_cart(cx(4) + 1.2, cz(11), 90)
    for c in (7, 10): m.motorbike(cx(c), cz(21) - 0.9, 90, rng.choice(m.SIGNS))
    # --- spawns
    for x in (cx(11), cx(20)): m.motorbike(x, cz(29) + 1.0, 0, rng.choice(m.SIGNS))
    for x in (cx(12), cx(17)): m.motorbike(x, cz(2) - 1.0, 180, rng.choice(m.SIGNS))
    m.banh_mi_cart(cx(15), cz(28) - 0.5, 10, R['shop'][2]); m.ve_so_cart(cx(19), cz(28), 200)
    # --- banners, plates, wall letters, poles
    vis.tplane((0, 4.6), 7.6, 0.95, R['banner'][0], 'sign', M=m.ry(180, ((cx(14) + cx(15))/2, 0, cz(25))), z=0.0)
    for x in ((cx(14) + cx(15))/2 - 3.9, (cx(14) + cx(15))/2 + 3.9): vis.cyl((x, 0, cz(25)), (x, 5.2, cz(25)), 0.06, m.C['steel'], seg=6, mat='metal')
    for (x, z, yaw, k) in ((cx(26) - 1.4, cz(26), 0, 0), (cx(21) + 1.4, cz(3) + 1.4, 0, 5), (cx(15) + 1.6, cz(5), 0, 1),
                           (cx(4) + 1.4, cz(17) + 1.4, 0, 4), (cx(3) - 1.4, cz(26) - 1.4, 90, 2), (cx(10) + 1.4, cz(14) - 1.4, 90, 6),
                           (cx(10) - 1.4, cz(8) + 1.4, 90, 7), (cx(16) + 1.4, cz(12) + 1.4, 90, 3)):
        m.street_plate(x, z, yaw, R['street'][k])
    vis.tplane((0, 2.8), 5.0, 0.625, R['decal'][6], 'decal', M=m.ry(-90, (cx(31) - 2.0, 0, cz(6))), z=0.02)
    vis.tplane((0, 2.8), 5.0, 0.625, R['decal'][7], 'decal', M=m.ry(90, (cx(0) + 2.0, 0, cz(7))), z=0.02)
    for r in (13, 18, 23): m.pole(cx(28) + 1.7, cz(r))
    for r in (13, 18): m.pole(cx(14) - 1.7, cz(r) - 2.5)
    for (a, b) in zip(m.POLES[:2], m.POLES[1:3]): m.wire((a[0] - 0.6, a[1] - 0.6, a[2]), (b[0] - 0.6, b[1] - 0.6, b[2]), sag=0.8)
    for (x, h, z) in m.POLES:
        for k in range(4): vis.box((x + 0.2, 2.0 + k*0.32, z + (k % 2)*0.22 - 0.11), (0.16, 0.26, 0.18), hexc('#8c9193'), mat='metal')

def main():
    city = layout()
    png, R, im = K.build_atlas(SIGNS)
    im.save('/tmp/atlas_saigon.png')
    K.bind(city, THEME, R)
    K.reachable_check()
    K.ground(THEME); K.buildings(THEME); K.building_collision(); props()
    callouts = {'Ben cang': (6, 26), 'Cau cang': (3, 25), 'Cho': (7, 5), 'Thap dong ho': (10, 6), 'Dai lo': (16, 27),
                'Cong dai lo': (20, 27), 'Kenh': (15, 14), 'Cau kenh': (16, 14), 'Loi tat A': (11, 20), 'Cua B': (7, 11),
                'Chung cu': (21, 3), 'Ham duoi': (21, 9), 'Hem chung cu': (14, 3)}
    return K.save('map_sai_gon', 'Sai Gon', png, callouts, {'A': 'Khu A - Ben Cang', 'B': 'Khu B - Cho'}, OUT)

if __name__ == '__main__':
    main()

"""Map 'Pho Co Ha Noi' - original layout. Narrow winding old-quarter streets, a market (site A),
a lake with a red bridge and an island pavilion (site B), a banyan-tree square in the middle,
a railway street (pho duong tau) with a parked train as the long eastern route, and a covered
passage through a collective housing block (khu tap the) between mid and A.  128 x 128 m."""
import math, os
import numpy as np
from glb import *
import citykit as K
import map_v2 as m

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'map')

def layout():
    c = K.City(32, 21)
    c.carve(2, 3, 12, 19, 'D')
    c.carve(4, 4, 5, 12, '.'); c.carve(4, 5, 5, 6, '.')            # defender -> A
    c.carve(4, 4, 19, 24, '.')                                      # defender -> B
    c.carve(4, 14, 15, 16, '.')                                     # defender -> mid
    c.carve(6, 12, 2, 9, 'A')                                       # site A: cho pho co
    c.carve(5, 12, 21, 29, 'B'); c.carve(7, 10, 23, 28, 'w'); c.carve(8, 9, 26, 27, 'B'); c.carve(8, 9, 23, 25, 'b')   # lake
    c.carve(15, 19, 12, 19, 'p')                                    # mid: banyan square
    c.carve(13, 14, 9, 12, 'i')                                     # covered passage (khu tap the) mid -> A
    c.carve(13, 14, 19, 22, '.')                                    # mid -> B
    for rr in ((13, 17, 3, 4), (17, 17, 3, 7), (17, 22, 6, 7), (22, 22, 2, 7), (22, 25, 2, 3)):
        c.carve(*rr, 'h')                                           # winding old-quarter alley -> A
    c.carve(26, 27, 2, 12, '.')                                     # attacker -> alley
    c.carve(28, 29, 12, 19, 'T')
    c.carve(20, 27, 15, 16, '.')                                    # attacker -> mid
    c.carve(26, 27, 19, 29, '.')                                    # attacker -> railway
    c.carve(13, 27, 28, 29, 'k')                                    # railway street -> B
    c.carve(21, 21, 17, 27, 'h')                                    # side alley railway <-> mid route
    c.wall(26, 28); c.wall(27, 28)                                  # keep the railway mouth narrow (1 cell)
    return c

C = dict(asphalt=hexc('#4a4a48'), paving=hexc('#9a9285'), paving2=hexc('#8c8477'), concrete=hexc('#a39d92'),
         grass=hexc('#5a6f40'), curb=hexc('#b3ad9f'), roof=hexc('#8a8078'), white=hexc('#ddd8cc'),
         red=hexc('#8e2b22'), blue=hexc('#2d4f78'), green=hexc('#3b5f40'))
THEME = dict(
    C=C,
    walls=[hexc(h) for h in ('#d4b366', '#d9bf7f', '#cfae63', '#c9b48a', '#d8cba7', '#bfb49a', '#c7a35a', '#ddd2b4', '#b9a98a')],
    signs=[hexc('#8e2b22'), hexc('#2d4f78'), hexc('#3b5f40'), hexc('#8a6a2c'), hexc('#5a3f2c')],
    awn=[hexc('#8e2b22'), hexc('#3b5f40'), hexc('#2d4f78'), hexc('#7d6a45')],
    floor={'.': hexc('#4a4a48'), 'r': hexc('#4a4a48'), 'h': hexc('#8c8477'), 'k': hexc('#7d766a'), 'i': hexc('#8f8a80'),
           'A': hexc('#a39d92'), 'B': hexc('#a7a194'), 'p': hexc('#9a9285'), 'D': hexc('#9a9285'), 'T': hexc('#9a9285')},
    tile_B=True, water=hexc('#4f6f63'), water_bed=hexc('#2f3b33'), embank=hexc('#7e786c'), rail=hexc('#3a3d40'),
    bridge=hexc('#7a3a2c'), bridge_rail=hexc('#a8322a'), sleeper=hexc('#5a4634'), ceiling=hexc('#b8b2a4'), passage_h=13.6,
    ground_types=['shop', 'shop', 'shop', 'gate', 'house', 'wall'],
    inner_h=[6.8, 8.5, 10.2],
)

def floors(r, c, rng):
    # tube houses of the old quarter are low; the collective housing block (near the passage) is tall
    if 11 <= r <= 16 and 8 <= c <= 13: return 4
    return rng.choice([2, 2, 3, 3, 3])

def tile_roof(x, z, H, rng, faces):
    """pitched clay-tile roof (mai ngoi) or a flat roof with a water tank"""
    vis = m.vis
    if rng.random() < 0.7:
        ridge_x = rng.random() < 0.5
        R = m.ry(90 if ridge_x else 0, (x, H, z))
        prof = [(-2.15, 0.0), (2.15, 0.0), (0.0, 1.5)]
        vis.prism(prof, -2.1, 2.1, hexc('#8c4b34'), M=R, mat='env')
        vis.box((0, 1.52, 0), (4.24, 0.12, 0.16), hexc('#6a3424'), M=R, mat='env')            # ridge
        if rng.random() < 0.4:
            vis.box((0, 1.1, 1.2), (0.5, 1.0, 0.5), hexc('#a8a294'), M=R, mat='env')          # chimney
    else:
        m.roof_items(x, z, H, rng)

def deco(M, floors_, wall, rng, gt, nb):
    """green wooden shutters (cua chop) beside upper windows, wrought-iron balcony hint"""
    vis = m.vis
    for f in range(1, floors_):
        y0 = f*m.FLOOR
        for sx in (-1, 1):
            vis.box((sx*1.45, y0 + 1.65, 0.03), (0.34, 1.7, 0.06), hexc('#3f5e4a'), M=M, mat='env', skip=('-z',))      # flat on the wall
            for k in range(6): vis.box((sx*1.45, y0 + 0.95 + k*0.28, 0.07), (0.32, 0.03, 0.02), hexc('#334c3c'), M=M, mat='env', skip=('-z', '-y'))

THEME.update(floors=floors, roof=tile_roof, deco=deco)

SIGNS = dict(
    shops=[('PHỞ GIA TRUYỀN', 'Phở bò tái lăn - Phở gà'), ('BÚN CHẢ', 'Bún chả - Nem cua bể'), ('CÀ PHÊ TRỨNG', 'Cà phê - Trà nóng'),
           ('BIA HƠI', 'Bia hơi Hà Nội - Lạc rang'), ('CHẢ CÁ', 'Chả cá lã vọng'), ('BÚN THANG', 'Bún thang - Bún mọc'),
           ('PHỞ CUỐN', 'Phở cuốn - Phở chiên phồng'), ('NEM CHUA RÁN', 'Khoai tây chiên - Trà chanh'), ('TRÀ ĐÁ', 'Hướng dương - Thuốc lào'),
           ('Ô MAI', 'Ô mai - Mứt Tết'), ('BÁNH CỐM', 'Bánh cốm - Bánh phu thê'), ('HÀNG MÃ', 'Đồ chơi Trung thu - Đèn ông sao'),
           ('ĐỒ BẠC', 'Trang sức bạc - Phố Hàng Bạc'), ('TƠ LỤA', 'Lụa tơ tằm - May đo áo dài'), ('ĐỒ ĐỒNG', 'Đồ thờ - Đồ đồng mỹ nghệ'),
           ('TRANH THÊU', 'Tranh thêu tay - Quà lưu niệm'), ('BÁNH GIÒ', 'Bánh giò - Bánh dầy'), ('XÔI XÉO', 'Xôi xéo - Xôi lạc'),
           ('BÚN ỐC', 'Bún ốc nguội - Bún riêu'), ('BÁNH CUỐN', 'Bánh cuốn Thanh Trì'), ('KEM CỐC', 'Kem cốm - Kem sữa dừa'),
           ('LẨU', 'Lẩu riêu cua - Lẩu cá'), ('CHÁO SƯỜN', 'Cháo sườn - Quẩy giòn'), ('MIẾN LƯƠN', 'Miến lươn - Cháo lươn'),
           ('BÁNH MÌ', 'Bánh mì pate - Chả'), ('GIÀY DÉP', 'Phố Hàng Giầy'), ('NHÀ THUỐC', 'Thuốc tây - Thuốc nam'),
           ('TẠP HÓA', 'Bánh kẹo - Rượu bia'), ('SỬA XE ĐẠP', 'Vá săm - Bơm xe'), ('HỚT TÓC', 'Cắt tóc nam - Gội đầu'),
           ('KHÁCH SẠN', 'Phòng nghỉ phố cổ'), ('HOMESTAY', 'Phố cổ - Gần hồ'), ('ĐÈN LỒNG', 'Đèn lồng - Đèn kéo quân'),
           ('MAY ĐO', 'Áo dài - Comple'), ('LÀM CHÌA KHÓA', 'Sửa khóa - Mở khóa'), ('CHÈ', 'Chè bưởi - Chè thập cẩm'),
           ('ỐC LUỘC', 'Ốc luộc - Ốc xào'), ('NƯỚC MÍA', 'Nước mía - Quất'), ('ĐỒ CỔ', 'Đồ cổ - Tem - Tiền xưa'), ('GỐM', 'Gốm Bát Tràng')],
    sign_bg=[(126, 40, 34), (37, 54, 90), (44, 84, 56), (128, 96, 34), (90, 62, 40), (32, 74, 76), (92, 34, 46)],
    gate=('CHỢ PHỐ CỔ', 'Hà Nội - Họp từ 5 giờ sáng'),
    banners=[('CHÀO MỪNG ĐẾN PHỐ CỔ HÀ NỘI', (150, 30, 26), (245, 215, 80)),
             ('PHỐ ĐƯỜNG TÀU - CHÚ Ý TÀU QUA', (40, 40, 40), (245, 215, 80))],
    streets=['PHỐ HÀNG BẠC', 'PHỐ HÀNG MÃ', 'PHỐ HÀNG ĐÀO', 'NGÕ CHỢ', 'PHỐ ĐƯỜNG TÀU', 'NGÕ 46', 'PHỐ HÀNG GAI', 'NGÕ TẬP THỂ'],
    decals=[('KHOAN CẮT BÊ TÔNG', '09xx.xxx.xxx', (25, 25, 25)), ('HÚT BỂ PHỐT', '09xx.xxx.xxx', (25, 40, 120)),
            ('CHÚ Ý TÀU QUA', 'Không dừng đỗ', (150, 25, 25)), ('NHẬN SỬA NHÀ', 'Chống thấm - Sơn bả', (25, 25, 25)),
            ('CẤM ĐỖ XE', 'Trước cửa nhà', (150, 25, 25)), ('CẤM ĐỔ RÁC', 'Phạt tiền', (150, 25, 25)),
            ('KHU A', '', (150, 25, 25)), ('KHU B', '', (150, 25, 25))],
    papers=['CHO THUÊ NHÀ', 'BÁN NHÀ CHÍNH CHỦ', 'CHO THUÊ PHÒNG', 'CẦN SANG NHƯỢNG'],
    numbers=['12', '18', '24', '31', '36', '44B', '52', '57', '63', '68', '72', '81', '86', '93', '101', '115'],
)

# ------------------------------------------------------------------ Ha Noi props
def train(x, z0, cars=3):
    """parked train on the railway street: locomotive + carriages (cover)"""
    vis = m.vis; L = 9.0
    for k in range(cars):
        zc = z0 + k*(L + 0.8)
        body = hexc('#2f4f6f') if k == 0 else hexc('#3f6f8f')
        vis.box((x, 1.55, zc), (2.6, 2.3, L), body, mat='metal')
        vis.box((x, 2.82, zc), (2.5, 0.25, L - 0.2), hexc('#9aa0a4'), mat='metal')
        # yellow stripe: protrudes 3 cm on every side (incl. both ends) so no face is coplanar with the body
        # (GLB positions are quantised to ~2 mm, a 1 cm lip flickered from afar)
        vis.box((x, 1.2, zc), (2.66, 0.25, L + 0.06), hexc('#d8c24a'), mat='metal')
        for i in range(6):
            for sx in (-1, 1):
                vis.box((x + sx*1.31, 2.0, zc - L/2 + 1.0 + i*1.4), (0.02, 0.7, 0.9), hexc('#26343c'), mat='glass')
        for w in (-L/2 + 1.2, L/2 - 1.2):
            for sx in (-0.72, 0.72):
                vis.cyl((x + sx - 0.08, 0.42, zc + w), (x + sx + 0.08, 0.42, zc + w), 0.38, hexc('#202020'), seg=10, mat='metal')
        m.col((x, 1.5, zc), (2.6, 3.0, L), 'train')
    vis.box((x, 3.2, z0 - 3.0), (1.2, 0.6, 1.2), hexc('#2a2a2a'), mat='metal')
    vis.box((x, 1.9, z0 - L/2 - 0.02), (1.6, 0.8, 0.04), hexc('#26343c'), mat='glass')

def xich_lo(x, z, yaw):
    M = m.ry(yaw, (x, 0, z)); vis = m.vis
    vis.box((0, 0.75, 0.5), (0.9, 0.12, 0.7), hexc('#7a2a24'), M=M, mat='env')                 # seat
    vis.box((0, 1.05, 0.25), (0.9, 0.6, 0.08), hexc('#7a2a24'), M=M, mat='env')
    vis.cyl((0, 1.2, 0.55), (0, 1.55, 0.9), 0.45, hexc('#2a2a2a'), r1=0.42, seg=8, M=M, mat='cloth')   # hood
    for sx in (-0.5, 0.5): vis.cyl((sx - 0.03, 0.35, 0.55), (sx + 0.03, 0.35, 0.55), 0.35, hexc('#2a2a2a'), seg=10, M=M, mat='metal')
    vis.cyl((-0.03, 0.35, -0.75), (0.03, 0.35, -0.75), 0.35, hexc('#2a2a2a'), seg=10, M=M, mat='metal')
    vis.box((0, 0.6, -0.2), (0.06, 0.06, 1.2), hexc('#3a3a3a'), M=M, mat='metal')
    vis.box((0, 1.0, -0.7), (0.3, 0.06, 0.25), hexc('#1a1a1a'), M=M, mat='env')
    vis.box((0, 0.8, -0.7), (0.04, 0.36, 0.04), hexc('#3a3a3a'), M=M, mat='metal')             # seat post
    m.col((x, 0.7, z), m.rot_aabb(1.1, 1.4, 1.9, yaw), 'vehicle')

def xe_hoa(x, z, yaw):
    """bicycle carrying flowers - a classic Ha Noi street seller"""
    M = m.ry(yaw, (x, 0, z)); vis = m.vis
    for wz in (-0.55, 0.55): vis.cyl((-0.02, 0.33, wz), (0.02, 0.33, wz), 0.34, hexc('#2a2a2a'), seg=10, M=M, mat='metal')   # 10-gon touches the road
    vis.box((0, 0.75, 0), (0.04, 0.04, 1.1), hexc('#3a5a7a'), M=M, mat='metal')
    for wz in (-0.55, 0.55): vis.cyl((0, 0.33, wz), (0, 0.76, wz*0.92), 0.02, hexc('#3a5a7a'), seg=5, M=M, mat='metal')   # forks
    vis.cyl((0, 0.76, 0.5), (0, 1.1, 0.55), 0.02, hexc('#3a5a7a'), seg=5, M=M, mat='metal')                         # handlebar stem
    vis.box((0, 0.9, -0.4), (0.7, 0.25, 0.55), hexc('#8a6a3a'), M=M, mat='env')                # basket rack
    cols_ = [hexc('#c94f7c'), hexc('#e8d24a'), hexc('#f0f0e8'), hexc('#d9452e'), hexc('#9b6ad4')]
    for i in range(14):
        a = i*0.45; r = 0.18 + 0.12*(i % 3)
        fx, fy, fz = r*math.cos(a), 1.15 + 0.08*(i % 4), -0.4 + r*math.sin(a)
        vis.cyl((fx*0.45, 1.0, -0.4 + (fz + 0.4)*0.45), (fx, fy, fz), 0.012, hexc('#4a6a34'), seg=3, M=M, mat='env', caps=False)   # stem from the basket
        vis.sphere((fx, fy, fz), 0.09, cols_[i % 5], seg=5, rings=3, M=M, mat='env')
    vis.box((0, 1.1, 0.55), (0.55, 0.04, 0.04), hexc('#2a2a2a'), M=M, mat='metal')
    m.col((x, 0.65, z), m.rot_aabb(0.75, 1.3, 1.5, yaw), 'vehicle')

def cay_da(x, z):
    """big banyan tree with a brick ring (cover) in the middle square"""
    vis = m.vis
    vis.cyl((x, 0, z), (x, 0.9, z), 2.6, hexc('#8b6b52'), seg=14, mat='env')                   # brick ring
    vis.cyl((x, 0.9, z), (x, 0.95, z), 2.7, hexc('#a08870'), seg=14, mat='env')
    m.col((x, 0.45, z), (5.0, 0.9, 5.0), 'planter')
    vis.cyl((x, 0.9, z), (x, 6.0, z), 0.75, hexc('#5e4a3a'), r1=0.5, seg=9, mat='env')
    m.col((x, 3.0, z), (1.4, 6.0, 1.4), 'tree')
    for k in range(7):
        a = k*2*math.pi/7
        vis.cyl((x + 0.4*math.cos(a), 5.5, z + 0.4*math.sin(a)), (x + 3.2*math.cos(a), 7.0, z + 3.2*math.sin(a)), 0.22, hexc('#5e4a3a'), r1=0.12, seg=6, mat='env')
        vis.cyl((x + 2.4*math.cos(a), 6.6, z + 2.4*math.sin(a)), (x + 2.4*math.cos(a), 2.2, z + 2.4*math.sin(a)), 0.04, hexc('#6a5644'), seg=4, mat='env', caps=False)   # aerial roots
    for k in range(9):
        a = k*2*math.pi/9 + 0.3
        vis.sphere((x + 3.0*math.cos(a), 7.6 + (k % 3)*0.5, z + 3.0*math.sin(a)), 2.3, m.rng.choice([hexc('#3e6533'), hexc('#4a7340')]), seg=7, rings=5, mat='env')
    vis.sphere((x, 9.0, z), 2.8, hexc('#456e3a'), seg=8, rings=5, mat='env')

def willow(x, z):
    vis = m.vis
    vis.cyl((x, 0, z), (x, 3.5, z), 0.22, hexc('#5e4a3a'), r1=0.15, seg=7, mat='env')
    for k in range(16):
        a = k*2*math.pi/16
        r0 = 0.9 + 0.5*(k % 2)
        vis.cyl((x + r0*math.cos(a), 4.6, z + r0*math.sin(a)), (x + (r0 + 0.9)*math.cos(a), 1.5 + 0.4*(k % 3), z + (r0 + 0.9)*math.sin(a)),
                0.16, hexc('#6c8a4a'), r1=0.05, seg=4, mat='env')
    vis.sphere((x, 4.5, z), 1.7, hexc('#6c8a4a'), seg=7, rings=4, mat='env', sy=0.6)
    m.col((x, 1.75, z), (0.5, 3.5, 0.5), 'tree')

def pavilion(x, z):
    """small three-tier tower on the lake island (generic, original design)"""
    vis = m.vis
    vis.box((x, 0.2, z), (3.6, 0.4, 3.6), hexc('#9a9488'), mat='env', skip=('-y',))
    for i, (w, h) in enumerate(((2.6, 2.4), (2.0, 1.6), (1.4, 1.2))):
        y = 0.4 + sum(hh for _, hh in ((2.6, 2.4), (2.0, 1.6), (1.4, 1.2))[:i]) + i*0.45    # each tier stands on the roof below
        vis.box((x, y + h/2, z), (w, h, w), hexc('#c9b58a'), mat='env')
        for sx in (-1, 1):
            vis.box((x + sx*w*0.25, y + h*0.55, z + w/2 + 0.01), (w*0.22, h*0.5, 0.02), hexc('#3a2f28'), mat='glass')
            vis.box((x + w/2 + 0.01, y + h*0.55, z + sx*w*0.25), (0.02, h*0.5, w*0.22), hexc('#3a2f28'), mat='glass')
        vis.prism([(-w/2 - 0.5, 0), (w/2 + 0.5, 0), (w/2 - 0.1, 0.45), (-w/2 + 0.1, 0.45)], -w/2 - 0.5, w/2 + 0.5,
                  hexc('#7a3f2c'), M=m.mat4((x, y + h, z)), mat='env')
    top = y + h + 0.45
    vis.cyl((x, top, z), (x, top + 0.7, z), 0.12, hexc('#c9a43e'), r1=0.02, seg=6, mat='env')
    m.col((x, 3.5, z), (2.8, 7.0, 2.8), 'pavilion')

def bia_hoi(x, z):
    vis = m.vis
    for i in range(3):
        m.quan_coc(x + i*1.6, z, n=4)
    vis.cyl((x - 1.2, 0, z - 0.8), (x - 1.2, 0.9, z - 0.8), 0.25, hexc('#b9bec2'), seg=10, mat='metal')     # keg
    vis.cyl((x - 1.2, 0.9, z - 0.8), (x - 1.2, 1.1, z - 0.8), 0.06, hexc('#2a2a2a'), seg=6, mat='metal')
    m.col((x - 1.2, 0.55, z - 0.8), (0.5, 1.1, 0.5), 'barrel')

def props():
    vis = m.vis; R = m.R; rng = m.rng; cx, cz = K.cx, K.cz
    # --- site A: old-quarter market
    for i, sx in enumerate((cx(3), cx(5) + 0.5, cx(7) + 1.0)):
        for k, sz in enumerate((cz(7), cz(9), cz(11))):
            if (i, k) == (1, 1): continue
            m.stall(sx, sz, 0 if (i + k) % 2 else 90, rng)
    m.letter('A', cx(5) + 2, cz(9), 4.0, hexc('#9a3a2c'))
    gx, gz = cx(5) + 2.0, cz(6) - 2.0           # market gate on the north edge
    for sx in (-4.6, 4.6):
        vis.box((gx + sx, 2.6, gz + 0.3), (0.6, 5.2, 0.6), m.C['red'], mat='env', skip=('-y',)); m.col((gx + sx, 2.6, gz + 0.3), (0.6, 5.2, 0.6), 'gate')
    vis.box((gx, 5.0, gz + 0.3), (10.2, 1.7, 0.5), m.C['red'], mat='env')
    vis.prism([(-5.6, 0), (5.6, 0), (4.8, 0.7), (-4.8, 0.7)], -0.6, 0.6, hexc('#7a3f2c'), M=m.ry(90, (gx, 5.85, gz + 0.3)), mat='env')
    vis.tplane((gx, 5.0), 6.0, 1.5, R['gate'], 'sign', z=gz + 0.3 + 0.252)
    vis.tplane((0, 5.0), 6.0, 1.5, R['gate'], 'sign', M=m.ry(180, (gx, 0, gz + 0.3)), z=0.252)
    for k in range(5): m.lantern(gx - 4.0 + k*2.0, 3.85, gz + 0.75)
    m.bao_gao(cx(2) - 1.0, cz(12)); m.bao_gao(cx(9), cz(6))
    for (x, z) in ((cx(2), cz(6)), (cx(9) - 0.5, cz(12) + 0.5)): m.non_la(x, 1.0, z)
    m.crates(cx(4), cz(12) + 0.8, 1.2, 1.2, 1.6, m.C['styro']); m.crates(cx(8), cz(7) - 1.0, 2.4, 1.2, 1.2, hexc('#7a5234'))
    # --- site B: lake promenade, red bridge, island pavilion, willows
    pavilion((cx(26) + cx(27))/2, (cz(8) + cz(9))/2)
    for (r, c) in ((5, 22), (5, 26), (6, 29), (11, 22), (11, 26), (12, 29), (6, 21), (12, 21)):
        willow(cx(c) + rng.uniform(-0.8, 0.8), cz(r) + rng.uniform(-0.8, 0.8))
    for (x, z, yaw) in ((cx(23), cz(5) - 0.8, 0), (cx(27), cz(12) + 0.8, 180), (cx(29) + 0.8, cz(9), -90)):
        m.bench(x, z, yaw)
    m.letter('B', cx(22), cz(9) - 0.5, 3.2, hexc('#a0702c'))
    for (x, z) in ((cx(21) - 1.0, cz(7)), (cx(29) + 1.0, cz(11)), (cx(24), cz(12) + 1.0)): m.lamp(x, z)
    m.crates(cx(29), cz(5), 1.2, 1.2, 1.2, hexc('#7a5234'))
    xe_hoa(cx(25), cz(12) + 0.6, 90); xe_hoa(cx(21), cz(10), 10)
    # --- mid: banyan square
    cay_da((cx(15) + cx(16))/2, (cz(17)))
    for (x, z, yaw) in ((cx(12) - 0.5, cz(16), 90), (cx(19) + 0.5, cz(18), -90), (cx(13), cz(19) + 1.2, 180)): m.bench(x, z, yaw)
    bia_hoi(cx(17), cz(15) - 0.5); m.quan_coc(cx(13), cz(15))
    xich_lo(cx(18), cz(19), 30); xich_lo(cx(12) + 0.5, cz(18), -20)
    # --- railway street: tracks + parked train, tea stalls hugging the rails
    train(cx(28), cz(15), cars=2)
    for (r) in (20, 23, 25):
        m.quan_coc(cx(28) - 1.2, cz(r))
    for r in (14, 19, 24): m.pole(cx(29) + 1.7, cz(r))
    for (a, b) in zip(m.POLES[:-1], m.POLES[1:]): m.wire((a[0] - 0.6, a[1] - 0.6, a[2]), (b[0] - 0.6, b[1] - 0.6, b[2]), sag=0.7)
    # --- old-quarter alley: laundry, motorbikes, flower bike, xich lo
    for (r, c) in ((14, 3), (18, 6), (20, 7), (23, 2), (25, 3)):
        m.laundry(cx(c) - 1.9, cz(r) - 0.6, cx(c) + 1.9, cz(r) + 0.6, 4.2)
    for (r, c) in ((15, 4), (19, 6), (24, 2), (13, 3)): m.motorbike(cx(c) + 1.1, cz(r), rng.uniform(-10, 10), rng.choice(m.SIGNS))
    xe_hoa(cx(7) - 0.8, cz(18), 0); m.ganh_hang(cx(3), cz(22), 90)
    # --- covered passage: notice board + bikes
    m.motorbike(cx(10), cz(13) - 0.8, 90, m.C['blue']); m.motorbike(cx(11), cz(13) - 0.8, 90, m.C['red'])
    # --- spawns
    for x in (cx(13), cx(18)): m.motorbike(x, cz(29) + 1.0, 0, rng.choice(m.SIGNS)); m.motorbike(x, cz(2) - 1.0, 180, rng.choice(m.SIGNS))
    m.banh_mi_cart(cx(14), cz(28) - 0.5, 15, R['shop'][24])
    m.crates(cx(15) + 1.5, cz(9), 1.2, 1.2, 1.2, hexc('#7a5234')); m.crates(cx(16) - 1.5, cz(23), 1.2, 1.2, 1.6, m.C['styro'])
    m.crates(cx(20), cz(13) + 0.5, 1.2, 1.2, 1.2, m.C['styro'])
    # --- banners, plates, wall letters
    vis.tplane((0, 4.6), 7.6, 0.95, R['banner'][1], 'sign', M=m.ry(0, ((cx(28) + cx(29))/2, 0, cz(27) + 2.0 - 0.3)), z=0.0)
    vis.tplane((0, 4.6), 7.6, 0.95, R['banner'][0], 'sign', M=m.ry(180, ((cx(15) + cx(16))/2, 0, cz(20))), z=0.0)
    for x in ((cx(15) + cx(16))/2 - 3.9, (cx(15) + cx(16))/2 + 3.9): vis.cyl((x, 0, cz(20)), (x, 5.2, cz(20)), 0.06, m.C['steel'], seg=6, mat='metal')
    for (x, z, yaw, k) in ((cx(3) - 1.4, cz(13) + 1.4, 0, 3), (cx(28) - 1.4, cz(13) + 1.2, 0, 4), (cx(15) - 1.6, cz(5), 0, 0),
                           (cx(7) + 1.4, cz(20), 90, 1), (cx(22) - 1.4, cz(13) + 1.4, 90, 2), (cx(12) - 1.5, cz(13) + 1.4, 90, 7),
                           (cx(4) + 1.4, cz(26) + 0.5, 0, 5), (cx(20), cz(21) - 1.4, 90, 6)):
        m.street_plate(x, z, yaw, R['street'][k])
    vis.tplane((0, 2.6), 5.0, 0.625, R['decal'][6], 'decal', M=m.ry(0, (cx(3), 0, cz(6) - 2.0)), z=0.02)
    vis.tplane((0, 2.6), 5.0, 0.625, R['decal'][7], 'decal', M=m.ry(0, (cx(27), 0, cz(5) - 2.0)), z=0.02)
    vis.tplane((0, 2.4), 3.6, 0.45, R['decal'][2], 'decal', M=m.ry(-90, (cx(28) - 2.0, 0, cz(18))), z=0.02)
    for (x, h, z) in m.POLES: m.loa_phuong(x, h - 1.0, z)
    # lantern strings over the old quarter alley
    for (r, c0, c1) in ((17, 3, 7), (22, 2, 7)):
        m.wire((cx(c0) - 2, 5.0, cz(r)), (cx(c1) + 2, 5.0, cz(r)), sag=0.5, n=6)
        for k in range(1, 6):
            x = cx(c0) - 2 + k*(cx(c1) - cx(c0) + 4)/6; m.lantern(x, 3.9, cz(r))

def main():
    city = layout()
    png, R, im = K.build_atlas(SIGNS)
    im.save('/tmp/atlas_hanoi.png')
    K.bind(city, THEME, R)
    K.reachable_check()
    K.ground(THEME); K.buildings(THEME); K.building_collision(); props()
    callouts = {'Cho Pho Co': (9, 5), 'Cong cho': (5, 7), 'Ho': (6, 25), 'Cau do': (8, 24), 'Dao giua ho': (8, 26),
                'Cay da': (17, 15), 'Nha tap the': (13, 10), 'Ngo cho': (17, 5), 'Pho duong tau': (20, 28),
                'Ngo tau': (21, 22), 'Cua B': (13, 21)}
    return K.save('map_ha_noi', 'Pho Co Ha Noi', png, callouts, {'A': 'Khu A - Cho Pho Co', 'B': 'Khu B - Bo Ho'}, OUT)

if __name__ == '__main__':
    main()

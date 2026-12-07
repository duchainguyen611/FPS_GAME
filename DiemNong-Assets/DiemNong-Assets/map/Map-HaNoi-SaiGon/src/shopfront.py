"""Đồ trưng bày trước cửa hàng theo đúng biển hiệu (map Hà Nội, Sài Gòn).

Khung cục bộ của mặt tiền (giống map_v2.facade): x dọc mặt tiền (cửa rộng -1.65..1.65), y lên (0 = mặt đường),
z hướng ra phố (tường ở z = 0). Mọi món nằm trong z <= ~1.0 m và có một hộp va chạm 'stall'
(import-map tách sát hình) để người chơi / đạn chạm đúng đồ thật.
"""
import math
import numpy as np
from glb import hexc, shade, mat4, quat_axis

# ------------------------------------------------------------------ biển → loại hàng (theo thứ tự trong SIGNS['shops'])
KINDS = {
    'ha_noi': ['pho', 'grill', 'coffee', 'beer', 'hotpot', 'pho', 'rolls', 'fry', 'tea', 'jars',
               'cakes', 'lantern', 'silver', 'silk', 'bronze', 'paintings', 'steamer', 'xoi', 'pho', 'steamer',
               'icecream', 'hotpot', 'pho', 'pho', 'banhmi', 'shoes', 'pharmacy', 'grocery', 'bike', 'barber',
               'hotel', 'hotel', 'lantern', 'tailor', 'keys', 'che', 'snail', 'sugarcane', 'bronze', 'pottery'],
    'sai_gon': ['pho', 'grill', 'banhmi', 'coffee', 'fry', 'snail', 'juice', 'che', 'rolls', 'fry',
                'pho', 'pho', 'grill', 'rolls', 'sugarcane', 'juice', 'xoi', 'hotpot', 'fry', 'pho',
                'fruit', 'grocery', 'moto', 'pharmacy', 'gold', 'phone', 'appliance', 'clothes', 'hotel', 'karaoke',
                'lottery', 'pawn', 'beer', 'hotpot', 'che', 'chicken', 'pho', 'che', 'barber', 'wash'],
}

C = dict(
    inox=hexc('#b9bec2'), dark=hexc('#29292b'), wood=hexc('#7a5234'), wood2=hexc('#9a6e44'), white=hexc('#e6e3da'),
    red=hexc('#b3322a'), blue=hexc('#2f5f9c'), green=hexc('#3e7a3a'), leaf=hexc('#4f8a3a'), yellow=hexc('#d9b23a'),
    orange=hexc('#d9782e'), pink=hexc('#d98a8a'), brown=hexc('#6a4028'), cream=hexc('#e8dcb8'), gold=hexc('#d8b040'),
    silver=hexc('#cfd3d6'), black=hexc('#1b1b1d'), glass=hexc('#5d7f8a'), coal=hexc('#e0562a'), tan=hexc('#c99a5a'),
)
PLASTIC = [C['red'], C['blue'], hexc('#2f8a5a'), hexc('#d9a02a')]
BRIGHT = [C['red'], C['blue'], C['yellow'], C['green'], C['orange'], hexc('#8a4ab0'), C['white'], hexc('#2aa0b0')]


class F:
    """Vẽ trong khung cục bộ của mặt tiền."""
    def __init__(self, vis, M):
        self.vis, self.M = vis, M
    def box(self, c, s, col, mat='env', skip=()):
        # Hộp nhỏ nằm trên kệ / sát tường: bỏ mặt đáy và mặt sau (không bao giờ thấy)
        if not skip and max(s) < 0.45 and c[1] - s[1]/2 > 0.2: skip = ('-y', '-z')
        self.vis.box(c, s, col, M=self.M, mat=mat, skip=skip)
    # Vật nhỏ (hũ, ly, quả…) dùng ít mặt: nhìn ở cự ly chơi không khác, map nhẹ hơn nhiều
    def cyl(self, p0, p1, r, col, r1=None, seg=8, mat='env', caps=True):
        rr = max(r, r1 or 0)
        seg = 5 if rr < 0.06 else 6 if rr < 0.13 else min(seg, 10)
        self.vis.cyl(p0, p1, r, col, r1=r1, seg=seg, M=self.M, mat=mat, caps=caps)
    def sph(self, c, r, col, seg=6, rings=4, mat='env', sy=1.0):
        if r < 0.13: seg, rings = 5, 3
        self.vis.sphere(c, r, col, seg=min(seg, 7), rings=min(rings, 4), M=self.M, mat=mat, sy=sy)


# ------------------------------------------------------------------ mảnh dùng chung
def shelves(f, x0, x1, ys, depth, col=None, z0=0.04):
    """Giá kệ sát tường: hai thanh đứng + các tấm ngang ở độ cao ys."""
    col = col or C['wood']
    w = x1 - x0; xc = (x0 + x1)/2; zc = z0 + depth/2
    for x in (x0 + 0.02, x1 - 0.02): f.box((x, ys[-1]/2 + 0.05, zc), (0.04, ys[-1] + 0.1, depth), shade(col, 0.8))
    for y in ys: f.box((xc, y, zc), (w, 0.03, depth), col)

def fill_row(f, rr, x0, x1, y, z, fn, step):
    x = x0 + step/2
    while x < x1 - step/2 + 1e-6:
        fn(x, y, z); x += step

def stool(f, x, z, col, h=0.42):
    f.box((x, h - 0.02, z), (0.28, 0.04, 0.28), col)
    f.cyl((x, 0.0, z), (x, h - 0.04, z), 0.15, col, r1=0.12, seg=6, caps=False)

def low_table(f, x, z, w=0.55, d=0.45, h=0.5, col=None):
    col = col or C['inox']
    f.box((x, h, z), (w, 0.03, d), col, 'metal')
    for sx in (-1, 1):
        for sz in (-1, 1): f.box((x + sx*(w/2 - 0.03), h/2, z + sz*(d/2 - 0.03)), (0.025, h, 0.025), col, 'metal', skip=('-y', '+y'))

def cabinet(f, x, y, w, h, d, z, frame=None):
    """Tủ kính: chỉ dựng khung (kính đục sẽ che hàng), đáy + nóc."""
    frame = frame or C['inox']
    f.box((x, y + 0.015, z), (w, 0.03, d), frame, 'metal')
    f.box((x, y + h - 0.015, z), (w, 0.03, d), frame, 'metal')
    for sx in (-1, 1):
        for sz in (-1, 1): f.box((x + sx*(w/2 - 0.015), y + h/2, z + sz*(d/2 - 0.015)), (0.03, h, 0.03), frame, 'metal', skip=('-y', '+y'))

def bowl_stack(f, x, y, z, n=4, col=None):
    col = col or C['white']
    for i in range(n): f.cyl((x, y + i*0.045, z), (x, y + i*0.045 + 0.05, z), 0.085, col, r1=0.11, seg=8)

def glasses(f, x0, y, z, n, col):
    for i in range(n):
        x = x0 + i*0.11
        f.cyl((x, y, z), (x, y + 0.12, z), 0.035, C['glass'], r1=0.042, seg=6, mat='glass')
        f.cyl((x, y + 0.005, z), (x, y + 0.08, z), 0.036, col, r1=0.04, seg=6)

def stove_pot(f, x, z, r=0.27, h=0.55, col=None):
    f.box((x, 0.2, z), (2*r + 0.06, 0.4, 2*r + 0.06), C['dark'], 'metal')
    f.cyl((x, 0.4, z), (x, 0.4 + h, z), r, col or C['inox'], seg=12, mat='metal')
    f.cyl((x, 0.4 + h, z), (x, 0.43 + h, z), r + 0.01, shade(col or C['inox'], 0.8), seg=12, mat='metal')
    f.box((x + r*0.6, 0.4 + h + 0.15, z), (0.02, 0.35, 0.02), C['dark'], 'metal')   # cán muôi

def menu_board(f, x, y, rr):
    f.box((x, y, 0.03), (0.7, 0.5, 0.03), C['black'])
    for k in range(4): f.box((x - 0.05, y + 0.15 - k*0.1, 0.05), (0.45, 0.035, 0.01), rr.choice([C['white'], C['yellow']]))


# ------------------------------------------------------------------ các loại hàng (trả về (độ nhô z, chiều cao) cho hộp va chạm)
def k_pho(f, rr):
    f.box((-0.85, 0.42, 0.33), (1.3, 0.84, 0.55), C['inox'], 'metal')                     # tủ bán phở
    cabinet(f, -0.85, 0.84, 1.3, 0.42, 0.5, 0.33)
    f.box((-1.2, 0.9, 0.33), (0.36, 0.09, 0.3), C['white'])                               # bánh phở / bún
    f.box((-0.82, 0.89, 0.33), (0.3, 0.07, 0.3), C['pink'])                               # thịt bò tái
    f.box((-0.82, 0.95, 0.33), (0.22, 0.05, 0.22), C['brown'])                            # thịt chín
    for k in range(4): f.sph((-0.5 + (k % 2)*0.1, 0.92, 0.25 + (k // 2)*0.14), 0.07, C['leaf'], seg=5, rings=3)   # rau thơm
    bowl_stack(f, -1.3, 1.27, 0.33, 4); bowl_stack(f, -1.05, 1.27, 0.33, 3)
    stove_pot(f, 0.35, 0.38)                                                              # nồi nước dùng
    low_table(f, 1.3, 0.38); stool(f, 0.86, 0.45, rr.choice(PLASTIC)); stool(f, 1.3, 0.82, rr.choice(PLASTIC))
    bowl_stack(f, 1.3, 0.52, 0.32, 2)
    return 0.98, 1.4

def k_grill(f, rr):
    # bếp than dài, que thịt nướng
    for sx in (-1.45, -0.35): f.box((sx, 0.33, 0.35), (0.04, 0.66, 0.04), C['dark'], 'metal', skip=('-y',))
    f.box((-0.9, 0.7, 0.35), (1.2, 0.1, 0.36), C['dark'], 'metal')
    f.box((-0.9, 0.76, 0.35), (1.1, 0.03, 0.28), C['coal'], 'lamp_red')
    f.box((-0.9, 0.8, 0.35), (1.15, 0.01, 0.32), C['inox'], 'metal', skip=('-y',))       # vỉ nướng
    for sx in (-1.45, -0.35):
        for sz in (0.21, 0.49): f.box((sx, 0.775, sz), (0.03, 0.05, 0.03), C['inox'], 'metal')   # chân đỡ vỉ
    for k in range(8): f.box((-1.35 + k*0.13, 0.83, 0.35), (0.07, 0.045, 0.3), rr.choice([C['brown'], hexc('#8a4a2a')]))   # thịt / chả trên vỉ
    # quầy cơm / bún, khay đồ ăn
    f.box((0.45, 0.4, 0.3), (0.9, 0.8, 0.5), C['wood2'])
    for k, col in enumerate([C['white'], C['pink'], C['leaf'], C['yellow']]):
        f.box((0.15 + (k % 2)*0.42, 0.83, 0.2 + (k // 2)*0.2), (0.36, 0.05, 0.17), col)
    stool(f, 1.25, 0.45, rr.choice(PLASTIC)); stool(f, 1.25, 0.85, rr.choice(PLASTIC))
    return 1.0, 1.0

def k_fry(f, rr):
    # chảo dầu / khuôn bánh xèo trên bếp, khay đồ chiên
    f.box((-0.7, 0.35, 0.35), (1.4, 0.7, 0.5), C['inox'], 'metal')
    for x in (-1.1, -0.65, -0.2):
        f.cyl((x, 0.7, 0.35), (x, 0.74, 0.35), 0.06, C['dark'], seg=8, mat='metal')
        f.cyl((x, 0.74, 0.35), (x, 0.82, 0.35), 0.17, C['black'], r1=0.2, seg=12, mat='metal')
        f.cyl((x, 0.76, 0.35), (x, 0.79, 0.35), 0.15, rr.choice([C['yellow'], C['orange'], C['tan']]), seg=10)
    cabinet(f, 0.65, 0.75, 0.8, 0.4, 0.45, 0.3)
    f.box((0.65, 0.375, 0.3), (0.8, 0.75, 0.45), C['wood2'])
    for k in range(6): f.sph((0.4 + (k % 3)*0.25, 0.82, 0.22 + (k // 3)*0.16), 0.06, rr.choice([C['orange'], C['tan'], C['yellow']]), seg=5, rings=3)
    stool(f, 1.35, 0.7, rr.choice(PLASTIC))
    return 0.9, 1.2

def k_hotpot(f, rr):
    # hai bàn lẩu, nồi lẩu trên bếp ga, ghế nhựa
    for x in (-0.85, 0.75):
        low_table(f, x, 0.42, w=0.75, d=0.55, h=0.55)
        f.box((x, 0.6, 0.42), (0.3, 0.07, 0.3), C['dark'], 'metal')
        f.cyl((x, 0.63, 0.42), (x, 0.8, 0.42), 0.17, C['inox'], seg=12, mat='metal')
        f.cyl((x, 0.79, 0.42), (x, 0.8, 0.42), 0.16, rr.choice([C['red'], C['orange']]), seg=12)
        for sx in (-0.3, 0.3): bowl_stack(f, x + sx, 0.57, 0.3, 1)
        stool(f, x - 0.5, 0.42, rr.choice(PLASTIC)); stool(f, x + 0.5, 0.42, rr.choice(PLASTIC))
    f.box((1.5, 0.35, 0.2), (0.25, 0.7, 0.25), C['white'], 'metal')                      # thùng đá
    return 0.75, 0.95

def k_coffee(f, rr, tea=False):
    f.box((-0.8, 0.45, 0.3), (1.4, 0.9, 0.48), C['wood'])                                 # quầy
    f.box((-0.8, 0.92, 0.3), (1.45, 0.04, 0.52), C['wood2'])
    if tea:
        f.cyl((-1.2, 0.94, 0.3), (-1.2, 1.18, 0.3), 0.1, C['white'], seg=10)               # ấm trà
        for k in range(3): f.cyl((-0.7 + k*0.18, 0.94, 0.3), (-0.7 + k*0.18, 1.12, 0.3), 0.07, C['glass'], seg=8, mat='glass')  # lọ hướng dương, kẹo lạc
        for k in range(3): f.cyl((-0.7 + k*0.18, 0.94, 0.3), (-0.7 + k*0.18, 1.05, 0.3), 0.068, rr.choice([C['tan'], C['brown'], C['yellow']]), seg=8)
        glasses(f, -0.35, 0.94, 0.25, 3, C['yellow'])
    else:
        f.box((-1.1, 1.12, 0.3), (0.4, 0.36, 0.36), C['inox'], 'metal')                   # máy pha / nồi nước sôi
        for k in range(5): f.cyl((-0.75 + k*0.1, 0.94, 0.38), (-0.75 + k*0.1, 1.04, 0.38), 0.03, C['inox'], r1=0.04, seg=6, mat='metal')  # phin
        glasses(f, -0.75, 0.94, 0.22, 5, C['brown'])
    menu_board(f, -0.8, 1.7, rr)
    for x in (0.35, 0.85, 1.35): stool(f, x, 0.62, rr.choice(PLASTIC), h=0.3)
    low_table(f, 0.85, 0.25, w=0.9, d=0.35, h=0.42, col=C['wood2'])
    glasses(f, 0.7, 0.44, 0.25, 3, C['brown'] if not tea else C['yellow'])
    return 0.8, 1.3

def k_tea(f, rr): return k_coffee(f, rr, tea=True)

def k_juice(f, rr):
    # quầy sinh tố / trà sữa: máy xay, ly màu, rổ trái cây
    f.box((-0.5, 0.45, 0.3), (2.0, 0.9, 0.48), C['white'], 'metal')
    f.box((-0.5, 0.6, 0.545), (1.9, 0.3, 0.01), rr.choice([C['pink'], C['orange'], hexc('#5ab0a0')]))
    for x in (-1.3, -1.0):
        f.cyl((x, 0.9, 0.3), (x, 1.0, 0.3), 0.08, C['dark'], seg=8)
        f.cyl((x, 1.0, 0.3), (x, 1.28, 0.3), 0.07, C['glass'], r1=0.09, seg=8, mat='glass')
        f.cyl((x, 1.0, 0.3), (x, 1.12, 0.3), 0.072, rr.choice([C['orange'], C['pink'], C['green']]), seg=8)
    for k in range(6):
        x = -0.6 + k*0.13
        f.cyl((x, 0.9, 0.32), (x, 1.08, 0.32), 0.04, rr.choice([C['orange'], C['pink'], C['yellow'], C['green'], C['tan']]), r1=0.05, seg=8)
        f.cyl((x, 1.08, 0.32), (x, 1.11, 0.32), 0.05, C['white'], seg=8)
    for k in range(5): f.sph((0.1 + k*0.1, 0.96, 0.42), 0.06, rr.choice([C['orange'], C['yellow'], C['green'], C['red']]), seg=5, rings=3)
    menu_board(f, -0.5, 1.75, rr)
    stool(f, 1.2, 0.4, rr.choice(PLASTIC), h=0.3); stool(f, 1.2, 0.8, rr.choice(PLASTIC), h=0.3)
    return 0.95, 1.3

def k_sugarcane(f, rr):
    # máy ép mía + bó mía dựng, ly nước mía
    f.box((-0.6, 0.45, 0.32), (0.9, 0.9, 0.5), C['inox'], 'metal')
    f.box((-0.6, 1.05, 0.32), (0.6, 0.3, 0.4), C['inox'], 'metal')
    f.cyl((-0.95, 1.05, 0.32), (-0.88, 1.05, 0.32), 0.18, C['red'], seg=12, mat='metal')     # bánh đà
    for k in range(9):
        x = -1.5 + (k % 3)*0.06; z = 0.15 + (k // 3)*0.06
        f.cyl((x, 0.0, z), (x + 0.03, 1.9, z + 0.02), 0.022, rr.choice([hexc('#6a8a3a'), hexc('#8a6a3a'), hexc('#7a7a3a')]), seg=5)
    glasses(f, 0.05, 0.9, 0.3, 4, hexc('#c9d08a'))
    f.box((0.25, 0.45, 0.3), (0.6, 0.9, 0.45), C['white'], 'metal')
    for x in (0.95, 1.35): stool(f, x, 0.55, rr.choice(PLASTIC), h=0.3)
    return 0.75, 1.95

def k_che(f, rr, ice=False):
    # tủ kính các nồi chè / hũ kem nhiều màu
    f.box((-0.55, 0.42, 0.32), (1.9, 0.84, 0.52), C['white'], 'metal')
    cabinet(f, -0.55, 0.84, 1.9, 0.38, 0.48, 0.32)
    for k in range(12):
        x = -1.35 + (k % 6)*0.32; z = 0.22 + (k // 6)*0.2
        if ice: f.box((x, 0.92, z), (0.26, 0.12, 0.16), rr.choice([C['white'], C['pink'], C['green'], C['yellow'], C['brown']]))
        else:
            f.cyl((x, 0.86, z), (x, 1.0, z), 0.1, C['inox'], seg=8, mat='metal')
            f.cyl((x, 0.99, z), (x, 1.0, z), 0.09, rr.choice([C['green'], C['yellow'], C['brown'], C['pink'], C['white'], C['red']]), seg=8)
    glasses(f, -0.05, 1.22, 0.32, 4, C['pink'])                                   # ly chè trên nóc tủ
    stool(f, 1.0, 0.8, rr.choice(PLASTIC), h=0.3); stool(f, 1.4, 0.55, rr.choice(PLASTIC), h=0.3)
    return 0.98, 1.4

def k_icecream(f, rr): return k_che(f, rr, ice=True)

def k_beer(f, rr):
    # bom bia hơi, két bia, bàn ghế nhựa thấp
    for x in (-1.35, -0.95):
        f.cyl((x, 0.0, 0.3), (x, 0.62, 0.3), 0.2, C['silver'], seg=12, mat='metal')
        f.cyl((x, 0.62, 0.3), (x, 0.66, 0.3), 0.06, C['dark'], seg=8, mat='metal')
    for i in range(4):
        x = -0.45 + (i % 2)*0.45; y = 0.16 + (i // 2)*0.32
        col = rr.choice([hexc('#2f6a3a'), hexc('#c9a02a'), hexc('#2f4f8a')])
        f.box((x, y, 0.25), (0.42, 0.3, 0.32), col)
        for k in range(4): f.cyl((x - 0.15 + k*0.1, y + 0.15, 0.25), (x - 0.15 + k*0.1, y + 0.24, 0.25), 0.025, hexc('#6a4a1a'), seg=5, mat='glass')
    low_table(f, 0.95, 0.45, w=0.7, d=0.5, h=0.42, col=C['blue'])
    glasses(f, 0.8, 0.44, 0.4, 3, C['yellow'])
    f.box((0.95, 0.45, 0.48), (0.25, 0.04, 0.2), C['tan'])                                 # đĩa lạc
    stool(f, 0.45, 0.5, rr.choice(PLASTIC), h=0.28); stool(f, 1.45, 0.5, rr.choice(PLASTIC), h=0.28)
    return 0.8, 0.7

def k_rolls(f, rr):
    # bàn bày cuốn / bánh tráng: khay, rổ rau, xấp bánh tráng
    f.box((-0.5, 0.4, 0.32), (2.0, 0.8, 0.55), C['wood2'])
    for k in range(6):
        x = -1.25 + k*0.3
        f.box((x, 0.82, 0.25), (0.26, 0.03, 0.2), C['white'])
        for j in range(3): f.cyl((x - 0.08 + j*0.08, 0.86, 0.25), (x - 0.08 + j*0.08, 0.86, 0.33), 0.03, rr.choice([C['cream'], C['white'], hexc('#e0c8b0')]), seg=6)
    for k in range(3): f.sph((-1.1 + k*0.35, 0.86, 0.45), 0.1, C['leaf'], seg=6, rings=3, sy=0.6)
    for k in range(5): f.cyl((0.4, 0.8 + k*0.012, 0.45), (0.4, 0.81 + k*0.012, 0.45), 0.13, C['cream'], seg=10)
    stool(f, 1.0, 0.5, rr.choice(PLASTIC), h=0.3); stool(f, 1.4, 0.75, rr.choice(PLASTIC), h=0.3)
    return 0.92, 1.0

def k_banhmi(f, rr):
    # tủ kính đầy ổ bánh mì + chả, pate
    f.box((-0.4, 0.42, 0.32), (1.8, 0.84, 0.52), C['wood2'])
    cabinet(f, -0.4, 0.84, 1.8, 0.5, 0.48, 0.32, frame=C['red'])
    for k in range(14):
        x = -1.15 + (k % 7)*0.23; y = 0.92 + (k // 7)*0.1
        f.cyl((x - 0.1, y, 0.3), (x + 0.1, y, 0.3), 0.045, C['tan'], seg=6)
    for k, col in enumerate([C['pink'], C['brown'], hexc('#c9905a')]): f.box((0.0 + k*0.18, 1.37, 0.38), (0.15, 0.06, 0.15), col)   # trên nóc tủ
    f.box((1.1, 0.5, 0.35), (0.5, 0.06, 0.4), C['inox'], 'metal'); f.box((1.1, 0.25, 0.35), (0.06, 0.5, 0.06), C['inox'], 'metal')
    return 0.6, 1.4

def k_xoi(f, rr, steamer=False):
    # nồi xôi / nồi hấp bánh cuốn, bánh giò trên quầy
    f.box((-0.6, 0.4, 0.32), (1.6, 0.8, 0.52), C['wood'])
    if steamer:
        f.cyl((-1.0, 0.8, 0.32), (-1.0, 1.0, 0.32), 0.22, C['inox'], seg=12, mat='metal')
        f.cyl((-1.0, 1.0, 0.32), (-1.0, 1.02, 0.32), 0.21, C['white'], seg=12, mat='cloth')    # tấm vải tráng bánh
        for k in range(6): f.box((-0.35 + (k % 3)*0.25, 0.85, 0.25 + (k // 3)*0.17), (0.2, 0.08, 0.13), rr.choice([C['white'], C['leaf']]))
    else:
        for k, col in enumerate([C['yellow'], C['white'], hexc('#8a3a6a')]):
            x = -1.15 + k*0.4
            f.cyl((x, 0.8, 0.32), (x, 0.98, 0.32), 0.16, C['inox'], seg=10, mat='metal')
            f.sph((x, 0.98, 0.32), 0.15, col, seg=8, rings=3, sy=0.4)
        f.box((0.05, 0.82, 0.32), (0.3, 0.04, 0.3), C['leaf'])                                # lá chuối
    bowl_stack(f, 0.1, 0.84, 0.32, 3)
    stool(f, 0.8, 0.45, rr.choice(PLASTIC), h=0.3); stool(f, 1.3, 0.45, rr.choice(PLASTIC), h=0.3)
    return 0.65, 1.1

def k_steamer(f, rr): return k_xoi(f, rr, steamer=True)

def k_snail(f, rr):
    # thau ốc trên kệ thấp, đĩa ốc
    f.box((-0.4, 0.3, 0.35), (2.2, 0.6, 0.55), C['wood2'])
    for k in range(5):
        x = -1.25 + k*0.42
        f.cyl((x, 0.6, 0.35), (x, 0.72, 0.35), 0.17, rr.choice([C['red'], C['blue'], C['inox']]), r1=0.2, seg=10)
        for j in range(5): f.sph((x - 0.1 + (j % 3)*0.1, 0.73, 0.3 + (j // 3)*0.1), 0.045, rr.choice([hexc('#3a3428'), hexc('#6a5a3a'), hexc('#c9b08a')]), seg=5, rings=3)
    stool(f, 1.35, 0.5, rr.choice(PLASTIC), h=0.3)
    return 0.7, 0.8

def k_jars(f, rr, cakes=False):
    # kệ hũ ô mai / hộp bánh cốm
    shelves(f, -1.55, 1.55, [0.5, 0.95, 1.4, 1.85], 0.38)
    for y in (0.5, 0.95, 1.4, 1.85):
        if cakes:
            fill_row(f, rr, -1.5, 1.5, y, 0.23, lambda x, yy, z: f.box((x, yy + 0.07, z), (0.2, 0.12, 0.2), rr.choice([hexc('#4f8a3a'), C['red'], C['yellow']])), 0.25)
        else:
            def jar(x, yy, z):
                f.cyl((x, yy + 0.015, z), (x, yy + 0.22, z), 0.08, C['glass'], seg=8, mat='glass')
                f.cyl((x, yy + 0.02, z), (x, yy + 0.16, z), 0.077, rr.choice([hexc('#8a3a2a'), hexc('#c96a2a'), hexc('#6a2a3a'), C['yellow'], hexc('#5a6a2a')]), seg=8)
                f.cyl((x, yy + 0.22, z), (x, yy + 0.25, z), 0.06, C['red'], seg=8)
            fill_row(f, rr, -1.5, 1.5, y, 0.23, jar, 0.22)
    f.box((0.0, 0.25, 0.6), (1.6, 0.5, 0.35), C['wood2'])                                  # bàn trưng bày ngoài
    for k in range(6): f.box((-0.62 + k*0.25, 0.55, 0.6), (0.2, 0.1, 0.25), rr.choice([C['red'], C['yellow'], hexc('#4f8a3a')]))
    return 0.8, 2.0

def k_cakes(f, rr): return k_jars(f, rr, cakes=True)

def k_fruit(f, rr):
    # sạp trái cây nhiều tầng, buồng chuối treo
    for i, (y, z) in enumerate([(0.3, 0.75), (0.6, 0.5), (0.9, 0.25)]):
        f.box((0.0, y - 0.03, z), (3.1, 0.06, 0.28), C['wood'])
        f.box((0.0, (y - 0.06)/2, z), (3.0, y - 0.06, 0.2), shade(C['wood'], 0.75))
        for k in range(8):
            x = -1.35 + k*0.385
            col = rr.choice([C['orange'], C['yellow'], C['green'], C['red'], hexc('#6a2a5a'), hexc('#9ac95a')])
            f.cyl((x, y, z), (x, y + 0.08, z), 0.15, hexc('#a8844f'), r1=0.17, seg=8)
            for j in range(4): f.sph((x - 0.06 + (j % 2)*0.12, y + 0.12 + (j // 2)*0.05, z - 0.04 + (j % 2)*0.06), 0.07, col, seg=5, rings=3)
    f.box((0.0, 2.25, 0.4), (3.0, 0.04, 0.04), C['dark'], 'metal')
    for x in (-1.48, 1.48): f.box((x, 2.25, 0.2), (0.04, 0.04, 0.42), C['dark'], 'metal')       # giá bắt vào tường
    for x in (-1.0, 0.0, 1.0):
        f.box((x, 2.25 - 0.22, 0.4), (0.02, 0.44, 0.02), C['dark'])
        for j in range(6): f.cyl((x - 0.1 + (j % 3)*0.1, 1.85 - (j // 3)*0.15, 0.4), (x - 0.12 + (j % 3)*0.1, 1.72 - (j // 3)*0.15, 0.44), 0.035, C['yellow'], seg=5)
    return 0.92, 2.3

def k_grocery(f, rr):
    # kệ tạp hóa kín tường: hộp, chai, gói; két nước + bao gạo phía trước
    shelves(f, -1.55, 1.55, [0.45, 0.85, 1.25, 1.65, 2.05], 0.4, col=hexc('#8a8f94'))
    for y in (0.45, 0.85, 1.25, 1.65, 2.05):
        def item(x, yy, z):
            k = rr.random()
            if k < 0.4: f.box((x, yy + 0.1, z), (0.16, 0.18, 0.22), rr.choice(BRIGHT))
            elif k < 0.75:
                col = rr.choice([hexc('#2a8a3a'), hexc('#c92a2a'), hexc('#2a5ac9'), hexc('#6a3a1a')])
                for d in (-0.04, 0.04): f.cyl((x + d, yy + 0.015, z), (x + d, yy + 0.25, z), 0.035, col, seg=6)
            else: f.box((x, yy + 0.08, z), (0.17, 0.14, 0.12), rr.choice(BRIGHT))
        fill_row(f, rr, -1.5, 1.5, y, 0.24, item, 0.2)
    for i in range(3):
        col = rr.choice([C['red'], hexc('#2a6a3a'), C['blue']])
        f.box((-1.15 + i*0.45, 0.15, 0.68), (0.42, 0.3, 0.3), col)
        for k in range(4): f.cyl((-1.3 + i*0.45 + k*0.1, 0.3, 0.68), (-1.3 + i*0.45 + k*0.1, 0.42, 0.68), 0.03, hexc('#c9a03a'), seg=5)
    for i in range(2): f.box((0.75 + i*0.5, 0.22, 0.68), (0.45, 0.44, 0.35), hexc('#d8d0b8'))   # bao gạo
    return 0.9, 2.2

def k_pharmacy(f, rr):
    # dấu thập xanh, kệ trắng nhiều hộp thuốc nhỏ, quầy kính
    shelves(f, -1.55, 1.55, [0.95, 1.3, 1.65, 2.0], 0.3, col=C['white'])
    for y in (0.95, 1.3, 1.65, 2.0):
        fill_row(f, rr, -1.5, 1.5, y, 0.19, lambda x, yy, z: f.box((x, yy + 0.07, z), (0.11, 0.12, 0.16), rr.choice([C['white'], hexc('#5a9ad9'), hexc('#d95a5a'), hexc('#5ad98a'), C['yellow']])), 0.13)
    f.box((0.0, 0.42, 0.55), (2.6, 0.84, 0.4), C['white'], 'metal')
    cabinet(f, 0.0, 0.0, 2.6, 0.84, 0.4, 0.55, frame=C['silver'])
    for k in range(10): f.box((-1.1 + k*0.24, 0.5, 0.55), (0.14, 0.1, 0.2), rr.choice([hexc('#5a9ad9'), C['white'], hexc('#5ad98a')]))
    f.box((1.05, 1.05, 0.55), (0.12, 0.42, 0.06), hexc('#2aa05a'))                   # dấu thập xanh đứng trên quầy
    f.box((1.05, 1.05, 0.55), (0.42, 0.12, 0.06), hexc('#2aa05a'))
    return 0.85, 2.1

def k_gold(f, rr, silver=False):
    # nền đỏ, tủ kính đèn ấm, trang sức vàng / bạc (màu trầm, đèn dịu để không chói giữa phố)
    f.box((0.0, 1.5, 0.03), (3.2, 1.3, 0.02), hexc('#7a1616'))
    item = hexc('#a9a49b') if silver else hexc('#a8842e')
    frame = hexc('#8c7030')
    for x in (-0.8, 0.8):
        f.box((x, 0.4, 0.45), (1.4, 0.8, 0.5), hexc('#5a1a14'))
        cabinet(f, x, 0.8, 1.4, 0.35, 0.5, 0.45, frame=frame)
        f.box((x, 0.83, 0.45), (1.3, 0.02, 0.44), hexc('#c8b890'), 'lamp_dim')
        for k in range(10):
            xx = x - 0.55 + (k % 5)*0.27; zz = 0.33 + (k // 5)*0.22
            if k % 3: f.cyl((xx, 0.85, zz), (xx, 0.87, zz), 0.07, item, seg=10, mat='metal')
            else: f.box((xx, 0.88, zz), (0.12, 0.06, 0.1), item, 'metal')
    for k in range(5): f.box((-1.2 + k*0.6, 1.5, 0.05), (0.35, 0.5, 0.02), item, 'metal')   # khay treo dây chuyền
    return 0.72, 1.2

def k_silver(f, rr): return k_gold(f, rr, silver=True)

def hanger_rail(f, rr, x0, x1, y, z, kind='shirt'):
    f.box(((x0 + x1)/2, y, z), (x1 - x0, 0.03, 0.03), C['inox'], 'metal')
    for x in (x0, x1): f.box((x, y/2, z), (0.03, y, 0.03), C['inox'], 'metal', skip=('-y', '+y'))
    n = int((x1 - x0)/0.13)
    for i in range(n):
        x = x0 + 0.07 + i*0.13
        col = rr.choice(BRIGHT + [hexc('#2a2a4a'), hexc('#e8c8d8')])
        if kind == 'aodai': f.box((x, y - 0.715, z), (0.04, 1.4, 0.36), col, 'cloth')
        else: f.box((x, y - 0.355, z), (0.04, 0.68, 0.42), col, 'cloth')

def mannequin(f, x, z, col):
    f.cyl((x, 0.0, z), (x, 0.06, z), 0.15, C['dark'], seg=8)
    f.box((x, 0.4, z), (0.03, 0.75, 0.03), C['dark'], 'metal')
    f.cyl((x, 0.75, z), (x, 1.45, z), 0.16, col, r1=0.13, seg=8, mat='cloth')                  # thân áo
    f.box((x, 0.95, z), (0.42, 0.95, 0.03), col, 'cloth')                                     # tà áo dài
    f.cyl((x, 1.44, z), (x, 1.5, z), 0.04, hexc('#e0d0c0'), seg=6)                         # cổ
    f.sph((x, 1.58, z), 0.1, hexc('#e0d0c0'), seg=6, rings=4)

def k_clothes(f, rr):
    hanger_rail(f, rr, -1.5, 0.3, 1.7, 0.3)
    shelves(f, 0.5, 1.55, [0.9, 1.4, 1.9], 0.3)
    for y in (0.9, 1.4, 1.9):
        fill_row(f, rr, 0.55, 1.5, y, 0.19, lambda x, yy, z: f.box((x, yy + 0.06, z), (0.22, 0.1, 0.24), rr.choice(BRIGHT)), 0.25)
    mannequin(f, 0.9, 0.62, rr.choice(BRIGHT))
    return 0.82, 1.9

def k_silk(f, rr):
    # súc lụa nhiều màu trên kệ + hai ma-nơ-canh mặc áo dài
    shelves(f, -1.55, 0.2, [0.6, 1.05, 1.5, 1.95], 0.4)
    for y in (0.6, 1.05, 1.5, 1.95):
        for k in range(5):
            x = -1.4 + k*0.33
            f.cyl((x, y + 0.08, 0.06), (x, y + 0.08, 0.4), 0.075, rr.choice(BRIGHT + [hexc('#e8c8d8'), hexc('#c9d8e8')]), seg=8, mat='cloth')
    mannequin(f, 0.6, 0.45, rr.choice([C['red'], hexc('#e8c8d8'), C['blue']]))
    mannequin(f, 1.2, 0.45, rr.choice([C['yellow'], hexc('#c9d8e8'), hexc('#8a2a4a')]))
    return 0.65, 2.0

def k_tailor(f, rr):
    hanger_rail(f, rr, -1.5, -0.2, 1.9, 0.3, kind='aodai')
    mannequin(f, 0.25, 0.45, rr.choice(BRIGHT)); mannequin(f, 0.75, 0.45, hexc('#2a2a3a'))
    f.box((1.25, 0.4, 0.35), (0.6, 0.8, 0.5), C['wood'])                                     # bàn may
    f.box((1.25, 0.88, 0.35), (0.35, 0.16, 0.18), C['black'], 'metal')                       # máy may
    for k in range(3): f.cyl((1.0 + k*0.12, 0.8, 0.55), (1.0 + k*0.12, 0.8, 0.7), 0.04, rr.choice(BRIGHT), seg=6, mat='cloth')
    return 0.75, 1.9

def k_shoes(f, rr):
    # tường giày dép: từng đôi trên kệ nghiêng
    shelves(f, -1.55, 1.55, [0.3, 0.65, 1.0, 1.35, 1.7, 2.05], 0.32)
    for y in (0.3, 0.65, 1.0, 1.35, 1.7, 2.05):
        def pair(x, yy, z):
            col = rr.choice([C['black'], C['brown'], C['white'], C['red'], C['tan'], C['blue']])
            for d in (-0.045, 0.045): f.box((x + d, yy + 0.05, z), (0.075, 0.07, 0.24), col)
        fill_row(f, rr, -1.5, 1.5, y, 0.2, pair, 0.24)
    f.box((0.0, 0.18, 0.55), (1.4, 0.36, 0.35), C['wood2'])
    for k in range(4): f.box((-0.5 + k*0.33, 0.4, 0.55), (0.1, 0.08, 0.25), rr.choice([C['black'], C['red'], C['tan']]))
    return 0.75, 2.1

def k_lantern(f, rr):
    # đèn lồng treo kín cửa, đèn ông sao, mặt nạ, đồ chơi Trung thu
    f.box((0.0, 2.3, 0.35), (3.2, 0.04, 0.04), C['dark'], 'metal')
    for x in (-1.58, 1.58): f.box((x, 2.3, 0.175), (0.04, 0.04, 0.37), C['dark'], 'metal')       # giá bắt vào tường
    for i in range(9):
        x = -1.45 + i*0.36; y = 1.75 + (i % 2)*0.18
        col = rr.choice([C['red'], C['yellow'], C['orange'], hexc('#2a6ab0'), hexc('#b02a6a')])
        f.box((x, (y + 0.22 + 2.3)/2, 0.35), (0.01, 2.3 - y - 0.22, 0.01), C['dark'])            # dây treo tới nắp đèn
        f.sph((x, y, 0.35), 0.16, col, seg=8, rings=5, mat='lamp_red' if col == C['red'] else 'env', sy=1.2)
        f.cyl((x, y + 0.18, 0.35), (x, y + 0.22, 0.35), 0.06, C['gold'], seg=6, mat='metal')
        f.cyl((x, y - 0.22, 0.35), (x, y - 0.18, 0.35), 0.06, C['gold'], seg=6, mat='metal')
    for i in range(4):                                                                          # đèn ông sao (5 cánh phẳng)
        x = -1.2 + i*0.8
        for a in range(5):
            f.vis.box((0, 0.12, 0), (0.06, 0.24, 0.01), rr.choice([C['red'], C['yellow']]), M=f.M @ mat4((x, 1.1, 0.06), quat_axis([0, 0, 1], a*72)), mat='cloth')
    f.box((0.0, 0.3, 0.45), (2.6, 0.6, 0.45), C['wood2'])
    for k in range(8): f.box((-1.1 + k*0.31, 0.68, 0.45), (0.22, 0.16, 0.02), rr.choice(BRIGHT), 'cloth')   # mặt nạ giấy
    return 0.7, 2.3

def k_pottery(f, rr):
    # bình gốm men lam / nâu trên kệ và dưới đất
    shelves(f, -1.55, 1.55, [0.8, 1.4, 2.0], 0.38)
    def vase(x, y, z, s=1.0):
        col = rr.choice([hexc('#2a4a8a'), hexc('#e8e4d8'), hexc('#8a5a2a'), hexc('#3a6a5a'), hexc('#c9b08a')])
        f.cyl((x, y, z), (x, y + 0.12*s, z), 0.06*s, col, r1=0.11*s, seg=10)
        f.cyl((x, y + 0.12*s, z), (x, y + 0.26*s, z), 0.11*s, col, r1=0.05*s, seg=10)
        f.cyl((x, y + 0.26*s, z), (x, y + 0.32*s, z), 0.04*s, col, r1=0.06*s, seg=8)
    for y in (0.8, 1.4, 2.0): fill_row(f, rr, -1.5, 1.5, y + 0.015, 0.23, vase, 0.3)
    for k in range(5): vase(-1.2 + k*0.6, 0.0, 0.6, s=2.0)                                    # chum lớn
    return 0.85, 2.1

def k_bronze(f, rr):
    # đồ đồng, đồ cổ: lư hương, chân nến, tượng trên kệ
    shelves(f, -1.55, 1.55, [0.7, 1.25, 1.8], 0.38, col=hexc('#4a2a1a'))
    brass = [hexc('#b08a3a'), hexc('#8a6a2a'), hexc('#c9a04a'), hexc('#6a5030')]
    def piece(x, y, z):
        col = rr.choice(brass); k = rr.random()
        if k < 0.35:                                                                          # lư hương 3 chân
            f.cyl((x, y + 0.06, z), (x, y + 0.2, z), 0.11, col, r1=0.09, seg=8, mat='metal')
            for a in range(3):                                                                # 3 chân
                lx, lz = x + 0.07*math.cos(a*2.094), z + 0.07*math.sin(a*2.094)
                f.cyl((lx, y, lz), (lx, y + 0.07, lz), 0.015, col, seg=5, mat='metal')
            f.cyl((x, y + 0.2, z), (x, y + 0.27, z), 0.05, col, seg=6, mat='metal')
        elif k < 0.7:                                                                         # chân nến
            f.cyl((x, y, z), (x, y + 0.03, z), 0.06, col, seg=6, mat='metal')
            f.cyl((x, y + 0.03, z), (x, y + 0.38, z), 0.015, col, seg=5, mat='metal')
        else:                                                                                 # tượng nhỏ
            f.cyl((x, y, z), (x, y + 0.2, z), 0.07, col, r1=0.05, seg=6, mat='metal')
            f.sph((x, y + 0.26, z), 0.055, col, seg=6, rings=4, mat='metal')
    for y in (0.7, 1.25, 1.8): fill_row(f, rr, -1.5, 1.5, y + 0.015, 0.23, piece, 0.3)
    f.cyl((-1.0, 0.0, 0.62), (-1.0, 0.7, 0.62), 0.22, brass[0], r1=0.16, seg=10, mat='metal')   # đỉnh đồng lớn
    f.box((0.4, 0.3, 0.6), (1.6, 0.6, 0.4), hexc('#4a2a1a'))
    for k in range(4): piece(-0.1 + k*0.33, 0.6, 0.6)
    return 0.85, 1.9

def k_paintings(f, rr):
    # tranh thêu treo kín tường + giá vẽ
    for k in range(6):
        x = -1.2 + (k % 3)*1.0; y = 0.95 + (k // 3)*0.75
        f.box((x, y, 0.05), (0.8, 0.6, 0.04), hexc('#6a4a2a'))
        f.box((x, y, 0.075), (0.68, 0.48, 0.01), rr.choice([hexc('#3a6a8a'), hexc('#8a3a3a'), hexc('#4a7a4a'), hexc('#c9a03a'), hexc('#e8e4d8')]), 'cloth')
        f.box((x - 0.1, y - 0.05, 0.085), (0.25, 0.18, 0.01), rr.choice(BRIGHT), 'cloth')
    f.box((0.9, 0.7, 0.55), (0.04, 1.4, 0.04), C['wood'])                                     # giá vẽ
    f.box((0.9, 0.9, 0.5), (0.6, 0.45, 0.03), hexc('#e8e4d8'), 'cloth')
    f.box((0.9, 0.9, 0.48), (0.4, 0.3, 0.01), rr.choice(BRIGHT), 'cloth')
    return 0.6, 1.45

def k_bike(f, rr):
    # xe đạp đang sửa, chồng lốp, hộp đồ nghề, bơm
    def wheel(x, z, y=0.32, r=0.32):
        f.cyl((x, y, z - 0.02), (x, y, z + 0.02), r, C['black'], seg=14, caps=True)
        f.cyl((x, y, z - 0.025), (x, y, z + 0.025), r - 0.05, hexc('#5a5a5a'), seg=14, mat='metal')
    wheel(-1.0, 0.5); wheel(0.0, 0.5)
    f.vis.box((0, 0, 0), (1.0, 0.04, 0.04), C['blue'], M=f.M @ mat4((-0.5, 0.55, 0.5), quat_axis([0, 0, 1], 12)), mat='metal')
    f.box((-0.7, 0.75, 0.5), (0.25, 0.05, 0.1), C['black'])
    f.box((-0.7, 0.62, 0.5), (0.03, 0.24, 0.03), C['dark'], 'metal')                           # cọc yên
    for k in range(4): f.cyl((1.1, k*0.1, 0.35), (1.1, 0.1 + k*0.1, 0.35), 0.28, C['black'], seg=12)  # chồng lốp (xếp từ đất)
    f.box((0.55, 0.12, 0.3), (0.4, 0.22, 0.22), C['red'], 'metal')                             # hộp đồ nghề
    f.box((1.5, 0.3, 0.7), (0.05, 0.6, 0.05), C['inox'], 'metal')                              # bơm
    for k in range(4): f.box((-1.4 + k*0.25, 1.6, 0.05), (0.04, 0.35, 0.03), C['dark'], 'metal')   # đồ nghề treo
    return 0.8, 1.0

def k_moto(f, rr):
    # sửa xe máy: chồng lốp, máy nén khí, can nhớt, giá dụng cụ
    for x in (-1.25, -0.8):
        for k in range(4): f.cyl((x, 0.07 + k*0.12, 0.35), (x, 0.17 + k*0.12, 0.35), 0.24, C['black'], seg=12)
    f.cyl((-0.15, 0.3, 0.25), (0.45, 0.3, 0.25), 0.2, C['red'], seg=10, mat='metal')             # máy nén khí
    f.box((0.15, 0.62, 0.25), (0.3, 0.25, 0.22), C['dark'], 'metal')
    for k in range(6): f.box((0.75 + (k % 3)*0.18, 0.11 + (k // 3)*0.22, 0.3), (0.14, 0.22, 0.1), rr.choice([C['yellow'], C['red'], C['blue'], C['green']]))  # can nhớt
    shelves(f, -1.5, 1.5, [1.4, 1.8], 0.25, col=C['dark'])
    for k in range(10): f.box((-1.35 + k*0.3, 1.49, 0.15), (0.2, 0.15, 0.12), rr.choice(BRIGHT))
    return 0.6, 1.85

def k_wash(f, rr):
    # rửa xe: thùng nước, vòi cuộn, xô, chai nước rửa
    f.cyl((-1.1, 0.0, 0.4), (-1.1, 0.85, 0.4), 0.3, C['blue'], seg=12)
    f.cyl((-0.3, 0.6, 0.04), (-0.3, 0.6, 0.2), 0.25, C['yellow'], seg=12)                       # cuộn vòi
    f.cyl((-0.3, 0.6, 0.2), (-0.3, 0.6, 0.22), 0.12, C['dark'], seg=10)
    f.box((0.35, 0.35, 0.3), (0.5, 0.7, 0.4), C['inox'], 'metal')                              # máy xịt rửa
    for k in range(3): f.cyl((0.9 + k*0.25, 0.0, 0.5), (0.9 + k*0.25, 0.25, 0.5), 0.12, rr.choice([C['red'], C['blue'], C['yellow']]), r1=0.14, seg=8)
    for k in range(5): f.cyl((0.85 + k*0.15, 0.95, 0.2), (0.85 + k*0.15, 1.2, 0.2), 0.04, rr.choice([C['blue'], C['green'], C['pink']]), seg=6)
    f.box((1.15, 0.92, 0.2), (0.8, 0.04, 0.3), C['dark'], 'metal')
    return 0.72, 1.25

def k_keys(f, rr):
    # bảng phôi chìa khóa + máy cắt trên bàn nhỏ
    f.box((-0.6, 1.45, 0.04), (1.5, 0.9, 0.04), hexc('#3a3a3a'))
    for k in range(48): f.box((-1.25 + (k % 12)*0.12, 1.15 + (k // 12)*0.2, 0.065), (0.03, 0.09, 0.01), rr.choice([C['gold'], C['silver']]), 'metal')
    f.box((0.6, 0.4, 0.45), (0.7, 0.8, 0.45), C['wood'])
    f.box((0.6, 0.92, 0.45), (0.35, 0.22, 0.25), C['dark'], 'metal')
    f.cyl((0.5, 0.95, 0.575), (0.5, 0.95, 0.6), 0.08, C['inox'], seg=10, mat='metal')     # đĩa cắt gắn vào máy
    for k in range(6): f.box((-1.15 + k*0.24, 0.95, 0.06), (0.15, 0.2, 0.04), rr.choice(BRIGHT))   # ổ khóa treo dưới mép bảng
    stool(f, 1.3, 0.5, rr.choice(PLASTIC))
    return 0.75, 1.9

def k_phone(f, rr, pawn=False):
    # quầy kính điện thoại, áp phích, kệ phụ kiện
    shelves(f, -1.55, 1.55, [1.1, 1.5, 1.9], 0.25, col=C['white'])
    for y in (1.1, 1.5, 1.9):
        fill_row(f, rr, -1.5, 1.5, y, 0.15, lambda x, yy, z: f.box((x, yy + 0.08, z), (0.12, 0.14, 0.06), rr.choice(BRIGHT)), 0.18)
    f.box((0.0, 0.42, 0.55), (2.8, 0.84, 0.45), C['dark'], 'metal')
    cabinet(f, 0.0, 0.84, 2.8, 0.25, 0.45, 0.55)
    for k in range(14):
        x = -1.2 + (k % 7)*0.4; z = 0.45 + (k // 7)*0.2
        f.box((x, 0.87, z), (0.09, 0.01, 0.17), C['black'], 'glass')
    if pawn:
        f.box((-1.0, 1.5, 0.3), (0.6, 0.38, 0.06), C['black'], 'glass')                         # TV cầm đồ
        f.box((0.9, 0.97, 0.45), (0.3, 0.2, 0.2), C['gold'], 'metal')
    return 0.8, 2.0

def k_pawn(f, rr): return k_phone(f, rr, pawn=True)

def k_appliance(f, rr):
    # điện máy: tủ lạnh, quạt đứng, thùng máy chồng, TV
    f.box((-1.3, 0.9, 0.35), (0.6, 1.8, 0.6), C['white'], 'metal')
    f.box((-1.02, 1.0, 0.66), (0.03, 0.5, 0.03), C['inox'], 'metal')
    for x in (-0.6, -0.2):                                                                      # quạt đứng
        f.cyl((x, 0.0, 0.5), (x, 0.04, 0.5), 0.17, C['white'], seg=10)
        f.box((x, 0.59, 0.5), (0.03, 1.1, 0.03), C['white'], 'metal')
        f.cyl((x, 1.2, 0.47), (x, 1.2, 0.55), 0.22, rr.choice([C['blue'], C['white'], hexc('#5ab0d9')]), seg=12)
    for i in range(4):
        f.box((0.4 + (i % 2)*0.55, 0.24 + (i // 2)*0.48, 0.35), (0.5, 0.48, 0.55), rr.choice([hexc('#d8cfb8'), hexc('#c9b89a')]))
        f.box((0.4 + (i % 2)*0.55, 0.29 + (i // 2)*0.48, 0.63), (0.3, 0.15, 0.01), C['blue'])
    f.box((0.67, 1.26, 0.3), (1.0, 0.6, 0.06), C['black'], 'glass')                             # TV trên đống thùng
    return 0.66, 1.8

def k_barber(f, rr):
    # ghế cắt tóc, gương, trụ xoay ba màu cạnh cửa
    f.box((-0.3, 1.45, 0.04), (1.6, 1.0, 0.03), C['glass'], 'glass')
    f.box((-0.3, 1.45, 0.03), (1.7, 1.1, 0.02), C['wood'])
    f.box((-0.3, 0.9, 0.2), (1.5, 0.05, 0.3), C['white'])                                        # bàn dao kéo
    for k in range(4): f.cyl((-0.85 + k*0.3, 0.92, 0.2), (-0.85 + k*0.3, 1.05, 0.2), 0.03, rr.choice(BRIGHT), seg=6)
    f.box((-0.3, 0.25, 0.65), (0.1, 0.5, 0.1), C['inox'], 'metal')                                # ghế
    f.box((-0.3, 0.52, 0.65), (0.55, 0.12, 0.5), hexc('#7a1a1a'))
    f.box((-0.3, 0.85, 0.42), (0.55, 0.6, 0.1), hexc('#7a1a1a'))
    for k in range(8):
        f.cyl((1.4, 0.9 + k*0.12, 0.25), (1.4, 1.02 + k*0.12, 0.25), 0.09, [C['red'], C['white'], C['blue']][k % 3], seg=10)
    f.sph((1.4, 1.9, 0.25), 0.09, C['white'], seg=6, rings=4)
    for y in (0.95, 1.85): f.box((1.4, y, 0.1), (0.03, 0.03, 0.14), C['inox'], 'metal')        # giá bắt vào tường
    return 0.92, 2.0

def k_hotel(f, rr, karaoke=False):
    # cửa kính khung nhôm, quầy lễ tân, chậu cây hai bên (karaoke: đèn neon)
    f.box((0.0, 1.2, 0.04), (2.2, 2.3, 0.03), hexc('#2a3a40') if karaoke else C['glass'], 'glass')
    for x in (-1.1, 0.0, 1.1): f.box((x, 1.2, 0.07), (0.06, 2.35, 0.05), C['silver'], 'metal')
    f.box((0.0, 2.36, 0.07), (2.3, 0.06, 0.05), C['silver'], 'metal')
    if karaoke:
        for k, col in enumerate([hexc('#ff4ab0'), hexc('#4ab0ff'), hexc('#b04aff')]):
            f.box((0.0, 0.6 + k*0.6, 0.1), (2.1, 0.05, 0.03), col)
    else:
        f.box((0.0, 0.5, 0.02), (1.2, 1.0, 0.02), C['wood2'])
    for x in (-1.4, 1.4):                                                                       # chậu cây
        f.cyl((x, 0.0, 0.45), (x, 0.45, 0.45), 0.17, hexc('#6a4a30'), r1=0.2, seg=10)
        f.sph((x, 0.8, 0.45), 0.3, C['leaf'], seg=7, rings=4, sy=1.3)
    return 0.75, 1.2

def k_karaoke(f, rr): return k_hotel(f, rr, karaoke=True)

def k_lottery(f, rr):
    # bàn vé số, bảng kẹp vé số nhiều màu, kết quả xổ số
    f.box((-0.4, 1.4, 0.04), (1.8, 1.0, 0.03), C['white'])
    for k in range(5): f.box((-0.4, 1.8 - k*0.18, 0.06), (1.6, 0.05, 0.01), rr.choice([C['red'], C['blue'], C['black']]))
    low_table(f, 0.2, 0.45, w=1.1, d=0.5, h=0.75, col=C['wood2'])
    for k in range(16): f.box((-0.28 + (k % 8)*0.13, 0.775, 0.33 + (k // 8)*0.2), (0.1, 0.01, 0.17), rr.choice([C['pink'], C['yellow'], hexc('#9ad9a0'), hexc('#a0c8e8')]))
    stool(f, 1.2, 0.5, rr.choice(PLASTIC))
    return 0.75, 1.9

def k_chicken(f, rr):
    # tủ kính gà luộc vàng treo, nồi cơm, đĩa
    f.box((-0.6, 0.42, 0.32), (1.6, 0.84, 0.52), C['white'], 'metal')
    cabinet(f, -0.6, 0.84, 1.6, 0.7, 0.48, 0.32, frame=C['red'])
    f.box((-0.6, 1.495, 0.32), (1.5, 0.03, 0.03), C['inox'], 'metal')                        # thanh treo sát nóc tủ
    for x in (-1.15, -0.8, -0.45, -0.1):
        f.box((x, 1.43, 0.32), (0.01, 0.1, 0.01), C['dark'])
        f.sph((x, 1.24, 0.32), 0.12, hexc('#e0a83a'), seg=7, rings=4, sy=1.3)
    f.cyl((0.6, 0.0, 0.35), (0.6, 0.55, 0.35), 0.25, C['inox'], seg=12, mat='metal')             # nồi cơm
    bowl_stack(f, 0.6, 0.56, 0.35, 3)
    stool(f, 1.2, 0.5, rr.choice(PLASTIC)); stool(f, 1.2, 0.9, rr.choice(PLASTIC))
    return 1.03, 1.55

LOG = []   # (loại, x, y, z, hướng ra phố x, z) của từng cửa hàng đã dựng — để kiểm tra
BUILD = {k[2:]: v for k, v in globals().items() if k.startswith('k_') and callable(v)}


def wares(vis, M, kind, rr, col_fn, x_scale=1.0, x_shift=0.0):
    """Dựng đồ cho loại hàng `kind` ở mặt tiền M; thêm hộp va chạm 'stall' cho phần nhô ra phố."""
    Mw = M @ mat4((x_shift, 0, 0), (0, 0, 0, 1), (x_scale, 1, 1)) if (x_scale != 1.0 or x_shift) else M
    dz, h = BUILD[kind](F(vis, Mw), rr)
    w = 3.3*x_scale
    p = M @ np.array([x_shift, h/2, dz/2, 1.0])
    along_x = abs(M[0, 0]) > 0.5
    size = (w, h, dz) if along_x else (dz, h, w)
    col_fn((p[0], p[1], p[2]), size, 'stall')
    LOG.append((kind, float(M[0, 3]), float(M[1, 3]), float(M[2, 3]), float(M[0, 2]), float(M[2, 2])))

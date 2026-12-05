"""Picture boards hung under the shop signs (vinyl banner with photos of what the shop sells: a bowl of pho under
PHO BO, a plate of com tam under COM TAM...). Drawn with PIL shapes only (no fonts), 4x supersampled.

build() -> (png_bytes, rects, image); rects[i] is the board for SHOPS[i] of signs.py. FOOD[i] tells whether the shop
sells food (the facade then puts a food cart in front instead of shelves)."""
import io, math, random
from PIL import Image, ImageDraw

PW, PH = 192, 100          # one photo, final pixels
NP = 3                     # photos per board
SS = 4                     # supersampling
COLS = 3                   # boards per atlas row
S = 2048

# category of each shop in signs.SHOPS (same order)
SHOP_CAT = ['pho', 'bun_bo', 'com_tam', 'banh_mi', 'ca_phe', 'tap_hoa', 'sua_xe', 'hot_toc', 'nha_thuoc', 'vang',
            'sim', 'photo', 'karaoke', 'nha_nghi', 'bia', 'lau', 'bun_cha', 'gao', 'dien_nuoc', 'may_do', 'vlxd',
            'rua_xe', 'khoa', 'giay', 'tra_sua', 'nuoc_mia', 'banh_cuon', 'xoi_che', 'chao', 'son', 'thoi_trang', 'oc',
            'hu_tieu', 'mi_quang', 'nem', 'gom', 'dong_ho', 'kinh', 'banh_xeo', 've_so', 'internet', 'nha_khoa']
FOOD_CATS = {'pho', 'bun_bo', 'com_tam', 'banh_mi', 'ca_phe', 'bia', 'lau', 'bun_cha', 'tra_sua', 'nuoc_mia', 'banh_cuon',
             'xoi_che', 'chao', 'oc', 'hu_tieu', 'mi_quang', 'nem', 'banh_xeo'}
FOOD = [c in FOOD_CATS for c in SHOP_CAT]

# ------------------------------------------------------------------ drawing helpers (coordinates in final pixels)
class P:
    """one photo: helpers scale to the supersampled canvas"""
    def __init__(self, d, x0, y0, rnd):
        self.d, self.x0, self.y0, self.r = d, x0, y0, rnd
    def _p(self, x, y): return ((self.x0 + x)*SS, (self.y0 + y)*SS)
    def ell(self, cx, cy, rx, ry, fill, outline=None, w=1):
        a, b = self._p(cx - rx, cy - ry), self._p(cx + rx, cy + ry)
        self.d.ellipse([a, b], fill=fill, outline=outline, width=w*SS)
    def rect(self, x0, y0, x1, y1, fill, outline=None, w=1, r=0):
        a, b = self._p(x0, y0), self._p(x1, y1)
        if r: self.d.rounded_rectangle([a, b], r*SS, fill=fill, outline=outline, width=w*SS)
        else: self.d.rectangle([a, b], fill=fill, outline=outline, width=w*SS)
    def poly(self, pts, fill, outline=None):
        self.d.polygon([self._p(x, y) for x, y in pts], fill=fill, outline=outline)
    def line(self, pts, fill, w=1):
        self.d.line([self._p(x, y) for x, y in pts], fill=fill, width=max(1, int(w*SS)), joint='curve')
    def pie(self, cx, cy, rx, ry, a0, a1, fill):
        a, b = self._p(cx - rx, cy - ry), self._p(cx + rx, cy + ry)
        self.d.pieslice([a, b], a0, a1, fill=fill)
    def chord(self, cx, cy, rx, ry, a0, a1, fill):
        a, b = self._p(cx - rx, cy - ry), self._p(cx + rx, cy + ry)
        self.d.chord([a, b], a0, a1, fill=fill)

def backdrop(p, kind):
    """photo background: wooden table for food, studio grey/cream for goods"""
    if kind == 'food':
        p.rect(0, 0, PW, PH, (120, 78, 46))
        for k in range(7): p.line([(0, 8 + k*14), (PW, 4 + k*14 + p.r.uniform(-3, 3))], (104, 66, 38), 2)
    else:
        top, bot = (236, 230, 214), (205, 196, 176)
        for y in range(PH):
            t = y/PH; c = tuple(int(top[i]*(1 - t) + bot[i]*t) for i in range(3))
            p.rect(0, y, PW, y + 1, c)

def herbs(p, cx, cy, n=6, spread=10):
    for _ in range(n):
        x, y = cx + p.r.uniform(-spread, spread), cy + p.r.uniform(-spread*0.5, spread*0.5)
        p.ell(x, y, p.r.uniform(2.5, 4.5), p.r.uniform(1.5, 2.5), p.r.choice([(70, 150, 60), (50, 125, 45), (95, 170, 70)]))

def noodles(p, cx, cy, rx, ry, col=(246, 240, 226), n=14, w=1.2):
    for k in range(n):
        y = cy - ry*0.7 + (2*ry*0.7)*k/n
        pts = []
        for s in range(9):
            x = cx - rx*0.85 + 2*rx*0.85*s/8
            if ((x - cx)/rx)**2 + ((y - cy)/ry)**2 < 0.8: pts.append((x, y + math.sin(s*1.3 + k)*1.5))
        if len(pts) > 1: p.line(pts, col, w)

def bowl(p, cx, cy, rx=34, ry=13, broth=(196, 140, 70), body=(240, 240, 236), band=(40, 80, 150)):
    """3/4 view bowl: body below, rim ellipse, broth surface; returns surface ellipse"""
    p.ell(cx + 4, cy + ry + 14, rx*0.9, ry*0.6, (70, 45, 26))          # shadow
    p.chord(cx, cy + 2, rx, ry + 22, 0, 180, body)                     # body
    p.chord(cx, cy + 2, rx*0.98, ry + 16, 20, 160, band) if band else None
    p.chord(cx, cy + 2, rx*0.93, ry + 12, 0, 180, body)
    p.rect(cx - rx*0.35, cy + ry + 16, cx + rx*0.35, cy + ry + 20, body)     # foot
    p.ell(cx, cy, rx, ry, (250, 250, 248))                             # rim
    p.ell(cx, cy, rx - 3, ry - 2.5, broth)
    return cx, cy, rx - 3, ry - 2.5

def plate(p, cx, cy, rx=40, ry=16, col=(248, 248, 244)):
    p.ell(cx + 3, cy + 5, rx, ry, (70, 45, 26))
    p.ell(cx, cy, rx, ry, col); p.ell(cx, cy, rx*0.78, ry*0.72, (236, 236, 230))

def chopsticks(p, x, y):
    p.line([(x, y), (x + 55, y - 16)], (196, 160, 104), 2); p.line([(x + 4, y + 3), (x + 58, y - 12)], (186, 150, 96), 2)

def glass(p, cx, top, h, w, layers, ice=True, straw=None):
    """tall glass: layers = [(fraction, color)] from bottom"""
    y = top + h
    for f, c in layers:
        hh = h*f; p.poly([(cx - w/2 + 2, y - hh), (cx + w/2 - 2, y - hh), (cx + w/2*0.85, y), (cx - w/2*0.85, y)], c); y -= hh
    if ice:
        for k in range(3): p.rect(cx - w/2 + 4 + k*(w/3.5), top + 6 + (k % 2)*5, cx - w/2 + 12 + k*(w/3.5), top + 14 + (k % 2)*5, (230, 240, 245))
    if straw: p.line([(cx + 3, top + h*0.5), (cx + 10, top - 14)], straw, 3)
    p.line([(cx - w/2, top), (cx - w/2*0.85, top + h), (cx + w/2*0.85, top + h), (cx + w/2, top)], (225, 235, 240), 1.5)
    p.ell(cx, top, w/2, 3, None, outline=(225, 235, 240))

# ------------------------------------------------------------------ dishes (one photo each; v = variant 0..2)
def d_noodle_soup(p, v, broth, noodle=(246, 240, 226), meat=(150, 82, 60), extra=None):
    backdrop(p, 'food')
    cx, cy = 80 + v*4, 40
    sx, sy, rx, ry = bowl(p, cx, cy, broth=broth)
    noodles(p, sx, sy, rx, ry, noodle)
    for k in range(4 + v):
        a = k*1.3 + v; p.ell(sx + math.cos(a)*rx*0.45, sy + math.sin(a)*ry*0.4, 7, 3.2, meat)
    if extra == 'ball':
        for k in range(3): p.ell(sx - 12 + k*12, sy + 2, 4.5, 4, (160, 130, 110))
    if extra == 'blood':
        for k in range(2): p.rect(sx - 10 + k*14, sy - 3, sx - 2 + k*14, sy + 3, (110, 40, 40))
    if extra == 'egg':
        for k in range(2): p.ell(sx - 8 + k*16, sy, 5, 4, (250, 246, 230)); p.ell(sx - 8 + k*16, sy, 2.5, 2.2, (240, 170, 40))
    herbs(p, sx, sy - 2, 7, rx*0.6)
    p.ell(sx + rx*0.5, sy - 1, 3, 2, (220, 40, 30))
    # side plate of herbs / lime / chilli
    p.ell(158, 64, 26, 10, (248, 248, 244)); herbs(p, 155, 61, 12, 14)
    p.ell(170, 62, 4, 3.4, (140, 200, 70)); p.ell(146, 66, 3.5, 2, (220, 40, 30))
    chopsticks(p, 118, 92)

def d_rice_plate(p, v):
    backdrop(p, 'food')
    cx, cy = 82, 50
    plate(p, cx, cy, 52, 22)
    for _ in range(70):                                               # broken rice mound
        p.ell(cx - 16 + p.r.uniform(-15, 15), cy - 2 + p.r.uniform(-8, 6), 2.2, 1.4, (252, 250, 240))
    # grilled pork chop with char lines
    p.ell(cx + 16, cy - 2, 20, 9, (150, 76, 36)); p.ell(cx + 16, cy - 3, 17, 7, (176, 96, 44))
    for k in range(4): p.line([(cx + 4 + k*7, cy - 9), (cx + 10 + k*7, cy + 4)], (100, 48, 22), 1.5)
    if v != 1: p.ell(cx - 14, cy + 9, 10, 5, (252, 250, 240)); p.ell(cx - 13, cy + 8, 4.5, 3, (244, 170, 30))   # fried egg
    if v == 1: p.rect(cx - 26, cy + 4, cx - 8, cy + 12, (232, 200, 120))                                         # cha trung
    for k in range(4): p.ell(cx - 40 + k*6, cy + 6, 4, 2.6, (130, 190, 90))                                      # cucumber
    p.ell(cx + 38, cy + 6, 4.5, 3, (220, 60, 40)); herbs(p, cx - 4, cy - 10, 3, 4)
    p.ell(cx + 30, cy - 14, 5, 2.5, (240, 230, 200))                                                            # bi
    p.ell(160, 70, 15, 6, (248, 248, 244)); p.ell(160, 69, 12, 4.5, (200, 120, 50))                             # nuoc mam
    p.ell(158, 68, 2, 1.2, (220, 40, 30))

def d_banh_mi(p, v):
    backdrop(p, 'food')
    for k in range(2 if v != 2 else 1):
        x, y = 30 + k*72, 34 + k*26
        p.ell(x + 30, y + 22, 34, 7, (80, 50, 30))
        p.ell(x + 30, y + 12, 34, 12, (204, 140, 60)); p.ell(x + 30, y + 9, 30, 8, (226, 168, 84))
        p.line([(x + 6, y + 10), (x + 54, y + 10)], (150, 90, 40), 2)
        if v == 2 or k == 1:      # cut open showing pate, pork, pickles, herbs
            p.poly([(x + 6, y + 12), (x + 54, y + 12), (x + 50, y + 18), (x + 10, y + 18)], (240, 225, 190))
            for j in range(5): p.ell(x + 12 + j*8, y + 13, 4, 2, [(200, 120, 110), (240, 160, 60), (230, 120, 50), (90, 160, 70), (180, 90, 60)][j])
    if v == 2:
        glass(p, 150, 30, 50, 26, [(0.6, (120, 70, 36)), (0.25, (200, 150, 100))])

def d_drink(p, v, layers, straw=None, side=None):
    backdrop(p, 'food')
    for k in range(2):
        glass(p, 60 + k*64, 18 + k*6, 66, 34, layers if (k + v) % 2 == 0 else layers[::-1][:1] + layers[1:], straw=straw)
    if side == 'phin':
        p.rect(146, 22, 176, 30, (180, 180, 186)); p.rect(150, 30, 172, 52, (196, 196, 200)); p.rect(146, 52, 176, 56, (180, 180, 186))
    if side == 'pearl':
        for k in range(14): p.ell(150 + (k % 5)*6, 84 - (k // 5)*5, 2.6, 2.6, (40, 26, 20))
    if side == 'cane':
        for k in range(3): p.rect(142 + k*12, 12 + k*4, 150 + k*12, 92, (120, 150, 60)); p.line([(142 + k*12, 40 + k*6), (150 + k*12, 40 + k*6)], (90, 110, 40), 1.5)
    if side == 'peanut':
        p.ell(160, 70, 18, 7, (248, 248, 244))
        for k in range(10): p.ell(150 + (k % 5)*5, 68 + (k // 5)*3, 2.5, 1.8, (200, 140, 80))

def d_hotpot(p, v):
    backdrop(p, 'food')
    cx, cy = 76, 44
    p.ell(cx, cy + 30, 38, 8, (40, 40, 44)); p.rect(cx - 30, cy + 22, cx + 30, cy + 32, (60, 60, 66))   # burner
    p.chord(cx, cy + 4, 42, 26, 0, 180, (170, 172, 178)); p.ell(cx, cy, 42, 14, (200, 202, 208))
    p.ell(cx, cy, 38, 11.5, (190, 70, 40) if v != 1 else (210, 160, 70))
    for k in range(10): p.ell(cx - 26 + p.r.uniform(0, 52), cy - 5 + p.r.uniform(0, 10), 5, 2.5, p.r.choice([(90, 160, 70), (240, 220, 200), (150, 70, 50), (250, 200, 80)]))
    for s in (-1, 1): p.rect(cx + s*44 - 4, cy - 2, cx + s*44 + 4, cy + 4, (120, 120, 126))
    p.ell(158, 64, 24, 9, (248, 248, 244))
    for k in range(6): p.ell(146 + (k % 3)*10, 60 + (k // 3)*6, 6, 2.6, (200, 90, 80))                    # raw goat slices

def d_bun_cha(p, v):
    backdrop(p, 'food')
    sx, sy, rx, ry = bowl(p, 58, 40, 32, 12, broth=(210, 160, 90), band=None)
    for k in range(4): p.ell(sx - 14 + k*9, sy - 1 + (k % 2)*3, 6, 4, (130, 66, 30))       # grilled patties
    for k in range(3): p.ell(sx - 10 + k*10, sy + 3, 6, 2.5, (240, 200, 150))               # papaya pickles
    plate(p, 136, 46, 30, 12)                                                                # vermicelli cakes
    for k in range(3): p.ell(126 + k*10, 44 + (k % 2)*2, 9, 5, (250, 248, 240))
    herbs(p, 140, 72, 10, 16)
    if v == 1:
        for k in range(3): p.rect(30 + k*16, 82, 42 + k*16, 90, (214, 150, 70))             # nem ran

def d_banh_cuon(p, v):
    backdrop(p, 'food')
    plate(p, 82, 50, 54, 22)
    for k in range(4):
        x = 48 + k*18; p.ell(x, 48 + (k % 2)*2, 9, 6, (238, 234, 222)); p.ell(x, 46 + (k % 2)*2, 7, 3.5, (246, 244, 236))
        for j in range(3): p.ell(x - 4 + j*4, 44 + (k % 2)*2, 1.6, 1.2, (190, 120, 50))      # fried shallots
    for k in range(3): p.rect(66 + k*12, 64, 74 + k*12, 70, (226, 214, 170))                # cha lua
    p.ell(158, 70, 15, 6, (248, 248, 244)); p.ell(158, 69, 12, 4.5, (220, 150, 80))
    herbs(p, 150, 30, 5, 8)

def d_xoi_che(p, v):
    backdrop(p, 'food')
    p.ell(56, 60, 34, 12, (110, 150, 70))                                                    # banana leaf
    for _ in range(60): p.ell(56 + p.r.uniform(-20, 20), 54 + p.r.uniform(-8, 6), 2.2, 1.6, (210, 60, 40) if v != 1 else (250, 240, 220))
    if v == 1:
        for k in range(12): p.ell(46 + (k % 6)*4, 50 + (k // 6)*4, 2, 2, (220, 200, 90))    # xoi dau xanh
    glass(p, 140, 18, 66, 32, [(0.3, (110, 70, 140)), (0.25, (230, 220, 150)), (0.25, (100, 170, 90)), (0.2, (250, 250, 245))], ice=True)

def d_chao(p, v):
    backdrop(p, 'food')
    sx, sy, rx, ry = bowl(p, 70, 40, broth=(226, 212, 186), band=(150, 40, 40))
    for k in range(5): p.ell(sx - 18 + k*9, sy + (k % 2)*3 - 1, 4.5, 2.5, (150, 100, 80))
    herbs(p, sx, sy - 2, 5, 10)
    for k in range(3):                                                                       # quay
        x = 120 + k*16; p.rect(x, 30, x + 9, 86, (210, 150, 70), r=4); p.line([(x + 4, 34), (x + 4, 82)], (180, 120, 50), 1.5)

def d_oc(p, v):
    backdrop(p, 'food')
    plate(p, 82, 52, 58, 24)
    for k in range(14):
        x, y = 40 + (k % 7)*12 + p.r.uniform(-2, 2), 44 + (k // 7)*12 + p.r.uniform(-2, 2)
        c = [(150, 110, 80), (90, 80, 70), (200, 170, 130)][(k + v) % 3]
        p.ell(x, y, 6, 5, c)
        p.line([(x - 3, y), (x, y - 3), (x + 3, y), (x, y + 2)], (60, 40, 30), 1.2)
    p.ell(160, 30, 13, 5, (248, 248, 244)); p.ell(160, 29, 10, 3.6, (180, 200, 90))       # muoi ot xanh
    herbs(p, 160, 80, 5, 8)

def d_nem(p, v):
    backdrop(p, 'food')
    plate(p, 78, 52, 56, 22)
    for k in range(3):                                                                       # skewers
        y = 40 + k*9; p.line([(30, y + 4), (128, y - 4)], (200, 170, 110), 1.5)
        for j in range(5): p.ell(46 + j*16, y + 1 - j*0.8, 7, 4.5, (170, 80, 40)); p.ell(46 + j*16, y - 0.5 - j*0.8, 5, 2.4, (200, 110, 60))
    for k in range(3): p.ell(150, 30 + k*4, 22, 7, (240, 236, 226), outline=(220, 214, 200))   # rice paper stack
    herbs(p, 152, 78, 8, 12)

def d_banh_xeo(p, v):
    backdrop(p, 'food')
    plate(p, 82, 52, 56, 22)
    p.pie(80, 50, 44, 18, 180, 360, (236, 190, 60)); p.ell(80, 50, 44, 6, (226, 170, 40))
    for k in range(5): p.ell(56 + k*11, 44, 4, 2, (240, 150, 130))                           # shrimp
    for k in range(4): p.ell(58 + k*13, 47, 3.5, 1.4, (240, 240, 220))                       # bean sprouts
    herbs(p, 150, 74, 12, 16)
    p.ell(156, 34, 13, 5, (248, 248, 244)); p.ell(156, 33, 10, 3.6, (220, 150, 80))

# ------------------------------------------------------------------ goods
def g_shop(p, v, items):
    backdrop(p, 'goods')
    p.rect(0, 76, PW, 82, (150, 120, 80)); p.rect(0, 82, PW, PH, (120, 95, 62))              # shelf
    items(p, v)

def it_taphoa(p, v):
    for k in range(5):
        x = 16 + k*34; c = [(200, 40, 40), (40, 120, 200), (240, 180, 40), (60, 160, 70), (240, 120, 40)][(k + v) % 5]
        if k % 2: p.rect(x, 26, x + 24, 76, c, r=3); p.rect(x + 3, 40, x + 21, 56, (250, 250, 240))
        else: p.rect(x + 6, 30, x + 18, 76, c, r=4); p.rect(x + 8, 18, x + 16, 30, (230, 230, 230))
def it_suaxe(p, v):
    for k in range(2): p.ell(48 + k*54, 46, 26, 26, (40, 40, 42)); p.ell(48 + k*54, 46, 12, 12, (170, 170, 176))
    for k in range(3): p.rect(140 + k*14, 40, 150 + k*14, 76, [(230, 180, 40), (200, 40, 40), (40, 90, 170)][k], r=2)
def it_hottoc(p, v):
    for s in (-1, 1): p.ell(70 + s*10, 70, 9, 9, None, outline=(40, 40, 44), w=3)
    p.line([(64, 62), (110, 18)], (170, 172, 180), 4); p.line([(76, 62), (30, 18)], (170, 172, 180), 4)
    p.rect(126, 20, 136, 76, (30, 30, 34), r=3)
    for k in range(10): p.line([(136, 24 + k*5), (150, 24 + k*5)], (30, 30, 34), 1.5)
    p.rect(156, 20, 176, 76, (60, 130, 200), r=8)
def it_thuoc(p, v):
    p.rect(20, 18, 70, 68, (40, 160, 80), r=6); p.rect(38, 26, 52, 60, (250, 250, 250)); p.rect(28, 36, 62, 50, (250, 250, 250))
    for k in range(3): p.rect(84 + k*34, 34, 110 + k*34, 76, [(240, 240, 240), (220, 240, 250), (250, 230, 230)][k], outline=(120, 120, 130))
    for k in range(4): p.ell(98 + k*24, 56, 4, 2.5, (220, 60, 60))
def it_vang(p, v):
    p.rect(14, 20, 178, 76, (30, 24, 36), r=4)
    for k in range(5): p.ell(36 + k*30, 44, 10, 10, None, outline=(236, 190, 60), w=3); p.ell(36 + k*30, 34, 3, 3, (180, 220, 250))
    p.line([(30, 64), (60, 72), (100, 74), (140, 72), (170, 64)], (236, 190, 60), 2.5)
def it_sim(p, v):
    for k in range(4):
        x = 22 + k*40; p.rect(x, 16, x + 28, 72, (30, 30, 34), r=4); p.rect(x + 3, 21, x + 25, 64, [(60, 140, 220), (240, 120, 60), (120, 200, 120), (200, 80, 160)][k])
def it_photo(p, v):
    p.rect(26, 34, 116, 76, (220, 222, 226), r=4); p.rect(36, 26, 106, 36, (200, 202, 206)); p.rect(40, 54, 102, 60, (60, 60, 64))
    for k in range(6): p.rect(130 + k, 70 - k*7, 176 + k, 76 - k*7, (250, 250, 250), outline=(200, 200, 205))
def it_karaoke(p, v):
    p.rect(20, 14, 70, 76, (30, 30, 34), r=4); p.ell(45, 34, 14, 14, (80, 80, 90)); p.ell(45, 62, 9, 9, (80, 80, 90))
    p.line([(120, 74), (140, 34)], (60, 60, 64), 6); p.ell(143, 26, 12, 12, (180, 180, 190))
    for k in range(3): p.ell(160 + k*8, 18 + k*10, 3, 3, (240, 60, 160))
def it_nghi(p, v):
    p.rect(20, 46, 172, 70, (240, 240, 244)); p.rect(20, 40, 60, 50, (250, 250, 252), r=5); p.rect(60, 50, 172, 70, (120, 160, 210))
    p.rect(14, 26, 22, 76, (120, 80, 50)); p.rect(168, 50, 176, 76, (120, 80, 50))
def it_gao(p, v):
    for k in range(3): p.rect(14 + k*40, 26, 50 + k*40, 76, (238, 230, 210), r=6); p.rect(22 + k*40, 44, 42 + k*40, 56, (40, 120, 60))
    for k in range(2): p.rect(140 + k*20, 30, 152 + k*20, 76, (170, 90, 40), r=3); p.rect(143 + k*20, 20, 149 + k*20, 30, (220, 40, 40))
def it_diennuoc(p, v):
    p.ell(50, 38, 18, 20, (250, 240, 180)); p.rect(42, 56, 58, 70, (180, 180, 186))
    for k in range(3): p.rect(90, 30 + k*14, 176, 38 + k*14, [(230, 230, 234), (60, 120, 200), (200, 120, 40)][k], r=3)
def it_may(p, v):
    p.poly([(30, 24), (52, 16), (74, 24), (90, 40), (78, 46), (74, 76), (30, 76), (26, 46), (14, 40)], (60, 100, 160) if v != 1 else (200, 200, 210))
    for k in range(4): p.rect(110 + k*18, 40, 124 + k*18, 76, [(220, 40, 40), (240, 200, 40), (40, 150, 80), (60, 60, 160)][k], r=4)
def it_vlxd(p, v):
    for r_ in range(3):
        for k in range(4 - (r_ % 2)): p.rect(14 + k*26 + (r_ % 2)*13, 62 - r_*14, 38 + k*26 + (r_ % 2)*13, 74 - r_*14, (180, 80, 50), outline=(140, 60, 40))
    p.rect(128, 28, 176, 76, (190, 190, 186), r=6); p.rect(136, 40, 168, 52, (200, 40, 40))
def it_ruaxe(p, v):
    p.rect(30, 44, 80, 76, (60, 120, 200), r=4); p.ell(55, 44, 25, 6, (150, 200, 240))
    for k in range(10): p.ell(100 + p.r.uniform(0, 70), 16 + p.r.uniform(0, 56), 5, 5, None, outline=(150, 200, 240), w=2)
def it_khoa(p, v):
    for k in range(4):
        x = 26 + k*40; p.ell(x, 30, 9, 9, (210, 180, 70)); p.ell(x, 30, 3.5, 3.5, (236, 230, 214)); p.rect(x - 2, 38, x + 2, 70, (210, 180, 70))
        p.rect(x + 2, 58, x + 7, 62, (210, 180, 70)); p.rect(x + 2, 66, x + 6, 70, (210, 180, 70))
def it_giay(p, v):
    for k in range(3):
        x = 14 + k*58; c = [(200, 40, 40), (40, 40, 44), (240, 240, 240)][(k + v) % 3]
        p.poly([(x, 70), (x + 10, 44), (x + 24, 46), (x + 30, 60), (x + 50, 66), (x + 50, 76), (x, 76)], c); p.rect(x, 74, x + 50, 78, (90, 70, 50))
def it_son(p, v):
    for k in range(4):
        x = 16 + k*42; c = [(220, 60, 50), (60, 120, 200), (240, 200, 60), (90, 170, 90)][k]
        p.rect(x, 30, x + 34, 76, (200, 200, 206), r=3); p.rect(x + 2, 42, x + 32, 62, c)
def it_thoitrang(p, v):
    p.line([(10, 16), (182, 16)], (120, 120, 126), 2)
    for k in range(4):
        x = 30 + k*42; c = [(220, 80, 110), (60, 100, 160), (240, 200, 80), (80, 150, 110)][(k + v) % 4]
        p.poly([(x - 12, 22), (x + 12, 22), (x + 18, 74), (x - 18, 74)], c); p.line([(x, 16), (x, 22)], (120, 120, 126), 1.5)
def it_gom(p, v):
    for k in range(3):
        x = 36 + k*58; p.ell(x, 50, 20, 24, [(240, 240, 236), (60, 100, 160), (180, 110, 60)][k]); p.rect(x - 8, 20, x + 8, 30, [(240, 240, 236), (60, 100, 160), (180, 110, 60)][k])
        p.line([(x - 16, 50), (x + 16, 50)], (40, 80, 150), 2)
def it_dongho(p, v):
    p.ell(56, 44, 30, 30, (250, 250, 246), outline=(60, 50, 40), w=3)
    for k in range(12): a = k*math.pi/6; p.ell(56 + math.sin(a)*24, 44 - math.cos(a)*24, 1.5, 1.5, (40, 40, 44))
    p.line([(56, 44), (56, 26)], (30, 30, 34), 2.5); p.line([(56, 44), (70, 50)], (30, 30, 34), 2.5)
    p.rect(126, 18, 140, 76, (80, 60, 40)); p.ell(133, 47, 16, 16, (220, 220, 226), outline=(160, 140, 60), w=2)
def it_kinh(p, v):
    for k in range(2):
        y = 30 + k*30
        for s in (-1, 1): p.ell(96 + s*28, y, 20, 12, (200, 220, 236) if k else (60, 60, 70), outline=(30, 30, 34), w=3)
        p.line([(88, y), (104, y)], (30, 30, 34), 2.5)
def it_veso(p, v):
    for k in range(5):
        x = 16 + k*34; p.rect(x, 18 + (k % 2)*6, x + 28, 72 + (k % 2)*6, (250, 240, 200), outline=(200, 60, 60))
        p.rect(x + 4, 26 + (k % 2)*6, x + 24, 34 + (k % 2)*6, (220, 60, 60)); p.rect(x + 6, 48 + (k % 2)*6, x + 22, 54 + (k % 2)*6, (60, 60, 120))
def it_internet(p, v):
    for k in range(2):
        x = 20 + k*86; p.rect(x, 14, x + 70, 58, (30, 30, 34), r=3); p.rect(x + 4, 18, x + 66, 52, [(40, 120, 220), (200, 80, 60)][(k + v) % 2])
        p.rect(x + 30, 58, x + 40, 66, (60, 60, 64)); p.rect(x + 4, 68, x + 66, 76, (60, 60, 64))
def it_nhakhoa(p, v):
    p.poly([(60, 20), (78, 16), (96, 20), (100, 40), (92, 76), (84, 76), (78, 54), (72, 76), (64, 76), (56, 40)], (250, 250, 252), outline=(160, 190, 210))
    p.rect(124, 30, 132, 76, (60, 160, 220), r=3); p.rect(118, 22, 138, 32, (240, 240, 250), r=3)

GOODS = {'tap_hoa': it_taphoa, 'sua_xe': it_suaxe, 'hot_toc': it_hottoc, 'nha_thuoc': it_thuoc, 'vang': it_vang, 'sim': it_sim,
         'photo': it_photo, 'karaoke': it_karaoke, 'nha_nghi': it_nghi, 'gao': it_gao, 'dien_nuoc': it_diennuoc, 'may_do': it_may,
         'vlxd': it_vlxd, 'rua_xe': it_ruaxe, 'khoa': it_khoa, 'giay': it_giay, 'son': it_son, 'thoi_trang': it_thoitrang,
         'gom': it_gom, 'dong_ho': it_dongho, 'kinh': it_kinh, 've_so': it_veso, 'internet': it_internet, 'nha_khoa': it_nhakhoa}

def draw_photo(p, cat, v):
    if cat == 'pho': d_noodle_soup(p, v, (204, 150, 80), meat=[(150, 82, 60), (200, 120, 110), (140, 76, 56)][v])
    elif cat == 'bun_bo': d_noodle_soup(p, v, (206, 96, 40), noodle=(250, 246, 236), meat=(130, 70, 50), extra=['ball', 'blood', 'ball'][v])
    elif cat == 'hu_tieu': d_noodle_soup(p, v, (214, 180, 120), noodle=(240, 236, 220), meat=(220, 130, 120), extra='egg' if v == 1 else None)
    elif cat == 'mi_quang': d_noodle_soup(p, v, (230, 170, 60), noodle=(244, 210, 110), meat=(200, 110, 70), extra='egg')
    elif cat == 'com_tam': d_rice_plate(p, v)
    elif cat == 'banh_mi': d_banh_mi(p, v)
    elif cat == 'ca_phe': d_drink(p, v, [(0.55, (70, 40, 22)), (0.25, (200, 150, 100))], side='phin')
    elif cat == 'tra_sua': d_drink(p, v, [(0.2, (40, 26, 20)), (0.6, (214, 180, 140))], straw=(240, 80, 120), side='pearl')
    elif cat == 'nuoc_mia': d_drink(p, v, [(0.8, (200, 210, 110))], straw=(60, 160, 220), side='cane')
    elif cat == 'bia': d_drink(p, v, [(0.75, (230, 170, 40)), (0.15, (250, 248, 240))], ice=False, side='peanut') if False else d_drink(p, v, [(0.75, (230, 170, 40)), (0.15, (250, 248, 240))], side='peanut')
    elif cat == 'lau': d_hotpot(p, v)
    elif cat == 'bun_cha': d_bun_cha(p, v)
    elif cat == 'banh_cuon': d_banh_cuon(p, v)
    elif cat == 'xoi_che': d_xoi_che(p, v)
    elif cat == 'chao': d_chao(p, v)
    elif cat == 'oc': d_oc(p, v)
    elif cat == 'nem': d_nem(p, v)
    elif cat == 'banh_xeo': d_banh_xeo(p, v)
    else: g_shop(p, v, GOODS[cat])

def build():
    im = Image.new('RGB', (S*SS, S*SS), (0, 0, 0)); d = ImageDraw.Draw(im)
    BW, BH = PW*NP + 2*(NP + 1), PH + 4
    rects = []
    for i, cat in enumerate(SHOP_CAT):
        bx, by = (i % COLS)*BW, (i // COLS)*BH
        P(d, bx, by, None).rect(0, 0, BW, BH, (250, 250, 246))                      # white vinyl border
        for v in range(NP):
            rnd = random.Random(i*10 + v)
            x0 = bx + 2 + v*(PW + 2); y0 = by + 2
            p = P(d, x0, y0, rnd)
            draw_photo(p, cat, v)
        rects.append((bx/S, by/S, (bx + BW)/S, (by + BH)/S))
    im = im.resize((S, S), Image.LANCZOS)
    bio = io.BytesIO(); im.save(bio, 'PNG', optimize=True)
    return bio.getvalue(), rects, im

if __name__ == '__main__':
    png, rects, im = build(); im.save('menu_atlas_preview.png'); print(len(png), len(rects))

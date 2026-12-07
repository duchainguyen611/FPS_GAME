"""Map 'Pho Cho' (Vietnamese market street). 120 x 120 m, Y up, meters.
North = -Z (Defender spawn), South = +Z (Attacker spawn). Site A (market) west, Site B (crossroads) east.
Nodes: Visual (meshes), Collision (col_* boxes, unit cube scaled), Markers (spawns, sites, buy zones)."""
import os, math, random
import numpy as np
from glb import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/map'
os.makedirs(OUT, exist_ok=True)
CELL = 4.0; N = 30
rng = random.Random(7)

# ------------------------------------------------------------------ layout grid
G = [['#']*N for _ in range(N)]
def carve(r0, r1, c0, c1, ch):
    for r in range(r0, r1 + 1):
        for c in range(c0, c1 + 1): G[r][c] = ch
carve(2, 3, 11, 18, 'D')            # defender spawn
carve(3, 3, 4, 10, '.'); carve(3, 4, 4, 6, '.')       # defender -> A
carve(3, 3, 19, 25, '.'); carve(3, 4, 23, 25, '.')    # defender -> B
carve(4, 11, 14, 15, '.')           # defender -> mid
carve(5, 11, 1, 10, 'm')            # site A: market
carve(5, 11, 19, 28, 'x')           # site B: crossroads
carve(12, 17, 11, 18, 'p')          # mid park
carve(12, 13, 7, 10, '.')           # mid -> A connector
carve(12, 13, 19, 22, '.')          # mid -> B connector
carve(12, 26, 1, 4, 'r')            # main road (Duong lon) -> A
for (r0, r1, c0, c1) in ((12, 15, 26, 26), (15, 15, 24, 26), (15, 19, 24, 24), (19, 19, 24, 26), (19, 26, 26, 26)):
    carve(r0, r1, c0, c1, 'h')      # winding alley (Hem nho) -> B
carve(18, 24, 14, 15, '.')          # attacker -> mid
carve(25, 28, 11, 18, 'T')          # attacker spawn
carve(26, 27, 1, 10, '.')           # attacker -> road
carve(26, 27, 19, 26, '.')          # attacker -> alley

def cx(c): return (c - N/2)*CELL + CELL/2
def cz(r): return (r - N/2)*CELL + CELL/2
def walk(r, c): return 0 <= r < N and 0 <= c < N and G[r][c] != '#'

# ------------------------------------------------------------------ palette
C = dict(
    asphalt=hexc('#46484b'), asphalt2=hexc('#4f5154'), paving=hexc('#9c968c'), paving2=hexc('#8f897f'),
    concrete=hexc('#aaa69d'), grass=hexc('#5d7444'), grass2=hexc('#66804a'), curb=hexc('#b9b5ab'),
    line=hexc('#d9d7cf'), yellow=hexc('#c9a43e'), roof=hexc('#827f79'), tin=hexc('#75828a'), rust=hexc('#8a5636'),
    glass=hexc('#34474f'), frame=hexc('#d6d2c8'), dark=hexc('#29292b'), shutter=hexc('#80858a'),
    wood=hexc('#7a5234'), steel=hexc('#9aa0a5'), red=hexc('#8e2b22'), blue=hexc('#2d4f78'), green=hexc('#3b5f40'),
    orange=hexc('#a8612c'), white=hexc('#dedbd3'), plastic_red=hexc('#b3322a'), plastic_blue=hexc('#2f5f9c'),
    styro=hexc('#e6e4dc'), trunk=hexc('#5e4430'), leaf=hexc('#3e6533'), leaf2=hexc('#4a7340'), pole=hexc('#9b9891'),
    wire=hexc('#1c1c1c'), straw=hexc('#cdb47c'), inox=hexc('#b9bec2'), lantern=hexc('#b8261d'),
)
WALLS = [hexc(h) for h in ('#d8c99d', '#e0d9c6', '#c9c6be', '#b9c3ad', '#d3bfb2', '#b8c1c5', '#c9b07c', '#dcd7cb',
                           '#cdbb94', '#c4b9a6', '#bfb8a4', '#d6cdb5')]
SIGNS = [C['red'], C['blue'], C['green'], hexc('#9c7b2e'), C['orange'], hexc('#5a3f2c'), hexc('#2f5a5c')]
AWN = [C['red'], C['blue'], C['green'], hexc('#7d6a45'), hexc('#5e6b73')]
import signs as SG
SIGN_PNG, R, _ = SG.build()
import menu_art as MA
MENU_PNG, MENU_R, _ = MA.build()      # photo boards under the shop signs (what the shop sells)
MENU_ASPECT = (MA.PH + 4)/(MA.PW*MA.NP + 2*(MA.NP + 1))
SIGN_I = [0]
def next_sign():
    i = SIGN_I[0] % len(R['shop']); SIGN_I[0] += 1; return R['shop'][i]

vis = Builder()          # environment (vertex colored)
cols = []                # collision boxes: (center, size, name, extras)
def col(c, s, name='solid', extras=None): cols.append((np.asarray(c, float), np.asarray(s, float), name, extras))
def hidden(fn, *a, **k):
    """Removed clutter: still call the builder (same random sequence, so everything else stays exactly where it was)
    but throw its geometry away. Only for decoration without collision."""
    global vis
    keep = vis; vis = Builder()
    try: fn(*a, **k)
    finally: vis = keep

def ry(deg, t=(0, 0, 0)): return mat4(t, quat_axis([0, 1, 0], deg))
def rx(deg): return mat4((0, 0, 0), quat_axis([1, 0, 0], deg))

# ------------------------------------------------------------------ ground
def ground():
    for r in range(N):
        for c in range(N):
            ch = G[r][c]
            if ch == '#': continue
            x, z = cx(c), cz(r)
            jitter = rng.uniform(0.96, 1.04)
            base = {'.': C['asphalt'], 'r': C['asphalt'], 'x': C['asphalt2'], 'D': C['paving'], 'T': C['paving'],
                    'h': C['paving2'], 'm': C['concrete'], 'p': C['grass']}[ch]
            if ch in 'DTh':   # tiles
                for i in range(2):
                    for k in range(2):
                        col_ = shade(base, 1.0 + (0.05 if (i + k) % 2 else -0.03))
                        vis.box((x - 1 + i*2, -0.05, z - 1 + k*2), (2, 0.1, 2), col_, mat='env', skip=('-y', '-x', '+x', '-z', '+z'))
            else:
                vis.box((x, -0.05, z), (CELL, 0.1, CELL), shade(base, jitter), mat='env', skip=('-y', '-x', '+x', '-z', '+z'))
            # curbs where street meets a building
            for dr, dc, axis in ((-1, 0, 'z'), (1, 0, 'z'), (0, -1, 'x'), (0, 1, 'x')):
                if not walk(r + dr, c + dc) and ch in '.rx':
                    if axis == 'z': vis.box((x, 0.06, z + dr*(CELL/2 - 0.6)), (CELL, 0.12, 1.2), C['curb'], mat='env', skip=('-y',))
                    else: vis.box((x + dc*(CELL/2 - 0.6), 0.06, z), (1.2, 0.12, CELL), C['curb'], mat='env', skip=('-y',))
    # road markings: main road centre dashes (between col 2 and 3)
    xm = cx(2) + CELL/2
    for r in range(12, 26):
        vis.box((xm, 0.011, cz(r)), (0.15, 0.02, 2.0), C['line'], mat='env', skip=('-y',))
    # crossroads (site B): crossing lines + zebra
    xb0, xb1 = cx(19) - 2, cx(28) + 2; zb0, zb1 = cz(5) - 2, cz(11) + 2
    xm, zm = (xb0 + xb1)/2, (zb0 + zb1)/2
    for k in range(-4, 5):
        vis.box((xm + k*1.0, 0.011, zm - 7.5), (0.5, 0.02, 3.0), C['line'], mat='env', skip=('-y',))
        vis.box((xm - 9.5, 0.011, zm + k*1.0 - 0.5), (3.0, 0.02, 0.5), C['line'], mat='env', skip=('-y',))
    for i in range(int((xb1 - xb0)/4)):
        vis.box((xb0 + 2 + i*4, 0.011, zm + 2), (2.0, 0.02, 0.15), C['yellow'], mat='env', skip=('-y',))
    # park paths: cross + plaza
    px0, px1 = cx(11) - 2, cx(18) + 2; pz0, pz1 = cz(12) - 2, cz(17) + 2
    vis.box(((px0 + px1)/2, 0.012, (pz0 + pz1)/2), (3.0, 0.02, pz1 - pz0), C['paving'], mat='env', skip=('-y',))
    vis.box(((px0 + px1)/2, 0.012, (pz0 + pz1)/2), (px1 - px0, 0.02, 3.0), C['paving'], mat='env', skip=('-y',))
    vis.cyl(((px0 + px1)/2, 0.0, (pz0 + pz1)/2), ((px0 + px1)/2, 0.03, (pz0 + pz1)/2), 6.0, C['paving2'], seg=16, mat='env')

def letter(ch, x, z, size, col_):
    """big painted letter on the ground, built from strokes"""
    h = size; w = size*0.7; t = size*0.12; y = 0.02
    def stroke(x0, z0, x1, z1):
        L = math.hypot(x1 - x0, z1 - z0); ang = math.degrees(math.atan2(x1 - x0, z1 - z0))
        vis.box((0, 0, 0), (t, 0.02, L + t), col_, M=ry(ang, ((x0 + x1)/2 + x, y, (z0 + z1)/2 + z)), mat='env', skip=('-y',))
    if ch == 'A':
        stroke(-w/2, h/2, 0, -h/2); stroke(w/2, h/2, 0, -h/2); stroke(-w/4, 0.1*h, w/4, 0.1*h)
    else:
        stroke(-w/2, h/2, -w/2, -h/2); stroke(-w/2, -h/2, w/3, -h/2); stroke(-w/2, 0, w/3, 0); stroke(-w/2, h/2, w/3, h/2)
        stroke(w/3, -h/2, w/2, -h/4); stroke(w/2, -h/4, w/3, 0); stroke(w/3, 0, w/2, h/4); stroke(w/2, h/4, w/3, h/2)

# ------------------------------------------------------------------ buildings (nha ong)
FLOOR = 3.4
SIDES = {'N': (-1, 0, 180), 'S': (1, 0, 0), 'W': (0, -1, -90), 'E': (0, 1, 90)}

def food_cart(M, i):
    """stainless food cart with a glass case in front of an eatery: soup pot + bowl stack, or drink jars, or bread"""
    cat = MA.SHOP_CAT[i]
    def b(c, s, col_, mat='env', skip=()): vis.box(c, s, col_, M=M, mat=mat, skip=skip)
    x0 = 0.75
    b((x0, 0.45, 0.42), (1.3, 0.9, 0.38), C['inox'], mat='metal', skip=('-y',))
    b((x0, 0.91, 0.42), (1.34, 0.03, 0.42), shade(C['inox'], 0.85), mat='metal')
    b((x0, 1.13, 0.42), (1.2, 0.42, 0.34), hexc('#c4dde4'), mat='glass')                  # glass case (clear)
    b((x0, 1.35, 0.42), (1.24, 0.03, 0.38), C['inox'], mat='metal')
    if cat in ('pho', 'bun_bo', 'hu_tieu', 'mi_quang', 'chao', 'lau', 'bun_cha', 'oc'):
        vis.cyl((-0.85, 0.0, 0.45), (-0.85, 0.55, 0.45), 0.3, C['inox'], seg=12, M=M, mat='metal')     # big broth pot
        vis.cyl((-0.85, 0.55, 0.45), (-0.85, 0.58, 0.45), 0.31, shade(C['inox'], 0.8), seg=12, M=M, mat='metal')
        for k in range(4): vis.cyl((x0 - 0.3, 0.93 + k*0.06, 0.42), (x0 - 0.3, 0.98 + k*0.06, 0.42), 0.11, C['white'], r1=0.07, seg=10, M=M, mat='env')
        for k in range(3): b((x0 + 0.1 + k*0.14, 1.0, 0.42), (0.1, 0.12, 0.1), [hexc('#8ac97a'), hexc('#f2efe6'), hexc('#c94a3a')][k])   # herbs, noodles, chilli
    elif cat in ('ca_phe', 'tra_sua', 'nuoc_mia', 'bia', 'xoi_che'):
        for k in range(4): vis.cyl((x0 - 0.42 + k*0.28, 0.93, 0.42), (x0 - 0.42 + k*0.28, 1.2, 0.42), 0.09, [hexc('#5a3420'), hexc('#d4b48c'), hexc('#c8d26e'), hexc('#e0a830')][k], seg=8, M=M, mat='glass')
    else:   # bread / rice plates / pancakes on trays
        for k in range(3): b((x0 - 0.35 + k*0.35, 0.99, 0.42), (0.3, 0.1, 0.22), [hexc('#d8a050'), hexc('#f2efe6'), hexc('#e0b040')][k])
    for k in range(2):     # plastic stools for customers
        vis.box((-0.3 + k*0.5, 0.26, 0.75), (0.3, 0.04, 0.3), C['plastic_red'] if k else C['plastic_blue'], M=M, mat='env')
        vis.cyl((-0.3 + k*0.5, 0.0, 0.75), (-0.3 + k*0.5, 0.24, 0.75), 0.15, C['plastic_red'] if k else C['plastic_blue'], r1=0.12, seg=6, M=M, mat='env', caps=False)

def facade(M, floors, wall, rr, ground_type):
    """local frame: x along facade (-2..2), y up, z outward (facade plane z=0)"""
    def bx(c, s, col_, mat='env', skip=None):
        if skip is None: skip = ('-z',) if c[2] - s[2]/2 < 0.02 else ()
        vis.box(c, s, col_, M=M, mat=mat, skip=skip)
    def tp(cx_, cy_, w, h, rect, z, mat='sign'):
        vis.tplane((cx_, cy_), w, h, rect, mat, M=M, z=z)
    for sx in (-1, 1): bx((sx*1.9, floors*FLOOR/2, 0.08), (0.2, floors*FLOOR, 0.16), shade(wall, 0.88))
    gt = ground_type
    if gt in ('shop', 'shutter', 'gate'):
        if gt == 'shutter':
            bx((0, 1.2, 0.03), (3.3, 2.4, 0.06), C['shutter'], mat='metal')
            for k in range(4): bx((0, 0.35 + k*0.55, 0.065), (3.3, 0.04, 0.02), shade(C['shutter'], 0.75), mat='metal', skip=('-z', '-y'))
            bx((0, 2.5, 0.12), (3.4, 0.2, 0.24), shade(C['shutter'], 0.6), mat='metal')
        else:
            shop_i = SIGN_I[0] % len(R['shop'])      # the sign this front will get (next_sign below)
            bx((0, 1.2, 0.02), (3.3, 2.4, 0.04), hexc('#2e2722'))
            for k in range(3):
                bx((0, 0.45 + k*0.65, 0.12), (3.0, 0.06, 0.2), C['wood'])
                for g_ in range(3): bx((-1.0 + g_*1.0, 0.6 + k*0.65, 0.12), (0.85, 0.24, 0.16), rr.choice(SIGNS + [C['white']]), skip=('-z', '-y'))
            if gt == 'gate':     # folding steel gate (cua xep) half open
                for k in range(9): bx((-1.6 + k*0.2, 1.2, 0.2), (0.03, 2.4, 0.03), C['dark'], mat='metal', skip=('-y', '+y'))
                for y in (0.1, 2.3): bx((-0.8, y, 0.2), (1.7, 0.05, 0.05), C['dark'], mat='metal')
            # printed vinyl with photos of what the shop sells, hung across the top of the opening
            bw = 3.2; bh = bw*MENU_ASPECT
            bx((0, 2.4 - bh/2, 0.235), (bw + 0.06, bh + 0.06, 0.03), C['dark'], mat='metal')
            for sx in (-1.4, 1.4): bx((sx, 2.455, 0.2), (0.03, 0.07, 0.1), C['dark'], mat='metal')   # hooks under the signboard
            tp(0, 2.4 - bh/2, bw, bh, MENU_R[shop_i], 0.252, mat='menu')
            if MA.FOOD[shop_i]: food_cart(M, shop_i)
        bx((0, 2.9, 0.08), (3.5, 0.85, 0.16), shade(wall, 0.6))
        tp(0, 2.9, 3.4, 0.82, next_sign(), 0.161)
        if rr.random() < 0.65:
            awn = rr.choice(AWN)
            vis.box((0, 0, 0.7), (3.8, 0.04, 1.4), awn, M=M @ mat4((0, 2.45, 0)) @ rx(14), mat='cloth')
            for k in range(4):
                vis.box((-1.425 + k*0.95, 0.025, 0.7), (0.45, 0.05, 1.42), shade(C['white'], 0.95), M=M @ mat4((0, 2.45, 0)) @ rx(14), mat='cloth', skip=('-y',))
        if rr.random() < 0.35:   # lu nuoc / cay kieng by the door
            vis.cyl((1.55, 0, 0.45), (1.55, 0.55, 0.45), 0.24, hexc('#6a4a30'), r1=0.18, seg=8, M=M, mat='env')
    elif gt == 'house':
        bx((-0.9, 1.1, 0.03), (1.1, 2.2, 0.06), C['wood'])
        bx((0.8, 1.5, 0.03), (1.4, 1.2, 0.06), C['glass'], mat='glass')
        bx((0.8, 1.5, 0.05), (1.5, 0.08, 0.04), C['frame']); bx((0.8, 1.5, 0.05), (0.08, 1.3, 0.04), C['frame'])
        for k in range(3): bx((0.35 + k*0.45, 1.5, 0.09), (0.04, 1.3, 0.04), C['dark'], mat='metal', skip=('-y', '+y'))
        bx((0, 0.5, 0.015), (3.6, 1.0, 0.03), shade(wall, 0.82))                      # tiled skirting
        if rr.random() < 0.3: tp(-0.9, 1.45, 0.5, 0.25, rr.choice(R['paper']), 0.065)
    else:  # 'wall': blank wall, small iron door, stencil ad
        bx((-1.1, 1.05, 0.03), (0.9, 2.1, 0.06), hexc('#4b5a5e'), mat='metal')
        bx((0, 0.5, 0.015), (3.6, 1.0, 0.03), shade(wall, 0.82))
        tp(0.75, 1.55, 2.0, 0.25, rr.choice(R['decal'][:6]), 0.012, mat='decal')
        if rr.random() < 0.5: tp(0.75, 2.05, 0.5, 0.25, rr.choice(R['paper']), 0.012)
    tp(-1.55, 2.3 if gt != 'house' and gt != 'wall' else 2.35, 0.3, 0.15, rr.choice(R['number']), {'shutter': 0.065, 'shop': 0.045, 'gate': 0.045}.get(gt, 0.012))    # house number, flat on the shutter / panel / wall
    if rr.random() < 0.15:   # electricity meters
        for k in range(3): bx((1.72, 1.7 + k*0.3, 0.12), (0.18, 0.25, 0.12), hexc('#8c9193'), mat='metal')
    for f in range(1, floors):
        y0 = f*FLOOR
        if rr.random() < 0.6:
            bx((0, y0 + 0.06, 0.55), (3.6, 0.12, 1.1), shade(wall, 0.8))
            bx((0, y0 + 0.55, 1.08), (3.6, 0.85, 0.02), shade(wall, 0.7), skip=())
            for k in range(4): bx((-1.65 + k*1.1, y0 + 0.6, 1.1), (0.05, 0.9, 0.05), C['dark'], mat='metal', skip=('-y', '+y'))
            if rr.random() < 0.5:
                for k in range(rr.randint(1, 3)):
                    px = rr.uniform(-1.4, 1.4)
                    bx((px, y0 + 0.3, 0.7), (0.35, 0.36, 0.35), C['rust'])
                    vis.sphere((px, y0 + 0.75, 0.7), 0.3, rr.choice([C['leaf'], C['leaf2']]), seg=5, rings=3, M=M, mat='env')
            elif rr.random() < 0.5:    # clothes drying on the balcony
                bx((0, y0 + 1.49, 0.95), (3.5, 0.03, 0.03), C['steel'], mat='metal')                 # drying rod
                for sx in (-1.735, 1.735): bx((sx, y0 + 1.49, 0.48), (0.03, 0.03, 0.96), C['steel'], mat='metal')
                for k in range(5): bx((-1.4 + k*0.6, y0 + 1.2, 0.95), (0.45, 0.55, 0.02), rr.choice(SIGNS + [C['white']]), mat='cloth', skip=())
            bx((0, y0 + 1.6, 0.03), (2.4, 2.4, 0.06), C['glass'], mat='glass')
            bx((0, y0 + 2.83, 0.06), (2.6, 0.1, 0.08), C['frame'])
            bx((0, y0 + 1.6, 0.06), (0.08, 2.4, 0.08), C['frame'])
        else:
            bx((0, y0 + 1.7, 0.03), (1.8, 1.5, 0.06), C['glass'], mat='glass')
            bx((0, y0 + 1.7, 0.06), (2.0, 0.08, 0.06), C['frame']); bx((0, y0 + 1.7, 0.06), (0.08, 1.6, 0.06), C['frame'])
            bx((0, y0 + 0.92, 0.18), (2.1, 0.08, 0.36), shade(wall, 0.8))
            if rr.random() < 0.6:
                bx((1.3, y0 + 0.5, 0.17), (0.8, 0.55, 0.3), C['white'], mat='metal')
                bx((1.3, y0 + 0.5, 0.33), (0.5, 0.4, 0.02), shade(C['white'], 0.7), mat='metal')
                for sx in (1.0, 1.6):                                                              # L brackets
                    bx((sx, y0 + 0.205, 0.17), (0.04, 0.04, 0.34), C['dark'], mat='metal')
                    bx((sx, y0 + 0.1, 0.02), (0.04, 0.25, 0.04), C['dark'], mat='metal')
        bx((0, y0 + 3.15, 0.12), (3.8, 0.12, 0.24), shade(wall, 0.85))

def roof_items(x, z, H, rr):
    # parapet
    for (dx, dz, sx, sz) in ((0, -1.9, 4, 0.2), (0, 1.9, 4, 0.2), (-1.9, 0, 0.2, 4), (1.9, 0, 0.2, 4)):
        vis.box((x + dx, H + 0.35, z + dz), (sx, 0.7, sz), C['roof'], mat='env', skip=('-y',))
    r = rr.random()
    if r < 0.45:   # stainless water tank (bon nuoc inox)
        vis.box((x, H + 0.3, z), (1.4, 0.6, 1.0), C['dark'], mat='metal', skip=('-y',))
        vis.cyl((x - 0.9, H + 1.15, z), (x + 0.9, H + 1.15, z), 0.55, C['steel'], seg=12, mat='metal')
    elif r < 0.65:  # tin roof shed
        vis.box((0, 0, 0), (3.4, 0.08, 3.0), C['tin'], M=mat4((x, H + 2.2, z)) @ rx(8), mat='metal')
        for sx in (-1.5, 1.5):
            for sz in (-1.3, 1.3): vis.box((x + sx, H + 1.1, z + sz), (0.08, 2.2, 0.08), C['dark'], mat='metal', skip=('-y',))
    if rr.random() < 0.3:   # antenna
        vis.cyl((x + 1.2, H, z + 1.2), (x + 1.2, H + 3.0, z + 1.2), 0.03, C['steel'], seg=5, mat='metal')
        vis.box((x + 1.2, H + 2.6, z + 1.2), (1.2, 0.04, 0.04), C['steel'], mat='metal')

def buildings():
    heights = {}
    for r in range(N):
        for c in range(N):
            if G[r][c] != '#': continue
            faces = [k for k, (dr, dc, _) in SIDES.items() if walk(r + dr, c + dc)]
            x, z = cx(c), cz(r)
            if not faces:
                H = rng.choice([7.0, 8.5, 10.2, 11.0])
                vis.box((x, H/2, z), (CELL, H, CELL), shade(C['roof'], rng.uniform(0.85, 1.1)), mat='env', skip=('-y',))
                heights[(r, c)] = H
                continue
            floors = rng.choice([2, 3, 3, 3, 4, 4])
            H = floors*FLOOR
            wall = rng.choice(WALLS)
            vis.box((x, H/2, z), (CELL, H, CELL), wall, mat='env', skip=('-y',))
            vis.box((x, H + 0.03, z), (CELL - 0.1, 0.06, CELL - 0.1), C['roof'], mat='env', skip=('-y',))
            for k in faces:
                dr, dc, yaw = SIDES[k]
                M = ry(yaw, (x + dc*CELL/2, 0, z + dr*CELL/2))
                gt = rng.choice(['shop', 'shop', 'shutter', 'gate', 'house', 'wall'])
                if G[r + dr][c + dc] in 'p': gt = 'house'
                facade(M, floors, wall, rng, gt)
            roof_items(x, z, H, rng)
            heights[(r, c)] = H
    return heights

def building_collision():
    used = [[False]*N for _ in range(N)]
    for r in range(N):
        for c in range(N):
            if G[r][c] != '#' or used[r][c]: continue
            w = 1
            while c + w < N and G[r][c + w] == '#' and not used[r][c + w]: w += 1
            h = 1
            while r + h < N and all(G[r + h][c + k] == '#' and not used[r + h][c + k] for k in range(w)): h += 1
            for i in range(h):
                for k in range(w): used[r + i][c + k] = True
            x0, z0 = cx(c) - CELL/2, cz(r) - CELL/2
            col((x0 + w*CELL/2, 10.0, z0 + h*CELL/2), (w*CELL, 20.0, h*CELL), 'building')

# ------------------------------------------------------------------ props
def motorbike(x, z, yaw, colr):
    M = ry(yaw, (x, 0, z))
    for wz in (-0.62, 0.62):
        vis.cyl((-0.06, 0.3, wz), (0.06, 0.3, wz), 0.3, C['dark'], seg=10, M=M, mat='env')
        vis.cyl((-0.065, 0.3, wz), (0.065, 0.3, wz), 0.14, C['steel'], seg=8, M=M, mat='metal')
    vis.box((0, 0.55, 0.0), (0.3, 0.35, 0.9), colr, M=M, mat='metal')
    vis.box((0, 0.78, -0.25), (0.32, 0.12, 0.7), C['dark'], M=M, mat='env')                   # seat
    vis.box((0, 0.85, 0.55), (0.32, 0.45, 0.18), colr, M=M @ mat4((0, 0, 0), quat_axis([1, 0, 0], 15)), mat='metal')  # front shield
    vis.box((0, 1.08, 0.6), (0.7, 0.05, 0.05), C['dark'], M=M, mat='metal')                   # handlebar
    vis.box((0, 1.0, 0.6), (0.04, 0.14, 0.05), C['dark'], M=M, mat='metal')                   # steering stem
    vis.box((0, 0.98, 0.68), (0.18, 0.12, 0.1), C['white'], M=M, mat='metal')                 # headlight
    vis.box((0, 0.42, -0.3), (0.12, 0.1, 0.5), C['steel'], M=M, mat='metal')                  # exhaust

def car(x, z, yaw, colr, truck=False):
    M = ry(yaw, (x, 0, z))
    if truck:
        vis.box((0, 1.0, 1.9), (2.1, 1.5, 1.6), colr, M=M, mat='metal')               # cab
        vis.box((0, 2.05, 1.9), (2.0, 0.7, 1.4), colr, M=M, mat='metal')
        vis.box((0, 2.1, 2.62), (1.9, 0.55, 0.04), C['glass'], M=M, mat='glass')
        vis.box((0, 1.55, -0.9), (2.2, 2.1, 4.0), hexc('#d8d4cc'), M=M, mat='metal')  # cargo box
        vis.box((0, 2.1, -0.9), (2.24, 0.5, 3.6), C['blue'], M=M, mat='metal')        # stripe
        for wz in (1.9, -1.6, -2.4):
            for wx in (-1.0, 1.0):
                vis.cyl((wx - 0.15, 0.45, wz), (wx + 0.15, 0.45, wz), 0.47, C['dark'], seg=10, M=M, mat='env')   # 10-gon: flat side on the road
        col((x, 1.4, z), rot_aabb(2.3, 2.8, 6.3, yaw), 'vehicle')
    else:
        vis.box((0, 0.65, 0), (1.8, 0.7, 4.2), colr, M=M, mat='metal')
        vis.box((0, 1.25, -0.2), (1.6, 0.55, 2.2), colr, M=M, mat='metal')
        vis.box((0, 1.25, 0.92), (1.5, 0.45, 0.04), C['glass'], M=M @ mat4((0, 0, 0), quat_axis([1, 0, 0], -30)), mat='glass')
        vis.box((0.81, 1.25, -0.2), (0.02, 0.4, 1.9), C['glass'], M=M, mat='glass')
        vis.box((-0.81, 1.25, -0.2), (0.02, 0.4, 1.9), C['glass'], M=M, mat='glass')
        vis.box((0, 1.6, -0.2), (0.5, 0.15, 0.3), hexc('#f2c230'), M=M, mat='env')     # taxi light
        for wz in (1.35, -1.35):
            for wx in (-0.85, 0.85):
                vis.cyl((wx - 0.12, 0.35, wz), (wx + 0.12, 0.35, wz), 0.35, C['dark'], seg=10, M=M, mat='env')
        col((x, 0.8, z), rot_aabb(1.9, 1.6, 4.3, yaw), 'vehicle')

def rot_aabb(w, h, d, yaw):
    a = abs(math.cos(math.radians(yaw))); b = abs(math.sin(math.radians(yaw)))
    return (w*a + d*b, h, w*b + d*a)

def stall(x, z, yaw, rr):
    M = ry(yaw, (x, 0, z))
    vis.box((0, 0.85, 0), (2.6, 0.08, 1.5), C['wood'], M=M, mat='env')
    vis.box((0, 0.42, 0), (2.5, 0.8, 1.4), shade(C['wood'], 0.75), M=M, mat='env', skip=('-y',))
    goods = [hexc('#e8c547'), hexc('#d9452e'), hexc('#7fb540'), hexc('#f08a24'), hexc('#c94f7c'), hexc('#8a5a2b')]
    for i in range(4):
        for k in range(2):
            gx, gz = -0.9 + i*0.6, -0.35 + k*0.7
            vis.box((gx, 0.95, gz), (0.5, 0.12, 0.55), hexc('#5d4a35'), M=M, mat='env')      # basket
            g = rr.choice(goods)
            for q in range(3):
                vis.sphere((gx - 0.12 + q*0.12, 1.07, gz + rr.uniform(-0.1, 0.1)), 0.08, g, seg=6, rings=3, M=M, mat='env')
    for sx in (-1.25, 1.25):
        for sz in (-0.7, 0.7):
            vis.box((sx, 1.25, sz), (0.06, 2.5, 0.06), C['steel'], M=M, mat='metal', skip=('-y',))
    tarp = rr.choice(AWN)
    vis.box((0, 0, 0), (3.2, 0.04, 2.2), tarp, M=M @ mat4((0, 2.5, 0)) @ rx(-8), mat='cloth')
    for k in range(3):
        vis.box((-1.07 + k*1.07, 0.025, 0), (0.5, 0.04, 2.22), C['white'], M=M @ mat4((0, 2.5, 0)) @ rx(-8), mat='cloth')
    col((x, 0.5, z), rot_aabb(2.6, 1.0, 1.5, yaw), 'stall')

def stools(x, z, n, colr, rr):
    vis.box((x, 0.3, z), (0.6, 0.06, 0.6), colr, mat='env')
    for sx in (-0.25, 0.25):
        for sz in (-0.25, 0.25): vis.box((x + sx, 0.14, z + sz), (0.05, 0.28, 0.05), colr, mat='env', skip=('-y',))
    for i in range(n):
        a = 2*math.pi*i/n + rr.uniform(-0.2, 0.2); sx, sz = x + 0.65*math.cos(a), z + 0.65*math.sin(a)
        vis.box((sx, 0.24, sz), (0.3, 0.05, 0.3), colr, mat='env')
        vis.cyl((sx, 0.0, sz), (sx, 0.22, sz), 0.16, colr, r1=0.13, seg=6, mat='env', caps=False)

def crates(x, z, w, d, h, colr, name='crates'):
    vis.box((x, h/2, z), (w, h, d), colr, mat='env', skip=('-y',))
    for k in range(int(h/0.4)):
        vis.box((x, 0.4*(k + 1) - 0.02, z), (w + 0.02, 0.04, d + 0.02), shade(colr, 0.85), mat='env')
    col((x, h/2, z), (w, h, d), name, {'penetrable': True})

def barrier(x, z, yaw, L=2.0):
    M = ry(yaw, (x, 0, z))
    vis.prism([(-0.3, 0), (0.3, 0), (0.12, 0.25), (0.08, 0.85), (-0.08, 0.85), (-0.12, 0.25)], -L/2, L/2,
              hexc('#c9c5bd'), M=M, mat='env')
    vis.box((0, 0.6, 0), (L + 0.01, 0.12, 0.2), C['red'], M=M, mat='env')
    col((x, 0.42, z), rot_aabb(L, 0.85, 0.6, yaw), 'barrier')

def tree(x, z, h, rr):
    vis.cyl((x, 0, z), (x, h*0.55, z), 0.22, C['trunk'], seg=7, mat='env')
    for k in range(3):
        vis.sphere((x + rr.uniform(-0.6, 0.6), h*0.62 + k*0.7, z + rr.uniform(-0.6, 0.6)), 1.6 - k*0.3,
                   rr.choice([C['leaf'], C['leaf2']]), seg=7, rings=5, mat='env')
    col((x, h*0.3, z), (0.5, h*0.6, 0.5), 'tree')

def bench(x, z, yaw):
    M = ry(yaw, (x, 0, z))
    vis.box((0, 0.45, 0), (1.8, 0.08, 0.5), C['wood'], M=M, mat='env')
    vis.box((0, 0.8, -0.22), (1.8, 0.4, 0.06), C['wood'], M=M, mat='env')
    for sx in (-0.75, 0.75): vis.box((sx, 0.6, -0.22), (0.06, 0.3, 0.05), C['dark'], M=M, mat='metal')   # backrest posts
    for sx in (-0.75, 0.75): vis.box((sx, 0.22, 0), (0.08, 0.44, 0.45), C['dark'], M=M, mat='metal', skip=('-y',))

def lamp(x, z):
    vis.cyl((x, 0, z), (x, 4.5, z), 0.08, hexc('#2f3a33'), seg=6, mat='metal')
    vis.box((x, 4.55, z), (0.5, 0.25, 0.5), hexc('#2f3a33'), mat='metal')
    vis.box((x, 4.4, z), (0.38, 0.06, 0.38), hexc('#fff3c4'), mat='lamp')

POLES = []
def pole(x, z, h=8.0):
    vis.cyl((x, 0, z), (x, h, z), 0.16, C['pole'], r1=0.11, seg=6, mat='env')
    vis.box((x, h - 0.6, z), (1.6, 0.12, 0.12), C['pole'], mat='env')
    vis.cyl((x + 0.5, h - 1.5, z), (x + 0.5, h - 0.8, z), 0.28, hexc('#6f7478'), seg=8, mat='metal')  # transformer can
    col((x, h/2, z), (0.35, h, 0.35), 'pole')
    POLES.append((x, h, z))

def wire(p0, p1, sag=0.8, n=6, col_=None):
    p0 = np.asarray(p0, float); p1 = np.asarray(p1, float)
    pts = [p0 + (p1 - p0)*t + np.array([0, -sag*4*t*(1 - t), 0]) for t in np.linspace(0, 1, n + 1)]
    for a, b in zip(pts, pts[1:]):
        vis.cyl(a, b, 0.018, col_ or C['wire'], seg=4, mat='env', caps=False)

def laundry(x0, z0, x1, z1, y):
    wire((x0, y, z0), (x1, y, z1), sag=0.25, n=4, col_=C['steel'])
    n = int(math.hypot(x1 - x0, z1 - z0)/0.7)
    for i in range(1, n):
        t = i/n; x = x0 + (x1 - x0)*t; z = z0 + (z1 - z0)*t
        ang = math.degrees(math.atan2(x1 - x0, z1 - z0))
        vis.box((0, 0, 0), (0.02, 0.6, 0.45), rng.choice(SIGNS + [C['white']]),
                M=ry(ang, (x, y - 0.29 - 0.25*4*t*(1 - t), z)), mat='cloth')

def props():
    # --- Site A: market (cho)
    ax0, ax1 = cx(1) - 2, cx(10) + 2; az0, az1 = cz(5) - 2, cz(11) + 2
    for i, sx in enumerate((-48.5, -41.0, -33.5, -26.0)):
        for k, sz in enumerate((-33.5, -26.5, -19.5)):
            if (i, k) in ((1, 1), (2, 1)): continue       # open plant zone in the middle
            stall(sx, sz, 0 if (i + k) % 2 == 0 else 90, rng)
    letter('A', -37.5, -26.0, 4.5, hexc('#9a3a2c'))
    # market gate (cong cho) at the north entrance, with sign and red lanterns
    gx, gz = cx(5), cz(5) - 2
    for sx in (-5.6, 5.6):
        vis.box((gx + sx, 2.6, gz), (0.6, 5.2, 0.6), C['red'], mat='env', skip=('-y',))
        col((gx + sx, 2.6, gz), (0.6, 5.2, 0.6), 'gate')
    vis.box((gx, 5.0, gz), (12.2, 1.7, 0.5), C['red'], mat='env')
    vis.box((gx, 5.95, gz), (13.0, 0.2, 0.9), hexc('#5e1c17'), mat='env')
    vis.tplane((gx, 5.0), 6.0, 1.5, R['gate'], 'sign', z=gz + 0.252)
    vis.tplane((0, 5.0), 6.0, 1.5, R['gate'], 'sign', M=ry(180, (gx, 0, gz)), z=0.252)
    for k in range(6): lantern(gx - 5.0 + k*2.0, 3.4, gz)              # string tied to the beam underside
    crates(-53.0, -38.0, 1.2, 1.2, 1.6, C['styro']); crates(-19.5, -38.5, 2.4, 1.2, 1.2, C['styro'])
    crates(-19.0, -14.5, 1.2, 1.2, 2.0, C['wood']); crates(-54.0, -15.0, 1.2, 2.4, 1.2, C['styro'])
    for p in ((-45.0, -37.0), (-30.0, -37.5), (-52.5, -24.0), (-21.0, -26.0)):
        motorbike(p[0], p[1], rng.choice([0, 90, 180, 270]) + rng.uniform(-15, 15), rng.choice(SIGNS))
    stools(-30.0, -15.5, 4, C['plastic_red'], rng); stools(-46.0, -15.0, 3, C['plastic_blue'], rng)
    # --- Site B: crossroads (nga tu)
    car(26.0, -30.0, 90, hexc('#e6e4dc'), truck=True)
    car(44.0, -21.0, 20, hexc('#f2f0ea'))
    barrier(33.0, -17.0, 0); barrier(35.2, -17.0, 0); barrier(47.0, -36.0, 90)
    crates(51.5, -14.5, 1.2, 1.2, 1.2, C['wood']); crates(20.0, -38.5, 2.4, 1.2, 1.6, C['styro'])
    vis.box((52.0, 1.3, -37.0), (2.4, 2.6, 2.0), C['green'], mat='env', skip=('-y',))       # kiosk
    vis.box((52.0, 2.675, -37.0), (2.8, 0.15, 2.4), C['red'], mat='env')
    vis.box((52.0, 1.6, -35.98), (1.8, 0.9, 0.04), C['glass'], mat='glass')
    col((52.0, 1.3, -37.0), (2.4, 2.6, 2.0), 'kiosk')
    letter('B', 37.0, -27.0, 4.5, hexc('#a0702c'))
    # traffic light
    tlx, tlz = 30.5, -16.0
    vis.cyl((tlx, 0, tlz), (tlx, 4.2, tlz), 0.1, C['dark'], seg=6, mat='metal')
    vis.box((tlx + 1.6, 4.1, tlz), (3.2, 0.12, 0.12), C['dark'], mat='metal')
    vis.box((tlx + 2.8, 3.7, tlz), (0.4, 1.1, 0.35), C['dark'], mat='metal')
    for k, cc in enumerate((hexc('#ff3b2f'), hexc('#ffc21a'), hexc('#2bd46b'))):
        vis.box((tlx + 2.8, 4.05 - k*0.33, tlz + 0.18), (0.22, 0.22, 0.02), cc, mat='lamp' if k == 0 else 'env')
    col((tlx, 2.1, tlz), (0.25, 4.2, 0.25), 'pole')
    for p in ((54.0, -27.0), (54.0, -24.5), (19.0, -21.0)):
        motorbike(p[0], p[1], 90 + rng.uniform(-10, 10), rng.choice(SIGNS))
    # --- Mid park (cong vien)
    for (x, z) in ((-11.0, -8.5), (11.5, -9.0), (-10.5, 9.0), (10.0, 8.5), (-13.5, 0.5), (13.5, -0.5)):
        tree(x, z, rng.uniform(5.5, 7.0), rng)
    vis.cyl((0, 0, 0), (0, 0.6, 0), 2.2, hexc('#b7b2a8'), seg=14, mat='env')                  # fountain
    vis.cyl((0, 0.6, 0), (0, 0.65, 0), 2.0, hexc('#4f8fb8'), seg=14, mat='glass')
    vis.cyl((0, 0.6, 0), (0, 1.8, 0), 0.35, hexc('#b7b2a8'), seg=8, mat='env')
    col((0, 0.6, 0), (4.2, 1.2, 4.2), 'fountain')
    for (x, z, w, d) in ((-6.0, -5.5, 4.0, 0.8), (6.0, 5.5, 4.0, 0.8), (6.0, -5.5, 0.8, 4.0), (-6.0, 5.5, 0.8, 4.0)):
        vis.box((x, 0.35, z), (w, 0.7, d), hexc('#a49d90'), mat='env', skip=('-y',))         # flower beds (cover)
        vis.box((x, 0.75, z), (w - 0.2, 0.12, d - 0.2), hexc('#d24a7a'), mat='env')
        col((x, 0.35, z), (w, 0.7, d), 'planter')
    for (x, z, yaw) in ((-3.5, -12.0, 0), (3.5, 12.0, 180), (-14.0, -4.0, 90), (14.0, 4.0, -90)):
        bench(x, z, yaw)
    for (x, z) in ((-15.0, -11.0), (15.0, 11.0), (15.0, -11.0), (-15.0, 11.0)):
        lamp(x, z)
    # --- Main road (duong lon)
    for z in np.arange(-8, 47, 11.0):
        pole(cx(1) - 1.3, z)
    for (a, b) in zip(POLES[:-1], POLES[1:]):
        for dy, dx in ((-0.6, -0.6), (-0.6, 0.6), (-0.9, 0.0)):
            wire((a[0] + dx, a[1] + dy, a[2]), (b[0] + dx, b[1] + dy, b[2]), sag=0.7)
    for k, z in enumerate(np.arange(-6, 44, 3.2)):     # parked bikes along the main road: keep one in three
        if rng.random() < 0.7: (motorbike if k % 3 == 0 else (lambda *a: hidden(motorbike, *a)))(cx(4) + 1.0, z + rng.uniform(-0.4, 0.4), 90 + rng.uniform(-12, 12), rng.choice(SIGNS))
    car(cx(2), 6.0, 180, hexc('#e8e6e0')); car(cx(3), 30.0, 0, hexc('#c23a32'))
    crates(cx(1) + 0.5, 20.0, 1.2, 2.4, 1.2, C['styro']); crates(cx(4) + 1.0, -9.0, 1.2, 1.2, 1.6, C['wood'])
    hidden(stools, cx(1) + 1.2, 35.0, 4, C['plastic_red'], rng)
    # cross-road wires to buildings
    for (x, h, z) in POLES[::2]:
        wire((x, h - 0.6, z), (cx(4) + 2.0, 7.0, z + 3.0), sag=1.0)
    # --- Alley (hem nho)
    hx = [(cx(26), cz(r)) for r in range(12, 16)] + [(cx(24), cz(r)) for r in range(16, 19)] + [(cx(26), cz(r)) for r in range(20, 27)]
    for i, (x, z) in enumerate(hx):
        if i % 3 == 0: laundry(x - 2.0, z - 1.0, x + 2.0, z + 0.8, 4.2)   # line hooked into both walls
        if i % 4 == 1: hidden(motorbike, x + 1.1, z, rng.uniform(-10, 10), rng.choice(SIGNS))   # alley kept clear
    hidden(stools, cx(25), cz(19), 3, C['plastic_blue'], rng)
    crates(cx(24) - 0.9, cz(17), 1.2, 1.2, 1.2, C['styro'])
    # --- connectors / spawns cover
    crates(cx(8), cz(12) - 0.5, 1.2, 1.2, 1.6, C['wood']); crates(cx(21), cz(13), 1.2, 1.2, 1.2, C['styro'])
    crates(cx(14) + 1.5, cz(8), 1.2, 1.2, 1.2, C['wood']); crates(cx(15) - 1.3, cz(21), 1.2, 1.2, 1.6, C['styro'])
    for x in (cx(12), cx(17)):
        hidden(motorbike, x, cz(26) + 1.0, 0, rng.choice(SIGNS)); hidden(motorbike, x, cz(3) - 1.0, 180, rng.choice(SIGNS))

# ------------------------------------------------------------------ build

def lantern(x, y, z):
    vis.cyl((x, y + 0.45, z), (x, y + 0.75, z), 0.008, C['wire'], seg=4, mat='env', caps=False)
    vis.sphere((x, y + 0.2, z), 0.24, C['lantern'], seg=8, rings=5, mat='lamp_red', sy=1.25)
    for dy in (0.5, -0.1): vis.cyl((x, y + dy - 0.02, z), (x, y + dy + 0.02, z), 0.12, hexc('#c9a43e'), seg=8, mat='env')
    vis.cyl((x, y - 0.12, z), (x, y - 0.4, z), 0.03, hexc('#c9a43e'), r1=0.05, seg=6, mat='env')

def non_la(x, y, z):
    vis.cyl((x, y, z), (x, y + 0.2, z), 0.24, C['straw'], r1=0.0, seg=10, mat='env')

def street_plate(x, z, yaw, rect):
    vis.cyl((x, 0, z), (x, 2.7, z), 0.04, C['steel'], seg=6, mat='metal')
    M = ry(yaw, (x, 0, z))
    vis.box((0, 2.5, 0), (0.92, 0.25, 0.03), hexc('#1c4a96'), M=M, mat='env')
    vis.tplane((0, 2.5), 0.9, 0.225, rect, 'sign', M=M, z=0.016)
    vis.tplane((0, 2.5), 0.9, 0.225, rect, 'sign', M=M @ ry(180), z=0.016)
    col((x, 1.35, z), (0.12, 2.7, 0.12), 'pole')

def banh_mi_cart(x, z, yaw, rect):
    M = ry(yaw, (x, 0, z))
    vis.box((0, 0.75, 0), (1.3, 0.5, 0.65), hexc('#8a9096'), M=M, mat='metal')
    vis.box((0, 1.25, 0), (1.25, 0.5, 0.6), C['glass'], M=M, mat='glass')
    vis.box((0, 1.52, 0), (1.32, 0.04, 0.66), C['inox'], M=M, mat='metal')
    for i in range(6): vis.box((-0.45 + i*0.18, 1.08, 0.0), (0.12, 0.06, 0.35), hexc('#d3a35a'), M=M, mat='env')   # loaves
    vis.box((0, 1.75, 0.0), (1.3, 0.38, 0.04), C['red'], M=M, mat='env')
    vis.tplane((0, 1.75), 1.28, 0.32, rect, 'sign', M=M, z=0.021)
    vis.tplane((0, 1.75), 1.28, 0.32, rect, 'sign', M=M @ ry(180), z=0.021)
    for sx in (-0.5, 0.5): vis.cyl((sx, 0.25, -0.36), (sx, 0.25, -0.3), 0.25, C['dark'], seg=10, M=M, mat='env')
    vis.cyl((0.6, 0.18, 0.36), (0.6, 0.18, 0.3), 0.18, C['dark'], seg=8, M=M, mat='env')
    vis.cyl((0.6, 0.5, 0), (0.6, 2.4, 0), 0.025, C['steel'], seg=5, M=M, mat='metal')
    vis.cyl((0.6, 2.2, 0), (0.6, 2.55, 0), 1.0, hexc('#3b5f40'), r1=0.0, seg=10, M=M, mat='cloth')     # umbrella
    col((x, 0.8, z), rot_aabb(1.4, 1.6, 0.8, yaw), 'cart')

def ve_so_cart(x, z, yaw):
    M = ry(yaw, (x, 0, z))
    vis.box((0, 0.9, 0), (0.6, 0.6, 0.12), hexc('#d8d2c2'), M=M, mat='env')
    for i in range(4):
        for k in range(3): vis.box((-0.22 + i*0.15, 0.75 + k*0.17, 0.065), (0.12, 0.14, 0.01), rr_pick(), M=M, mat='env')
    vis.tplane((0, 1.285), 0.6, 0.15, R['shop'][39], 'sign', M=M, z=0.0)                  # sign sits on the ticket board
    vis.box((0, 1.285, -0.005), (0.62, 0.17, 0.01), C['red'], M=M, mat='env')
    vis.cyl((0, 0, 0), (0, 0.6, 0), 0.03, C['steel'], seg=5, M=M, mat='metal')

def rr_pick(): return rng.choice([hexc('#d9b45a'), hexc('#c96a5a'), hexc('#6a9ac9'), hexc('#8ac97a')])

def quan_coc(x, z, n=4, rr=None):
    rr = rr or rng
    vis.box((x, 0.42, z), (0.8, 0.04, 0.6), C['inox'], mat='metal')
    for sx in (-0.35, 0.35):
        for sz in (-0.25, 0.25): vis.box((x + sx, 0.2, z + sz), (0.03, 0.4, 0.03), C['inox'], mat='metal', skip=('-y',))
    vis.cyl((x - 0.15, 0.44, z), (x - 0.15, 0.6, z), 0.06, hexc('#e8e2d0'), seg=8, mat='env')            # tea pot
    for k in range(3): vis.cyl((x + 0.1 + k*0.08, 0.44, z + 0.1), (x + 0.1 + k*0.08, 0.53, z + 0.1), 0.028, hexc('#c9a84a'), seg=6, mat='glass')
    for i in range(n):
        a = 2*math.pi*i/n + rr.uniform(-0.3, 0.3); sx, sz = x + 0.75*math.cos(a), z + 0.6*math.sin(a)
        colr = rr.choice([C['plastic_red'], C['plastic_blue']])
        vis.box((sx, 0.26, sz), (0.28, 0.04, 0.28), colr, mat='env')
        vis.cyl((sx, 0.0, sz), (sx, 0.24, sz), 0.15, colr, r1=0.12, seg=6, mat='env', caps=False)

def ganh_hang(x, z, yaw, rr=None):
    rr = rr or rng
    M = ry(yaw, (x, 0, z))
    for sz in (-0.65, 0.65):
        vis.cyl((0, 0.0, sz), (0, 0.35, sz), 0.28, hexc('#9c7b4a'), r1=0.32, seg=10, M=M, mat='env')
        for q in range(4):
            vis.sphere((rr.uniform(-0.12, 0.12), 0.4, sz + rr.uniform(-0.12, 0.12)), 0.09, rr.choice([hexc('#d9b45a'), hexc('#9ac95a'), hexc('#d97a4a')]), seg=6, rings=3, M=M, mat='env')
    vis.box((0, 0.05, 0), (0.05, 0.05, 1.9), hexc('#a8844f'), M=M @ mat4((0, 0.42, 0)) @ rx(8), mat='env')   # don ganh
    xx, _, zz = (M @ np.array([0.0, 0, 0.65, 1]))[:3]; non_la(xx, 0.47, zz)

def bao_gao(x, z, n=3):
    for i in range(n):
        vis.box((x + (i % 2)*0.55, 0.22 + (i // 2)*0.42, z), (0.5, 0.42, 0.75), hexc('#d8d0b8'), mat='env', skip=('-y',))
        vis.box((x + (i % 2)*0.55, 0.3 + (i // 2)*0.42, z + 0.376), (0.3, 0.18, 0.004), hexc('#3a5f8a'), mat='env')

def loa_phuong(x, y, z):
    for yaw in (0, 120, 240):
        d = np.array([math.sin(math.radians(yaw)), -0.25, math.cos(math.radians(yaw))])
        vis.cyl((x, y, z), (x + 0.45*d[0], y + 0.45*d[1], z + 0.45*d[2]), 0.05, hexc('#c4c8c8'), r1=0.22, seg=8, mat='metal')

def vn_props():
    # lantern strings across the market
    for zz in (-30.0, -23.0):
        wx0, wx1 = cx(1) - 2.0, cx(10) + 2.0                  # wall faces on both sides of the market
        wire((wx0, 5.0, zz), (wx1, 5.0, zz), sag=0.8, n=18, col_=C['wire'])
        for k in range(1, 9):
            t = k/9; x = wx0 + (wx1 - wx0)*t; lantern(x, 5.0 - 0.75 - 0.8*4*t*(1 - t), zz)
    # banner across the main road
    for (x0, x1, zz) in ((cx(1) - 1.6, cx(4) + 1.6, 28.0),):
        for x in (x0, x1): vis.cyl((x, 0, zz), (x, 6.0, zz), 0.06, C['steel'], seg=6, mat='metal')
        vis.tplane(((x0 + x1)/2, 5.2), x1 - x0 - 0.1, (x1 - x0 - 0.3)/8, R['banner'][0], 'sign', z=zz + 0.01)
        vis.tplane((0, 5.2), x1 - x0 - 0.1, (x1 - x0 - 0.3)/8, R['banner'][0], 'sign', M=ry(180, ((x0 + x1)/2, 0, zz)), z=0.01)
    # khai truong banner on the alley side
    vis.tplane((0, 3.6), 3.6, 0.45, R['banner'][1], 'sign', M=ry(90, (cx(26) - 2.0, 0, cz(22))), z=0.165)   # stretched across the pilasters
    # street name plates
    for (x, z, yaw, k) in ((cx(1) + 0.6, cz(12) + 0.2, 0, 0), (cx(26) - 1.4, cz(26) + 1.6, 0, 1), (cx(7) + 0.4, cz(3) - 1.2, 90, 2),
                           (cx(14) - 1.6, cz(4) + 0.3, 0, 3), (cx(23) + 1.4, cz(3) + 1.2, 90, 4), (cx(11) - 1.4, cz(13) - 1.4, 90, 5),
                           (cx(19) + 1.2, cz(12) + 1.4, 90, 6), (cx(15) + 1.6, cz(24) - 1.0, 0, 7)):
        street_plate(x, z, yaw, R['street'][k])
    # painted site letters on walls
    vis.tplane((0, 2.6), 5.0, 0.625, R['decal'][6], 'decal', M=ry(0, (cx(2), 0, cz(5) - 2.0)), z=0.02)
    vis.tplane((0, 2.6), 5.0, 0.625, R['decal'][7], 'decal', M=ry(0, (cx(27), 0, cz(5) - 2.0)), z=0.02)
    # street food and vendors
    banh_mi_cart(cx(13) + 0.5, cz(27), 15, R['shop'][3]); banh_mi_cart(cx(2), cz(18), 90, R['shop'][3])
    banh_mi_cart(-12.5, 4.0, -70, R['shop'][1])
    ve_so_cart(cx(17), cz(26) - 0.5, 200); ve_so_cart(cx(24) + 0.8, cz(17), 90)
    for (x, z) in ((-9.0, 10.3), (cx(1) + 1.0, 38.0), (cx(26) + 0.4, cz(21)), (45.0, -14.5), (-51.0, -16.5), (cx(15), cz(26))):
        # tea stalls in the middle of a path (park, alley, spawn connector) removed
        (hidden if (x, z) in ((-9.0, 10.3), (cx(26) + 0.4, cz(21)), (cx(15), cz(26))) else (lambda f, *a: f(*a)))(quan_coc, x, z)
    for (x, z, yaw) in ((-44.0, -16.0, 20), (-23.0, -36.5, 80), (10.0, 10.3, 0), (cx(3), 10.0, 90)):
        hidden(ganh_hang, x, z, yaw)                     # shoulder-pole baskets lying on the walkways removed
    for (x, z) in ((-50.5, -36.0), (-27.0, -38.5), (-38.0, -38.5)):
        bao_gao(x, z); non_la(x, 0.85, z)                 # non la left on top of the sacks
    for (x, h, z) in POLES[1::2]: loa_phuong(x, h - 1.0, z)
    for (x, h, z) in POLES:       # electricity meter clusters on poles
        for k in range(4): vis.box((x + 0.2, 2.0 + k*0.32, z + (k % 2)*0.22 - 0.11), (0.16, 0.26, 0.18), hexc('#8c9193'), mat='metal')

def ao(b, mats=('env',)):
    """cheap baked ambient occlusion in vertex colors: darker near the ground"""
    for m in mats:
        g = b.groups.get(m)
        if not g: continue
        for i, p in enumerate(g['pos']):
            k = 0.78 + 0.22*min(1.0, max(0.0, p[1])/2.5)
            if p[1] < 0.02: k = 1.0
            g['col'][i] = tuple(v*k for v in g['col'][i])

def main():
    ground(); buildings(); building_collision(); props(); vn_props()
    # map boundary walls (invisible)
    ext = N*CELL/2
    for (c, s) in (((0, 10, -ext - 0.5), (N*CELL + 2, 20, 1)), ((0, 10, ext + 0.5), (N*CELL + 2, 20, 1)),
                   ((-ext - 0.5, 10, 0), (1, 20, N*CELL + 2)), ((ext + 0.5, 10, 0), (1, 20, N*CELL + 2))):
        col(c, s, 'boundary')
    ao(vis)
    g = GLB()
    tex = g.image('pho_cho_signs', SIGN_PNG)
    g.define_material('sign', rough=0.7, tex=tex);
    g.define_material('menu', rough=0.6, tex=g.image('pho_cho_menu', MENU_PNG)); g.define_material('decal', rough=0.95, tex=tex, alpha='MASK')
    g.define_material('lamp_red', rough=0.5, emissive=(0.55, 0.08, 0.05))
    g.define_material('env', rough=0.9); g.define_material('metal', rough=0.45, metal=0.5)
    g.define_material('glass', rough=0.12, metal=0.25); g.define_material('cloth', rough=0.95, double=True)
    g.define_material('lamp', rough=0.5, emissive=(1.0, 0.92, 0.7))
    g.define_material('collision', color=(1, 0, 1, 1), rough=1.0)
    vm, vt, vs = g.mesh_quantized('pho_cho_visual', vis)
    visual = g.node('Visual', mesh=vm, t=vt, s=vs)
    # collision: one shared unit cube
    cb = Builder(); cb.box((0, 0, 0), (1, 1, 1), (1, 0, 1), mat='collision')
    cube = g.mesh_from_builder('col_unit_cube', cb)
    col_nodes = []
    for i, (c, s, name, ex) in enumerate(cols):
        e = {'type': name}
        if ex: e.update(ex)
        col_nodes.append(g.node(f'col_{name}_{i:03d}', mesh=cube, t=c, s=s, extras=e))
    collision = g.node('Collision', children=col_nodes, extras={'hidden': True, 'note': 'axis-aligned boxes; hide in game'})
    # markers
    mk = []
    t_area = (cx(11), cx(18), cz(25), cz(28)); d_area = (cx(11), cx(18), cz(2), cz(3))
    for i in range(5):
        x = -6 + i*3.0
        mk.append(g.node(f'spawn_T_{i+1}', t=(x, 0, 48.0 + (i % 2)*2.5), r=quat_axis([0, 1, 0], 180), extras={'team': 'attacker'}))
        mk.append(g.node(f'spawn_CT_{i+1}', t=(x, 0, -48.5 - (i % 2)*2.0), extras={'team': 'defender'}))
    mk.append(g.node('bomb_spawn', t=(0, 0.1, 46.0)))
    mk.append(g.node('site_A', t=(-36.0, 0, -26.0), extras={'size': [40.0, 6.0, 28.0], 'label': 'Khu A - Cho'}))
    mk.append(g.node('site_B', t=(36.0, 0, -26.0), extras={'size': [40.0, 6.0, 28.0], 'label': 'Khu B - Nga tu'}))
    mk.append(g.node('buyzone_T', t=(0, 0, 48.0), extras={'size': [32.0, 6.0, 16.0]}))
    mk.append(g.node('buyzone_CT', t=(0, 0, -48.0), extras={'size': [32.0, 6.0, 8.0]}))
    callouts = {'Cho': (-36, -26), 'Cong cho': (cx(5), cz(5) - 2), 'Nga tu': (36, -26), 'Cong vien': (0, 0),
                'Duong lon': (cx(2) + 2, 18), 'Hem nho': (cx(25), cz(17)), 'Noi A': (cx(8) + 2, cz(12) + 2),
                'Noi B': (cx(21), cz(12) + 2)}
    for nm, (x, z) in callouts.items():
        mk.append(g.node(f'callout_{nm.replace(" ", "_")}', t=(x, 0, z), extras={'label': nm}))
    markers = g.node('Markers', children=mk)
    root = g.node('Map_PhoCho', children=[visual, collision, markers],
                  extras={'name': 'Pho Cho', 'size_m': [120, 120], 'north': '-Z'})
    grid = [''.join(row) for row in G]
    path = f'{OUT}/map_pho_cho.glb'
    g.save(path, [root], extras={'nav_grid': {'cell_size': CELL, 'origin_xz': [-N*CELL/2, -N*CELL/2], 'rows': grid,
                                              'legend': {'#': 'building', '.': 'street', 'r': 'main road', 'h': 'alley',
                                                         'm': 'site A market', 'x': 'site B crossroads', 'p': 'park',
                                                         'D': 'defender spawn', 'T': 'attacker spawn'}}})
    nv = sum(gg['n'] for gg in vis.groups.values()); nt = sum(len(gg['idx'])//3 for gg in vis.groups.values())
    print(path, os.path.getsize(path), 'verts', nv, 'tris', nt, 'collision boxes', len(cols))
    print('\n'.join(grid))

if __name__ == '__main__':
    main()

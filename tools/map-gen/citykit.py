"""Shared city-map builder (grid of 4 m cells) used by the Ha Noi and Sai Gon maps.
Re-uses the prop library of map_v2 (Pho Cho) by rebinding its module globals per map.
Cell legend: '#' building | '.' street | 'r' boulevard | 'h' alley | 'k' railway lane | 'i' covered passage
             'A' / 'B' bomb sites | 'p' park / square | 'w' water | 'b' bridge | 'D' defender spawn | 'T' attacker spawn"""
import io, os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from glb import *
import map_v2 as m

CELL = 4.0
WALKABLE = set('.rhkiABpbDT')
import os as _os
def _font(linux, win):
    # Font DejaVu (Linux); không có thì dùng Arial của Windows. Không dùng Arial Narrow: thiếu dấu tiếng Việt (ả, ọ, ữ...).
    return linux if _os.path.exists(linux) or not _os.path.exists(win) else win
FB = _font('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'C:/Windows/Fonts/arialbd.ttf')
FBC = _font('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf', 'C:/Windows/Fonts/arialbd.ttf')
FR = _font('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed.ttf', 'C:/Windows/Fonts/arial.ttf')

# ================================================================== text atlas (parametrised)
def _fit(d, text, path, max_w, size):
    while size > 10:
        f = ImageFont.truetype(path, size)
        if d.textlength(text, font=f) <= max_w: return f
        size -= 2
    return ImageFont.truetype(path, size)

def build_atlas(cfg):
    S = 2048
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    R = {'shop': [], 'street': [], 'decal': [], 'paper': [], 'number': [], 'banner': []}
    def rect(x, y, w, h): return (x/S, y/S, (x + w)/S, (y + h)/S)
    bgs = cfg['sign_bg']
    for i, (main, sub) in enumerate(cfg['shops'][:40]):
        x, y = (i % 4)*512, (i // 4)*128
        bg = bgs[i % len(bgs)]
        d.rectangle([x, y, x + 511, y + 127], fill=bg + (255,))
        d.rectangle([x + 6, y + 6, x + 505, y + 121], outline=(232, 222, 196, 255), width=3)
        fg = (246, 232, 186, 255) if i % 3 else (255, 255, 255, 255)
        f = _fit(d, main, FB, 470, 64); d.text((x + (512 - d.textlength(main, font=f))/2, y + 12), main, font=f, fill=fg)
        f2 = _fit(d, sub, FR, 460, 26); d.text((x + (512 - d.textlength(sub, font=f2))/2, y + 88), sub, font=f2, fill=(230, 220, 200, 255))
        R['shop'].append(rect(x, y, 512, 128))
    # clock face 256x256 at (0,1280) ... (row of 128 high is enough for 2 small tiles; we use 128x128)
    cx0, cy0 = 0, 1280
    d.ellipse([cx0 + 4, cy0 + 4, cx0 + 123, cy0 + 123], fill=(240, 236, 222, 255), outline=(40, 40, 40, 255), width=5)
    for k in range(12):
        a = k*math.pi/6
        d.line([(cx0 + 64 + 48*math.sin(a), cy0 + 64 - 48*math.cos(a)), (cx0 + 64 + 56*math.sin(a), cy0 + 64 - 56*math.cos(a))],
               fill=(30, 30, 30, 255), width=4)
    d.line([(cx0 + 64, cy0 + 64), (cx0 + 64, cy0 + 24)], fill=(20, 20, 20, 255), width=5)
    d.line([(cx0 + 64, cy0 + 64), (cx0 + 94, cy0 + 72)], fill=(20, 20, 20, 255), width=6)
    R['clock'] = rect(cx0, cy0, 128, 128)
    # roof tile pattern 128x128 at (128,1280) and wall tile pattern at (256,1280)
    for j in range(8):
        for i in range(8):
            y = cy0 + j*16; x = 128 + i*16 + (8 if j % 2 else 0)
            d.rounded_rectangle([x, y, x + 15, y + 15], 4, fill=(132, 70, 48, 255), outline=(98, 50, 34, 255), width=2)
    d.rectangle([128, cy0, 255, cy0 + 127], outline=None)
    R['rooftile'] = rect(128, cy0, 128, 128)
    for j in range(16):
        for i in range(8):
            c = (186, 190, 186, 255) if (i + j) % 2 else (170, 176, 174, 255)
            d.rectangle([256 + i*16, cy0 + j*8, 256 + i*16 + 15, cy0 + j*8 + 7], fill=c)
    R['walltile'] = rect(256, cy0, 128, 128)
    y0 = 1408
    gm, gs = cfg['gate']
    d.rectangle([0, y0, 1023, y0 + 255], fill=cfg.get('gate_bg', (150, 30, 26)) + (255,))
    d.rectangle([10, y0 + 10, 1013, y0 + 245], outline=(230, 190, 80, 255), width=6)
    f = _fit(d, gm, FB, 900, 150); d.text(((1024 - d.textlength(gm, font=f))/2, y0 + 30), gm, font=f, fill=(240, 200, 80, 255))
    f2 = _fit(d, gs, FR, 900, 30); d.text(((1024 - d.textlength(gs, font=f2))/2, y0 + 200), gs, font=f2, fill=(240, 220, 180, 255))
    R['gate'] = rect(0, y0, 1024, 256)
    for k, (txt, bg, fg) in enumerate(cfg['banners'][:2]):
        yy = y0 + k*128
        d.rectangle([1024, yy, 2047, yy + 127], fill=bg + (255,))
        f = _fit(d, txt, FB, 960, 80); d.text((1024 + (1024 - d.textlength(txt, font=f))/2, yy + 18), txt, font=f, fill=fg + (255,))
        R['banner'].append(rect(1024, yy, 1024, 128))
    y1 = y0 + 256
    for i, t in enumerate(cfg['streets'][:8]):
        x = i*256; d.rectangle([x, y1, x + 255, y1 + 63], fill=(28, 74, 150, 255))
        d.rectangle([x + 4, y1 + 4, x + 251, y1 + 59], outline=(240, 240, 240, 255), width=2)
        # chữ hoa có hai dấu chồng (Ố, Ổ, Ỗ) cao vượt đầu chữ: cũ vẽ ở y1 + 12 cỡ 34 thì dấu chạm viền trắng trên, nhìn
        # xa "PHỐ" thành "PHÓ" (người dùng 2026-12-09) → cỡ 30, căn giữa theo hộp bao thật của cả dòng (tính dấu)
        f = _fit(d, t, FBC, 228, 30); bb = d.textbbox((0, 0), t, font=f)
        d.text((x + (256 - (bb[2] - bb[0]))/2 - bb[0], y1 + (64 - (bb[3] - bb[1]))/2 - bb[1]), t, font=f, fill=(250, 250, 250, 255))
        R['street'].append(rect(x, y1, 256, 64))
    y2 = y1 + 64
    for i, (t, sub, col) in enumerate(cfg['decals'][:8]):
        x, y = (i % 4)*512, y2 + (i // 4)*64
        txt = t if not sub else f'{t}  {sub}'
        f = _fit(d, txt, FBC, 496, 44); d.text((x + (512 - d.textlength(txt, font=f))/2, y + 8), txt, font=f, fill=col + (235,))
        R['decal'].append(rect(x, y, 512, 64))
    y3 = y2 + 128
    for i, t in enumerate(cfg['papers'][:4]):
        x = i*256; d.rectangle([x + 4, y3 + 4, x + 251, y3 + 123], fill=(244, 242, 232, 255))
        words = t.split(' '); lines = [' '.join(words[:2]), ' '.join(words[2:])] if len(words) > 2 else [t]
        for k, ln in enumerate(lines):
            f = _fit(d, ln, FB, 230, 40); d.text((x + (256 - d.textlength(ln, font=f))/2, y3 + 14 + k*50), ln, font=f, fill=(190, 20, 20, 255))
        R['paper'].append(rect(x + 4, y3 + 4, 248, 120))
    for i, t in enumerate(cfg['numbers'][:16]):
        x = 1024 + (i % 8)*128; y = y3 + (i // 8)*64
        d.rounded_rectangle([x + 2, y + 2, x + 125, y + 61], 8, fill=(30, 80, 160, 255), outline=(240, 240, 240, 255), width=3)
        f = _fit(d, t, FB, 110, 42); d.text((x + (128 - d.textlength(t, font=f))/2, y + 8), t, font=f, fill=(255, 255, 255, 255))
        R['number'].append(rect(x, y, 128, 64))
    bio = io.BytesIO(); im.save(bio, 'PNG', optimize=True)
    return bio.getvalue(), R, im

# ================================================================== layout + binding
class City:
    def __init__(self, n, seed):
        self.N = n
        self.G = [['#']*n for _ in range(n)]
        self.rng = random.Random(seed)
    def carve(self, r0, r1, c0, c1, ch):
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1): self.G[r][c] = ch
    def wall(self, r, c): self.G[r][c] = '#'

def bind(city, theme, atlas_rects):
    """point the shared prop library (map_v2) at this map"""
    m.N = city.N; m.G = city.G; m.rng = city.rng
    m.vis = Builder(); m.cols = []; m.POLES = []; m.SIGN_I = [0]
    m.R = atlas_rects
    m.C.update(theme['C']); m.WALLS = theme['walls']; m.SIGNS = theme['signs']; m.AWN = theme['awn']

def cx(c): return m.cx(c)
def cz(r): return m.cz(r)
def g(r, c):
    return m.G[r][c] if 0 <= r < m.N and 0 <= c < m.N else '#'
def is_walk(r, c): return g(r, c) in WALKABLE

# ================================================================== ground
def ground(theme):
    vis = m.vis; C = m.C; F = theme['floor']
    flat = ('-y', '-x', '+x', '-z', '+z')
    for r in range(m.N):
        for c in range(m.N):
            ch = m.G[r][c]
            if ch == '#': continue
            x, z = cx(c), cz(r)
            if ch == 'w':
                vis.box((x, -0.7, z), (CELL, 0.1, CELL), theme['water_bed'], mat='env', skip=flat)
                vis.box((x, -0.35, z), (CELL, 0.02, CELL), theme['water'], mat='water', skip=flat)
                for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):          # stone embankment where water meets land
                    nb = g(r + dr, c + dc)
                    if nb in WALKABLE and nb != 'b':
                        if dr: vis.box((x, -0.35, z + dr*(CELL/2 - 0.1)), (CELL, 0.7, 0.2), theme['embank'], mat='env')
                        else: vis.box((x + dc*(CELL/2 - 0.1), -0.35, z), (0.2, 0.7, CELL), theme['embank'], mat='env')
                        # railing on the land side
                        if dr:
                            zz = z + dr*(CELL/2 + 0.08)
                            vis.box((x, 0.95, zz), (CELL, 0.06, 0.06), theme['rail'], mat='metal')
                            for k in range(5): vis.box((x - 1.6 + k*0.8, 0.48, zz), (0.05, 0.95, 0.05), theme['rail'], mat='metal', skip=('-y',))
                        else:
                            xx = x + dc*(CELL/2 + 0.08)
                            vis.box((xx, 0.95, z), (0.06, 0.06, CELL), theme['rail'], mat='metal')
                            for k in range(5): vis.box((xx, 0.48, z - 1.6 + k*0.8), (0.05, 0.95, 0.05), theme['rail'], mat='metal', skip=('-y',))
                m.col((x, 0.5, z), (CELL, 3.0, CELL), 'water')
                continue
            base = F.get(ch, F['.'])
            if ch in 'DThA' or (ch == 'B' and theme.get('tile_B')):
                for i in range(2):
                    for k in range(2):
                        vis.box((x - 1 + i*2, -0.05, z - 1 + k*2), (2, 0.1, 2), shade(base, 1.0 + (0.05 if (i + k) % 2 else -0.03)), mat='env', skip=flat)
            elif ch == 'b':
                vis.box((x, -0.35, z), (CELL, 0.02, CELL), theme['water'], mat='water', skip=flat)
                vis.box((x, -0.06, z), (CELL, 0.12, CELL), theme['bridge'], mat='env', skip=('-y',))
                for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    if g(r + dr, c + dc) == 'w':
                        if dr:
                            zz = z + dr*(CELL/2 - 0.1)
                            vis.box((x, 1.0, zz), (CELL, 0.12, 0.12), theme['bridge_rail'], mat='env')
                            for k in range(5): vis.box((x - 1.6 + k*0.8, 0.5, zz), (0.12, 1.0, 0.12), theme['bridge_rail'], mat='env', skip=('-y',))
                            m.col((x, 0.6, zz), (CELL, 1.2, 0.2), 'railing')
                        else:
                            xx = x + dc*(CELL/2 - 0.1)
                            vis.box((xx, 1.0, z), (0.12, 0.12, CELL), theme['bridge_rail'], mat='env')
                            for k in range(5): vis.box((xx, 0.5, z - 1.6 + k*0.8), (0.12, 1.0, 0.12), theme['bridge_rail'], mat='env', skip=('-y',))
                            m.col((xx, 0.6, z), (0.2, 1.2, CELL), 'railing')
            else:
                vis.box((x, -0.05, z), (CELL, 0.1, CELL), shade(base, m.rng.uniform(0.96, 1.04)), mat='env', skip=flat)
            if ch == 'k':        # railway: sleepers + two rails along Z
                xo = x + (0.0 if g(r, c + 1) == 'k' else 0.0)
                for s in range(7):
                    vis.box((x, 0.04, z - 1.8 + s*0.6), (2.4, 0.08, 0.22), theme['sleeper'], mat='env', skip=('-y',))
                for sx in (-0.72, 0.72):
                    vis.box((x + sx, 0.12, z), (0.08, 0.1, CELL), theme['rail'], mat='metal', skip=('-y',))
            if ch == 'i':        # covered passage: ceiling, lamp, building mass above
                vis.box((x, 3.55, z), (CELL, 0.3, CELL), shade(theme['ceiling'], 0.9), mat='env')
                vis.box((x, 3.395, z), (0.9, 0.02, 0.25), hexc('#fff2c8'), mat='lamp')
                H = theme.get('passage_h', 10.2)
                vis.box((x, (3.7 + H)/2, z), (CELL, H - 3.7, CELL), m.rng.choice(m.WALLS), mat='env')
                for dr, dc, yaw in ((-1, 0, 180), (1, 0, 0), (0, -1, -90), (0, 1, 90)):
                    if g(r + dr, c + dc) not in ('#', 'i'):
                        M = m.ry(yaw, (x + dc*CELL/2, 0, z + dr*CELL/2))
                        vis.box((0, 3.55, 0.12), (CELL, 0.32, 0.24), shade(theme['ceiling'], 0.7), M=M, mat='env')   # lintel
                        floors = int(H // m.FLOOR)
                        for f in range(1, floors):
                            y0 = f*m.FLOOR
                            vis.box((0, y0 + 1.7, 0.03), (1.8, 1.5, 0.06), C['glass'], M=M, mat='glass')
                            vis.box((0, y0 + 0.92, 0.18), (2.1, 0.08, 0.36), shade(theme['ceiling'], 0.8), M=M, mat='env')
                m.col((x, 3.4 + 8.3, z), (CELL, 16.6, CELL), 'ceiling')
            # curbs along buildings for street-like cells
            if ch in '.r':
                for dr, dc, axis in ((-1, 0, 'z'), (1, 0, 'z'), (0, -1, 'x'), (0, 1, 'x')):
                    if g(r + dr, c + dc) == '#':
                        if axis == 'z': vis.box((x, 0.06, z + dr*(CELL/2 - 0.6)), (CELL, 0.12, 1.2), C['curb'], mat='env', skip=('-y',))
                        else: vis.box((x + dc*(CELL/2 - 0.6), 0.06, z), (1.2, 0.12, CELL), C['curb'], mat='env', skip=('-y',))

# ================================================================== buildings
SIDES = {'N': (-1, 0, 180), 'S': (1, 0, 0), 'W': (0, -1, -90), 'E': (0, 1, 90)}

def buildings(theme):
    vis = m.vis; C = m.C; rng = m.rng
    for r in range(m.N):
        for c in range(m.N):
            if m.G[r][c] != '#': continue
            faces = [k for k, (dr, dc, _) in SIDES.items() if g(r + dr, c + dc) != '#']
            x, z = cx(c), cz(r)
            if not faces:
                H = rng.choice(theme['inner_h'])
                vis.box((x, H/2, z), (CELL, H, CELL), shade(C['roof'], rng.uniform(0.85, 1.1)), mat='env', skip=('-y',))
                if theme.get('inner_roof'): theme['inner_roof'](x, z, H, rng)
                continue
            floors = theme['floors'](r, c, rng)
            H = floors*m.FLOOR
            wall = rng.choice(m.WALLS)
            vis.box((x, H/2, z), (CELL, H, CELL), wall, mat='env', skip=('-y',))
            vis.box((x, H + 0.03, z), (CELL - 0.1, 0.06, CELL - 0.1), C['roof'], mat='env', skip=('-y',))
            for k in faces:
                dr, dc, yaw = SIDES[k]
                M = m.ry(yaw, (x + dc*CELL/2, 0, z + dr*CELL/2))
                nb = g(r + dr, c + dc)
                gt = rng.choice(theme['ground_types'])
                if nb in 'pwb': gt = rng.choice(['house', 'shop', 'wall'])
                if nb in 'i': continue
                m.facade(M, floors, wall, rng, gt)
                if theme.get('deco'): theme['deco'](M, floors, wall, rng, gt, nb)
            theme['roof'](x, z, H, rng, faces)

def building_collision():
    used = [[False]*m.N for _ in range(m.N)]
    for r in range(m.N):
        for c in range(m.N):
            if m.G[r][c] != '#' or used[r][c]: continue
            w = 1
            while c + w < m.N and m.G[r][c + w] == '#' and not used[r][c + w]: w += 1
            h = 1
            while r + h < m.N and all(m.G[r + h][c + k] == '#' and not used[r + h][c + k] for k in range(w)): h += 1
            for i in range(h):
                for k in range(w): used[r + i][c + k] = True
            x0, z0 = cx(c) - CELL/2, cz(r) - CELL/2
            m.col((x0 + w*CELL/2, 10.0, z0 + h*CELL/2), (w*CELL, 20.0, h*CELL), 'building')

# ================================================================== markers + save
def cells(ch): return [(r, c) for r in range(m.N) for c in range(m.N) if m.G[r][c] in ch]
def bbox(cs):
    rs = [r for r, c in cs]; cs_ = [c for r, c in cs]
    x0, x1 = cx(min(cs_)) - CELL/2, cx(max(cs_)) + CELL/2; z0, z1 = cz(min(rs)) - CELL/2, cz(max(rs)) + CELL/2
    return ((x0 + x1)/2, (z0 + z1)/2), (x1 - x0, z1 - z0)

def save(name, title, png, callouts, site_labels, out_dir, legend_extra=None):
    ext = m.N*CELL/2
    for (c, s) in (((0, 10, -ext - 0.5), (m.N*CELL + 2, 20, 1)), ((0, 10, ext + 0.5), (m.N*CELL + 2, 20, 1)),
                   ((-ext - 0.5, 10, 0), (1, 20, m.N*CELL + 2)), ((ext + 0.5, 10, 0), (1, 20, m.N*CELL + 2))):
        m.col(c, s, 'boundary')
    m.ao(m.vis)
    gl = GLB()
    tex = gl.image(f'{name}_signs', png)
    gl.define_material('sign', rough=0.7, tex=tex); gl.define_material('decal', rough=0.95, tex=tex, alpha='MASK')
    gl.define_material('lamp_red', rough=0.5, emissive=(0.55, 0.08, 0.05))
    gl.define_material('env', rough=0.9); gl.define_material('metal', rough=0.45, metal=0.5)
    gl.define_material('glass', rough=0.12, metal=0.25); gl.define_material('cloth', rough=0.95, double=True)
    gl.define_material('lamp', rough=0.5, emissive=(1.0, 0.92, 0.7))
    gl.define_material('water', rough=0.05, metal=0.2)
    gl.define_material('collision', color=(1, 0, 1, 1), rough=1.0)
    vm, vt, vs = gl.mesh_quantized(f'{name}_visual', m.vis)
    visual = gl.node('Visual', mesh=vm, t=vt, s=vs)
    cb = Builder(); cb.box((0, 0, 0), (1, 1, 1), (1, 0, 1), mat='collision')
    cube = gl.mesh_from_builder('col_unit_cube', cb)
    col_nodes = []
    for i, (c, s, nm, ex) in enumerate(m.cols):
        e = {'type': nm}
        if ex: e.update(ex)
        col_nodes.append(gl.node(f'col_{nm}_{i:03d}', mesh=cube, t=c, s=s, extras=e))
    collision = gl.node('Collision', children=col_nodes, extras={'hidden': True})
    mk = []
    for team, ch, yaw, tag in (('attacker', 'T', 180, 'T'), ('defender', 'D', 0, 'CT')):
        cs = sorted(cells(ch)); (ccx, ccz), (sw, sd) = bbox(cs)
        mk.append(gl.node(f'buyzone_{tag}', t=(ccx, 0, ccz), extras={'size': [sw, 6.0, sd]}))
        for i in range(5):
            x = ccx - 6 + i*3.0; zz = ccz + (1.2 if i % 2 else -1.2)
            mk.append(gl.node(f'spawn_{tag}_{i+1}', t=(x, 0, zz), r=quat_axis([0, 1, 0], yaw) if yaw else None, extras={'team': team}))
        if ch == 'T': mk.append(gl.node('bomb_spawn', t=(ccx, 0.1, ccz)))
    for s in 'AB':
        (ccx, ccz), (sw, sd) = bbox(cells(s))
        mk.append(gl.node(f'site_{s}', t=(ccx, 0, ccz), extras={'size': [sw, 6.0, sd], 'label': site_labels[s]}))
    for nm, (r, c) in callouts.items():
        mk.append(gl.node(f'callout_{nm.replace(" ", "_")}', t=(cx(c), 0, cz(r)), extras={'label': nm}))
    markers = gl.node('Markers', children=mk)
    root = gl.node(f'Map_{name}', children=[visual, collision, markers],
                   extras={'name': title, 'size_m': [m.N*CELL]*2, 'north': '-Z'})
    grid = [''.join(row) for row in m.G]
    legend = {'#': 'building', '.': 'street', 'r': 'boulevard', 'h': 'alley', 'k': 'railway lane', 'i': 'covered passage',
              'A': 'site A', 'B': 'site B', 'p': 'square / park', 'w': 'water (not walkable)', 'b': 'bridge',
              'D': 'defender spawn', 'T': 'attacker spawn'}
    os.makedirs(out_dir, exist_ok=True)
    path = f'{out_dir}/{name}.glb'
    gl.save(path, [root], extras={'nav_grid': {'cell_size': CELL, 'origin_xz': [-m.N*CELL/2, -m.N*CELL/2], 'rows': grid,
                                                'walkable': ''.join(sorted(WALKABLE)), 'legend': legend}})
    nv = sum(gg['n'] for gg in m.vis.groups.values())
    print(path, os.path.getsize(path), 'verts', nv, 'collision', len(m.cols))
    print('\n'.join(grid))
    return path

def reachable_check():
    """flood fill from T spawn: every walkable cell must be reachable"""
    start = cells('T')[0]; seen = {start}; st = [start]
    while st:
        r, c = st.pop()
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (r + dr, c + dc)
            if q not in seen and is_walk(*q): seen.add(q); st.append(q)
    allw = {(r, c) for r in range(m.N) for c in range(m.N) if is_walk(r, c)}
    missing = allw - seen
    assert not missing, f'unreachable cells: {sorted(missing)[:10]}'
    for ch in 'ABD': assert any(p in seen for p in cells(ch)), ch

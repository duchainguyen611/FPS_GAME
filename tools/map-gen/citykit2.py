"""City-map builder v2: 2.5D height field on the 4 m grid (raised floors, ramps, stairs, balconies with railings,
low covered cellars, doors, arches).  Collision: 'floor' boxes for raised cells, 'step' boxes (<= 0.25 m rise) for
ramps and stairs, 'ceiling' boxes over covered cells.  nav_grid carries per-cell heights and ramp data."""
import math, os
import numpy as np
from glb import *
import map_v2 as m
from citykit import build_atlas, bind, CELL

WALKABLE = set('.rhkiABCpbDTRc')
STEP = 0.25

class City:
    def __init__(self, n, seed):
        import random
        self.N = n
        self.G = [['#']*n for _ in range(n)]
        self.L = [[0.0]*n for _ in range(n)]
        self.ramp = {}            # (r,c) -> (axis 'r'|'c', h_at_low_index_edge, h_at_high_index_edge, style)
        self.ceil = {}            # (r,c) -> clear height of covered cell
        self.no_rail = set()      # (r,c,side) edges that stay open even with a big drop
        self.low = set()          # (r,c) nha mep ngoai ha xuong 1 tang (mo tam nhin ra canh ngoai ban do)
        self.H = {}               # (r,c) -> chieu cao mai nha
        self.rng = random.Random(seed)
    def carve(self, r0, r1, c0, c1, ch, h=None):
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                self.G[r][c] = ch
                if h is not None: self.L[r][c] = h
    def wall(self, r, c): self.G[r][c] = '#'
    def level(self, r0, r1, c0, c1, h):
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1): self.L[r][c] = h
    def ramp_(self, r0, r1, c0, c1, axis, h_from, h_to, style='ramp'):
        """heights go from h_from at the low-index edge to h_to at the high-index edge along axis"""
        n = (r1 - r0 + 1) if axis == 'r' else (c1 - c0 + 1)
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1):
                k = (r - r0) if axis == 'r' else (c - c0)
                self.G[r][c] = 'R'
                self.ramp[(r, c)] = (axis, h_from + (h_to - h_from)*k/n, h_from + (h_to - h_from)*(k + 1)/n, style)
                self.L[r][c] = min(self.ramp[(r, c)][1], self.ramp[(r, c)][2])
    def cover(self, r0, r1, c0, c1, ch, h, clear=3.4):
        self.carve(r0, r1, c0, c1, ch, h)
        for r in range(r0, r1 + 1):
            for c in range(c0, c1 + 1): self.ceil[(r, c)] = clear

CITY = None
def use(city): global CITY; CITY = city

def cx(c): return m.cx(c)
def cz(r): return m.cz(r)
def g(r, c):
    return m.G[r][c] if 0 <= r < m.N and 0 <= c < m.N else '#'
def lv(r, c): return CITY.L[r][c]

def corners(r, c):
    ch = g(r, c)
    if ch == '#': return None
    if ch == 'w': return dict(NW=-0.35, NE=-0.35, SW=-0.35, SE=-0.35)
    if (r, c) in CITY.ramp:
        ax, ha, hb, _ = CITY.ramp[(r, c)]
        if ax == 'r': return dict(NW=ha, NE=ha, SW=hb, SE=hb)
        return dict(NW=ha, SW=ha, NE=hb, SE=hb)
    h = CITY.L[r][c]; return dict(NW=h, NE=h, SW=h, SE=h)

SIDE = {'N': ((-1, 0), ('NW', 'NE'), ('SW', 'SE')), 'S': ((1, 0), ('SW', 'SE'), ('NW', 'NE')),
        'W': ((0, -1), ('NW', 'SW'), ('NE', 'SE')), 'E': ((0, 1), ('NE', 'SE'), ('NW', 'SW'))}

def cpos(r, c, k):
    x, z = cx(c), cz(r)
    return {'NW': (x - 2, z - 2), 'NE': (x + 2, z - 2), 'SW': (x - 2, z + 2), 'SE': (x + 2, z + 2)}[k]

def edge_h(r, c, side):
    co = corners(r, c); a, b = SIDE[side][1]
    return min(co[a], co[b]), max(co[a], co[b])

def center_h(r, c):
    co = corners(r, c); return sum(co.values())/4

# ================================================================== helpers for props at height
def at(y, fn, *a, **k):
    """run a map_v2-style prop function and lift everything it creates by y"""
    main = m.vis; n0 = len(m.cols)
    tmp = Builder(); m.vis = tmp
    try: fn(*a, **k)
    finally: m.vis = main
    main.merge(tmp, M=mat4((0, y, 0)))
    for i in range(n0, len(m.cols)):
        c, s, nm, ex = m.cols[i]; m.cols[i] = (c + np.array([0, y, 0]), s, nm, ex)

def door_pair(x, y, z, yaw, col_, frame=hexc('#6b5a44'), open_a=70, open_b=-12, w=4.0, h=3.2):
    """double doors in a frame across a 4 m street; one leaf swung open, one almost closed"""
    vis = m.vis; M = m.ry(yaw, (x, y, z))
    for sx in (-1, 1):
        vis.box((sx*(w/2 - 0.25), h/2, 0), (0.5, h, 0.6), frame, M=M, mat='env', skip=('-y',))
        m.col(tuple(np.add((x, y, z), quat_rot(quat_axis([0, 1, 0], yaw), (sx*(w/2 - 0.25), h/2, 0)))), m.rot_aabb(0.5, h, 0.6, yaw), 'doorframe')
    vis.box((0, h + 0.3, 0), (w, 0.6, 0.6), frame, M=M, mat='env')
    m.col(tuple(np.add((x, y, z), (0, h + 0.3, 0))), m.rot_aabb(w, 0.6, 0.6, yaw), 'doorframe')
    lw = (w - 1.0)/2
    for side, ang in ((-1, open_a), (1, open_b)):
        hinge = np.array([side*(w/2 - 0.5), 0, 0])
        Rl = m.ry(yaw, (x, y, z)) @ mat4(hinge, quat_axis([0, 1, 0], -side*ang))
        vis.box((-side*lw/2, (h - 0.1)/2, 0), (lw, h - 0.1, 0.08), col_, M=Rl, mat='env')
        for k in range(3): vis.box((-side*lw/2, 0.5 + k*0.95, 0.05), (lw - 0.25, 0.7, 0.02), shade(col_, 0.8), M=Rl, mat='env')
        ctr = (Rl @ np.array([-side*lw/2, (h - 0.1)/2, 0, 1]))[:3]
        a = math.radians(yaw - side*ang)
        ext = (abs(math.cos(a))*lw + abs(math.sin(a))*0.08, h - 0.1, abs(math.sin(a))*lw + abs(math.cos(a))*0.08)
        m.col(tuple(ctr), ext, 'door', {'penetrable': True})

def arch(x, y, z, yaw, col_, w=4.0, h=5.0, hole_w=2.8, spring=2.8, depth=0.6):
    """masonry arch across a street (cong vom)"""
    vis = m.vis; M = m.ry(yaw, (x, y, z)) @ m.ry(90)
    r = hole_w/2
    left = [(-w/2, 0), (-r, 0), (-r, spring)] + [(-r*math.cos(t), spring + r*math.sin(t)) for t in np.linspace(0, math.pi/2, 6)[1:]] + [(0, h), (-w/2, h)]
    right = [(z_, y_) for z_, y_ in [(-zz, yy) for zz, yy in left]]
    vis.prism(left, -depth/2, depth/2, col_, M=M, mat='env'); vis.prism(right[::-1], -depth/2, depth/2, col_, M=M, mat='env')
    vis.box((0, h + 0.15, 0), (depth + 0.2, 0.3, w + 0.2), shade(col_, 0.8), M=M, mat='env')
    for sx in (-1, 1):
        p = (M @ np.array([0, h/2, sx*(w/2 + r)/2, 1]))[:3]
        m.col(tuple(p), m.rot_aabb((w/2 - r), h, depth, yaw), 'arch')
    m.col(tuple((M @ np.array([0, (spring + r + h)/2 + 0.2, 0, 1]))[:3]), m.rot_aabb(w, h - spring - r + 0.4, depth, yaw), 'arch')

# ================================================================== ground with heights
def quad(vis, P, col_, mat, hint):
    vis.face([np.asarray(p, float) for p in P], col_, mat, hint=np.asarray(hint, float))

def ground(theme):
    vis = m.vis; C = m.C; F = theme['floor']; RET = theme['retain']; RAIL = theme['rail']
    flat = ('-y', '-x', '+x', '-z', '+z')
    floors_col = []
    for r in range(m.N):
        for c in range(m.N):
            ch = g(r, c)
            if ch == '#': continue
            x, z = cx(c), cz(r); co = corners(r, c)
            if ch == 'w':
                vis.box((x, -0.7, z), (CELL, 0.1, CELL), theme['water_bed'], mat='env', skip=flat)
                vis.box((x, -0.35, z), (CELL, 0.02, CELL), theme['water'], mat='water', skip=flat)
                for sd, ((dr, dc), mine, theirs) in SIDE.items():
                    nb = g(r + dr, c + dc)
                    if theme.get('wade') and nb == 'b':
                        # dưới gầm cầu: bờ kè vô hình, không chui từ nước lên mặt cầu
                        q0, q1 = cpos(r, c, mine[0]), cpos(r, c, mine[1]); bx, bz = (q0[0] + q1[0])/2, (q0[1] + q1[1])/2
                        hb = CITY.L[r + dr][c + dc]
                        m.col((bx - 0.1*dc, (hb - 0.72)/2, bz - 0.1*dr), (CELL, hb + 0.72, 0.2) if dc == 0 else (0.2, hb + 0.72, CELL), 'bank')
                        continue
                    if nb in WALKABLE and nb != 'b':
                        hn = edge_h(r + dr, c + dc, {'N': 'S', 'S': 'N', 'W': 'E', 'E': 'W'}[sd])[0]
                        p0, p1 = cpos(r, c, mine[0]), cpos(r, c, mine[1])
                        quad(vis, [(p0[0], -0.7, p0[1]), (p1[0], -0.7, p1[1]), (p1[0], hn, p1[1]), (p0[0], hn, p0[1])], theme['embank'], 'env',
                             ((p0[0] + p1[0])/2 + dc*1.0, hn/2, (p0[1] + p1[1])/2 + dr*1.0))
                        ex, ez = (p0[0] + p1[0])/2, (p0[1] + p1[1])/2
                        along_x = abs(p1[0] - p0[0]) > 0.1
                        if theme.get('wade') and hn < 0.5:
                            # hồ lội được: mép bờ là gờ đá thấp (bước qua được rồi nhảy xuống nước); bờ kè va chạm
                            # cao tới mặt gờ → từ dưới nước phải nhảy mới lên bờ
                            top = hn + 0.12
                            cx_, cz_ = (ex, ez + 0.14*dr) if along_x else (ex + 0.14*dc, ez)
                            sz = (CELL, top + 0.72, 0.28) if along_x else (0.28, top + 0.72, CELL)
                            vis.box((cx_, top - 0.07, cz_), (sz[0], 0.14, sz[2]), theme['retain'], mat='env', skip=('-y',))
                            m.col((cx_, (top - 0.72)/2, cz_), sz, 'bank')
                            continue
                        if theme.get('wade'):
                            # bờ cao (sân thượng): tường kè + lan can có va chạm
                            m.col((ex + 0.14*dc if not along_x else ex, (hn - 0.72)/2, ez + 0.14*dr if along_x else ez),
                                  (CELL, hn + 0.72, 0.28) if along_x else (0.28, hn + 0.72, CELL), 'bank')
                            m.col((ex, hn + 0.55, ez), (CELL, 1.1, 0.15) if along_x else (0.15, 1.1, CELL), 'railing')
                        rx_, rz_ = (ex, ez + 0.08*dr) if along_x else (ex + 0.08*dc, ez)
                        if along_x:
                            vis.box((rx_, hn + 0.95, rz_), (CELL, 0.06, 0.06), RAIL, mat='metal')
                            for k in range(5): vis.box((rx_ - 1.6 + k*0.8, hn + 0.48, rz_), (0.05, 0.95, 0.05), RAIL, mat='metal', skip=('-y',))
                        else:
                            vis.box((rx_, hn + 0.95, rz_), (0.06, 0.06, CELL), RAIL, mat='metal')
                            for k in range(5): vis.box((rx_, hn + 0.48, rz_ - 1.6 + k*0.8), (0.05, 0.95, 0.05), RAIL, mat='metal', skip=('-y',))
                if theme.get('wade'): m.col((x, -0.675, z), (CELL, 0.05, CELL), 'pond')   # đáy hồ lội được (nước ngập ~30 cm)
                else: m.col((x, 0.5, z), (CELL, 3.0, CELL), 'water')
                continue
            base = F.get(ch, F['.'])
            # ---------------- top surface
            if (r, c) in CITY.ramp:
                ax, ha, hb, style = CITY.ramp[(r, c)]
                n = max(1, math.ceil(abs(hb - ha)/STEP - 1e-6))
                for k in range(n):
                    t0, t1 = k/n, (k + 1)/n
                    top = max(ha + (hb - ha)*t0, ha + (hb - ha)*t1)
                    if ax == 'r': cc, ss = (x, top/2, z - 2 + (t0 + t1)*2), (CELL, top, CELL/n)
                    else: cc, ss = (x - 2 + (t0 + t1)*2, top/2, z), (CELL/n, top, CELL)
                    m.col(cc, ss, 'step', {'ramp': [r, c]})
                    if style == 'stairs':
                        vis.box(cc, ss, shade(base, 0.95 + 0.1*(k % 2)), mat='env', skip=('-y',))
                        if ax == 'r': vis.box((x, top - 0.02, z - 2 + t1*4 - 0.08 if hb > ha else z - 2 + t0*4 + 0.08), (CELL, 0.05, 0.16), shade(base, 0.7), mat='env')
                        else: vis.box((x - 2 + t1*4 - 0.08 if hb > ha else x - 2 + t0*4 + 0.08, top - 0.02, z), (0.16, 0.05, CELL), shade(base, 0.7), mat='env')
                if style != 'stairs':
                    P = [(x - 2, co['NW'], z - 2), (x + 2, co['NE'], z - 2), (x + 2, co['SE'], z + 2), (x - 2, co['SW'], z + 2)]
                    quad(vis, P, base, 'env', (x, -10, z))
                    for k in range(1, 4):   # grooves across the ramp
                        t = k/4
                        if ax == 'r':
                            hh = ha + (hb - ha)*t; vis.box((x, hh + 0.01, z - 2 + 4*t), (CELL - 0.2, 0.03, 0.12), shade(base, 0.8), mat='env')
                        else:
                            hh = ha + (hb - ha)*t; vis.box((x - 2 + 4*t, hh + 0.01, z), (0.12, 0.03, CELL - 0.2), shade(base, 0.8), mat='env')
            else:
                h = CITY.L[r][c]
                if ch == 'b':
                    vis.box((x, -0.35, z), (CELL, 0.02, CELL), theme['water'], mat='water', skip=flat)
                    vis.box((x, h - 0.06, z), (CELL, 0.12, CELL), theme['bridge'], mat='env', skip=('-y',))
                    for sd, ((dr, dc), mine, theirs) in SIDE.items():
                        if g(r + dr, c + dc) == 'w':
                            p0, p1 = cpos(r, c, mine[0]), cpos(r, c, mine[1]); ex, ez = (p0[0] + p1[0])/2, (p0[1] + p1[1])/2
                            along_x = abs(p1[0] - p0[0]) > 0.1
                            ex -= 0.1*dc; ez -= 0.1*dr
                            sz = (CELL, 0.12, 0.12) if along_x else (0.12, 0.12, CELL)
                            rh = theme.get('bridge_rail_h', 1.0)
                            vis.box((ex, h + rh, ez), sz, theme['bridge_rail'], mat='env')
                            for k in range(5):
                                o = -1.6 + k*0.8
                                vis.box((ex + (o if along_x else 0), h + rh/2, ez + (0 if along_x else o)), (0.12, rh, 0.12), theme['bridge_rail'], mat='env', skip=('-y',))
                            m.col((ex, h + (rh + 0.2)/2, ez), (CELL, rh + 0.2, 0.2) if along_x else (0.2, rh + 0.2, CELL), 'railing')
                elif ch in 'DThAC' or (ch == 'B' and theme.get('tile_B')) or ch == 'c':
                    for i in range(2):
                        for k in range(2):
                            vis.box((x - 1 + i*2, h - 0.05, z - 1 + k*2), (2, 0.1, 2), shade(base, 1.0 + (0.05 if (i + k) % 2 else -0.03)), mat='env', skip=flat)
                else:
                    vis.box((x, h - 0.05, z), (CELL, 0.1, CELL), shade(base, m.rng.uniform(0.96, 1.04)), mat='env', skip=flat)
                if h > 0.02 and ch != 'b': floors_col.append((r, c, h))
            # ---------------- railway
            if ch == 'k':
                h = CITY.L[r][c]
                vert = 'k' in (g(r - 1, c), g(r + 1, c)) and not (g(r, c - 1) == 'k' and g(r, c + 1) == 'k')
                if vert:
                    for s in range(7): vis.box((x, h + 0.04, z - 1.8 + s*0.6), (2.4, 0.08, 0.22), theme['sleeper'], mat='env', skip=('-y',))
                    for sx in (-0.72, 0.72): vis.box((x + sx, h + 0.12, z), (0.08, 0.1, CELL), RAIL, mat='metal', skip=('-y',))
                else:                                                 # railway running along x
                    for s in range(7): vis.box((x - 1.8 + s*0.6, h + 0.04, z), (0.22, 0.08, 2.4), theme['sleeper'], mat='env', skip=('-y',))
                    for sz in (-0.72, 0.72): vis.box((x, h + 0.12, z + sz), (CELL, 0.1, 0.08), RAIL, mat='metal', skip=('-y',))
            # ---------------- side walls / railings toward lower neighbours
            for sd, ((dr, dc), mine, theirs) in SIDE.items():
                nb = g(r + dr, c + dc)
                if nb == '#' or nb == 'w': continue
                nco = corners(r + dr, c + dc)
                h0, h1 = co[mine[0]], co[mine[1]]; g0, g1 = nco[theirs[0]], nco[theirs[1]]
                if max(h0 - g0, h1 - g1) > 0.02:
                    p0, p1 = cpos(r, c, mine[0]), cpos(r, c, mine[1])
                    quad(vis, [(p0[0], min(g0, h0), p0[1]), (p1[0], min(g1, h1), p1[1]), (p1[0], h1, p1[1]), (p0[0], h0, p0[1])],
                         RET, 'env', (x, (h0 + h1)/4, z))
                    vis.box(((p0[0] + p1[0])/2 - 0.08*dc, max(h0, h1) - 0.06 + 0.0, (p0[1] + p1[1])/2 - 0.08*dr),
                            (CELL if dc == 0 else 0.16, 0.12, CELL if dr == 0 else 0.16), shade(RET, 1.15), mat='env') if abs(h0 - h1) < 0.01 else None
                    if min(h0 - g0, h1 - g1) > 1.3 and (r, c, sd) not in CITY.no_rail:
                        ex, ez = (p0[0] + p1[0])/2 - 0.12*dc, (p0[1] + p1[1])/2 - 0.12*dr
                        along_x = dc == 0; hh = max(h0, h1)
                        vis.box((ex, hh + 1.0, ez), (CELL, 0.07, 0.07) if along_x else (0.07, 0.07, CELL), RAIL, mat='metal')
                        vis.box((ex, hh + 0.5, ez), (CELL, 0.05, 0.05) if along_x else (0.05, 0.05, CELL), RAIL, mat='metal')
                        for k in range(6):
                            o = -1.75 + k*0.7
                            vis.box((ex + (o if along_x else 0), hh + 0.5, ez + (0 if along_x else o)), (0.05, 1.0, 0.05), RAIL, mat='metal', skip=('-y',))
                        m.col((ex, hh + 0.55, ez), (CELL, 1.1, 0.15) if along_x else (0.15, 1.1, CELL), 'railing')
            # ---------------- covered cells (passage / low cellar)
            if (r, c) in CITY.ceil:
                h = CITY.L[r][c]; clear = CITY.ceil[(r, c)]; y0 = h + clear
                vis.box((x, y0 + 0.15, z), (CELL, 0.3, CELL), shade(theme['ceiling'], 0.85 if ch == 'i' else 0.6), mat='env')
                for k in range(3 if ch == 'c' else 1):
                    vis.box((x, y0 - 0.01, z - 1.2 + k*1.2 if ch == 'c' else z), (0.15, 0.02, 0.15) if ch == 'c' else (0.9, 0.02, 0.25),
                            hexc('#ffd79a') if ch == 'c' else hexc('#fff2c8'), mat='lamp')
                if ch == 'c':                                             # wooden beams in the cellar
                    vis.box((x, y0 - 0.12, z), (CELL, 0.22, 0.25), hexc('#4a3a2c'), mat='env')
                Htop = max(theme.get('passage_h', 10.2), y0 + 3.6)
                vis.box((x, (y0 + 0.3 + Htop)/2, z), (CELL, Htop - y0 - 0.3, CELL), m.rng.choice(m.WALLS), mat='env')
                for sd, ((dr, dc), mine, theirs) in SIDE.items():
                    nb = g(r + dr, c + dc)
                    if nb != '#' and (r + dr, c + dc) not in CITY.ceil:
                        yaw = {'N': 180, 'S': 0, 'W': -90, 'E': 90}[sd]
                        M = m.ry(yaw, (x + dc*CELL/2, 0, z + dr*CELL/2))
                        vis.box((0, y0 + 0.2, 0.12), (CELL, 0.4, 0.24), shade(theme['ceiling'], 0.7), M=M, mat='env')
                        for f in range(int(y0 // m.FLOOR) + 1, int(Htop // m.FLOOR)):
                            yy = f*m.FLOOR
                            vis.box((0, yy + 1.7, 0.03), (1.8, 1.5, 0.06), C['glass'], M=M, mat='glass')
                            vis.box((0, yy + 0.92, 0.18), (2.1, 0.08, 0.36), shade(theme['ceiling'], 0.8), M=M, mat='env')
                    if nb == '#' and h < -0.01: pass
                m.col((x, (y0 + 20)/2, z), (CELL, 20 - y0, CELL), 'ceiling')
            # ---------------- curbs
            if ch in '.r' and (r, c) not in CITY.ramp:
                h = CITY.L[r][c]
                for sd, ((dr, dc), _, _) in SIDE.items():
                    if g(r + dr, c + dc) == '#':
                        if dr: vis.box((x, h + 0.06, z + dr*(CELL/2 - 0.6)), (CELL, 0.12, 1.2), C['curb'], mat='env', skip=('-y',))
                        else: vis.box((x + dc*(CELL/2 - 0.6), h + 0.06, z), (1.2, 0.12, CELL), C['curb'], mat='env', skip=('-y',))
    # merged floor colliders for raised flat cells
    used = set()
    lvmap = {(r, c): h for r, c, h in floors_col}
    for (r, c, h) in floors_col:
        if (r, c) in used: continue
        w = 1
        while lvmap.get((r, c + w)) == h and (r, c + w) not in used: w += 1
        hh = 1
        while all(lvmap.get((r + hh, c + k)) == h and (r + hh, c + k) not in used for k in range(w)): hh += 1
        for i in range(hh):
            for k in range(w): used.add((r + i, c + k))
        x0, z0 = cx(c) - 2, cz(r) - 2
        m.col((x0 + w*CELL/2, h/2, z0 + hh*CELL/2), (w*CELL, h, hh*CELL), 'floor')

# ================================================================== buildings (facades start at the street height)
SIDES = {'N': (-1, 0, 180), 'S': (1, 0, 0), 'W': (0, -1, -90), 'E': (0, 1, 90)}
OPP = {'N': 'S', 'S': 'N', 'W': 'E', 'E': 'W'}

def buildings(theme):
    vis = m.vis; C = m.C; rng = m.rng
    for r in range(m.N):
        for c in range(m.N):
            if m.G[r][c] != '#': continue
            faces = [k for k, (dr, dc, _) in SIDES.items() if g(r + dr, c + dc) != '#']
            x, z = cx(c), cz(r)
            if not faces:
                H = rng.choice(theme['inner_h'])
                if (r, c) in CITY.low: H = 3.0
                CITY.H[(r, c)] = H
                vis.box((x, H/2, z), (CELL, H, CELL), shade(C['roof'], rng.uniform(0.85, 1.1)), mat='env', skip=('-y',))
                continue
            floors = theme['floors'](r, c, rng)
            if (r, c) in CITY.low: floors = 1      # van goi floors() de giu nguyen chuoi ngau nhien
            base_max = 0.0
            for k in faces:
                dr, dc, _ = SIDES[k]
                if g(r + dr, c + dc) not in 'wb': base_max = max(base_max, edge_h(r + dr, c + dc, OPP[k])[1])
            H = floors*m.FLOOR + base_max
            CITY.H[(r, c)] = H
            wall = rng.choice(m.WALLS)
            vis.box((x, H/2, z), (CELL, H, CELL), wall, mat='env', skip=('-y',))
            vis.box((x, H + 0.03, z), (CELL - 0.1, 0.06, CELL - 0.1), C['roof'], mat='env', skip=('-y',))
            for k in faces:
                dr, dc, yaw = SIDES[k]
                nb = g(r + dr, c + dc)
                if (r + dr, c + dc) in CITY.ceil: continue
                yb = 0.0 if nb in 'wb' else edge_h(r + dr, c + dc, OPP[k])[0]
                if (r + dr, c + dc) in CITY.ramp: yb = edge_h(r + dr, c + dc, OPP[k])[1]
                M = m.ry(yaw, (x + dc*CELL/2, yb, z + dr*CELL/2))
                fl = max(1, int((H - yb + 0.01)//m.FLOOR))
                gt = rng.choice(theme['ground_types'])
                if nb in 'pwb' or (r + dr, c + dc) in CITY.ramp: gt = rng.choice(['house', 'wall'])
                m.facade(M, fl, wall, rng, gt)
                if theme.get('deco'): theme['deco'](M, fl, wall, rng, gt, nb)
                if yb > 0.3:   # plinth under a raised facade (hides the gap to the street below)
                    vis.box((0, -yb/2 + 0.0, 0.05), (CELL, yb, 0.1), theme['retain'], M=M, mat='env', skip=('-z',))
            theme['roof'](x, z, H, rng, faces)

def building_collision():
    used = [[False]*m.N for _ in range(m.N)]
    for r in range(m.N):
        for c in range(m.N):
            if m.G[r][c] != '#' or used[r][c]: continue
            if (r, c) in CITY.low:   # nha thap mep ngoai: va cham dung chieu cao mai (khong co tuong vo hinh phia tren)
                used[r][c] = True
                Hc = CITY.H.get((r, c), 20.0)
                m.col((cx(c), Hc/2, cz(r)), (CELL, Hc, CELL), 'building')
                continue
            hi = lambda rr, cc: m.G[rr][cc] == '#' and not used[rr][cc] and (rr, cc) not in CITY.low
            w = 1
            while c + w < m.N and hi(r, c + w): w += 1
            h = 1
            while r + h < m.N and all(hi(r + h, c + k) for k in range(w)): h += 1
            for i in range(h):
                for k in range(w): used[r + i][c + k] = True
            x0, z0 = cx(c) - CELL/2, cz(r) - CELL/2
            m.col((x0 + w*CELL/2, 10.0, z0 + h*CELL/2), (w*CELL, 20.0, h*CELL), 'building')

# ================================================================== checks
def connectivity():
    """flood fill over walkable cells, moving between neighbours only when the shared edge heights differ by <= 0.3 m"""
    start = [(r, c) for r in range(m.N) for c in range(m.N) if g(r, c) == 'T'][0]
    seen = {start}; st = [start]
    while st:
        r, c = st.pop()
        for sd, ((dr, dc), mine, theirs) in SIDE.items():
            q = (r + dr, c + dc)
            if q in seen or g(*q) not in WALKABLE: continue
            a, b = corners(r, c), corners(*q)
            if abs(a[mine[0]] - b[theirs[0]]) <= 0.3 and abs(a[mine[1]] - b[theirs[1]]) <= 0.3:
                seen.add(q); st.append(q)
    allw = {(r, c) for r in range(m.N) for c in range(m.N) if g(r, c) in WALKABLE}
    missing = sorted(allw - seen)
    assert not missing, f'unreachable cells: {missing[:12]}'
    for ch in 'ABD': assert any(g(*p) == ch for p in seen), ch
    return len(seen)

# ================================================================== save
def cells(ch): return [(r, c) for r in range(m.N) for c in range(m.N) if m.G[r][c] in ch]
def bbox(cs):
    rs = [r for r, c in cs]; cs_ = [c for r, c in cs]
    x0, x1 = cx(min(cs_)) - CELL/2, cx(max(cs_)) + CELL/2; z0, z1 = cz(min(rs)) - CELL/2, cz(max(rs)) + CELL/2
    return ((x0 + x1)/2, (z0 + z1)/2), (x1 - x0, z1 - z0)

def save(name, title, png, callouts, site_labels, out_dir, plant=None):
    """plant: {khu: (x0, z0, x1, z1[, tam_x, tam_z])} (m) - vung dat bom nho hon vung o khu (o 'A'/'B'/'C' van giu mau nen);
    khong co thi lay khung bao cac o khu nhu cu."""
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
    gl.define_material('lamp', rough=0.5, emissive=(1.0, 0.85, 0.6))
    gl.define_material('lamp_dim', rough=0.6, emissive=(0.34, 0.29, 0.2))      # đèn tủ kính tiệm vàng: ấm, không chói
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
        col_nodes.append(gl.node(f'col_{nm}_{i:04d}', mesh=cube, t=c, s=s, extras=e))
    collision = gl.node('Collision', children=col_nodes, extras={'hidden': True})
    mk = []
    for team, ch, yaw, tag in (('attacker', 'T', 180, 'T'), ('defender', 'D', 0, 'CT')):
        cs = sorted(cells(ch)); (ccx, ccz), (sw, sd) = bbox(cs); y = center_h(*cs[0])
        mk.append(gl.node(f'buyzone_{tag}', t=(ccx, y, ccz), extras={'size': [sw, 6.0, sd]}))
        for i in range(5):
            mk.append(gl.node(f'spawn_{tag}_{i+1}', t=(ccx - 6 + i*3.0, y, ccz + (1.2 if i % 2 else -1.2)),
                              r=quat_axis([0, 1, 0], yaw) if yaw else None, extras={'team': team}))
        if ch == 'T': mk.append(gl.node('bomb_spawn', t=(ccx, y + 0.1, ccz)))
    for s in 'ABC':
        cs = cells(s)
        if not cs: continue
        (ccx, ccz), (sw, sd) = bbox(cs)
        ch_ = center_h(*cs[len(cs)//2])
        if plant and s in plant:
            x0, z0, x1, z1 = plant[s][:4]
            (ccx, ccz), (sw, sd) = ((x0 + x1) / 2, (z0 + z1) / 2), (x1 - x0, z1 - z0)
            if len(plant[s]) == 6:      # tam khu rieng (x, z): giua o la nuoc / dao (khu B Ha Noi bao quanh ho)
                ccx, ccz = plant[s][4], plant[s][5]
            rc = (int(ccz // CELL + m.N / 2), int(ccx // CELL + m.N / 2))
            ch_ = center_h(*rc)
        ex = {'size': [sw, 6.0, sd], 'label': site_labels[s]}
        if plant and s in plant and len(plant[s]) == 6:
            ex['rect'] = list(plant[s][:4])     # o rieng: tam khu khong o giua o
            rc = (int(ccz // CELL + m.N / 2), int(ccx // CELL + m.N / 2))
            ch_ = center_h(*rc)
        mk.append(gl.node(f'site_{s}', t=(ccx, ch_, ccz), extras=ex))
    for nm, (r, c) in callouts.items():
        mk.append(gl.node(f'callout_{nm.replace(" ", "_")}', t=(cx(c), center_h(r, c) if g(r, c) != '#' else 0, cz(r)), extras={'label': nm}))
    markers = gl.node('Markers', children=mk)
    root = gl.node(f'Map_{name}', children=[visual, collision, markers], extras={'name': title, 'size_m': [m.N*CELL]*2, 'north': '-Z'})
    grid = [''.join(row) for row in m.G]
    heights = [[round(CITY.L[r][c], 2) if g(r, c) in WALKABLE else None for c in range(m.N)] for r in range(m.N)]
    ramps = [{'r': r, 'c': c, 'axis': 'z' if v[0] == 'r' else 'x', 'h_from': round(v[1], 3), 'h_to': round(v[2], 3), 'style': v[3]}
             for (r, c), v in sorted(CITY.ramp.items())]
    covered = [{'r': r, 'c': c, 'clear': v} for (r, c), v in sorted(CITY.ceil.items())]
    legend = {'#': 'building', '.': 'street', 'r': 'boulevard', 'h': 'alley', 'k': 'railway lane', 'i': 'covered passage',
              'c': 'low cellar', 'R': 'ramp / stairs (see ramps)', 'A': 'site A', 'B': 'site B', 'C': 'site C', 'p': 'square', 'w': 'water (not walkable)',
              'b': 'bridge', 'D': 'defender spawn', 'T': 'attacker spawn'}
    os.makedirs(out_dir, exist_ok=True)
    path = f'{out_dir}/{name}.glb'
    gl.save(path, [root], extras={'nav_grid': {'cell_size': CELL, 'origin_xz': [-m.N*CELL/2, -m.N*CELL/2], 'rows': grid,
                                                'walkable': ''.join(sorted(WALKABLE)), 'heights': heights, 'ramps': ramps,
                                                'covered': covered, 'max_step': STEP, 'legend': legend}})
    print(path, os.path.getsize(path), 'verts', sum(gg['n'] for gg in m.vis.groups.values()), 'collision', len(m.cols))
    print('\n'.join(grid))
    return path

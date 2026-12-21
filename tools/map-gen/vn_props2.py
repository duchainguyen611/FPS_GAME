"""Extra Vietnamese street props for the v2 maps (original low-poly designs).
All functions draw into map_v2's current builder (m.vis) and colliders (m.cols), so they work with citykit2.at()."""
import math
import numpy as np
from glb import *
import map_v2 as m

RED = hexc('#b8322a'); YEL = hexc('#e2c04a'); WOOD = hexc('#6b4a30'); IRON = hexc('#2e2f2c'); TILE = hexc('#8a4a32')

def star(r=0.5, ri=0.2):
    return [((r if k % 2 == 0 else ri)*math.cos(math.pi/2 + k*math.pi/5), (r if k % 2 == 0 else ri)*math.sin(math.pi/2 + k*math.pi/5)) for k in range(10)]

def flag(x, y, z, yaw, size=1.0):
    """Vietnamese flag on a short bracket pole sticking out of a wall (yaw = direction it points out to)."""
    vis = m.vis; M = m.ry(yaw, (x, y, z))
    vis.cyl((0, 0, 0), (0, 0.55*size, 1.5*size), 0.025, hexc('#c9c6bc'), seg=5, M=M, mat='metal')
    F = M @ mat4((0, 0.55*size, 1.5*size)) @ m.ry(90)       # flag plane hangs below the pole tip, along the pole
    w, h = 1.2*size, 0.8*size
    vis.box((0, -h/2, w/2 - 0.05), (0.02, h, w), RED, M=F, mat='cloth')
    # yellow five-point star in the middle, radius = 1/5 of the flag length; same 'cloth' material as the red field
    # (the game pulls 'cloth' toward the camera, so a star in another material would hide behind it)
    vis.prism([(zz*w*0.4, yy*w*0.4) for zz, yy in star(0.5, 0.191)], -0.022, 0.022, YEL, M=F @ mat4((0, -h/2, w/2 - 0.05)), mat='cloth')

def bird_cage(x, y, z):
    vis = m.vis
    vis.cyl((x, y + 0.75, z), (x, y + 1.3, z), 0.01, IRON, seg=4, mat='metal', caps=False)
    vis.cyl((x, y, z), (x, y + 0.03, z), 0.22, hexc('#5a3e28'), seg=10, mat='env')
    for k in range(10):
        a = 2*math.pi*k/10
        vis.cyl((x + 0.21*math.cos(a), y, z + 0.21*math.sin(a)), (x + 0.21*math.cos(a), y + 0.5, z + 0.21*math.sin(a)), 0.008, hexc('#a07a4a'), seg=3, mat='env', caps=False)
    vis.cyl((x, y + 0.5, z), (x, y + 0.75, z), 0.22, hexc('#a07a4a'), r1=0.02, seg=10, mat='env')
    vis.cyl((x - 0.21, y + 0.14, z), (x + 0.21, y + 0.14, z), 0.008, hexc('#a07a4a'), seg=3, mat='env', caps=False)   # perch
    vis.sphere((x, y + 0.2, z), 0.05, hexc('#d9b45a'), seg=5, rings=3, mat='env')

def bougainvillea(x, y, z, w=2.4, rr=None, axis='x'):
    """hoa giay spilling over a wall top / balcony (spread along axis)"""
    rr = rr or m.rng; vis = m.vis
    for k in range(int(w*3)):
        a = rr.uniform(-w/2, w/2); b = rr.uniform(-0.25, 0.25)
        px, pz = (x + a, z + b) if axis == 'x' else (x + b, z + a); py = y - rr.uniform(0, 1.4)
        vis.sphere((px, py, pz), rr.uniform(0.22, 0.38), rr.choice([hexc('#b8457a'), hexc('#a63d6c'), hexc('#4e6a3c')]), seg=5, rings=3, mat='env')
        vis.cyl((px, y, pz), (px, py, pz), 0.02, hexc('#4e5a34'), seg=3, mat='env', caps=False)     # vine down from the wall top

def ba_gac(x, z, yaw, load=None):
    """xe ba gac: cargo tricycle with a stacked load - waist-high cover"""
    vis = m.vis; M = m.ry(yaw, (x, 0, z))
    vis.box((0, 0.65, 0.4), (1.4, 0.08, 1.8), hexc('#4a5a48'), M=M, mat='metal')
    for sx in (-0.7, 0.7): vis.box((sx, 0.85, 0.4), (0.05, 0.35, 1.8), hexc('#4a5a48'), M=M, mat='metal')
    for sx in (-0.62, 0.62): vis.cyl((sx - 0.05, 0.3, 0.6), (sx + 0.05, 0.3, 0.6), 0.3, IRON, seg=10, M=M, mat='metal')
    vis.cyl((-0.05, 0.3, -1.1), (0.05, 0.3, -1.1), 0.3, IRON, seg=10, M=M, mat='metal')
    vis.box((0, 0.75, -0.75), (0.25, 0.25, 0.7), hexc('#3a3a3a'), M=M, mat='metal')
    vis.box((0, 1.0, -0.6), (0.35, 0.08, 0.4), hexc('#1e1e1e'), M=M, mat='env')
    vis.box((0, 1.15, -1.05), (0.7, 0.04, 0.04), IRON, M=M, mat='metal')
    vis.cyl((0, 0.3, -1.1), (0, 1.15, -1.05), 0.025, IRON, seg=5, M=M, mat='metal')          # steering stem
    vis.box((0, 0.92, -0.6), (0.05, 0.1, 0.05), IRON, M=M, mat='metal')                       # seat post
    load = load or [hexc('#a8845a'), hexc('#c9b99a'), hexc('#8a6a42')]
    for i in range(2):
        for k in range(2):
            vis.box((-0.33 + i*0.66, 0.93 + k*0.48, 0.4), (0.62, 0.48, 1.7), load[(i + k) % len(load)], M=M, mat='env')   # stacked on the bed
    m.col((x, 0.75, z), m.rot_aabb(1.5, 1.5, 2.9, yaw), 'vehicle')

def hu_tieu_go(x, z, yaw, rect=None):
    """hu tieu go cart - wooden cabinet, glass case, steaming pot"""
    vis = m.vis; M = m.ry(yaw, (x, 0, z))
    vis.box((0, 0.65, 0), (1.5, 0.7, 0.7), hexc('#8a5a34'), M=M, mat='env')
    vis.box((-0.3, 1.25, 0), (0.85, 0.5, 0.65), m.C['glass'], M=M, mat='glass')
    vis.box((-0.3, 1.52, 0), (0.9, 0.04, 0.7), hexc('#c8c8c0'), M=M, mat='metal')
    vis.cyl((0.45, 1.0, 0), (0.45, 1.45, 0), 0.26, hexc('#b8bcc0'), seg=12, M=M, mat='metal')
    vis.cyl((0.45, 1.45, 0), (0.45, 1.52, 0), 0.2, hexc('#9a9ea2'), seg=12, M=M, mat='metal')
    for sx in (-0.6, 0.6): vis.cyl((sx, 0.2, -0.38), (sx, 0.2, -0.32), 0.2, IRON, seg=8, M=M, mat='metal')
    vis.cyl((0.75, 0.3, 0), (0.75, 1.9, 0), 0.02, m.C['steel'], seg=5, M=M, mat='metal')
    vis.sphere((0.75, 1.95, 0), 0.08, hexc('#fff0c0'), seg=6, rings=3, M=M, mat='lamp')
    if rect is not None:
        vis.box((-0.3, 1.67, 0), (0.9, 0.26, 0.03), RED, M=M, mat='env')
        vis.tplane((-0.3, 1.67), 0.88, 0.22, rect, 'sign', M=M, z=0.017); vis.tplane((0.3, 1.67), 0.88, 0.22, rect, 'sign', M=M @ m.ry(180), z=0.017)
    m.col((x, 0.8, z), m.rot_aabb(1.6, 1.6, 0.8, yaw), 'cart')

def nuoc_mia(x, z, yaw):
    """sugarcane juice cart: press box with a bundle of green canes"""
    vis = m.vis; M = m.ry(yaw, (x, 0, z))
    vis.box((0, 0.475, 0), (1.2, 0.95, 0.7), hexc('#d8d4c6'), M=M, mat='env')      # cabinet stands on the ground
    vis.box((0.2, 1.1, 0), (0.45, 0.35, 0.45), hexc('#9aa0a4'), M=M, mat='metal')
    for k in range(9):
        vis.cyl((-0.4 + (k % 3)*0.1, 0.95, -0.12 + (k // 3)*0.1), (-0.38 + (k % 3)*0.1, 2.3, -0.1 + (k // 3)*0.1), 0.03, hexc('#6a8a3a'), seg=5, M=M, mat='env')
    for k in range(4): vis.cyl((0.2 + 0.12*(k - 1.5), 0.95, 0.3), (0.2 + 0.12*(k - 1.5), 1.08, 0.3), 0.035, hexc('#c8d48a'), seg=6, M=M, mat='glass')
    m.col((x, 0.5, z), m.rot_aabb(1.3, 1.0, 0.8, yaw), 'cart')

def cage_balcony(x, y, z, yaw, w=3.0):
    """'chuong cop' - iron-barred balcony cage on an apartment facade (yaw = outward direction)"""
    vis = m.vis; M = m.ry(yaw, (x, y, z))
    d, h = 0.8, 1.9
    vis.box((0, 0, d/2), (w, 0.1, d), hexc('#8a8478'), M=M, mat='env')
    vis.box((0, h, d/2), (w + 0.1, 0.06, d + 0.05), hexc('#7a3a2c'), M=M, mat='metal')
    for k in range(int(w/0.18) + 1): vis.box((-w/2 + k*0.18, h/2, d), (0.03, h, 0.03), IRON, M=M, mat='metal', skip=('-y',))
    for sx in (-1, 1): vis.box((sx*w/2, h/2, d/2), (0.03, h, d), IRON, M=M, mat='metal')
    vis.box((0, 1.0, d), (w, 0.04, 0.04), IRON, M=M, mat='metal')
    rr = m.rng
    for k in range(3):
        vis.box((-w/2 + 0.5 + k*1.0, 0.25, d - 0.2), (0.3, 0.3, 0.3), hexc('#8a5a3a'), M=M, mat='env')
        vis.sphere((-w/2 + 0.5 + k*1.0, 0.55, d - 0.2), 0.25, rr.choice([hexc('#4e6a3c'), hexc('#5a7a42')]), seg=5, rings=3, M=M, mat='env')
    vis.box((0, 1.5, d - 0.1), (w, 0.02, 0.02), hexc('#cfcab8'), M=M, mat='metal')
    for k in range(3): vis.box((-0.1 + k*0.45, 1.27, d - 0.1), (0.3, 0.45, 0.02), rr.choice([hexc('#6a8ab0'), hexc('#d8d2c0'), hexc('#b86a5a')]), M=M, mat='cloth')

def mieu(x, z, yaw):
    """small roadside shrine with a tiled roof and incense"""
    vis = m.vis; M = m.ry(yaw, (x, 0, z))
    vis.box((0, 0.45, 0.15), (1.1, 0.9, 1.2), hexc('#cbb894'), M=M, mat='env', skip=('-y',))   # base with a front ledge for the offerings
    vis.box((0, 1.35, 0), (0.95, 0.9, 0.75), hexc('#d8c8a0'), M=M, mat='env')
    vis.box((0, 1.3, 0.38), (0.55, 0.6, 0.02), hexc('#7a2a20'), M=M, mat='env')
    vis.prism([(-0.75, 0), (0.75, 0), (0.35, 0.45), (-0.35, 0.45)], -0.7, 0.7, TILE, M=M @ mat4((0, 1.8, 0)) @ m.ry(90), mat='env')
    vis.cyl((0, 0.9, 0.55), (0, 1.0, 0.55), 0.12, hexc('#9a7a4a'), seg=8, M=M, mat='env')
    for k in range(3): vis.cyl((-0.04 + k*0.04, 1.0, 0.55), (-0.04 + k*0.04, 1.3, 0.55), 0.006, hexc('#c04a2a'), seg=3, M=M, mat='env', caps=False)
    for sx in (-0.3, 0.3): vis.cyl((sx, 0.9, 0.55), (sx, 1.1, 0.55), 0.04, RED, seg=6, M=M, mat='lamp_red')
    p = M @ np.array([0.0, 1.0, 0.15, 1.0])
    m.col((p[0], 1.0, p[2]), m.rot_aabb(1.2, 2.0, 1.3, yaw), 'shrine')

def gate_roof(x, y, z, yaw, w, h, depth=0.6, col_=TILE):
    """two-tier tile roof on top of an arch made with citykit2.arch (same x, y, z, yaw; h = arch height)."""
    vis = m.vis; M = m.ry(yaw, (x, y, z)) @ m.ry(90)
    vis.box((0, h + 0.45, 0), (depth + 0.3, 0.6, w*0.55), hexc('#cbb894'), M=M, mat='env')
    vis.prism([(-w/2 - 0.7, 0), (w/2 + 0.7, 0), (w/2 - 0.2, 0.7), (-w/2 + 0.2, 0.7)], -depth/2 - 0.7, depth/2 + 0.7, col_, M=M @ mat4((0, h + 0.3, 0)), mat='env')
    vis.box((0, h + 1.05, 0), (depth + 0.4, 0.3, w*0.5), hexc('#cbb894'), M=M, mat='env')
    vis.prism([(-w*0.3 - 0.4, 0), (w*0.3 + 0.4, 0), (w*0.3 - 0.1, 0.55), (-w*0.3 + 0.1, 0.55)], -depth/2 - 0.4, depth/2 + 0.4, col_, M=M @ mat4((0, h + 1.2, 0)), mat='env')

def gate(x, y, z, yaw, col_, w=8.0, h=5.4, hole_w=6.0, spring=3.0):
    import citykit2 as K
    K.arch(x, y, z, yaw, col_, w=w, h=h, hole_w=hole_w, spring=spring)
    gate_roof(x, y, z, yaw, w, h)

def star_lantern(x, y, z, col_=RED, yaw=90, hanger=0.9):
    """den ong sao - five-point star lantern (Hang Ma)"""
    vis = m.vis
    vis.cyl((x, y + 0.35, z), (x, y + hanger, z), 0.008, IRON, seg=3, mat='env', caps=False)
    vis.prism([(a*0.7, b*0.7) for a, b in star(0.5, 0.22)], -0.06, 0.06, col_, M=m.ry(yaw, (x, y, z)), mat='lamp_red')
    for dx, top in ((-0.206, -0.283), (0.0, -0.154), (0.206, -0.283)):      # tassels from the two lower points and the notch
        vis.cyl((0, top, dx), (0, -0.75, dx), 0.012, YEL, seg=3, M=m.ry(yaw, (x, y, z)), mat='env', caps=False)

def cay_bang(x, z, rr=None):
    """Indian-almond tree: layered flat canopy, a few rust-red leaves"""
    rr = rr or m.rng; vis = m.vis
    vis.cyl((x, 0, z), (x, 4.2, z), 0.3, hexc('#5a4838'), r1=0.18, seg=8, mat='env')
    for i, (y, r) in enumerate(((3.4, 2.8), (4.6, 2.3), (5.6, 1.6))):
        for k in range(5):
            a = k*2*math.pi/5 + i*0.6
            vis.sphere((x + r*0.55*math.cos(a), y, z + r*0.55*math.sin(a)), r*0.55, rr.choice([hexc('#4c6a38'), hexc('#58763e'), hexc('#4c6a38'), hexc('#9a5a34')]),
                       seg=7, rings=4, mat='env', sy=0.35)
    m.col((x, 2.1, z), (0.6, 4.2, 0.6), 'tree')

def plastic_chairs_cafe(x, z, n=3, yaw=0, rr=None):
    """ca phe coc: low tables, plastic chairs, a bird cage on a pole"""
    rr = rr or m.rng
    for i in range(n):
        dx = math.cos(math.radians(yaw))*i*1.5; dz = -math.sin(math.radians(yaw))*i*1.5
        m.quan_coc(x + dx, z + dz, n=3, rr=rr)
    m.vis.cyl((x - 0.9, 0, z - 0.9), (x - 0.9, 2.6, z - 0.9), 0.03, m.C['steel'], seg=5, mat='metal')
    m.col((x - 0.9, 1.3, z - 0.9), (0.12, 2.6, 0.12), 'pole')      # cột treo lồng chim: có va chạm (trước đây đi xuyên qua)
    m.vis.box((x - 0.6, 2.6, z - 0.9), (0.7, 0.03, 0.03), m.C['steel'], mat='metal')
    bird_cage(x - 0.3, 1.3, z - 0.9)

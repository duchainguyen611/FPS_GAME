"""All weapons as reusable specs (world model + data for first/third person).
Convention: origin = right-hand grip point, +Z = barrel forward, +Y up, meters.
Every spec has empties Muzzle, LeftHandGrip, Sight, Eject (+ MagWell for guns with a magazine)."""
import os, math
import numpy as np
from glb import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/weapons'

GUNMETAL = hexc('#2c2f34'); BLACK = hexc('#1b1c1f'); DARK = hexc('#25272b'); STEEL = hexc('#5d636b')
SILVER = hexc('#a7adb3'); WOOD = hexc('#8b4a22'); WOOD_D = hexc('#6a3518'); OLIVE = hexc('#5a5e38')
TAN = hexc('#b49a68'); FDE = hexc('#9c8462'); GREENP = hexc('#4f5a3c'); RUBBER = hexc('#141414')
GLASS = hexc('#3d6d8a'); YELLOW = hexc('#e8b923'); RED = hexc('#d62b1f'); GREY = hexc('#4a4d52')
CHROME = hexc('#c3c8cd'); BRASS = hexc('#b08d3c'); AMBER = hexc('#7d5f2a')

class Spec:
    def __init__(self, wid, label, cls, team='both', tp='Rifle'):
        self.id = wid; self.label = label; self.cls = cls; self.team = team; self.tp = tp
        self.body = Builder(); self.mag = None; self.mag_t = (0, 0, 0); self.parts = {}
        self.empties = {}; self.extras = {}
        self.left = None            # second pistol (dual)
        self.action = 'auto'        # auto | semi | burst | bolt | pump | revolver
        self.reload = 'mag'         # mag | shell | box | revolver | dual
        self.fp = {}                # first-person tweaks: off (camera xyz delta), scale
    # shorthands
    def box(self, c, s, col, mat='metal', deg=0, **k):
        self.body.box(c, s, col, M=(mat4((0, 0, 0), quat_axis([1, 0, 0], deg)) if deg else None), mat=mat, **k)
    def zc(self, z0, z1, y, r, col, mat='metal', x=0.0, seg=10, r1=None, b=None):
        (b or self.body).cyl((x, y, z0), (x, y, z1), r, col, r1=r1, seg=seg, mat=mat)
    def prof(self, pts, w, col, mat='poly', b=None, x=0.0):
        (b or self.body).prism(pts, x - w/2, x + w/2, col, mat=mat)

def tilt(deg, t=(0, 0, 0)): return mat4(t, quat_axis([1, 0, 0], deg))

def foregrip(s, y, z, col=BLACK, h=0.085, w=0.03, d=0.036):
    """Vertical foregrip under the handguard. Same shape/rake as the pistol grip with its own origin at (0, y, z), so the
    support hand closes around it exactly like a hand on a pistol grip (s.fp['foregrip'] = (y, z) for first person)."""
    s.body.box((0, -h/2 + 0.01, -0.012), (w, h, d), col, M=tilt(16, (0, y, z)), mat='poly')
    for i in range(3):                                                                  # finger grooves on the front face
        s.body.box((0, -0.018 - i*0.02, -0.012 + d/2), (w + 0.002, 0.007, 0.004), RUBBER, M=tilt(16, (0, y, z)), mat='poly')
    s.fp['foregrip'] = (y, z)
def underside(B, z, y0=-0.01, reach=0.08):
    """y of the first body surface straight above (0, y0, z) — the receiver's underside — or None (nothing within reach)."""
    best = None
    for g in B.groups.values():
        P = g['pos']; I = g['idx']
        for t in range(0, len(I), 3):
            a, b, c = (np.asarray(P[i], float) for i in I[t:t+3])
            # point-in-triangle in the XZ plane at (0, z), then height of the triangle's plane there
            d = (b[0]-a[0])*(c[2]-a[2]) - (c[0]-a[0])*(b[2]-a[2])
            if abs(d) < 1e-12: continue
            u = ((0-a[0])*(c[2]-a[2]) - (c[0]-a[0])*(z-a[2]))/d
            v = ((b[0]-a[0])*(z-a[2]) - (0-a[0])*(b[2]-a[2]))/d
            if u < -1e-9 or v < -1e-9 or u + v > 1 + 1e-9: continue
            y = a[1] + u*(b[1]-a[1]) + v*(c[1]-a[1])
            if y0 <= y <= y0 + reach and (best is None or y < best): best = y
    return best

def grip(s, col, mat='poly', deg=16, h=0.1, w=0.03, d=0.038, b=None):
    """pistol grip under the receiver; its top reaches up to the receiver's real underside (raised frames: Tec-9, R8, MP5)."""
    B = b or s.body
    y = underside(B, -0.012)
    top = 0.01 if y is None or y <= 0.008 else y + 0.002
    B.box((0, (top - h + 0.01)/2, -0.012), (w, top - (-h + 0.01), d), col, M=tilt(deg), mat=mat)

def trig(s, z=0.035, b=None):
    """trigger + guard hanging under the receiver. The trigger blade and the guard's front post reach up to the receiver's
    real underside (found by a ray straight up), so neither floats under a frame that sits higher than y=0 (handguns)."""
    B = b or s.body
    def top(zz):
        y = underside(B, zz)
        return 0.0 if y is None else max(0.0, y) + 0.002          # overlap the receiver by 2 mm
    tt = top(z)
    B.box((0, -(tt + 0.023)/2, 0), (0.006, tt + 0.023, 0.006), BLACK, M=tilt(10, (0, tt, z)), mat='metal')   # blade raked back from its pivot
    B.box((0, -0.032, z + 0.01), (0.008, 0.004, 0.06), DARK, mat='poly')
    tp = top(z + 0.04)
    B.box((0, (-0.032 + tp)/2, z + 0.04), (0.008, tp + 0.032, 0.004), DARK, mat='poly')
def rail(s, z0, z1, y, w=0.022):
    s.box((0, y, (z0 + z1)/2), (w, 0.008, z1 - z0), DARK)
    n = int((z1 - z0)/0.03)
    for i in range(n): s.box((0, y + 0.005, z0 + 0.015 + i*0.03), (w + 0.002, 0.003, 0.008), BLACK)
def scope(s, z0, z1, y, r=0.018, bell=0.026, col=BLACK):
    for z in (z0 + 0.05, z1 - 0.07): s.box((0, y - 0.03, z), (0.026, 0.04, 0.018), BLACK)
    s.zc(z0, z1 - 0.08, y, r, col, seg=12)
    s.zc(z1 - 0.08, z1, y, r, col, r1=bell, seg=12)
    s.zc(z0 - 0.04, z0, y, r + 0.003, col, r1=r, seg=12)
    s.zc(z1 - 0.002, z1 + 0.001, y, bell - 0.003, GLASS, mat='glass', seg=12)
    s.zc(z0 - 0.042, z0 - 0.04, y, r, GLASS, mat='glass', seg=12)
    s.box((0, y + r + 0.006, (z0 + z1)/2 - 0.02), (0.016, 0.014, 0.018), col)
    s.box((-r - 0.006, y, (z0 + z1)/2 - 0.02), (0.014, 0.016, 0.018), col)
def reddot(s, z, y, col=BLACK):
    s.box((0, y, z), (0.026, 0.012, 0.05), col)
    s.zc(z - 0.025, z + 0.025, y + 0.022, 0.016, col, seg=10)
    s.zc(z - 0.027, z - 0.025, y + 0.022, 0.012, GLASS, mat='glass', seg=10)
def suppressor(s, z0, L, y, r=0.017, col=BLACK):
    s.zc(z0, z0 + L, y, r, col, seg=12)
    s.zc(z0 + 0.02, z0 + 0.026, y, r + 0.0008, STEEL, seg=12)
def straight_mag(h, d, w=0.024, col=DARK, deg=6, base=BLACK):
    m = Builder()
    m.box((0, -h/2, 0), (w, h, d), col, M=tilt(deg), mat='metal')
    m.box((0, -h - 0.004, -0.004), (w + 0.006, 0.01, d + 0.008), base, M=tilt(deg), mat='poly')
    return m
def curved_mag(n_len=0.17, col=hexc('#3b2f27'), curve=34, w=0.026, depth=0.066):
    m = Builder(); front, back = [], []
    for i in range(9):
        t = i/8; ang = math.radians(4 + curve*t); R = n_len/ math.radians(curve + 4)*1.05
        cz, cy = R - R*math.cos(ang), -R*math.sin(ang)
        front.append((cz + depth/2 + 0.006*t, cy)); back.append((cz - depth/2 + 0.004*t, cy - 0.004))
    prof = front + back[::-1]; z0, y0 = prof[0]
    m.prism([(z - z0 + depth/2, y - y0) for z, y in prof], -w/2, w/2, col, mat='metal')
    return m

# ================================================================== pistols
def pistol_core(s, L=0.19, H=0.034, slide=GUNMETAL, frame=BLACK, sc=1.0, deg=16, open_top=False, b=None, two_tone=None):
    B = b or s.body
    k = sc
    if open_top:     # beretta style: slide cut exposing the barrel
        B.box((0, 0.052*k, 0.0), (0.027*k, H*k, L*0.55*k), slide, mat='metal')
        B.box((0, 0.045*k, 0.1*k), (0.027*k, 0.02*k, L*0.5*k), slide, mat='metal')
        B.cyl((0, 0.06*k, 0.04*k), (0, 0.06*k, 0.16*k), 0.007*k, SILVER, seg=8, mat='metal')
    else:
        B.box((0, 0.052*k, 0.055*k), (0.027*k, H*k, L*k), slide, mat='metal')
        for i in range(6):
            B.box((0, 0.052*k, -0.03*k + i*0.008*k), (0.0285*k, H*0.75*k, 0.003*k), shade(slide, 0.7), mat='metal')
    B.box((0, 0.072*k, 0.14*k), (0.004*k, 0.007*k, 0.006*k), BLACK, mat='metal')
    B.box((0, 0.072*k, -0.03*k), (0.018*k, 0.007*k, 0.006*k), BLACK, mat='metal')
    B.box((0, 0.024*k, 0.06*k), (0.025*k, 0.024*k, 0.15*k), frame, mat='poly')
    B.cyl((0, 0.054*k, (0.04 + L/2)*k), (0, 0.054*k, (0.061 + L/2)*k), 0.006*k, BLACK, seg=8, mat='metal')
    B.box((0, -0.04*k, -0.012), (0.029*k, 0.1*k, 0.04*k), two_tone or frame, M=tilt(deg), mat='poly')
    trig(s, 0.03*k, b=B)

def pistol_mag(sc=1.0, ext=0.0, deg=16, col=DARK):
    m = Builder()
    m.box((0, -0.05*sc - ext/2, 0), (0.022*sc, 0.1*sc + ext, 0.03*sc), col, M=tilt(deg), mat='metal')
    m.box((0, -0.103*sc - ext, -0.016*sc), (0.03*sc, 0.012*sc, 0.044*sc), BLACK, M=tilt(deg), mat='poly')
    return m

def pistol_spec(wid, label, team, L=0.19, slide=GUNMETAL, frame=BLACK, sc=1.0, supp=0.0, ext=0.0, action='semi',
                two_tone=None, open_top=False):
    s = Spec(wid, label, 'pistol', team, 'Pistol'); s.action = action
    pistol_core(s, L, slide=slide, frame=frame, sc=sc, two_tone=two_tone, open_top=open_top)
    mz = (0.061 + L/2)*sc
    if supp: suppressor(s, mz, supp, 0.054*sc, 0.016); mz += supp
    s.mag = pistol_mag(sc, ext); s.mag_t = (0, 0.0, -0.004*sc)
    s.empties = {'Muzzle': (0, 0.054*sc, mz), 'LeftHandGrip': (0.016, -0.055*sc, -0.004), 'Sight': (0, 0.078*sc, -0.03*sc),
                 'Eject': (-0.016*sc, 0.06*sc, 0.06*sc)}
    return s

def glock18():
    s = pistol_spec('glock18', 'Glock-18', 'T', L=0.186, slide=hexc('#2a2c2f'), frame=hexc('#1e1f21'), action='burst')
    s.box((-0.0145, 0.05, -0.015), (0.003, 0.008, 0.012), hexc('#c9a227'), mat='metal')   # selector
    s.extras['burst'] = 3; return s
def usp_s():
    return pistol_spec('usp_s', 'USP-S', 'CT', L=0.2, slide=BLACK, frame=hexc('#222326'), supp=0.17)
def p2000():
    return pistol_spec('p2000', 'P2000', 'CT', L=0.18, slide=hexc('#33363b'), frame=BLACK)
def p250():
    return pistol_spec('p250', 'P250', 'both', L=0.17, slide=hexc('#6b7076'), frame=BLACK)
def five_seven():
    s = pistol_spec('five_seven', 'Five-SeveN', 'CT', L=0.205, slide=hexc('#2b2b2b'), frame=FDE, two_tone=FDE)
    s.mag = pistol_mag(1.0, 0.018); return s
def cz75():
    s = pistol_spec('cz75', 'CZ75-Auto', 'both', L=0.19, slide=hexc('#3a3c3f'), frame=hexc('#3a3c3f'), action='auto',
                    two_tone=WOOD_D, ext=0.03)
    return s
def deagle():
    s = Spec('deagle', 'Desert Eagle', 'pistol', 'both', 'Pistol'); s.action = 'semi'
    s.box((0, 0.06, 0.06), (0.034, 0.048, 0.25), SILVER)                       # big slide
    s.prof([(-0.065, 0.084), (0.185, 0.084), (0.185, 0.076), (-0.065, 0.076)], 0.02, SILVER, mat='metal')   # top rib
    for i in range(7): s.box((0, 0.06, -0.05 + i*0.008), (0.0355, 0.036, 0.003), CHROME)
    s.zc(0.185, 0.195, 0.06, 0.011, BLACK, seg=6)
    s.box((0, 0.028, 0.055), (0.03, 0.026, 0.19), hexc('#2f3236'), mat='metal')
    s.box((0, 0.088, 0.17), (0.005, 0.01, 0.006), BLACK); s.box((0, 0.088, -0.05), (0.02, 0.01, 0.006), BLACK)
    grip(s, BLACK, h=0.115, w=0.034, d=0.046)
    trig(s, 0.03)
    s.mag = pistol_mag(1.15); s.mag_t = (0, 0, -0.005)
    s.empties = {'Muzzle': (0, 0.06, 0.195), 'LeftHandGrip': (0.018, -0.065, -0.004), 'Sight': (0, 0.1, -0.05),
                 'Eject': (-0.018, 0.07, 0.07)}
    return s
def r8():
    s = Spec('r8', 'R8 Revolver', 'pistol', 'both', 'Pistol'); s.action = 'revolver'; s.reload = 'revolver'
    s.box((0, 0.05, 0.03), (0.026, 0.05, 0.1), GUNMETAL)                        # frame
    s.zc(0.08, 0.27, 0.062, 0.011, GUNMETAL, seg=8)                               # barrel
    s.box((0, 0.049, 0.18), (0.016, 0.014, 0.18), GUNMETAL)                      # under lug
    s.box((0, 0.078, 0.25), (0.004, 0.012, 0.01), BLACK)
    s.body.box((0, 0.008, 0), (0.008, 0.02, 0.012), BLACK, M=mat4((0, 0.068, -0.02)) @ tilt(-30), mat='metal')  # hammer
    cyl = Builder()
    cyl.cyl((0, 0, -0.03), (0, 0, 0.03), 0.022, STEEL, seg=6, mat='metal')
    for k in range(6):
        a = 2*math.pi*k/6
        cyl.cyl((0.013*math.cos(a), 0.013*math.sin(a), 0.0305), (0.013*math.cos(a), 0.013*math.sin(a), 0.031), 0.005, BRASS, seg=6, mat='metal')
    s.parts['Cylinder'] = (cyl, (0, 0.05, 0.035))
    grip(s, WOOD, mat='wood', h=0.105, w=0.032, d=0.04, deg=22)
    trig(s, 0.03)
    s.empties = {'Muzzle': (0, 0.062, 0.27), 'LeftHandGrip': (0.016, -0.058, -0.004), 'Sight': (0, 0.085, -0.02),
                 'Eject': (0.03, 0.05, 0.035)}
    return s
def tec9():
    s = Spec('tec9', 'Tec-9', 'pistol', 'T', 'Pistol'); s.action = 'semi'
    s.box((0, 0.05, 0.07), (0.034, 0.05, 0.22), GREY)                            # receiver
    s.zc(0.18, 0.3, 0.05, 0.018, BLACK, seg=10)                                  # perforated shroud
    for i in range(5): s.zc(0.195 + i*0.02, 0.2 + i*0.02, 0.05, 0.0185, DARK, seg=10)
    s.box((0.0, 0.08, 0.05), (0.012, 0.01, 0.06), BLACK)
    grip(s, BLACK, h=0.09, w=0.03, d=0.036)
    trig(s, 0.03)
    s.mag = straight_mag(0.16, 0.026, deg=0); s.mag_t = (0, 0.03, 0.1)
    s.empties = {'Muzzle': (0, 0.05, 0.3), 'LeftHandGrip': (0.0, -0.04, 0.1), 'Sight': (0, 0.088, 0.0),
                 'Eject': (-0.018, 0.06, 0.09)}
    return s
def dual_berettas():
    s = pistol_spec('dual_berettas', 'Dual Berettas', 'both', L=0.21, slide=hexc('#2e3034'), frame=hexc('#2e3034'),
                    two_tone=hexc('#3c3226'), open_top=True)
    s.cls = 'dual'; s.tp = 'Dual'; s.reload = 'dual'
    left = Spec('x', 'x', 'pistol')
    pistol_core(left, 0.21, slide=hexc('#2e3034'), frame=hexc('#2e3034'), two_tone=hexc('#3c3226'), open_top=True)
    left.body.merge(pistol_mag(), M=mat4((0, 0, -0.004)))
    s.left = left.body
    s.empties['LeftHandGrip'] = (0.0, 0.0, 0.0)
    s.extras['dual'] = True
    return s

# ================================================================== SMGs
def mac10():
    s = Spec('mac10', 'MAC-10', 'smg', 'T', 'SMG')
    s.box((0, 0.05, 0.06), (0.044, 0.075, 0.24), GREY)
    s.box((0, 0.092, 0.06), (0.02, 0.01, 0.2), DARK)
    s.zc(0.18, 0.24, 0.06, 0.009, BLACK)
    s.box((0.0, 0.095, -0.02), (0.012, 0.012, 0.012), BLACK)
    s.box((0.024, 0.07, 0.17), (0.004, 0.012, 0.1), STEEL)                      # strap loop
    grip(s, GREY, mat='metal', h=0.11, w=0.034, d=0.04, deg=6)
    trig(s, 0.03)
    for x in (0.019, -0.019): s.box((x, 0.03, -0.12), (0.005, 0.005, 0.2), STEEL)  # wire stock
    s.box((0, 0.03, -0.22), (0.044, 0.05, 0.008), STEEL)
    s.mag = straight_mag(0.17, 0.03, deg=6); s.mag_t = (0, -0.02, -0.005)
    s.empties = {'Muzzle': (0, 0.06, 0.24), 'LeftHandGrip': (0.0, 0.01, 0.17), 'Sight': (0, 0.1, -0.02),
                 'Eject': (0, 0.09, 0.06)}
    return s
def mp9():
    s = Spec('mp9', 'MP9', 'smg', 'CT', 'SMG')
    s.box((0, 0.05, 0.08), (0.04, 0.062, 0.25), hexc('#2d2f33'), mat='poly')
    rail(s, -0.02, 0.2, 0.084)
    s.zc(0.2, 0.27, 0.05, 0.01, BLACK)
    s.box((0, 0.0, 0.17), (0.026, 0.06, 0.028), BLACK, mat='poly', deg=-8)
    grip(s, BLACK, h=0.1, w=0.032, d=0.036)
    trig(s, 0.03)
    for x in (0.02, -0.02): s.box((x, 0.06, -0.13), (0.008, 0.02, 0.2), BLACK, mat='poly')
    s.box((0, 0.045, -0.23), (0.044, 0.08, 0.012), BLACK, mat='poly')
    s.mag = straight_mag(0.15, 0.028, deg=10); s.mag_t = (0, -0.02, -0.005)
    s.empties = {'Muzzle': (0, 0.05, 0.27), 'LeftHandGrip': (0.0, -0.01, 0.17), 'Sight': (0, 0.1, 0.0), 'Eject': (-0.021, 0.06, 0.07)}
    return s
def mp7():
    s = Spec('mp7', 'MP7', 'smg', 'both', 'SMG')
    s.box((0, 0.052, 0.07), (0.044, 0.068, 0.24), hexc('#25272a'), mat='poly')
    rail(s, -0.04, 0.18, 0.09)
    reddot(s, 0.03, 0.1)
    s.zc(0.19, 0.27, 0.05, 0.009, BLACK)
    s.box((0, -0.005, 0.16), (0.026, 0.07, 0.028), BLACK, mat='poly', deg=-15)
    grip(s, BLACK, h=0.1, w=0.032, d=0.036)
    trig(s, 0.03)
    for x in (0.017, -0.017): s.zc(-0.05, -0.175, 0.05, 0.005, STEEL, x=x, seg=6)
    s.box((0, 0.05, -0.18), (0.046, 0.06, 0.016), BLACK, mat='poly')
    s.mag = straight_mag(0.16, 0.028, deg=10); s.mag_t = (0, -0.02, -0.005)
    s.empties = {'Muzzle': (0, 0.05, 0.27), 'LeftHandGrip': (0.0, -0.02, 0.16), 'Sight': (0, 0.128, -0.02), 'Eject': (-0.022, 0.06, 0.06)}
    return s
def mp5sd():
    s = Spec('mp5sd', 'MP5-SD', 'smg', 'both', 'SMG')
    s.zc(-0.08, 0.2, 0.06, 0.022, GUNMETAL, seg=10)                              # receiver tube
    s.box((0, 0.04, 0.08), (0.036, 0.03, 0.2), GUNMETAL)
    suppressor(s, 0.2, 0.22, 0.06, 0.022, BLACK)
    s.box((0, 0.032, 0.25), (0.05, 0.04, 0.12), BLACK, mat='poly')               # handguard
    s.zc(-0.03, -0.0, 0.092, 0.011, BLACK, seg=8)                                  # drum sight
    s.box((0, 0.09, 0.39), (0.006, 0.02, 0.008), BLACK)
    grip(s, BLACK, h=0.1, w=0.032, d=0.038)
    trig(s, 0.03)
    s.prof([(-0.08, 0.08), (-0.3, 0.06), (-0.3, -0.04), (-0.27, -0.045), (-0.12, 0.02), (-0.08, 0.03)], 0.036, BLACK)
    s.mag = curved_mag(0.15, DARK, curve=20, depth=0.03, w=0.022); s.mag_t = (0, 0.027, 0.1)
    s.empties = {'Muzzle': (0, 0.06, 0.42), 'LeftHandGrip': (0.0, 0.01, 0.26), 'Sight': (0, 0.105, -0.03), 'Eject': (-0.022, 0.06, 0.07)}
    return s
def ump45():
    s = Spec('ump45', 'UMP-45', 'smg', 'both', 'SMG')
    s.box((0, 0.05, 0.12), (0.042, 0.07, 0.34), hexc('#2e3034'), mat='poly')
    rail(s, -0.02, 0.16, 0.089)
    s.zc(0.29, 0.34, 0.05, 0.011, BLACK)
    s.box((0, 0.015, 0.24), (0.046, 0.03, 0.1), BLACK, mat='poly')
    grip(s, BLACK, h=0.1, w=0.032, d=0.038)
    trig(s, 0.03)
    s.prof([(-0.045, 0.08), (-0.3, 0.07), (-0.3, -0.04), (-0.27, -0.04), (-0.12, 0.04), (-0.12, 0.06), (-0.045, 0.06)], 0.02, BLACK, x=0.0)
    s.mag = straight_mag(0.15, 0.04, w=0.026, deg=4); s.mag_t = (0, 0.02, 0.1)
    s.empties = {'Muzzle': (0, 0.05, 0.34), 'LeftHandGrip': (0.0, 0.0, 0.24), 'Sight': (0, 0.105, 0.0), 'Eject': (-0.022, 0.06, 0.06)}
    return s
def p90():
    s = Spec('p90', 'P90', 'smg', 'both', 'SMG')
    s.prof([(-0.24, 0.07), (-0.24, -0.05), (-0.18, -0.07), (-0.08, -0.07), (-0.06, -0.02), (0.02, -0.02), (0.05, -0.08),
            (0.12, -0.08), (0.18, 0.0), (0.18, 0.06), (0.1, 0.085), (-0.18, 0.085)], 0.05, hexc('#3a3d33'))
    s.box((0, -0.045, -0.02), (0.052, 0.02, 0.11), hexc('#2a2c26'), mat='poly')   # thumbhole bridge (rear stock -> front grip)
    s.zc(0.18, 0.23, 0.035, 0.01, BLACK)
    s.box((0, 0.105, 0.03), (0.03, 0.03, 0.08), BLACK)                              # sight
    s.mag = Builder(); s.mag.box((0, 0, 0), (0.044, 0.018, 0.28), hexc('#8c7a52'), mat='glass')
    s.mag_t = (0, 0.094, -0.05)
    s.empties = {'Muzzle': (0, 0.035, 0.23), 'LeftHandGrip': (0.0, -0.05, 0.1), 'Sight': (0, 0.13, -0.0), 'Eject': (0, -0.07, -0.1)}
    return s
def bizon():
    s = Spec('bizon', 'PP-Bizon', 'smg', 'both', 'SMG')
    s.box((0, 0.045, 0.08), (0.036, 0.06, 0.28), GUNMETAL)
    s.zc(-0.05, 0.2, 0.074, 0.016, STEEL, seg=10)
    s.zc(0.22, 0.4, 0.05, 0.009, GUNMETAL)
    s.box((0, 0.08, 0.36), (0.012, 0.04, 0.016), GUNMETAL)
    grip(s, BLACK, h=0.1, w=0.032, d=0.04, deg=20)
    trig(s, 0.035)
    for x in (0.016, -0.016): s.box((x, 0.04, -0.15), (0.006, 0.02, 0.22), STEEL)
    s.box((0, 0.02, -0.26), (0.04, 0.09, 0.012), STEEL)
    s.mag = Builder(); s.mag.cyl((0, 0, -0.12), (0, 0, 0.16), 0.032, hexc('#30332d'), seg=12, mat='poly')
    for k in range(6): s.mag.cyl((0, 0, -0.1 + k*0.045), (0, 0, -0.095 + k*0.045), 0.0335, BLACK, seg=12, mat='poly')
    s.mag_t = (0, 0.0, 0.17)
    s.empties = {'Muzzle': (0, 0.05, 0.4), 'LeftHandGrip': (0.0, -0.03, 0.22), 'Sight': (0, 0.1, 0.06), 'Eject': (-0.02, 0.06, 0.08)}
    return s

# ================================================================== rifles
def ak47():
    s = Spec('ak47', 'AK-47', 'rifle', 'T', 'Rifle')
    s.box((0, 0.038, 0.085), (0.036, 0.062, 0.3), GUNMETAL)
    s.zc(-0.06, 0.24, 0.07, 0.017, STEEL, seg=10)
    s.box((-0.019, 0.05, 0.05), (0.004, 0.012, 0.09), BLACK)
    s.box((-0.02, 0.07, 0.22), (0.012, 0.01, 0.025), STEEL)
    s.box((0, 0.03, 0.34), (0.046, 0.046, 0.2), WOOD, mat='wood')
    s.zc(0.24, 0.44, 0.068, 0.016, WOOD_D, mat='wood', seg=8)
    s.zc(0.44, 0.52, 0.068, 0.009, GUNMETAL, seg=8)
    s.zc(0.42, 0.62, 0.042, 0.009, GUNMETAL)
    s.box((0, 0.062, 0.56), (0.014, 0.05, 0.018), GUNMETAL)
    s.box((0, 0.094, 0.56), (0.004, 0.016, 0.004), BLACK)
    s.zc(0.6, 0.66, 0.042, 0.013, STEEL, seg=8)
    s.box((0, 0.082, 0.24), (0.02, 0.016, 0.04), GUNMETAL)
    grip(s, WOOD_D, mat='wood', h=0.1, w=0.032, d=0.04, deg=20)
    trig(s, 0.035)
    s.prof([(-0.05, 0.065), (-0.4, 0.02), (-0.41, -0.11), (-0.36, -0.115), (-0.12, -0.03), (-0.05, 0.0)], 0.038, WOOD, mat='wood')
    s.body.box((0, -0.045, -0.405), (0.04, 0.13, 0.012), DARK, M=tilt(-6), mat='metal')
    s.mag = curved_mag(0.17, hexc('#3b2f27')); s.mag_t = (0, 0.006, 0.115)
    s.empties = {'Muzzle': (0, 0.042, 0.66), 'LeftHandGrip': (0, 0.0, 0.34), 'Sight': (0, 0.098, 0.18), 'Eject': (-0.02, 0.065, 0.12)}
    return s
def ar_base(s, col=BLACK, upper=GUNMETAL, hg_len=0.23, hg_col=BLACK, barrel_to=0.63, stock=True):
    s.box((0, 0.022, 0.06), (0.034, 0.05, 0.2), col)
    s.box((0, 0.064, 0.09), (0.033, 0.036, 0.27), upper)
    s.box((0, 0.06, 0.22 + hg_len/2), (0.046, 0.05, hg_len), hg_col, mat='poly')
    for i in range(int(hg_len/0.045)):
        for x in (0.0235, -0.0235): s.box((x, 0.06, 0.25 + i*0.045), (0.002, 0.016, 0.022), DARK, mat='poly')
    rail(s, -0.01, 0.22 + hg_len, 0.088)
    s.zc(0.22 + hg_len, barrel_to, 0.062, 0.009, GUNMETAL)
    s.box((-0.02, 0.07, 0.06), (0.006, 0.02, 0.05), STEEL)
    grip(s, col, h=0.1, w=0.031, d=0.038)
    trig(s, 0.03)
    if stock:
        s.zc(-0.035, -0.24, 0.045, 0.015, col, seg=8)
        s.prof([(-0.17, 0.075), (-0.31, 0.07), (-0.31, -0.06), (-0.29, -0.065), (-0.2, 0.005), (-0.17, 0.02)], 0.042, col)
        s.box((0, 0.003, -0.315), (0.044, 0.135, 0.012), RUBBER, mat='poly')
def m4a4():
    s = Spec('m4a4', 'M4A4', 'rifle', 'CT', 'Rifle')
    ar_base(s); s.zc(0.6, 0.67, 0.062, 0.014, BLACK, seg=8); reddot(s, 0.1, 0.098)
    s.mag = Builder(); s.mag.prism([(-0.03, 0.0), (0.03, 0.0), (0.02, -0.16), (-0.035, -0.155)], -0.012, 0.012, DARK, mat='metal')
    s.mag_t = (0, 0.005, 0.095)
    s.empties = {'Muzzle': (0, 0.062, 0.67), 'LeftHandGrip': (0, 0.028, 0.33), 'Sight': (0, 0.128, 0.0), 'Eject': (-0.02, 0.07, 0.06)}
    return s
def m4a1s():
    s = Spec('m4a1s', 'M4A1-S', 'rifle', 'CT', 'Rifle')
    ar_base(s, upper=hexc('#34373c'), hg_len=0.2, barrel_to=0.5)
    suppressor(s, 0.48, 0.22, 0.062, 0.017)
    s.box((0, 0.1, 0.4), (0.008, 0.024, 0.01), BLACK); s.box((0, 0.1, 0.02), (0.02, 0.024, 0.01), BLACK)
    s.mag = Builder(); s.mag.prism([(-0.03, 0.0), (0.03, 0.0), (0.02, -0.13), (-0.035, -0.125)], -0.012, 0.012, DARK, mat='metal')
    s.mag_t = (0, 0.005, 0.095)
    s.empties = {'Muzzle': (0, 0.062, 0.7), 'LeftHandGrip': (0, 0.028, 0.32), 'Sight': (0, 0.112, -0.0), 'Eject': (-0.02, 0.07, 0.06)}
    return s
def galil():
    s = Spec('galil', 'Galil AR', 'rifle', 'T', 'Rifle')
    s.box((0, 0.04, 0.09), (0.038, 0.066, 0.3), hexc('#3b3d36'))
    s.box((0, 0.03, 0.33), (0.05, 0.05, 0.18), hexc('#2b2d28'), mat='poly')
    for i in range(4): s.box((0.0255, 0.03, 0.27 + i*0.04), (0.002, 0.03, 0.02), DARK, mat='poly')
    s.zc(0.42, 0.64, 0.045, 0.01, GUNMETAL)
    s.zc(0.6, 0.66, 0.045, 0.014, BLACK, seg=8)
    s.box((0, 0.08, 0.55), (0.014, 0.05, 0.018), GUNMETAL); s.box((0, 0.082, 0.22), (0.02, 0.02, 0.05), GUNMETAL)
    s.box((0, 0.087, 0.08), (0.02, 0.03, 0.03), BLACK)                             # carry handle stub
    grip(s, BLACK, h=0.1, w=0.032, d=0.04, deg=18)
    trig(s, 0.035)
    s.zc(-0.06, -0.36, 0.05, 0.011, STEEL, seg=6); s.zc(-0.06, -0.36, 0.0, 0.011, STEEL, seg=6)
    s.box((0, 0.0, -0.365), (0.04, 0.12, 0.014), BLACK, mat='poly')
    s.mag = curved_mag(0.17, DARK, curve=24); s.mag_t = (0, 0.007, 0.12)
    s.empties = {'Muzzle': (0, 0.045, 0.66), 'LeftHandGrip': (0, 0.0, 0.33), 'Sight': (0, 0.105, 0.2), 'Eject': (-0.02, 0.065, 0.12)}
    return s
def famas():
    s = Spec('famas', 'FAMAS', 'rifle', 'CT', 'Rifle')
    s.prof([(-0.32, 0.07), (-0.32, -0.08), (-0.27, -0.09), (-0.1, -0.02), (-0.06, -0.02), (-0.03, 0.0), (0.0, 0.0),
            (0.26, 0.01), (0.3, 0.05), (0.3, 0.07)], 0.05, hexc('#2a2c2f'))
    s.prof([(-0.24, 0.07), (-0.22, 0.14), (0.22, 0.14), (0.26, 0.07), (0.22, 0.07), (0.2, 0.12), (-0.2, 0.12), (-0.2, 0.07)],
           0.016, hexc('#2a2c2f'))                                                    # carry handle
    s.zc(0.3, 0.46, 0.045, 0.009, GUNMETAL); s.zc(0.43, 0.48, 0.045, 0.013, BLACK, seg=8)
    for x in (0.011, -0.011): s.box((x, 0.045, 0.4), (0.004, 0.004, 0.06), STEEL)      # bipod legs folded along the barrel
    grip(s, BLACK, h=0.1, w=0.032, d=0.04)
    trig(s, 0.03)
    s.mag = straight_mag(0.11, 0.06, deg=0); s.mag_t = (0, -0.02, -0.18)
    s.extras['burst'] = 3
    s.empties = {'Muzzle': (0, 0.045, 0.48), 'LeftHandGrip': (0, 0.0, 0.2), 'Sight': (0, 0.16, -0.05), 'Eject': (-0.026, 0.03, -0.12)}
    return s
def aug():
    s = Spec('aug', 'AUG', 'rifle', 'CT', 'Rifle')
    G = hexc('#59613f')
    s.prof([(-0.36, 0.05), (-0.36, -0.07), (-0.3, -0.09), (-0.1, -0.02), (0.0, -0.02), (0.04, -0.06), (0.1, -0.06),
            (0.14, 0.0), (0.18, 0.02), (0.18, 0.06)], 0.052, G)
    s.box((0, -0.035, 0.07), (0.054, 0.025, 0.06), G, mat='poly')                  # trigger guard bridge
    s.box((0, 0.07, -0.08), (0.03, 0.03, 0.3), BLACK)
    scope(s, -0.18, 0.08, 0.1, 0.016, 0.022)
    s.zc(0.18, 0.44, 0.04, 0.01, GUNMETAL); s.zc(0.41, 0.46, 0.04, 0.013, BLACK, seg=8)
    foregrip(s, 0.02, 0.2, col=G)                                                   # foregrip: left hand closes around it
    s.mag = straight_mag(0.13, 0.05, deg=-6, col=hexc('#6c6a5a')); s.mag_t = (0, -0.02, -0.17)
    s.empties = {'Muzzle': (0, 0.04, 0.46), 'LeftHandGrip': (0, -0.04, 0.2), 'Sight': (0, 0.1, -0.25), 'Eject': (-0.026, 0.03, -0.12)}
    s.extras['scope_zoom'] = [1.6]; return s
def sg553():
    s = Spec('sg553', 'SG 553', 'rifle', 'T', 'Rifle')
    s.box((0, 0.045, 0.08), (0.04, 0.07, 0.3), hexc('#2b2d2f'))
    s.box((0, 0.04, 0.32), (0.05, 0.06, 0.18), FDE, mat='poly')
    s.zc(0.41, 0.6, 0.05, 0.01, GUNMETAL); s.zc(0.57, 0.63, 0.05, 0.014, BLACK, seg=8)
    rail(s, -0.03, 0.2, 0.084)
    scope(s, -0.03, 0.2, 0.125, 0.015, 0.02)
    grip(s, FDE, h=0.1, w=0.032, d=0.04)
    trig(s, 0.03)
    s.prof([(-0.06, 0.08), (-0.34, 0.06), (-0.34, -0.06), (-0.3, -0.06), (-0.3, 0.03), (-0.1, 0.05), (-0.06, 0.05)], 0.02, BLACK)
    s.mag = Builder(); s.mag.prism([(-0.035, 0.0), (0.035, 0.0), (0.02, -0.16), (-0.04, -0.15)], -0.014, 0.014, hexc('#8a7a5c'), mat='glass')
    s.mag_t = (0, 0.01, 0.12)
    s.empties = {'Muzzle': (0, 0.05, 0.63), 'LeftHandGrip': (0, 0.01, 0.32), 'Sight': (0, 0.125, -0.08), 'Eject': (-0.022, 0.06, 0.08)}
    s.extras['scope_zoom'] = [1.6]; return s

# ================================================================== snipers
def awp():
    s = Spec('awp', 'AWP', 'sniper', 'both', 'Sniper'); s.action = 'bolt'
    ST = hexc('#4f5a3c')
    s.prof([(-0.45, 0.04), (-0.45, -0.12), (-0.4, -0.125), (-0.2, -0.07), (-0.08, -0.08), (-0.04, -0.03), (0.02, -0.03),
            (0.05, 0.0), (0.42, 0.0), (0.42, 0.04), (0.0, 0.05), (-0.2, 0.06)], 0.044, ST)
    s.box((0, -0.04, -0.452), (0.046, 0.17, 0.014), RUBBER, mat='poly')
    s.box((0, 0.045, -0.3), (0.03, 0.03, 0.12), shade(ST, 0.85), mat='poly')
    s.zc(-0.06, 0.2, 0.055, 0.018, GUNMETAL, seg=10); s.zc(0.2, 0.86, 0.055, 0.011, GUNMETAL, seg=10)
    s.zc(0.82, 0.9, 0.055, 0.016, BLACK, seg=8)
    bolt = Builder()
    bolt.box((-0.015, 0, 0), (0.035, 0.008, 0.008), STEEL, mat='metal'); bolt.sphere((-0.035, 0, 0), 0.009, BLACK, seg=6, rings=4, mat='metal')
    s.parts['Bolt'] = (bolt, (-0.015, 0.06, 0.02))
    scope(s, -0.08, 0.36, 0.115, 0.017, 0.026)
    trig(s, 0.025)
    s.mag = Builder(); s.mag.box((0, -0.03, 0), (0.03, 0.06, 0.075), BLACK, mat='metal'); s.mag_t = (0, -0.02, 0.1)
    s.empties = {'Muzzle': (0, 0.055, 0.9), 'LeftHandGrip': (0, -0.01, 0.3), 'Sight': (0, 0.115, -0.15), 'Eject': (-0.02, 0.07, 0.04)}
    s.extras['scope_zoom'] = [2.5, 6.0]; return s
def ssg08():
    s = Spec('ssg08', 'SSG 08', 'sniper', 'both', 'Sniper'); s.action = 'bolt'
    ST = hexc('#2f3236')
    s.prof([(-0.42, 0.035), (-0.42, -0.1), (-0.37, -0.105), (-0.18, -0.06), (-0.06, -0.07), (-0.03, -0.025), (0.02, -0.025),
            (0.05, 0.0), (0.34, 0.0), (0.34, 0.03), (0.0, 0.04), (-0.2, 0.05)], 0.038, ST)
    s.zc(-0.05, 0.16, 0.05, 0.015, GUNMETAL, seg=10); s.zc(0.16, 0.84, 0.05, 0.008, GUNMETAL, seg=10)
    bolt = Builder(); bolt.box((-0.013, 0, 0), (0.03, 0.007, 0.007), STEEL, mat='metal'); bolt.sphere((-0.03, 0, 0), 0.008, BLACK, seg=6, rings=4, mat='metal')
    s.parts['Bolt'] = (bolt, (-0.014, 0.055, 0.0))
    scope(s, -0.06, 0.26, 0.1, 0.015, 0.021)
    trig(s, 0.025)
    s.mag = Builder(); s.mag.box((0, -0.025, 0), (0.026, 0.05, 0.06), BLACK, mat='metal'); s.mag_t = (0, -0.02, 0.09)
    s.empties = {'Muzzle': (0, 0.05, 0.84), 'LeftHandGrip': (0, -0.01, 0.26), 'Sight': (0, 0.1, -0.12), 'Eject': (-0.02, 0.06, 0.03)}
    s.extras['scope_zoom'] = [2.5, 6.0]; return s
def g3sg1():
    s = Spec('g3sg1', 'G3SG1', 'sniper', 'T', 'Sniper'); s.action = 'semi'
    s.zc(-0.08, 0.3, 0.06, 0.022, hexc('#2c2e30'), seg=10)
    s.box((0, 0.035, 0.1), (0.04, 0.04, 0.3), hexc('#2c2e30'))
    s.box((0, 0.045, 0.4), (0.05, 0.05, 0.2), BLACK, mat='poly')
    s.zc(0.5, 0.82, 0.06, 0.011, GUNMETAL); s.zc(0.78, 0.84, 0.06, 0.015, BLACK, seg=8)
    scope(s, -0.08, 0.26, 0.125, 0.017, 0.025)
    grip(s, BLACK, h=0.1, w=0.032, d=0.04)
    trig(s, 0.03)
    s.prof([(-0.08, 0.085), (-0.42, 0.07), (-0.43, -0.09), (-0.38, -0.1), (-0.14, 0.0), (-0.08, 0.02)], 0.04, BLACK)
    s.box((0, 0.09, -0.28), (0.034, 0.03, 0.14), DARK, mat='poly')
    s.mag = straight_mag(0.1, 0.06, deg=4); s.mag_t = (0, 0.01, 0.1)
    s.empties = {'Muzzle': (0, 0.06, 0.84), 'LeftHandGrip': (0, 0.015, 0.4), 'Sight': (0, 0.125, -0.15), 'Eject': (-0.024, 0.07, 0.1)}
    s.extras['scope_zoom'] = [2.0, 4.5]; return s
def scar20():
    s = Spec('scar20', 'SCAR-20', 'sniper', 'CT', 'Sniper'); s.action = 'semi'
    s.box((0, 0.06, 0.12), (0.044, 0.07, 0.44), FDE)
    s.box((0, 0.02, 0.06), (0.036, 0.05, 0.2), BLACK)
    rail(s, -0.05, 0.34, 0.1)
    s.zc(0.34, 0.8, 0.06, 0.011, GUNMETAL); s.zc(0.76, 0.82, 0.06, 0.015, BLACK, seg=8)
    scope(s, -0.07, 0.24, 0.14, 0.017, 0.025)
    grip(s, BLACK, h=0.1, w=0.032, d=0.04)
    trig(s, 0.03)
    s.prof([(-0.1, 0.09), (-0.4, 0.08), (-0.41, -0.07), (-0.37, -0.075), (-0.16, 0.02), (-0.1, 0.03)], 0.042, FDE)
    s.mag = straight_mag(0.1, 0.06, deg=4); s.mag_t = (0, 0.0, 0.1)
    s.empties = {'Muzzle': (0, 0.06, 0.82), 'LeftHandGrip': (0, 0.02, 0.32), 'Sight': (0, 0.14, -0.14), 'Eject': (-0.024, 0.07, 0.1)}
    s.extras['scope_zoom'] = [2.0, 4.5]; return s

# ================================================================== shotguns
def pump_part(col=BLACK, mat='poly', L=0.16):
    p = Builder(); p.box((0, 0, 0), (0.05, 0.045, L), col, mat=mat)
    for i in range(int(L/0.026)): p.box((0, -0.0225, -L/2 + 0.02 + i*0.026), (0.052, 0.006, 0.008), shade(col, 0.7), mat=mat)
    return p
def nova():
    s = Spec('nova', 'Nova', 'shotgun', 'both', 'Shotgun'); s.action = 'pump'; s.reload = 'shell'
    s.box((0, 0.045, 0.06), (0.042, 0.062, 0.2), BLACK, mat='poly')
    s.zc(0.15, 0.7, 0.062, 0.012, GUNMETAL); s.zc(0.15, 0.62, 0.03, 0.012, BLACK)
    s.box((0, 0.078, 0.69), (0.005, 0.01, 0.006), SILVER)
    s.prof([(-0.04, 0.075), (-0.4, 0.04), (-0.41, -0.1), (-0.36, -0.105), (-0.08, -0.03), (-0.04, 0.0)], 0.04, BLACK)
    s.box((0, -0.03, -0.41), (0.042, 0.14, 0.014), RUBBER, mat='poly')
    trig(s, 0.03)
    s.parts['Pump'] = (pump_part(), (0, 0.03, 0.38))
    s.empties = {'Muzzle': (0, 0.062, 0.7), 'LeftHandGrip': (0, 0.025, 0.38), 'Sight': (0, 0.085, 0.0), 'Eject': (-0.022, 0.05, 0.06),
                 'ShellPort': (0, 0.012, 0.08)}
    return s
def xm1014():
    s = Spec('xm1014', 'XM1014', 'shotgun', 'both', 'Shotgun'); s.action = 'semi'; s.reload = 'shell'
    s.box((0, 0.045, 0.07), (0.042, 0.064, 0.22), GUNMETAL)
    s.zc(0.18, 0.68, 0.062, 0.012, GUNMETAL); s.zc(0.18, 0.6, 0.03, 0.013, BLACK)
    s.box((0, 0.035, 0.36), (0.05, 0.05, 0.18), BLACK, mat='poly')
    s.box((0, 0.092, 0.0), (0.03, 0.03, 0.02), BLACK); s.box((0, 0.083, 0.62), (0.012, 0.02, 0.012), BLACK)
    grip(s, BLACK, h=0.1, w=0.032, d=0.04)
    trig(s, 0.03)
    s.zc(-0.035, -0.24, 0.045, 0.015, BLACK, seg=8)
    s.prof([(-0.17, 0.075), (-0.33, 0.07), (-0.33, -0.06), (-0.31, -0.065), (-0.2, 0.005), (-0.17, 0.02)], 0.044, BLACK)
    s.empties = {'Muzzle': (0, 0.062, 0.68), 'LeftHandGrip': (0, 0.012, 0.36), 'Sight': (0, 0.12, 0.0), 'Eject': (-0.022, 0.05, 0.07),
                 'ShellPort': (0, 0.012, 0.1)}
    return s
def mag7():
    s = Spec('mag7', 'MAG-7', 'shotgun', 'CT', 'Shotgun'); s.action = 'pump'; s.reload = 'mag'
    s.box((0, 0.045, 0.12), (0.05, 0.075, 0.36), hexc('#2f3134'))
    s.zc(0.3, 0.42, 0.06, 0.013, GUNMETAL)
    s.box((0, 0.088, 0.1), (0.02, 0.012, 0.25), BLACK)
    s.box((0, -0.0, -0.012), (0.034, 0.012, 0.05), BLACK, mat='poly')
    trig(s, 0.04)
    s.zc(-0.06, -0.22, 0.04, 0.012, STEEL, seg=6)
    s.box((0, 0.0, -0.225), (0.046, 0.1, 0.014), BLACK, mat='poly')
    s.parts['Pump'] = (pump_part(BLACK, 'poly', 0.12), (0, 0.0, 0.28))
    s.mag = straight_mag(0.11, 0.05, w=0.03, deg=14); s.mag_t = (0, 0.005, -0.0)
    s.empties = {'Muzzle': (0, 0.06, 0.42), 'LeftHandGrip': (0, -0.01, 0.28), 'Sight': (0, 0.105, 0.0), 'Eject': (-0.026, 0.06, 0.1)}
    return s
def sawedoff():
    s = Spec('sawedoff', 'Sawed-Off', 'shotgun', 'T', 'Shotgun'); s.action = 'pump'; s.reload = 'shell'
    s.box((0, 0.045, 0.06), (0.042, 0.062, 0.2), GUNMETAL)
    s.zc(0.15, 0.44, 0.062, 0.014, GUNMETAL); s.zc(0.15, 0.4, 0.028, 0.012, STEEL)
    s.box((0, 0.08, 0.43), (0.005, 0.01, 0.006), SILVER)
    s.prof([(-0.03, 0.07), (-0.12, 0.03), (-0.16, -0.06), (-0.12, -0.09), (-0.06, -0.04), (-0.03, 0.0)], 0.036, WOOD_D, mat='wood')
    trig(s, 0.03)
    s.parts['Pump'] = (pump_part(WOOD, 'wood', 0.14), (0, 0.028, 0.3))
    s.empties = {'Muzzle': (0, 0.062, 0.44), 'LeftHandGrip': (0, 0.022, 0.3), 'Sight': (0, 0.085, 0.0), 'Eject': (-0.022, 0.05, 0.06),
                 'ShellPort': (0, 0.012, 0.08)}
    return s

# ================================================================== machine guns
def m249():
    s = Spec('m249', 'M249', 'mg', 'both', 'MG'); s.reload = 'box'
    s.box((0, 0.05, 0.08), (0.05, 0.085, 0.34), hexc('#2b2d2f'))
    s.box((0, 0.1, 0.05), (0.052, 0.014, 0.25), DARK)                             # feed cover
    s.box((0, 0.03, 0.34), (0.06, 0.06, 0.18), BLACK, mat='poly')
    s.zc(0.25, 0.86, 0.06, 0.012, GUNMETAL); s.zc(0.82, 0.88, 0.06, 0.016, BLACK, seg=8)
    s.prof([(0.2, 0.07), (0.22, 0.115), (0.34, 0.115), (0.36, 0.07)], 0.012, BLACK)  # carry handle (on the barrel)
    for x in (0.008, -0.008): s.box((x, 0.049, 0.62), (0.006, 0.006, 0.26), STEEL)  # bipod folded under the barrel
    grip(s, BLACK, h=0.1, w=0.034, d=0.04)
    trig(s, 0.03)
    s.zc(-0.08, -0.25, 0.05, 0.016, BLACK, seg=8)
    s.prof([(-0.2, 0.08), (-0.4, 0.07), (-0.4, -0.06), (-0.37, -0.065), (-0.25, 0.0), (-0.2, 0.01)], 0.044, BLACK)
    s.mag = Builder(); s.mag.box((0, 0, 0), (0.1, 0.1, 0.12), hexc('#4a4f36'), mat='poly')
    s.mag.box((0.0, 0.055, 0.0), (0.03, 0.01, 0.1), BLACK, mat='poly')
    s.mag_t = (0.05, -0.02, 0.12)
    s.empties = {'Muzzle': (0, 0.06, 0.88), 'LeftHandGrip': (0, 0.0, 0.36), 'Sight': (0, 0.125, 0.0), 'Eject': (-0.027, 0.05, 0.12)}
    s.fp = {'off': (0.01, -0.02, 0.03)}
    s.box((0, -0.004, 0.34), (0.026, 0.01, 0.16), DARK)                           # bottom rail
    foregrip(s, -0.004, 0.37)
    return s
def negev():
    s = Spec('negev', 'Negev', 'mg', 'both', 'MG'); s.reload = 'box'
    s.box((0, 0.05, 0.08), (0.05, 0.08, 0.36), hexc('#2f3133'))
    s.zc(0.26, 0.6, 0.06, 0.024, BLACK, seg=10)                                    # perforated shroud
    for i in range(7): s.zc(0.28 + i*0.045, 0.29 + i*0.045, 0.06, 0.0245, DARK, seg=10)
    s.zc(0.6, 0.88, 0.06, 0.011, GUNMETAL); s.zc(0.84, 0.9, 0.06, 0.015, BLACK, seg=8)
    s.box((0, 0.105, 0.1), (0.02, 0.03, 0.06), BLACK)
    for x in (0.012, -0.012): s.box((x, 0.04, 0.5), (0.006, 0.006, 0.28), STEEL)    # bipod folded under the shroud
    grip(s, BLACK, h=0.1, w=0.034, d=0.04)
    trig(s, 0.03)
    s.prof([(-0.1, 0.085), (-0.42, 0.07), (-0.42, -0.07), (-0.38, -0.075), (-0.18, 0.0), (-0.1, 0.02)], 0.044, BLACK)
    s.mag = Builder(); s.mag.box((0, 0, 0), (0.09, 0.11, 0.14), hexc('#3c3f2c'), mat='poly'); s.mag_t = (0.0, -0.06, 0.14)
    s.empties = {'Muzzle': (0, 0.06, 0.9), 'LeftHandGrip': (0, 0.03, 0.42), 'Sight': (0, 0.13, 0.08), 'Eject': (-0.027, 0.05, 0.12)}
    s.fp = {'off': (0.01, -0.02, 0.03)}
    s.box((0, 0.024, 0.31), (0.04, 0.024, 0.12), BLACK, mat='poly')                # handguard under the shroud
    s.box((0, 0.009, 0.31), (0.024, 0.008, 0.11), DARK)                            # bottom rail
    foregrip(s, 0.006, 0.33)
    return s

# ================================================================== knife / grenades / bomb
def knife():
    s = Spec('dao', 'Dao', 'knife', 'both', 'Knife')
    b = s.body
    b.box((0, 0, -0.04), (0.024, 0.03, 0.11), RUBBER, mat='poly')
    for i in range(5): b.box((0, 0, -0.085 + i*0.022), (0.026, 0.032, 0.006), DARK, mat='poly')
    b.box((0, 0, 0.018), (0.03, 0.05, 0.008), STEEL, mat='metal')
    b.box((0, 0, -0.1), (0.026, 0.034, 0.012), STEEL, mat='metal')
    b.prism([(0.022, 0.016), (0.16, 0.016), (0.2, 0.0), (0.17, -0.012), (0.022, -0.016)], -0.0025, 0.0025, SILVER, mat='metal')
    b.box((0, 0.012, 0.09), (0.0055, 0.006, 0.12), STEEL, mat='metal')
    s.empties = {'Tip': (0, 0, 0.2), 'LeftHandGrip': (0, 0, -0.04)}
    return s

def grenade(wid, label, body_fn, band_col):
    s = Spec(wid, label, 'grenade', 'both', 'Grenade')
    b = s.body; body_fn(b)
    b.box((0, 0.065, 0.0), (0.02, 0.016, 0.02), STEEL, mat='metal')
    b.box((0, 0.045, 0.022), (0.016, 0.06, 0.004), STEEL, M=tilt(-4), mat='metal')
    pin = Builder()
    pin.cyl((0, 0, 0.042), (0, 0, 0.012), 0.0025, SILVER, seg=5, mat='metal')
    for k in range(8):
        a0 = 2*math.pi*k/8; a1 = 2*math.pi*(k+1)/8
        pin.cyl((0, 0.012*math.sin(a0), 0.012*math.cos(a0)), (0, 0.012*math.sin(a1), 0.012*math.cos(a1)), 0.0018, SILVER, seg=4, mat='metal', caps=False)
    if band_col is not None: b.cyl((0, 0.0, 0), (0, 0.012, 0), 0.0315, band_col, seg=12, mat='poly')
    s.parts['PinRing'] = (pin, (0.014, 0.068, -0.052))
    s.empties = {'Pin': (0.014, 0.068, -0.052)}
    return s
def he_body(b):
    b.sphere((0, 0.01, 0), 0.034, OLIVE, seg=10, rings=6, mat='metal', sy=1.25)
    b.cyl((0, 0.045, 0), (0, 0.06, 0), 0.013, OLIVE, seg=8, mat='metal')
def can_body(col):
    def f(b):
        b.cyl((0, -0.055, 0), (0, 0.055, 0), 0.03, col, seg=12, mat='metal')
        b.cyl((0, 0.055, 0), (0, 0.06, 0), 0.02, col, seg=10, mat='metal')
    return f

def bomb():
    s = Spec('bom', 'Bom', 'bomb', 'T', 'Grenade')
    b = s.body
    for x in (-0.075, -0.025, 0.025, 0.075): b.cyl((x, 0.028, -0.11), (x, 0.028, 0.11), 0.026, hexc('#b9a27a'), seg=10, mat='poly')
    for z in (-0.07, 0.07): b.box((0, 0.028, z), (0.21, 0.06, 0.025), hexc('#3b3b3b'), mat='poly')
    b.box((0, 0.07, 0.0), (0.12, 0.03, 0.1), hexc('#30343a'), mat='poly')
    b.box((0, 0.0857, -0.025), (0.08, 0.002, 0.03), hexc('#163b22'), mat='screen')
    for r in range(3):
        for c in range(3): b.box((-0.025 + c*0.025, 0.088, 0.012 + r*0.016), (0.016, 0.006, 0.011), hexc('#d9d9d9'), mat='poly')
    b.sphere((0.05, 0.09, -0.035), 0.007, hexc('#ff3b2f'), seg=6, rings=4, mat='led')
    for col, x in ((RED, -0.04), (hexc('#2a6fdb'), 0.0), (YELLOW, 0.04)):
        b.cyl((x, 0.06, 0.05), (x + 0.01, 0.05, 0.09), 0.003, col, seg=5, mat='poly')
    s.empties = {'LED': (0.05, 0.09, -0.035), 'DefusePoint': (0, 0.09, 0.0)}
    s.extras.update({'plant_time': 3.0, 'fuse_time': 40.0, 'defuse_time': 10.0, 'defuse_time_kit': 5.0})
    return s

GUNS = [glock18, usp_s, p2000, p250, dual_berettas, tec9, five_seven, cz75, deagle, r8,
        mac10, mp9, mp7, mp5sd, ump45, p90, bizon,
        ak47, m4a4, m4a1s, galil, famas, aug, sg553,
        ssg08, awp, g3sg1, scar20,
        nova, xm1014, mag7, sawedoff,
        m249, negev]
OTHERS = [knife, lambda: grenade('luu_no', 'Lựu nổ', he_body, None),
          lambda: grenade('luu_khoi', 'Lựu khói', can_body(hexc('#7d8288')), hexc('#3fa34d')),
          lambda: grenade('luu_chop', 'Lựu chớp', can_body(hexc('#c9ccd1')), hexc('#2a6fdb')),
          lambda: grenade('luu_chay', 'Lựu cháy', can_body(hexc('#8a2a1c')), hexc('#f08a24')), bomb]

def materials(g):
    g.define_material('metal', rough=0.42, metal=0.65); g.define_material('poly', rough=0.68)
    g.define_material('wood', rough=0.72); g.define_material('glass', rough=0.08, metal=0.3)
    g.define_material('led', rough=0.4, emissive=(1.0, 0.15, 0.1)); g.define_material('screen', rough=0.3, emissive=(0.25, 0.9, 0.35))

def add_weapon_nodes(g, s, prefix=''):
    """add the weapon's nodes to an existing GLB, returns list of node indices (children of the weapon root)"""
    kids = [g.node('Body', mesh=g.mesh_from_builder(f'{prefix}{s.id}_body', s.body))]
    mag = None
    if s.mag is not None:
        mag = g.node('Magazine', mesh=g.mesh_from_builder(f'{prefix}{s.id}_mag', s.mag), t=s.mag_t); kids.append(mag)
        kids.append(g.node('MagWell', t=s.mag_t))
    parts = {}
    for pname, (pb, pt) in s.parts.items():
        parts[pname] = g.node(pname, mesh=g.mesh_from_builder(f'{prefix}{s.id}_{pname.lower()}', pb), t=pt); kids.append(parts[pname])
    for en, p in s.empties.items(): kids.append(g.node(en, t=p))
    return kids, mag, parts

def spec_extras(s):
    ex = {'id': s.id, 'name': s.label, 'class': s.cls, 'team': s.team, 'tp_hold': s.tp, 'action': s.action, 'reload': s.reload}
    ex.update(s.extras); return ex

def save_world(s):
    os.makedirs(OUT, exist_ok=True)
    g = GLB(); materials(g)
    kids, _, _ = add_weapon_nodes(g, s)
    if s.left is not None:
        kids.append(g.node('LeftGun', mesh=g.mesh_from_builder(f'{s.id}_left', s.left), t=(0.12, 0, 0)))
    root = g.node(f'Weapon_{s.id}', children=kids, extras=spec_extras(s))
    path = f'{OUT}/{s.id}.glb'; g.save(path, [root]); return path

ALL = GUNS + OTHERS

if __name__ == '__main__':
    import shutil
    if os.path.isdir(OUT): shutil.rmtree(OUT)
    for f in ALL:
        s = f(); p = save_world(s); print(f'{s.id:14s} {s.cls:8s} {os.path.getsize(p):7d}')

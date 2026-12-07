"""Third person: 10 characters (5 police, 5 thieves) sharing one skeleton, plus one animation library
(tp_animations.glb) whose clips bind by bone name to any of the characters.
Facing +Z, Y up, meters. Weapon -> bone 'WeaponSocket'; second pistol (dual) -> 'WeaponSocket_L'."""
import os, io, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from glb import *
from rig import Rig, two_bone, bake

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + ''
FPS = 30
ID = np.array([0, 0, 0, 1.0])
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

BONES = [
    ('Root', None, (0, 0, 0)), ('Hips', 'Root', (0, 0.98, 0)), ('Spine', 'Hips', (0, 0.1, 0)),
    ('Chest', 'Spine', (0, 0.2, 0)), ('Neck', 'Chest', (0, 0.24, 0)), ('Head', 'Neck', (0, 0.08, 0)),
    ('UpperArm_L', 'Chest', (0.19, 0.2, 0)), ('LowerArm_L', 'UpperArm_L', (0, -0.3, 0)), ('Hand_L', 'LowerArm_L', (0, -0.27, 0)),
    ('UpperArm_R', 'Chest', (-0.19, 0.2, 0)), ('LowerArm_R', 'UpperArm_R', (0, -0.3, 0)), ('Hand_R', 'LowerArm_R', (0, -0.27, 0)),
    ('UpperLeg_L', 'Hips', (0.1, -0.04, 0)), ('LowerLeg_L', 'UpperLeg_L', (0, -0.44, 0)), ('Foot_L', 'LowerLeg_L', (0, -0.43, 0)),
    ('UpperLeg_R', 'Hips', (-0.1, -0.04, 0)), ('LowerLeg_R', 'UpperLeg_R', (0, -0.44, 0)), ('Foot_R', 'LowerLeg_R', (0, -0.43, 0)),
    ('WeaponSocket', 'Chest', (-0.06, 0.12, 0.26)), ('WeaponSocket_L', 'Chest', (0.1, 0.12, 0.26)),
]
RIG = Rig(BONES)

# ================================================================== texture atlas for characters
def char_atlas():
    S = 512
    im = Image.new('RGBA', (S, S), (255, 255, 255, 255)); d = ImageDraw.Draw(im)
    rects = {}
    def tile(name, x, y, w, h):
        rects[name] = (x/S, y/S, (x + w)/S, (y + h)/S)
    # 0: CANH SAT white on navy (256x64)
    d.rectangle([0, 0, 255, 63], fill=(28, 36, 58, 255))
    f = ImageFont.truetype(FONT, 38); tw = d.textlength('CẢNH SÁT', font=f)
    d.text(((256 - tw)/2, 6), 'CẢNH SÁT', font=f, fill=(245, 245, 240, 255)); tile('police_navy', 0, 0, 256, 64)
    # 1: CANH SAT black on reflective yellow
    d.rectangle([256, 0, 511, 63], fill=(201, 214, 66, 255))
    d.text((256 + (256 - tw)/2, 6), 'CẢNH SÁT', font=f, fill=(25, 25, 25, 255)); tile('police_hiviz', 256, 0, 256, 64)
    # 2: floral (128x128 at 0,64)
    rng = np.random.RandomState(3)
    d.rectangle([0, 64, 127, 191], fill=(38, 96, 104, 255))
    for _ in range(26):
        x, y = rng.randint(0, 128), rng.randint(64, 192); r = rng.randint(6, 12)
        c = [(230, 120, 60), (240, 210, 90), (220, 220, 210), (200, 80, 110)][rng.randint(4)]
        for a in range(5):
            ang = a*2*math.pi/5; d.ellipse([x + r*0.7*math.cos(ang) - r*0.5, y + r*0.7*math.sin(ang) - r*0.5,
                                            x + r*0.7*math.cos(ang) + r*0.5, y + r*0.7*math.sin(ang) + r*0.5], fill=c + (255,))
        d.ellipse([x - 3, y - 3, x + 3, y + 3], fill=(250, 230, 120, 255))
        d.polygon([(x + 10, y + 4), (x + 22, y + 10), (x + 12, y + 14)], fill=(40, 120, 60, 255))
    tile('floral', 0, 64, 128, 128)
    # 3: tattoo on skin
    d.rectangle([128, 64, 255, 191], fill=(181, 135, 99, 255))
    for k in range(7):
        y = 70 + k*17
        d.arc([132, y, 250, y + 30], 200, 340, fill=(40, 52, 70, 255), width=4)
        d.line([(140 + k*12, 64), (130 + k*14, 191)], fill=(40, 52, 70, 255), width=2)
    d.ellipse([170, 110, 210, 150], outline=(40, 52, 70, 255), width=4)
    tile('tattoo', 128, 64, 128, 128)
    # 4: khan ran (checkered black / cream)
    for i in range(8):
        for j in range(8):
            c = (25, 25, 25, 255) if (i + j) % 2 == 0 else (232, 228, 214, 255)
            d.rectangle([256 + i*16, 64 + j*16, 256 + i*16 + 15, 64 + j*16 + 15], fill=c)
    tile('khanran', 256, 64, 128, 128)
    # 5: camo (green police tactical)
    d.rectangle([384, 64, 511, 191], fill=(58, 70, 50, 255))
    for _ in range(40):
        x, y = rng.randint(384, 512), rng.randint(64, 192); w, h = rng.randint(8, 26), rng.randint(5, 14)
        c = [(40, 50, 36), (84, 92, 64), (30, 34, 28)][rng.randint(3)]
        d.ellipse([x - w/2, y - h/2, x + w/2, y + h/2], fill=c + (255,))
    tile('camo', 384, 64, 128, 128)
    # 6: reflective stripe
    d.rectangle([0, 192, 127, 223], fill=(210, 215, 215, 255))
    d.rectangle([0, 200, 127, 215], fill=(240, 244, 244, 255)); tile('reflect', 0, 192, 128, 32)
    # 7: jeans
    d.rectangle([128, 192, 255, 319], fill=(58, 74, 102, 255))
    for k in range(0, 128, 3): d.line([(128 + k, 192), (128 + k - 20, 319)], fill=(66, 84, 114, 255), width=1)
    tile('jeans', 128, 192, 128, 128)
    bio = io.BytesIO(); im.save(bio, 'PNG')
    return bio.getvalue(), rects, im

# ================================================================== character styles
P_OLIVE = hexc('#8a8c55'); P_OLIVE_D = hexc('#3b4330'); NAVY = hexc('#1f2738'); SKIN = hexc('#c29470'); SKIN2 = hexc('#b07f5c')
STYLES = {
 # ----- police (phong thu)
 'canh_sat_khu_vuc': dict(team='police', label='Cảnh sát khu vực', skin=SKIN, shirt=P_OLIVE, sleeve=P_OLIVE, forearm=None,
     pants=P_OLIVE_D, boots=hexc('#141414'), gloves=None, vest=None, chest_patch='police_navy', head='kepi', face=None,
     collar_tabs=True, hatc=P_OLIVE_D),
 'co_dong': dict(team='police', label='Cảnh sát cơ động', skin=SKIN2, shirt='camo', sleeve='camo', forearm='camo',
     pants='camo', boots=hexc('#111111'), gloves=hexc('#1a1a1a'), vest=hexc('#24291f'), vest_text='police_navy',
     head='riot', face=None, kneepad=True, hatc=hexc('#3a4430')),
 'dac_nhiem': dict(team='police', label='Đặc nhiệm', skin=SKIN, shirt=hexc('#1c1d20'), sleeve=hexc('#1c1d20'), forearm=hexc('#1c1d20'),
     pants=hexc('#1a1b1e'), boots=hexc('#0d0d0d'), gloves=hexc('#121212'), vest=hexc('#2a2c30'), vest_text='police_navy',
     head='tactical', face='balaclava', kneepad=True, hatc=hexc('#1f2023')),
 'hinh_su': dict(team='police', label='Cảnh sát hình sự', skin=SKIN2, shirt=hexc('#9ea3a8'), sleeve=hexc('#9ea3a8'), forearm=None,
     pants='jeans', boots=hexc('#3a2a1e'), gloves=None, vest=NAVY, vest_text='police_navy', head='cap', face='glasses', hatc=NAVY),
 'tuan_tra': dict(team='police', label='Cảnh sát tuần tra', skin=SKIN, shirt=P_OLIVE, sleeve=P_OLIVE, forearm=P_OLIVE,
     pants=P_OLIVE_D, boots=hexc('#141414'), gloves=hexc('#262626'), vest=hexc('#c9d642'), vest_text='police_hiviz',
     reflect=True, head='moto', face=None, collar_tabs=True, hatc=hexc('#6f7350')),
 # ----- thieves (tan cong)
 'khan_ran': dict(team='thief', label='Trộm khăn rằn', skin=SKIN2, shirt=hexc('#a8633a'), sleeve=hexc('#a8633a'), forearm=None,
     pants=hexc('#35332d'), boots=hexc('#2a2118'), gloves=None, vest=None, head='half_helmet', face='khanran', hatc=hexc('#d8d6cc')),
 'ao_chong_nang': dict(team='thief', label='Trộm áo chống nắng', skin=SKIN, shirt=hexc('#b79aa0'), sleeve=hexc('#b79aa0'),
     forearm=hexc('#b79aa0'), pants=hexc('#25262a'), boots=hexc('#3c3c3c'), gloves=hexc('#b79aa0'), vest=None, head='hood_sun',
     face='mask_glasses', hatc=hexc('#b79aa0')),
 'xam_tro': dict(team='thief', label='Trộm xăm trổ', skin=SKIN2, shirt=hexc('#d9d6cf'), sleeve='tattoo', forearm='tattoo',
     pants='jeans', boots=hexc('#2b2b2b'), gloves=None, vest=None, head='cap_back', face=None, tank=True, chain=True, hatc=hexc('#2c2c2c')),
 'so_mi_hoa': dict(team='thief', label='Trộm sơ mi hoa', skin=SKIN, shirt='floral', sleeve='floral', forearm=None,
     pants=hexc('#8b7d63'), boots=hexc('#3b2a1c'), gloves=None, vest=None, head='slick', face='glasses', chain=True, hatc=hexc('#1a1714')),
 'hoodie': dict(team='thief', label='Trộm áo hoodie', skin=SKIN2, shirt=hexc('#34363a'), sleeve=hexc('#34363a'), forearm=hexc('#34363a'),
     pants=hexc('#3e3f36'), boots=hexc('#1c1c1c'), gloves=hexc('#1c1c1c'), vest=None, head='beanie', face='mask_black',
     hatc=hexc('#1e1f22')),
}

def build_mesh(st, R):
    b = Builder(); J = RIG.index
    def part(bone, c, s, col, mat='cloth', M=None):
        o = RIG.rest_world(bone)
        if isinstance(col, str):
            MM = mat4(o) if M is None else mat4(o) @ M
            b.tbox(c, s, R[col], 'pattern', M=MM, joint=J[bone])
        elif M is None: b.box(tuple(np.add(c, o)), s, col, mat=mat, joint=J[bone])
        else: b.box(c, s, col, M=mat4(o) @ M, mat=mat, joint=J[bone])
    def plane(bone, c, w, h, rect, z, back=False):
        o = RIG.rest_world(bone)
        M = mat4(np.add(o, (0, 0, 0))) @ (mat4((0, 0, 0), quat_axis([0, 1, 0], 180)) if back else np.eye(4))
        b.tplane((c[0], c[1]), w, h, R[rect], 'pattern', M=M, joint=J[bone], z=z)
    skin = st['skin']; dark = hexc('#1a1a1a')
    # legs / hips
    part('Hips', (0, -0.03, 0), (0.32, 0.17, 0.2), st['pants'])
    part('Hips', (0, 0.05, 0), (0.33, 0.045, 0.21), dark, mat='gear')
    part('Hips', (0, 0.05, 0.106), (0.05, 0.035, 0.008), hexc('#9c8a4a'), mat='metal')
    for side, sx in (('L', 1), ('R', -1)):
        part(f'UpperLeg_{side}', (0, -0.21, 0), (0.155, 0.44, 0.165), st['pants'])
        part(f'UpperLeg_{side}', (0, 0.0, 0), (0.12, 0.1, 0.15), st['pants'])              # top of thigh tucked into the hips
        part(f'LowerLeg_{side}', (0, -0.18, 0), (0.125, 0.38, 0.135), st['pants'])
        # knee: octagonal block on the joint so a bent knee has no wedge gap
        # (sized to stay inside the shin when the leg is straight)
        for deg, a in ((0, 0.13), (45, 0.095)):
            part(f'LowerLeg_{side}', (0, 0, 0), (0.13, a, a), st['pants'], M=mat4((0, 0, 0), quat_axis([1, 0, 0], deg)))
        part(f'LowerLeg_{side}', (0, -0.36, 0), (0.135, 0.13, 0.15), st['boots'], mat='gear')
        if st.get('kneepad'): part(f'LowerLeg_{side}', (0, -0.04, 0.07), (0.11, 0.1, 0.035), hexc('#1d2026'), mat='gear')
        part(f'Foot_{side}', (0, -0.035, 0.045), (0.125, 0.07, 0.26), st['boots'], mat='gear')
        part(f'Foot_{side}', (0, -0.066, 0.045), (0.128, 0.012, 0.265), hexc('#0e0e0e'), mat='gear')
    if st['team'] == 'police':
        part('Hips', (-0.17, -0.06, 0.02), (0.05, 0.13, 0.08), dark, mat='gear')            # holster
        part('Hips', (0.16, 0.0, 0.05), (0.04, 0.08, 0.04), dark, mat='gear')               # radio pouch
    # torso
    # waist: belly reaches down onto the belt and up into the chest; a filler on the hips (hidden when standing)
    # closes the gap when the torso leans forward / twists while running or crouching
    part('Spine', (0, 0.0925, 0), (0.3, 0.255, 0.19), st['shirt'])
    part('Hips', (0, 0.1, 0), (0.29, 0.13, 0.18), st['shirt'])
    part('Chest', (0, 0.1, 0), (0.37, 0.26, 0.21), st['shirt'])
    if st.get('tank'):
        for sx in (1, -1): part('Chest', (sx*0.17, 0.18, 0), (0.1, 0.1, 0.16), skin, mat='skin')
    else:
        for sx in (1, -1): part('Chest', (sx*0.19, 0.18, 0), (0.12, 0.1, 0.14), st['sleeve'])
    part('Chest', (0, 0.235, 0.0), (0.16, 0.03, 0.15), st['shirt'] if not st.get('tank') else skin)
    if st.get('collar_tabs'):
        for sx in (1, -1): part('Chest', (sx*0.05, 0.225, 0.075), (0.04, 0.025, 0.012), hexc('#a8231c'))
        for sx in (1, -1): part('Chest', (sx*0.18, 0.235, 0.0), (0.06, 0.012, 0.1), P_OLIVE_D)   # epaulettes
        for i in range(4): part('Chest', (0.0, 0.18 - i*0.06, 0.106), (0.012, 0.012, 0.004), hexc('#c9b46a'), mat='metal')  # buttons
        part('Chest', (0.09, 0.15, 0.106), (0.07, 0.06, 0.004), shade(P_OLIVE, 0.9))            # pocket
    if st.get('chest_patch'):
        plane('Chest', (-0.08, 0.16), 0.12, 0.03, st['chest_patch'], 0.1065)
    if st.get('vest') is not None:
        part('Chest', (0, 0.06, 0), (0.355, 0.3, 0.25), st['vest'], mat='gear')
        for sx in (1, -1): part('Chest', (sx*0.13, 0.215, 0), (0.08, 0.03, 0.24), st['vest'], mat='gear')
        if st['team'] == 'police' and not st.get('reflect'):
            for x in (-0.09, 0.0, 0.09):
                part('Chest', (x, -0.01, 0.14), (0.075, 0.09, 0.04), shade(st['vest'], 1.25), mat='gear')
        if st.get('reflect'):
            for y in (-0.02, 0.1):
                part('Chest', (0, y, 0.126), (0.356, 0.03, 0.004), hexc('#e8ecec'))
                part('Chest', (0, y, -0.126), (0.356, 0.03, 0.004), hexc('#e8ecec'))
        if st.get('vest_text'):
            plane('Chest', (0, 0.14), 0.3, 0.075, st['vest_text'], 0.1265 if not st.get('reflect') else 0.129)
            plane('Chest', (0, 0.07), 0.32, 0.08, st['vest_text'], 0.127, back=True)
    if st.get('chain'):
        for i in range(7):
            a = math.pi*(0.15 + 0.7*i/6)
            part('Chest', (0.07*math.cos(a), 0.2 - 0.07*math.sin(a), 0.108), (0.016, 0.012, 0.006), hexc('#d4af37'), mat='metal')
    # arms
    for side, sx in (('L', 1), ('R', -1)):
        if st.get('tank'): part(f'UpperArm_{side}', (0, -0.15, 0), (0.1, 0.3, 0.1), st['sleeve'])
        else: part(f'UpperArm_{side}', (0, -0.15, 0), (0.105, 0.3, 0.105), st['sleeve'])
        if st['team'] == 'police' and st['sleeve'] != 'camo' and st['shirt'] != hexc('#9ea3a8'):
            part(f'UpperArm_{side}', (sx*0.054, -0.07, 0), (0.008, 0.06, 0.05), hexc('#a8231c'))      # arm badge
        fa = st['forearm'] if st['forearm'] is not None else skin
        part(f'LowerArm_{side}', (0, -0.14, 0), (0.088, 0.27, 0.088), fa, mat='skin' if st['forearm'] is None else 'cloth')
        if st['forearm'] is None and not st.get('tank'):
            part(f'LowerArm_{side}', (0, -0.02, 0), (0.1, 0.05, 0.1), st['sleeve'])
        hc = st['gloves'] if st['gloves'] is not None else skin
        part(f'Hand_{side}', (0, -0.05, 0), (0.085, 0.1, 0.045), hc, mat='gear' if st['gloves'] is not None else 'skin')
        part(f'Hand_{side}', (0, -0.03, 0.035), (0.028, 0.055, 0.028), hc, mat='gear' if st['gloves'] is not None else 'skin')
    # head
    b.cyl(np.add(RIG.rest_world('Neck'), (0, -0.01, 0)), np.add(RIG.rest_world('Neck'), (0, 0.1, 0)), 0.05, skin, seg=8, mat='skin', joint=J['Neck'])
    part('Head', (0, 0.11, 0.0), (0.19, 0.22, 0.21), skin, mat='skin')
    part('Head', (0, 0.1, 0.112), (0.035, 0.05, 0.03), shade(skin, 0.92), mat='skin')
    for sx in (1, -1):
        part('Head', (sx*0.098, 0.11, -0.005), (0.02, 0.05, 0.035), shade(skin, 0.9), mat='skin')
        part('Head', (sx*0.045, 0.16, 0.103), (0.05, 0.014, 0.01), hexc('#2a2420'), mat='skin')
        part('Head', (sx*0.045, 0.135, 0.106), (0.03, 0.016, 0.006), hexc('#1d1a18'), mat='skin')       # eyes
    part('Head', (0, 0.04, 0.108), (0.06, 0.012, 0.01), shade(skin, 0.7), mat='skin')
    part('Head', (0, 0.205, -0.01), (0.195, 0.04, 0.215), hexc('#1d1a18'), mat='skin')                 # hair
    hd, hc = st['head'], st['hatc']
    if hd == 'kepi':
        part('Head', (0, 0.25, -0.0), (0.23, 0.07, 0.24), hc)
        part('Head', (0, 0.225, 0.0), (0.205, 0.035, 0.215), hexc('#a8231c'))           # red band
        part('Head', (0, 0.212, 0.13), (0.18, 0.012, 0.08), hexc('#121212'), mat='plastic')
        part('Head', (0, 0.235, 0.112), (0.035, 0.035, 0.008), hexc('#c9b46a'), mat='metal')   # badge (plain)
    elif hd == 'riot':
        # riot helmet: snug shell above the brow, ear/neck cover at the back, clear visor flipped up on the forehead
        part('Head', (0, 0.255, -0.005), (0.235, 0.085, 0.25), hc, mat='plastic')
        part('Head', (0, 0.305, -0.01), (0.19, 0.03, 0.2), shade(hc, 1.12), mat='plastic')
        part('Head', (0, 0.15, -0.045), (0.24, 0.16, 0.17), hc, mat='plastic')                 # sides + ears
        part('Head', (0, 0.1, -0.125), (0.22, 0.06, 0.03), shade(hc, 0.8), mat='plastic')     # neck guard
        part('Head', (0, 0.255, 0.132), (0.22, 0.075, 0.012), hexc('#6f8a99'), mat='glass')               # visor (raised)
        for sx in (1, -1):
            part('Head', (sx*0.12, 0.215, 0.07), (0.012, 0.04, 0.04), hexc('#1d1d1d'), mat='plastic')   # visor pivots
        part('Head', (0, 0.212, 0.125), (0.2, 0.012, 0.012), hexc('#a8231c'))                       # red band
    elif hd == 'tactical':
        b.sphere(np.add(RIG.rest_world('Head'), (0, 0.19, -0.005)), 0.13, hc, seg=10, rings=5, mat='plastic', joint=J['Head'], sy=0.78)
        part('Head', (0, 0.15, 0.11), (0.17, 0.045, 0.03), hexc('#2b3a40'), mat='glass')       # goggles
        for sx in (1, -1): part('Head', (sx*0.11, 0.18, 0.0), (0.02, 0.05, 0.08), hexc('#2a2a2a'), mat='gear')
    elif hd == 'cap':
        part('Head', (0, 0.235, -0.005), (0.205, 0.06, 0.225), hc)
        part('Head', (0, 0.212, 0.14), (0.19, 0.014, 0.09), shade(hc, 0.85))
    elif hd == 'cap_back':
        part('Head', (0, 0.235, -0.005), (0.205, 0.06, 0.225), hc)
        part('Head', (0, 0.212, -0.15), (0.19, 0.014, 0.09), shade(hc, 0.85))
    elif hd == 'moto':
        # patrol half-helmet: shell sits on top of the head above the brow, short peak, chin straps
        part('Head', (0, 0.25, -0.005), (0.225, 0.08, 0.24), hc, mat='plastic')
        part('Head', (0, 0.295, -0.01), (0.18, 0.025, 0.19), shade(hc, 1.1), mat='plastic')
        part('Head', (0, 0.2, -0.02), (0.23, 0.04, 0.21), shade(hc, 0.85), mat='plastic')      # rim (above the brows)
        part('Head', (0, 0.194, 0.135), (0.19, 0.012, 0.055), hexc('#1f1f1f'), mat='plastic')  # peak
        part('Head', (0, 0.31, -0.01), (0.04, 0.012, 0.17), hexc('#e6e6e0'), mat='plastic')    # top stripe
        part('Head', (0, 0.25, 0.117), (0.03, 0.03, 0.01), hexc('#c9b46a'), mat='metal')       # badge
        for sx in (1, -1):
            part('Head', (sx*0.1, 0.12, 0.02), (0.008, 0.13, 0.014), hexc('#1a1a1a'), mat='gear')   # chin strap
    elif hd == 'half_helmet':
        b.sphere(np.add(RIG.rest_world('Head'), (0, 0.19, -0.005)), 0.128, hc, seg=10, rings=5, mat='plastic', joint=J['Head'], sy=0.72)
        part('Head', (0, 0.175, -0.005), (0.255, 0.03, 0.27), hexc('#7a5434'), mat='plastic')
        part('Head', (0, 0.17, 0.14), (0.2, 0.012, 0.06), hexc('#1f1f1f'), mat='plastic')
    elif hd == 'hood_sun':
        part('Head', (0, 0.13, -0.02), (0.23, 0.29, 0.24), hc)
        part('Head', (0, 0.25, 0.1), (0.23, 0.02, 0.09), shade(hc, 0.9))                       # visor brim
    elif hd == 'beanie':
        part('Head', (0, 0.225, -0.005), (0.205, 0.08, 0.225), hc)
        part('Head', (0, 0.19, -0.005), (0.21, 0.025, 0.23), shade(hc, 1.3))
        part('Head', (0, 0.11, -0.02), (0.22, 0.22, 0.2), hc)                                    # hood behind
    elif hd == 'slick':
        part('Head', (0, 0.225, -0.01), (0.2, 0.04, 0.22), hexc('#141210'), mat='plastic')
    fc = st.get('face')
    if fc == 'balaclava':
        part('Head', (0, 0.07, 0.0), (0.198, 0.13, 0.218), hexc('#151516'))
        part('Head', (0, 0.2, -0.005), (0.2, 0.06, 0.22), hexc('#151516'))
    elif fc == 'khanran':
        part('Head', (0, 0.05, 0.005), (0.2, 0.1, 0.215), 'khanran')
    elif fc == 'mask_glasses':
        part('Head', (0, 0.06, 0.01), (0.198, 0.1, 0.205), hexc('#d9d0cc'))
        part('Head', (0, 0.135, 0.11), (0.16, 0.035, 0.02), hexc('#111214'), mat='glass')
    elif fc == 'mask_black':
        part('Head', (0, 0.06, 0.01), (0.198, 0.1, 0.205), hexc('#121212'))
    elif fc == 'glasses':
        part('Head', (0, 0.135, 0.11), (0.15, 0.035, 0.02), hexc('#111214'), mat='glass')
    return b

# ================================================================== animation library
def lerp(a, b, t): return np.asarray(a, float) + (np.asarray(b, float) - np.asarray(a, float))*t
def ease(t): t = min(max(t, 0), 1); return t*t*(3 - 2*t)
def track(keys, t):
    if t <= keys[0][0]: return np.asarray(keys[0][1], float)
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1: return lerp(v0, v1, ease((t - t0)/(t1 - t0)))
    return np.asarray(keys[-1][1], float)

RGRIP = np.array([0, -0.035, -0.006]); RFING = (0.55, -0.6, 0.45); LFING = (-0.5, 0.75, 0.35)
CLS = {
    'Pistol':  dict(off=(-0.025, 0.45, 0.43), yaw=-10, mode='grip', lgrip=(0.016, -0.055, -0.004), lfing=(-0.85, -0.05, 0.4), mag=(0, -0.1, -0.01)),
    'Dual':    dict(off=(-0.14, 0.44, 0.40), offL=(0.14, 0.44, 0.40), yaw=0, mode='dual'),
    'SMG':     dict(off=(-0.06, 0.42, 0.30), yaw=-20, mode='grip', lgrip=(0, 0.0, 0.2), lfing=LFING, mag=(0, -0.07, 0.0)),
    'Rifle':   dict(off=(-0.06, 0.42, 0.26), yaw=-24, mode='grip', lgrip=(0, 0.02, 0.33), lfing=LFING, mag=(0, -0.06, 0.1)),
    'Sniper':  dict(off=(-0.06, 0.42, 0.24), yaw=-24, mode='grip', lgrip=(0, -0.01, 0.3), lfing=LFING, mag=(0, -0.05, 0.1)),
    'Shotgun': dict(off=(-0.06, 0.41, 0.22), yaw=-24, mode='grip', lgrip=(0, 0.025, 0.38), lfing=LFING, mag=(0, 0.0, 0.1)),
    'MG':      dict(off=(-0.09, 0.33, 0.18), yaw=-18, mode='grip', lgrip=(0, 0.0, 0.36), lfing=LFING, mag=(0.05, -0.03, 0.12)),
    'Knife':   dict(off=(-0.15, 0.3, 0.3), yaw=-12, mode='free', wrot=(-25, 0, 0)),
    'Grenade': dict(off=(-0.15, 0.44, 0.2), yaw=-6, mode='free', wrot=(0, 0, 0)),
}

def hand_rot(wq, fing, fwd=(0, 0.3, 1)):
    f = quat_rot(wq, np.asarray(fing, float)/np.linalg.norm(fing))
    Y = -f; Zh = quat_rot(wq, np.asarray(fwd, float))
    X = np.cross(Y, Zh); X /= np.linalg.norm(X); Z = np.cross(X, Y)
    return quat_from_basis(X, Y, Z), f

def held_hand(cls, wq):
    """right-hand orientation + grip point offset for knife / grenade"""
    if cls == 'Knife': return hand_rot(wq, (0.55, -0.8, 0.0), (0, 0.2, 1)), np.array([0, 0, -0.045])
    return hand_rot(wq, (0.85, -0.35, 0.4), (0, 1, 0.2)), np.array([-0.045, -0.005, 0.0])

def make_pose(cls, hips_t, hips_r, spine_r, chest_r, head_r, feet, frots, wdt=(0, 0, 0), wdr=ID, wdtL=(0, 0, 0), wdrL=ID,
              left=None, right=None, weapon_local=None, knee_pole=(0, 0, 1), arms_fk=None):
    C = CLS[cls]
    pose = {'Hips': {'t': np.asarray(hips_t, float), 'r': hips_r}, 'Spine': {'r': spine_r}, 'Chest': {'r': chest_r},
            'Neck': {'r': head_r[0]}, 'Head': {'r': head_r[1]}, 'WeaponSocket_L': {'t': RIG.offset['WeaponSocket_L'], 'r': ID}}
    cache = {}
    hp, hq = RIG.world(pose, 'Hips', cache)
    for side in ('L', 'R'):
        tgt = feet[side]
        two_bone(RIG, pose, f'UpperLeg_{side}', f'LowerLeg_{side}', f'Foot_{side}', tgt,
                 np.asarray(tgt) + np.array([0, 0.5, 0]) + np.asarray(knee_pole), end_rot=frots[side], cache=cache)
    cp, cq = RIG.world(pose, 'Chest', cache)
    base = np.array([0, hp[1], hp[2]])
    if weapon_local is not None:
        pose['WeaponSocket'] = {'t': np.asarray(weapon_local[0], float), 'r': weapon_local[1]}
    else:
        wr = quat_mul(np.asarray(wdr, float), quat_euler(*C.get('wrot', (0, 0, 0))))
        pose['WeaponSocket'] = {'t': quat_rot(quat_inv(cq), base + np.asarray(C['off']) + np.asarray(wdt) - cp), 'r': quat_mul(quat_inv(cq), wr)}
    if C['mode'] == 'dual':
        pose['WeaponSocket_L'] = {'t': quat_rot(quat_inv(cq), base + np.asarray(C['offL']) + np.asarray(wdtL) - cp),
                                  'r': quat_mul(quat_inv(cq), np.asarray(wdrL, float))}
    for k in ('WeaponSocket', 'WeaponSocket_L'): cache.pop(k, None)
    if arms_fk is not None:
        for k, q in arms_fk.items(): pose[k] = {'r': q}
        return pose
    wp, wq = RIG.world(pose, 'WeaponSocket', cache)
    # right hand
    if C['mode'] in ('grip', 'dual'):
        rq, rf = hand_rot(wq, RFING); rw = wp + quat_rot(wq, RGRIP) - rf*0.05
    else:
        (rq, rf), gp = held_hand(cls, wq); rw = wp + quat_rot(wq, gp) - rf*0.045
    if right is not None: rw, rq = right
    two_bone(RIG, pose, 'UpperArm_R', 'LowerArm_R', 'Hand_R', rw, cp + quat_rot(cq, np.array([-0.6, -0.6, -0.2])), end_rot=rq, cache=cache)
    # left hand
    if C['mode'] == 'grip':
        lq, lf = hand_rot(wq, C['lfing']); lw = wp + quat_rot(wq, C['lgrip']) - lf*0.05
    elif C['mode'] == 'dual':
        lp, lqq = RIG.world(pose, 'WeaponSocket_L', cache)
        mirror = (-RFING[0], RFING[1], RFING[2])
        lq, lf = hand_rot(lqq, mirror); lw = lp + quat_rot(lqq, RGRIP) - lf*0.05
    else:
        lw = cp + quat_rot(cq, np.array([0.12, 0.02, 0.3])); lq, _ = hand_rot(cq, (0.2, 0.3, 1.0), (0, 1, 0))
    if left is not None: lw, lq = left
    two_bone(RIG, pose, 'UpperArm_L', 'LowerArm_L', 'Hand_L', lw, cp + quat_rot(cq, np.array([0.7, -0.7, 0.0])), end_rot=lq, cache=cache)
    return pose

def stance(cls, crouch=False):
    yaw = CLS[cls]['yaw']
    sp = quat_euler(y=yaw*0.5, x=12 if crouch else 3); ch = quat_euler(y=yaw*0.5, x=6 if crouch else 0)
    head = (quat_euler(y=-yaw*0.5, x=-8 if crouch else -2), quat_euler(y=-yaw*0.5, x=-10 if crouch else 0))
    return sp, ch, head

def feet_stand(cls, crouch=False):
    if crouch: return {'L': np.array([0.12, 0.07, 0.16]), 'R': np.array([-0.12, 0.07, -0.14])}
    zf = 0.08 if CLS[cls]['yaw'] < -15 else 0.03
    return {'L': np.array([0.115, 0.07, zf]), 'R': np.array([-0.115, 0.07, -0.06])}
def frot_stand(cls): return {'L': quat_euler(y=-6), 'R': quat_euler(y=6 + CLS[cls]['yaw']*0.3)}

def a_loco(cls, period, stride, lift, hips_y, bob, lean=0.0, crouch=False, still=False):
    frames = []; n = int(round(period*FPS))
    sp, ch, head = stance(cls, crouch); sp = quat_mul(quat_euler(x=lean), sp)
    fs = feet_stand(cls, crouch); yaw = CLS[cls]['yaw']
    for i in range(n + 1):
        u = i/n; feet, frots = {}, {}
        for side, ph, sx in (('L', 0.0, 1), ('R', 0.5, -1)):
            v = (u + ph) % 1.0; base_z = fs[side][2]
            if still: z, y, pitch = base_z, 0.0, 0.0
            elif v < 0.5: z = stride*(1 - 4*v) + base_z*0.4; y = 0.0; pitch = 0.0
            else:
                w = (v - 0.5)*2; z = -stride + 2*stride*(0.5 - 0.5*math.cos(math.pi*w)) + base_z*0.4
                y = lift*math.sin(math.pi*w); pitch = -18*math.sin(math.pi*w)
            feet[side] = np.array([sx*0.115, 0.07 + y, z])
            frots[side] = quat_euler(y=-sx*6 + (yaw*0.3 if side == 'R' else 0), x=pitch)
        hy = hips_y + (bob*math.sin(2*math.pi*u) if still else bob*math.sin(4*math.pi*u)**2 - bob*0.5)
        roll = 0 if still else 3*math.sin(2*math.pi*u)
        breathe = 1.2*math.sin(2*math.pi*u) if still else 0
        wb = np.array([0, (0.006*math.sin(4*math.pi*u) if not still else 0.004*math.sin(2*math.pi*u)), 0])
        ws = quat_euler(y=(1.5*math.sin(2*math.pi*u) if not still else 0), x=-breathe*0.5)
        frames.append(make_pose(cls, (0, hy, -0.08 if crouch else 0), quat_euler(z=roll, y=(0 if still else 4*math.sin(2*math.pi*u))),
                                sp, quat_mul(ch, quat_euler(x=breathe)), head, feet, frots, wdt=wb, wdr=ws, wdtL=wb, wdrL=ws))
    return frames

def static_pose(cls, t, wdt=(0, 0, 0), wdr=ID, wdtL=(0, 0, 0), wdrL=ID, chest_extra=ID, **kw):
    sp, ch, head = stance(cls)
    return make_pose(cls, (0, 0.97, 0), ID, sp, quat_mul(ch, chest_extra), head, feet_stand(cls), frot_stand(cls),
                     wdt=wdt, wdr=wdr, wdtL=wdtL, wdrL=wdrL, **kw)

def a_fire(cls, left=False):
    n = int(0.3*FPS); frames = []
    kick, rise = {'Pistol': (0.03, 10), 'Dual': (0.03, 10), 'SMG': (0.025, 4), 'Rifle': (0.04, 6), 'Sniper': (0.06, 9),
                  'Shotgun': (0.07, 12), 'MG': (0.03, 4)}[cls]
    for i in range(n + 1):
        t = i/FPS; k = t/0.035 if t < 0.035 else math.exp(-(t - 0.035)/0.07)
        d = dict(wdt=(0, 0.01*k, -kick*k), wdr=quat_euler(x=-rise*k))
        if cls == 'Dual' and left: d = dict(wdtL=(0, 0.01*k, -kick*k), wdrL=quat_euler(x=-rise*k))
        frames.append(static_pose(cls, t, chest_extra=quat_euler(x=-2.5*k), **d))
    return frames

def a_reload(cls):
    C = CLS[cls]
    dur = {'Pistol': 1.6, 'Dual': 2.2, 'SMG': 1.9, 'Rifle': 2.1, 'Sniper': 2.6, 'Shotgun': 0.55, 'MG': 3.2}[cls]
    n = int(dur*FPS); frames = []; s = dur/2.1
    for i in range(n + 1):
        t = i/FPS
        if cls == 'Shotgun':      # one shell: hand to belt then to the loading port
            p0 = static_pose(cls, t, wdr=quat_euler(z=-15)); wp, wq = RIG.world(p0, 'WeaponSocket', {})
            lq0, lf = hand_rot(wq, C['lfing']); grip = wp + quat_rot(wq, C['lgrip']) - lf*0.05
            port = wp + quat_rot(wq, np.array([0.02, -0.05, 0.1])); belt = np.array([0.17, 1.1, 0.12])
            lw = track([(0, grip), (0.18, belt), (0.38, port), (0.55, grip)], t)
            frames.append(static_pose(cls, t, wdr=quat_euler(z=-15), left=(lw, lq0))); continue
        if cls == 'Dual':
            k = float(track([(0, [0]), (0.3, [1]), (1.9, [1]), (2.2, [0])], t)[0])
            frames.append(static_pose(cls, t, wdt=(0.05*k, -0.12*k, -0.15*k), wdr=quat_euler(x=40*k, z=-30*k),
                                      wdtL=(-0.05*k, -0.12*k, -0.15*k), wdrL=quat_euler(x=40*k, z=30*k))); continue
        cant = float(track([(0, [0]), (0.25*s, [1]), (1.75*s, [1]), (2.0*s, [0])], t)[0])
        wdr = quat_euler(z=-22*cant, x=8*cant); wdt = np.array([0.03, -0.06, -0.05])*cant
        p0 = static_pose(cls, t, wdt=wdt, wdr=wdr); wp, wq = RIG.world(p0, 'WeaponSocket', {})
        if C['mode'] == 'grip':
            lq0, lf = hand_rot(wq, C['lfing']); grip = wp + quat_rot(wq, C['lgrip']) - lf*0.05
        else:
            grip = RIG.world(p0, 'Hand_L', {})[0]; lq0 = ID
        magp = wp + quat_rot(wq, C['mag']) + np.array([0.02, -0.04, 0])
        pouch = np.array([0.16, 1.09, 0.12]); below = magp + np.array([0.05, -0.18, 0.0])
        lw = track([(0, grip), (0.3*s, magp), (0.55*s, below), (0.85*s, pouch), (1.15*s, below), (1.35*s, magp),
                    (1.5*s, magp + np.array([0, 0.03, 0])), (1.8*s, grip), (2.1*s, grip)], t)
        frames.append(static_pose(cls, t, wdt=wdt, wdr=wdr, left=(lw, quat_mul(quat_euler(x=-30*cant), lq0))))
    return frames

def a_jump(cls):
    n = int(0.5*FPS); frames = []; sp, ch, head = stance(cls)
    for i in range(n + 1):
        k = ease(min(1, i/n*1.6))
        feet = {'L': np.array([0.12, 0.07 + 0.3*k, 0.06 + 0.12*k]), 'R': np.array([-0.12, 0.07 + 0.22*k, -0.04 + 0.06*k])}
        fr = {'L': quat_euler(x=-15*k, y=-6), 'R': quat_euler(x=10*k, y=6)}
        frames.append(make_pose(cls, (0, 0.98, 0), ID, quat_mul(quat_euler(x=6*k), sp), ch, head, feet, fr, wdt=(0, 0.02*k, 0), wdtL=(0, 0.02*k, 0)))
    return frames

def a_knife(kind):
    n = int((0.5 if kind == 'Slash' else 0.9)*FPS); frames = []
    if kind == 'Slash':
        tk = [(0, [0, 0, 0]), (0.1, [0.12, 0.12, -0.05]), (0.22, [0.32, -0.05, 0.12]), (0.5, [0, 0, 0])]
        rk = [(0, [0, 0, 0]), (0.1, [-30, -40, 60]), (0.22, [10, 50, -40]), (0.5, [0, 0, 0])]
    else:
        tk = [(0, [0, 0, 0]), (0.3, [0.02, 0.1, -0.15]), (0.42, [0.06, 0.05, 0.28]), (0.6, [0.06, 0.05, 0.28]), (0.9, [0, 0, 0])]
        rk = [(0, [0, 0, 0]), (0.3, [-10, 0, 0]), (0.42, [15, 0, 0]), (0.6, [15, 0, 0]), (0.9, [0, 0, 0])]
    for i in range(n + 1):
        t = i/FPS; e = track(rk, t)
        frames.append(static_pose('Knife', t, wdt=track(tk, t), wdr=quat_euler(*e), chest_extra=quat_euler(y=-12*math.sin(math.pi*min(1, t/0.4)))))
    return frames

def a_throw(kind):
    n = int(1.0*FPS); frames = []
    if kind == 'Throw':
        tk = [(0, [0, 0, 0]), (0.3, [-0.05, 0.22, -0.4]), (0.42, [0.05, 0.15, 0.25]), (0.6, [0.1, -0.2, 0.2]), (1.0, [0.05, -0.25, 0.05])]
        rk = [(0, [0, 0, 0]), (0.3, [-60, 0, 0]), (0.42, [20, 0, 0]), (1.0, [30, 0, 0])]
    else:
        tk = [(0, [0, 0, 0]), (0.28, [0.0, -0.35, -0.25]), (0.45, [0.02, -0.05, 0.25]), (1.0, [0.05, -0.25, 0.05])]
        rk = [(0, [0, 0, 0]), (0.28, [40, 0, 0]), (0.45, [-30, 0, 0]), (1.0, [30, 0, 0])]
    for i in range(n + 1):
        t = i/FPS
        lw = None
        frames.append(static_pose('Grenade', t, wdt=track(tk, t), wdr=quat_euler(*track(rk, t)),
                                  chest_extra=quat_euler(y=float(track([(0, [0]), (0.3, [-25]), (0.45, [20]), (1.0, [0])], t)[0]))))
    return frames

def a_death():
    n = int(1.4*FPS); frames = []
    for i in range(n + 1):
        t = i/FPS; k = ease(min(1, t/0.85)); k2 = min(1, t/0.85)**2
        frames.append({'Hips': {'t': np.array([0, 0.98 - 0.8*k2, -0.5*k]), 'r': quat_euler(x=-86*k2, z=8*k)},
            'Spine': {'r': quat_euler(x=-8*k)}, 'Chest': {'r': quat_euler(x=-6*k, y=10*k)},
            'Neck': {'r': quat_euler(x=-20*k)}, 'Head': {'r': quat_euler(x=-15*k, y=25*k)},
            'UpperLeg_L': {'r': quat_euler(x=-25*k, z=8*k)}, 'LowerLeg_L': {'r': quat_euler(x=35*k)},
            'UpperLeg_R': {'r': quat_euler(x=-10*k, z=-12*k)}, 'LowerLeg_R': {'r': quat_euler(x=15*k)},
            'Foot_L': {'r': quat_euler(x=30*k)}, 'Foot_R': {'r': quat_euler(x=40*k)},
            'UpperArm_L': {'r': quat_euler(z=75*k, x=-20*k)}, 'LowerArm_L': {'r': quat_euler(x=-25*k)},
            'UpperArm_R': {'r': quat_euler(z=-80*k, x=-10*k)}, 'LowerArm_R': {'r': quat_euler(x=-35*k)},
            'WeaponSocket': {'t': lerp(RIG.offset['WeaponSocket'], (-0.45, -0.05, 0.25), k), 'r': quat_euler(z=-70*k, y=30*k)},
            'WeaponSocket_L': {'t': lerp(RIG.offset['WeaponSocket_L'], (0.45, -0.05, 0.25), k), 'r': quat_euler(z=70*k)}})
    return frames

def a_plant():
    n = int(1.5*FPS); frames = []
    back = ((0.0, 0.1, -0.17), quat_euler(x=-70, z=35))
    for i in range(n + 1):
        u = i/n
        feet = {'L': np.array([0.13, 0.07, 0.28]), 'R': np.array([-0.13, 0.05, -0.38])}
        fr = {'L': quat_euler(y=-8), 'R': quat_euler(x=55)}
        pose = make_pose('Rifle', np.array([0, 0.56, -0.05]), ID, quat_euler(x=22), quat_euler(x=18),
                         (quat_euler(x=10), quat_euler(x=14)), feet, fr, weapon_local=back, arms_fk={})
        cache = {}; cp, cq = RIG.world(pose, 'Chest', cache)
        Y = np.array([0, 0.3, -1]); Y /= np.linalg.norm(Y); down = quat_from_basis(np.array([1, 0, 0]), Y, np.cross([1, 0, 0], Y))
        tap = 0.025*max(0, math.sin(2*math.pi*u*3)); tapR = 0.025*max(0, math.sin(2*math.pi*u*3 + math.pi))
        two_bone(RIG, pose, 'UpperArm_L', 'LowerArm_L', 'Hand_L', np.array([0.08, 0.22 + tap, 0.5]), cp + np.array([0.6, -0.2, -0.3]), end_rot=down, cache=cache)
        two_bone(RIG, pose, 'UpperArm_R', 'LowerArm_R', 'Hand_R', np.array([-0.08, 0.22 + tapR, 0.5]), cp + np.array([-0.6, -0.2, -0.3]), end_rot=down, cache=cache)
        frames.append(pose)
    return frames

def skeleton_nodes(g):
    node_of = {}
    for name, par, off in BONES: node_of[name] = g.node(name, t=off)
    for name, par, off in BONES:
        if par is not None: g.add_children(node_of[par], [node_of[name]])
    eye = g.node('Eye', t=(0, 0.13, 0.1)); g.add_children(node_of['Head'], [eye])
    return node_of

TB = ('Hips', 'WeaponSocket', 'WeaponSocket_L')
def build_library():
    g = GLB(); node_of = skeleton_nodes(g)
    names = []
    def add(nm, fr): bake(g, RIG, node_of, nm, fr, FPS, TB); names.append(nm)
    for cls in CLS:
        add(f'Idle_{cls}', a_loco(cls, 2.0, 0, 0, 0.97, 0.006, still=True))
        add(f'Walk_{cls}', a_loco(cls, 1.0, 0.24, 0.1, 0.955, 0.02))
        add(f'Run_{cls}', a_loco(cls, 0.68, 0.42, 0.2, 0.91, 0.035, lean=9))
        add(f'CrouchIdle_{cls}', a_loco(cls, 2.0, 0, 0, 0.64, 0.005, crouch=True, still=True))
        add(f'CrouchWalk_{cls}', a_loco(cls, 1.2, 0.2, 0.08, 0.64, 0.015, crouch=True))
        add(f'Jump_{cls}', a_jump(cls))
        if cls == 'Knife':
            add('Slash_Knife', a_knife('Slash')); add('Stab_Knife', a_knife('Stab'))
        elif cls == 'Grenade':
            add('Throw_Grenade', a_throw('Throw')); add('Lob_Grenade', a_throw('Lob'))
        else:
            add(f'Fire_{cls}', a_fire(cls))
            if cls == 'Dual': add('FireL_Dual', a_fire(cls, left=True))
            add(f'Reload_{cls}', a_reload(cls))
    add('Death', a_death()); add('Plant', a_plant())
    root = g.node('TP_Animations', children=[node_of['Root']], extras={'note': 'clips bind by bone name to every character_*.glb'})
    path = f'{OUT}/characters/tp_animations.glb'; g.save(path, [root])
    return path, names

def build_character(key, png, R):
    st = STYLES[key]
    g = GLB()
    tex = g.image('char_atlas', png)
    g.define_material('cloth', rough=0.92); g.define_material('gear', rough=0.75); g.define_material('skin', rough=0.6)
    g.define_material('metal', rough=0.4, metal=0.7); g.define_material('glass', rough=0.08, metal=0.4)
    g.define_material('plastic', rough=0.35); g.define_material('pattern', rough=0.9, tex=tex)
    node_of = skeleton_nodes(g)
    ibms = [np.linalg.inv(mat4(RIG.rest_world(n))) for n in RIG.names]
    skin = g.skin([node_of[n] for n in RIG.names], ibms, skeleton=node_of['Root'])
    body = g.node('Body', mesh=g.mesh_from_builder(f'character_{key}', build_mesh(st, R), skinned=True), skin=skin)
    root = g.node(f'Character_{key}', children=[node_of['Root'], body],
                  extras={'id': key, 'team': st['team'], 'label': st['label'], 'side': 'defender' if st['team'] == 'police' else 'attacker',
                          'weapon_socket': 'WeaponSocket', 'weapon_socket_left': 'WeaponSocket_L', 'animations': 'tp_animations.glb'})
    path = f'{OUT}/characters/{st["team"]}_{key}.glb'; g.save(path, [root]); return path

if __name__ == '__main__':
    import shutil, glob
    os.makedirs(f'{OUT}/characters', exist_ok=True)
    for f in glob.glob(f'{OUT}/characters/*.glb'): os.remove(f)
    png, R, im = char_atlas(); im.save('/tmp/char_atlas.png')
    for k in STYLES: p = build_character(k, png, R); print(p, os.path.getsize(p))
    p, names = build_library(); print(p, os.path.getsize(p), len(names))

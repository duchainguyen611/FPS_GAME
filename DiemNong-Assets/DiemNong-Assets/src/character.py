"""Third-person characters (2 teams), skinned + baked animations.
Facing +Z, Y up, meters. Weapon attaches to bone 'WeaponSocket' (child of Chest)."""
import os, math
import numpy as np
from glb import *
from rig import Rig, two_bone, bake

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/characters'
os.makedirs(OUT, exist_ok=True)

BONES = [
    ('Root', None, (0, 0, 0)),
    ('Hips', 'Root', (0, 0.98, 0)),
    ('Spine', 'Hips', (0, 0.1, 0)),
    ('Chest', 'Spine', (0, 0.2, 0)),
    ('Neck', 'Chest', (0, 0.24, 0)),
    ('Head', 'Neck', (0, 0.08, 0)),
    ('UpperArm_L', 'Chest', (0.19, 0.2, 0)),
    ('LowerArm_L', 'UpperArm_L', (0, -0.3, 0)),
    ('Hand_L', 'LowerArm_L', (0, -0.27, 0)),
    ('UpperArm_R', 'Chest', (-0.19, 0.2, 0)),
    ('LowerArm_R', 'UpperArm_R', (0, -0.3, 0)),
    ('Hand_R', 'LowerArm_R', (0, -0.27, 0)),
    ('UpperLeg_L', 'Hips', (0.1, -0.04, 0)),
    ('LowerLeg_L', 'UpperLeg_L', (0, -0.44, 0)),
    ('Foot_L', 'LowerLeg_L', (0, -0.43, 0)),
    ('UpperLeg_R', 'Hips', (-0.1, -0.04, 0)),
    ('LowerLeg_R', 'UpperLeg_R', (0, -0.44, 0)),
    ('Foot_R', 'LowerLeg_R', (0, -0.43, 0)),
    ('WeaponSocket', 'Chest', (-0.06, 0.12, 0.26)),
]
RIG = Rig(BONES)
FPS = 30

TEAMS = {
    'blue': dict(label='Đội Xanh (Phòng thủ)', shirt=hexc('#2a6fdb'), sleeve=hexc('#2a6fdb'), forearm=hexc('#1f4f9e'),
                 vest=hexc('#2b333d'), pouch=hexc('#3a4552'), pants=hexc('#26304a'), boots=hexc('#16181c'),
                 gloves=hexc('#1c1d20'), skin=hexc('#c99a74'), hat='cap', hatc=hexc('#1e57b8'), kneepad=True),
    'orange': dict(label='Đội Cam (Tấn công)', shirt=hexc('#e2701f'), sleeve=hexc('#e2701f'), forearm=None,
                   vest=hexc('#5b4a2e'), pouch=hexc('#6e5a37'), pants=hexc('#3d3a2f'), boots=hexc('#2a2118'),
                   gloves=hexc('#2a2620'), skin=hexc('#b98763'), hat='helmet', hatc=hexc('#f0f0ea'), kneepad=False),
}

# ------------------------------------------------------------------ mesh
def build_mesh(t):
    b = Builder(); J = RIG.index
    def part(bone, c, s, col, mat='cloth', M=None):
        o = RIG.rest_world(bone)
        if M is None: b.box(tuple(np.add(c, o)), s, col, mat=mat, joint=J[bone])
        else: b.box(c, s, col, M=mat4(o) @ M, mat=mat, joint=J[bone])
    def pcyl(bone, p0, p1, r, col, mat='cloth', seg=8, r1=None):
        o = RIG.rest_world(bone)
        b.cyl(np.add(p0, o), np.add(p1, o), r, col, r1=r1, seg=seg, mat=mat, joint=J[bone])
    # hips / legs
    part('Hips', (0, -0.03, 0), (0.32, 0.17, 0.2), t['pants'])
    part('Hips', (0, 0.05, 0), (0.33, 0.045, 0.21), hexc('#1a1a1a'), mat='gear')               # belt
    part('Hips', (0, 0.05, 0.106), (0.05, 0.035, 0.008), hexc('#9c8a4a'), mat='metal')         # buckle
    part('Hips', (-0.15, -0.08, 0.04), (0.06, 0.12, 0.09), t['pouch'], mat='gear')              # side pouch
    for side, sx in (('L', 1), ('R', -1)):
        part(f'UpperLeg_{side}', (0, -0.21, 0), (0.155, 0.44, 0.165), t['pants'])
        part(f'UpperLeg_{side}', (sx*0.082, -0.24, 0.0), (0.02, 0.12, 0.1), shade(t['pants'], 0.8))   # cargo pocket
        part(f'LowerLeg_{side}', (0, -0.18, 0), (0.125, 0.38, 0.135), t['pants'])
        part(f'LowerLeg_{side}', (0, -0.36, 0), (0.135, 0.13, 0.15), t['boots'], mat='gear')
        if t['kneepad']:
            part(f'LowerLeg_{side}', (0, -0.04, 0.07), (0.11, 0.1, 0.035), hexc('#1d2026'), mat='gear')
        part(f'Foot_{side}', (0, -0.035, 0.045), (0.125, 0.07, 0.26), t['boots'], mat='gear')
        part(f'Foot_{side}', (0, -0.066, 0.045), (0.128, 0.012, 0.265), hexc('#0e0e0e'), mat='gear')  # sole
    # torso
    part('Spine', (0, 0.1, 0), (0.3, 0.2, 0.19), t['shirt'])
    part('Chest', (0, 0.1, 0), (0.37, 0.26, 0.21), t['shirt'])
    part('Chest', (0, 0.06, 0), (0.355, 0.3, 0.25), t['vest'], mat='gear')                    # plate carrier
    for i, x in enumerate((-0.09, 0.0, 0.09)):                                                 # mag pouches
        part('Chest', (x, 0.0, 0.14), (0.075, 0.1, 0.04), t['pouch'], mat='gear')
        part('Chest', (x, 0.055, 0.142), (0.077, 0.02, 0.042), shade(t['pouch'], 0.8), mat='gear')
    part('Chest', (0.11, 0.17, 0.13), (0.03, 0.06, 0.02), hexc('#1a1a1a'), mat='gear')         # radio
    part('Chest', (0.0, 0.06, -0.14), (0.26, 0.22, 0.04), shade(t['vest'], 0.9), mat='gear')   # back panel
    for sx in (1, -1):
        part('Chest', (sx*0.13, 0.215, 0), (0.08, 0.03, 0.24), t['vest'], mat='gear')          # shoulder straps
        part('Chest', (sx*0.19, 0.18, 0), (0.12, 0.1, 0.14), t['sleeve'])                       # deltoid
    part('Chest', (0, 0.235, 0.0), (0.16, 0.03, 0.15), t['shirt'])                             # collar
    # team patch on both shoulders
    for side, sx in (('L', 1), ('R', -1)):
        part(f'UpperArm_{side}', (sx*0.054, -0.08, 0), (0.008, 0.06, 0.06), t['hatc'], mat='cloth')
        part(f'UpperArm_{side}', (0, -0.15, 0), (0.105, 0.3, 0.105), t['sleeve'])
        fa = t['forearm'] if t['forearm'] is not None else t['skin']
        part(f'LowerArm_{side}', (0, -0.14, 0), (0.088, 0.27, 0.088), fa, mat='skin' if t['forearm'] is None else 'cloth')
        if t['forearm'] is None:
            part(f'LowerArm_{side}', (0, -0.02, 0), (0.1, 0.05, 0.1), t['sleeve'])              # rolled sleeve
        part(f'LowerArm_{side}', (0, -0.245, 0), (0.095, 0.05, 0.095), t['gloves'], mat='gear')
        part(f'Hand_{side}', (0, -0.05, 0), (0.085, 0.1, 0.045), t['gloves'], mat='gear')
        part(f'Hand_{side}', (sx*0.0, -0.03, 0.035), (0.028, 0.055, 0.028), t['gloves'], mat='gear')   # thumb
    # neck / head
    pcyl('Neck', (0, -0.01, 0), (0, 0.1, 0), 0.05, t['skin'], mat='skin')
    part('Head', (0, 0.11, 0.0), (0.19, 0.22, 0.21), t['skin'], mat='skin')
    part('Head', (0, 0.1, 0.112), (0.035, 0.05, 0.03), shade(t['skin'], 0.92), mat='skin')      # nose
    for sx in (1, -1):
        part('Head', (sx*0.098, 0.11, -0.005), (0.02, 0.05, 0.035), shade(t['skin'], 0.9), mat='skin')  # ears
        part('Head', (sx*0.045, 0.16, 0.103), (0.05, 0.014, 0.01), hexc('#2a2420'), mat='skin')        # brows
    part('Head', (0, 0.135, 0.11), (0.15, 0.035, 0.02), hexc('#111214'), mat='glass')           # sunglasses
    part('Head', (0, 0.04, 0.108), (0.06, 0.012, 0.01), shade(t['skin'], 0.7), mat='skin')       # mouth
    if t['hat'] == 'cap':
        part('Head', (0, 0.235, -0.005), (0.205, 0.06, 0.225), t['hatc'])
        part('Head', (0, 0.212, 0.14), (0.19, 0.014, 0.09), shade(t['hatc'], 0.85))
        part('Head', (0, 0.268, -0.005), (0.04, 0.012, 0.04), shade(t['hatc'], 0.8))
        part('Head', (0.1, 0.1, 0.0), (0.03, 0.06, 0.05), hexc('#1a1a1a'), mat='gear')         # headset
        part('Head', (0.11, 0.06, 0.05), (0.01, 0.01, 0.08), hexc('#1a1a1a'), mat='gear')
        part('Head', (0, 0.01, 0.0), (0.2, 0.06, 0.2), hexc('#202a3a'))                         # neck gaiter
    else:
        # Vietnamese-style half helmet (mu bao hiem) + checkered scarf (khan ran)
        b.sphere(np.add(RIG.rest_world('Head'), (0, 0.19, -0.005)), 0.128, t['hatc'], seg=10, rings=5,
                 mat='plastic', joint=J['Head'], sy=0.72)
        part('Head', (0, 0.175, -0.005), (0.255, 0.035, 0.27), hexc('#e2701f'), mat='plastic')  # rim stripe
        part('Head', (0, 0.17, 0.14), (0.2, 0.012, 0.06), hexc('#1f1f1f'), mat='plastic')       # short visor
        for sx in (1, -1):
            part('Head', (sx*0.1, 0.06, 0.0), (0.008, 0.14, 0.015), hexc('#1a1a1a'), mat='gear') # strap
        for r in range(3):
            for c in range(5):
                col = hexc('#1b1b1b') if (r + c) % 2 == 0 else hexc('#e8e4d8')
                part('Head', (-0.08 + c*0.04, 0.0 + r*0.03, 0.105), (0.04, 0.03, 0.015), col)     # scarf front
        part('Head', (0, 0.03, -0.01), (0.2, 0.09, 0.2), hexc('#2b2b2b'))
    return b

# ------------------------------------------------------------------ poses
def lerp(a, b, t): return np.asarray(a, float) + (np.asarray(b, float) - np.asarray(a, float))*t
def ease(t): t = min(max(t, 0), 1); return t*t*(3 - 2*t)

def track(keys, t):
    """keys: [(time, value)] -> piecewise eased interpolation"""
    if t <= keys[0][0]: return np.asarray(keys[0][1], float)
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1: return lerp(v0, v1, ease((t - t0)/(t1 - t0)))
    return np.asarray(keys[-1][1], float)

HOLDS = {
    # weapon grip offset from hips (body frame), torso blade yaw, right/left grip pts (weapon-local), finger dirs
    'Rifle': dict(off=np.array([-0.06, 0.42, 0.26]), yaw=-24, rgrip=(0, -0.035, -0.006), lgrip=(0, 0.02, 0.33),
                  rfing=(0.55, -0.6, 0.45), lfing=(-0.5, 0.75, 0.35), mag=(0, -0.06, 0.1)),
    'Pistol': dict(off=np.array([-0.025, 0.45, 0.43]), yaw=-10, rgrip=(0, -0.035, -0.006), lgrip=(0.016, -0.055, -0.004),
                   rfing=(0.55, -0.6, 0.45), lfing=(-0.85, -0.05, 0.4), mag=(0, -0.1, -0.01)),
}

def hand_rot(wq, fing, fwd=(0, 0.3, 1)):
    f = quat_rot(wq, np.asarray(fing, float)/np.linalg.norm(fing))
    Y = -f; Zh = quat_rot(wq, np.asarray(fwd, float))
    X = np.cross(Y, Zh); X /= np.linalg.norm(X); Z = np.cross(X, Y)
    return quat_from_basis(X, Y, Z), f

def make_pose(hips_t, hips_r, spine_r, chest_r, head_r, feet, foot_rots, hold, weapon_delta_t=(0, 0, 0),
              weapon_delta_r=(0, 0, 0, 1), left_override=None, right_override=None, weapon_local=None,
              arms_fk=None, knee_pole=(0, 0, 1)):
    pose = {'Hips': {'t': np.asarray(hips_t, float), 'r': hips_r}, 'Spine': {'r': spine_r}, 'Chest': {'r': chest_r}}
    # neck/head counter-rotate so the head looks forward
    pose['Neck'] = {'r': head_r[0]}; pose['Head'] = {'r': head_r[1]}
    cache = {}
    hp, hq = RIG.world(pose, 'Hips', cache)
    # legs
    for side in ('L', 'R'):
        tgt = feet[side]
        pole = np.asarray(tgt) + np.array([0, 0.5, 0]) + np.asarray(knee_pole)*1.0
        two_bone(RIG, pose, f'UpperLeg_{side}', f'LowerLeg_{side}', f'Foot_{side}', tgt, pole,
                 end_rot=foot_rots[side], cache=cache)
    cp, cq = RIG.world(pose, 'Chest', cache)
    if weapon_local is not None:
        pose['WeaponSocket'] = {'t': np.asarray(weapon_local[0], float), 'r': weapon_local[1]}
    else:
        H = HOLDS[hold]
        wpos = np.array([0, hp[1], hp[2]]) + H['off'] + np.asarray(weapon_delta_t)
        wq = np.asarray(weapon_delta_r, float)
        pose['WeaponSocket'] = {'t': quat_rot(quat_inv(cq), wpos - cp), 'r': quat_mul(quat_inv(cq), wq)}
    cache.pop('WeaponSocket', None)
    wp, wq = RIG.world(pose, 'WeaponSocket', cache)
    if arms_fk is not None:
        for k, q in arms_fk.items(): pose[k] = {'r': q}
        return pose
    H = HOLDS[hold]
    # right hand on grip
    rq, rf = hand_rot(wq, H['rfing'])
    rg = wp + quat_rot(wq, H['rgrip'])
    rwrist = rg - rf*0.05 if right_override is None else right_override[0]
    if right_override is not None: rq = right_override[1]
    pole_r = cp + quat_rot(cq, np.array([-0.6, -0.6, -0.2]))
    two_bone(RIG, pose, 'UpperArm_R', 'LowerArm_R', 'Hand_R', rwrist, pole_r, end_rot=rq, cache=cache)
    lq, lf = hand_rot(wq, H['lfing'])
    lg = wp + quat_rot(wq, H['lgrip'])
    lwrist = lg - lf*0.05
    if left_override is not None: lwrist, lq = left_override
    pole_l = cp + quat_rot(cq, np.array([0.7, -0.7, 0.0]))
    two_bone(RIG, pose, 'UpperArm_L', 'LowerArm_L', 'Hand_L', lwrist, pole_l, end_rot=lq, cache=cache)
    return pose

def stance(hold, crouch=False):
    yaw = HOLDS[hold]['yaw']
    sp = quat_euler(y=yaw*0.5, x=12 if crouch else 3)
    ch = quat_euler(y=yaw*0.5, x=6 if crouch else 0)
    head = (quat_euler(y=-yaw*0.5, x=-8 if crouch else -2), quat_euler(y=-yaw*0.5, x=-10 if crouch else 0))
    return sp, ch, head

ID = np.array([0, 0, 0, 1.0])
def toe(yaw): return quat_euler(y=yaw)

def anim_locomotion(hold, period, stride, lift, hips_y, bob, lean=0.0, crouch=False, still=False, n=None):
    frames = []
    n = n or int(round(period*FPS))
    sp, ch, head = stance(hold, crouch)
    sp = quat_mul(quat_euler(x=lean), sp)
    yaw = HOLDS[hold]['yaw']
    for i in range(n + 1):
        u = i/n
        feet, frots = {}, {}
        for side, ph, sx in (('L', 0.0, 1), ('R', 0.5, -1)):
            v = (u + ph) % 1.0
            base_z = (0.08 if side == 'L' else -0.06) if hold == 'Rifle' else (0.03 if side == 'L' else -0.02)
            if crouch: base_z = 0.16 if side == 'L' else -0.14
            if still:
                z, y, pitch = base_z, 0.0, 0.0
            elif v < 0.5:
                z = stride*(1 - 4*v); y = 0.0; pitch = 0.0
            else:
                w = (v - 0.5)*2; z = -stride + 2*stride*(0.5 - 0.5*math.cos(math.pi*w)); y = lift*math.sin(math.pi*w)
                pitch = -18*math.sin(math.pi*w)
            if not still: z += base_z*0.4
            feet[side] = np.array([sx*0.115, 0.07 + y, z])
            frots[side] = quat_euler(y=-sx*6 + (yaw*0.3 if side == 'R' else 0), x=pitch)
        if still:
            hy = hips_y + bob*math.sin(2*math.pi*u)
        else:
            hy = hips_y + bob*math.sin(2*math.pi*u*2)**2 - bob*0.5
        roll = 0 if still else 3*math.sin(2*math.pi*u)
        hz = -0.08 if crouch else 0.0
        breathe = 1.2*math.sin(2*math.pi*u) if still else 0
        wbob = np.array([0, (0.006*math.sin(2*math.pi*u*2) if not still else 0.004*math.sin(2*math.pi*u)), 0])
        wsway = quat_euler(y=(1.5*math.sin(2*math.pi*u) if not still else 0), x=(-breathe*0.5))
        p = make_pose((0, hy, hz), quat_euler(z=roll, y=(0 if still else 4*math.sin(2*math.pi*u))), sp,
                      quat_mul(ch, quat_euler(x=breathe)), head, feet, frots, hold,
                      weapon_delta_t=wbob + np.array([0, -0.3 if crouch else 0, 0])*0 + (np.array([0, -(0.98 - hips_y)*0, 0])),
                      weapon_delta_r=wsway)
        frames.append(p)
    return frames

def anim_fire(hold):
    n = int(0.3*FPS); frames = []
    sp, ch, head = stance(hold)
    kick = 0.04 if hold == 'Rifle' else 0.03; rise = 6 if hold == 'Rifle' else 10
    for i in range(n + 1):
        t = i/FPS
        k = t/0.035 if t < 0.035 else math.exp(-(t - 0.035)/0.07)
        feet = {'L': np.array([0.115, 0.07, 0.08 if hold == 'Rifle' else 0.03]), 'R': np.array([-0.115, 0.07, -0.06])}
        fr = {'L': toe(-6), 'R': toe(6 + HOLDS[hold]['yaw']*0.3)}
        frames.append(make_pose((0, 0.97, 0), ID, sp, quat_mul(ch, quat_euler(x=-2.5*k)), head, feet, fr, hold,
                                weapon_delta_t=(0, 0.01*k, -kick*k), weapon_delta_r=quat_euler(x=-rise*k)))
    return frames

def anim_reload(hold):
    dur = 2.1 if hold == 'Rifle' else 1.6
    n = int(dur*FPS); frames = []
    sp, ch, head = stance(hold)
    H = HOLDS[hold]
    feet = {'L': np.array([0.115, 0.07, 0.08 if hold == 'Rifle' else 0.03]), 'R': np.array([-0.115, 0.07, -0.06])}
    fr = {'L': toe(-6), 'R': toe(6 + H['yaw']*0.3)}
    s = dur/2.1
    for i in range(n + 1):
        t = i/FPS
        cant = track([(0, 0), (0.25*s, 1), (1.75*s, 1), (2.0*s, 0)], t)[()] if False else \
            float(track([(0, [0]), (0.25*s, [1]), (1.75*s, [1]), (2.0*s, [0])], t)[0])
        wdr = quat_euler(z=-22*cant, x=8*cant)
        wdt = np.array([0.03, -0.06, -0.05])*cant
        hips = np.array([0, 0.97, 0])
        p0 = make_pose(hips, ID, sp, ch, head, feet, fr, hold, weapon_delta_t=wdt, weapon_delta_r=wdr)
        cache = {}
        wp, wq = RIG.world(p0, 'WeaponSocket', cache)
        lq_grip, lf = hand_rot(wq, H['lfing'])
        grip = wp + quat_rot(wq, H['lgrip']) - lf*0.05
        magp = wp + quat_rot(wq, H['mag']) + np.array([0.02, -0.04, 0])
        pouch = np.array([0.16, hips[1] + 0.12, 0.12])
        below = magp + np.array([0.05, -0.18, 0.0])
        lw = track([(0, grip), (0.3*s, magp), (0.55*s, below), (0.85*s, pouch), (1.15*s, below), (1.35*s, magp),
                    (1.5*s, magp + np.array([0, 0.03, 0])), (1.8*s, grip), (2.1*s, grip)], t)
        lq = quat_mul(quat_euler(x=-30*cant), lq_grip)
        frames.append(make_pose(hips, ID, sp, ch, head, feet, fr, hold, weapon_delta_t=wdt, weapon_delta_r=wdr,
                                left_override=(lw, lq)))
    return frames

def anim_jump(hold):
    n = int(0.5*FPS); frames = []
    sp, ch, head = stance(hold)
    for i in range(n + 1):
        u = i/n; k = ease(min(1, u*1.6))
        feet = {'L': np.array([0.12, 0.07 + 0.3*k, 0.06 + 0.12*k]), 'R': np.array([-0.12, 0.07 + 0.22*k, -0.04 + 0.06*k])}
        fr = {'L': quat_euler(x=-15*k, y=-6), 'R': quat_euler(x=10*k, y=6)}
        frames.append(make_pose((0, 0.98, 0), ID, quat_mul(quat_euler(x=6*k), sp), ch, head, feet, fr, hold,
                                weapon_delta_t=(0, 0.02*k, 0)))
    return frames

def anim_death():
    n = int(1.4*FPS); frames = []
    for i in range(n + 1):
        t = i/FPS
        k = ease(min(1, t/0.85)); k2 = min(1, t/0.85)**2
        hips_t = np.array([0, 0.98 - 0.8*k2, -0.5*k])
        hips_r = quat_euler(x=-86*k2, z=8*k)
        pose = {'Hips': {'t': hips_t, 'r': hips_r},
                'Spine': {'r': quat_euler(x=-8*k)}, 'Chest': {'r': quat_euler(x=-6*k, y=10*k)},
                'Neck': {'r': quat_euler(x=-20*k)}, 'Head': {'r': quat_euler(x=-15*k, y=25*k)},
                'UpperLeg_L': {'r': quat_euler(x=-25*k, z=8*k)}, 'LowerLeg_L': {'r': quat_euler(x=35*k)},
                'UpperLeg_R': {'r': quat_euler(x=-10*k, z=-12*k)}, 'LowerLeg_R': {'r': quat_euler(x=15*k)},
                'Foot_L': {'r': quat_euler(x=30*k)}, 'Foot_R': {'r': quat_euler(x=40*k)},
                'UpperArm_L': {'r': quat_euler(z=75*k, x=-20*k)}, 'LowerArm_L': {'r': quat_euler(x=-25*k)},
                'UpperArm_R': {'r': quat_euler(z=-80*k, x=-10*k)}, 'LowerArm_R': {'r': quat_euler(x=-35*k)},
                'Hand_L': {'r': ID}, 'Hand_R': {'r': ID},
                'WeaponSocket': {'t': lerp(RIG.offset['WeaponSocket'], (-0.45, -0.05, 0.25), k),
                                 'r': quat_euler(z=-70*k, y=30*k)}}
        frames.append(pose)
    return frames

def anim_plant():
    n = int(1.5*FPS); frames = []
    back = ((0.0, 0.1, -0.17), quat_euler(x=-70, z=35))
    for i in range(n + 1):
        u = i/n
        hips = np.array([0, 0.56, -0.05])
        feet = {'L': np.array([0.13, 0.07, 0.28]), 'R': np.array([-0.13, 0.05, -0.38])}
        fr = {'L': toe(-8), 'R': quat_euler(x=55)}
        pose = make_pose(hips, ID, quat_euler(x=22), quat_euler(x=18), (quat_euler(x=10), quat_euler(x=14)),
                         feet, fr, 'Rifle', weapon_local=back, knee_pole=(0, 0, 1))
        cache = {}
        tap = 0.025*max(0, math.sin(2*math.pi*u*3))
        tapR = 0.025*max(0, math.sin(2*math.pi*u*3 + math.pi))
        down = quat_from_basis(np.array([1, 0, 0]), np.array([0, 0.3, -1])/np.linalg.norm([0, 0.3, -1]),
                               np.cross([1, 0, 0], np.array([0, 0.3, -1])/np.linalg.norm([0, 0.3, -1])))
        cp, cq = RIG.world(pose, 'Chest', cache)
        two_bone(RIG, pose, 'UpperArm_L', 'LowerArm_L', 'Hand_L', np.array([0.08, 0.22 + tap, 0.5]),
                 cp + np.array([0.6, -0.2, -0.3]), end_rot=down, cache=cache)
        two_bone(RIG, pose, 'UpperArm_R', 'LowerArm_R', 'Hand_R', np.array([-0.08, 0.22 + tapR, 0.5]),
                 cp + np.array([-0.6, -0.2, -0.3]), end_rot=down, cache=cache)
        frames.append(pose)
    return frames

# ------------------------------------------------------------------ build
def build(team):
    t = TEAMS[team]
    g = GLB()
    g.define_material('cloth', rough=0.92); g.define_material('gear', rough=0.75)
    g.define_material('skin', rough=0.6); g.define_material('metal', rough=0.4, metal=0.7)
    g.define_material('glass', rough=0.08, metal=0.4); g.define_material('plastic', rough=0.35)
    # skeleton nodes
    node_of = {}
    for name, par, off in BONES:
        node_of[name] = g.node(name, t=off)
    for name, par, off in BONES:
        if par is not None: g.add_children(node_of[par], [node_of[name]])
    eye = g.node('Eye', t=(0, 0.13, 0.1)); g.add_children(node_of['Head'], [eye])
    ibms = [np.linalg.inv(mat4(RIG.rest_world(n))) for n in RIG.names]
    skin = g.skin([node_of[n] for n in RIG.names], ibms, skeleton=node_of['Root'])
    mesh = g.mesh_from_builder(f'character_{team}', build_mesh(t), skinned=True)
    body = g.node('Body', mesh=mesh, skin=skin)
    for hold in ('Rifle', 'Pistol'):
        bake(g, RIG, node_of, f'Idle_{hold}', anim_locomotion(hold, 2.0, 0, 0, 0.97, 0.006, still=True), FPS, ('Hips', 'WeaponSocket'))
        bake(g, RIG, node_of, f'Walk_{hold}', anim_locomotion(hold, 1.0, 0.24, 0.1, 0.955, 0.02), FPS, ('Hips', 'WeaponSocket'))
        bake(g, RIG, node_of, f'Run_{hold}', anim_locomotion(hold, 0.68, 0.42, 0.2, 0.91, 0.035, lean=9), FPS, ('Hips', 'WeaponSocket'))
        bake(g, RIG, node_of, f'CrouchIdle_{hold}', anim_locomotion(hold, 2.0, 0, 0, 0.64, 0.005, crouch=True, still=True), FPS, ('Hips', 'WeaponSocket'))
        bake(g, RIG, node_of, f'CrouchWalk_{hold}', anim_locomotion(hold, 1.2, 0.2, 0.08, 0.64, 0.015, crouch=True), FPS, ('Hips', 'WeaponSocket'))
        bake(g, RIG, node_of, f'Jump_{hold}', anim_jump(hold), FPS, ('Hips', 'WeaponSocket'))
        bake(g, RIG, node_of, f'Fire_{hold}', anim_fire(hold), FPS, ('Hips', 'WeaponSocket'))
        bake(g, RIG, node_of, f'Reload_{hold}', anim_reload(hold), FPS, ('Hips', 'WeaponSocket'))
    bake(g, RIG, node_of, 'Death', anim_death(), FPS, ('Hips', 'WeaponSocket'))
    bake(g, RIG, node_of, 'Plant', anim_plant(), FPS, ('Hips', 'WeaponSocket'))
    root = g.node(f'Character_{team}', children=[node_of['Root'], body],
                  extras={'team': team, 'label': t['label'], 'height_m': 1.85, 'weapon_socket': 'WeaponSocket',
                          'eye_node': 'Eye', 'forward': '+Z'})
    path = f'{OUT}/character_{team}.glb'
    g.save(path, [root])
    return path

if __name__ == '__main__':
    for team in TEAMS: p = build(team); print(p, os.path.getsize(p))

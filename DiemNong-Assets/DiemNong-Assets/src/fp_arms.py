"""First-person arms (view model). Camera space: camera at origin looking -Z, +X right, +Y up.
Attach the root node to the camera. The weapon .glb attaches to bone 'WeaponSocket' (weapon +Z -> camera -Z)."""
import os, math
import numpy as np
from glb import *
from rig import Rig, two_bone, bake
from character import TEAMS, HOLDS, hand_rot, track, ease, lerp

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/fp_arms'
os.makedirs(OUT, exist_ok=True)
FPS = 30
ID = np.array([0, 0, 0, 1.0])

BONES = [
    ('Root', None, (0, 0, 0)),
    ('UpperArm_R', 'Root', (0.22, -0.32, 0.0)),
    ('LowerArm_R', 'UpperArm_R', (0, -0.34, 0)),
    ('Hand_R', 'LowerArm_R', (0, -0.32, 0)),
    ('UpperArm_L', 'Root', (-0.12, -0.3, -0.15)),
    ('LowerArm_L', 'UpperArm_L', (0, -0.34, 0)),
    ('Hand_L', 'LowerArm_L', (0, -0.32, 0)),
    ('WeaponSocket', 'Root', (0.17, -0.19, -0.42)),
]
RIG = Rig(BONES)
FLIP = quat_axis([0, 1, 0], 180)            # weapon +Z -> camera -Z

FP_HOLD = {
    'Rifle': dict(t=np.array([0.17, -0.19, -0.42]), r=FLIP),
    'Pistol': dict(t=np.array([0.12, -0.16, -0.45]), r=FLIP),
}

def build_mesh(t, fist=None):
    """fist=(knuckle_deg, tip_deg): fingers curled into a closed grip around a handle lying across the palm
    (hand-local X axis, centre FIST_HOLE) with the thumb wrapped over on the palm side."""
    b = Builder(); J = RIG.index
    k1, k2 = fist if fist is not None else (35, 60)
    def part(bone, c, s, col, mat='cloth', M=None):
        o = RIG.rest_world(bone)
        b.box(tuple(np.add(c, o)), s, col, mat=mat, joint=J[bone], M=M)
    fa = t['forearm'] if t['forearm'] is not None else t['skin']
    for side, sx in (('R', 1), ('L', -1)):
        part(f'UpperArm_{side}', (0, -0.17, 0), (0.11, 0.34, 0.11), t['sleeve'])
        part(f'LowerArm_{side}', (0, -0.16, 0), (0.09, 0.32, 0.09), fa, mat='skin' if t['forearm'] is None else 'cloth')
        if t['forearm'] is None:
            part(f'LowerArm_{side}', (0, -0.03, 0), (0.104, 0.07, 0.104), t['sleeve'])               # rolled sleeve
            part(f'LowerArm_{side}', (0, -0.19, 0.046), (0.03, 0.06, 0.004), hexc('#222222'), mat='gear')  # watch
        else:
            part(f'LowerArm_{side}', (0, -0.05, 0.0), (0.096, 0.02, 0.096), shade(fa, 0.8))           # sleeve seam
        part(f'LowerArm_{side}', (0, -0.29, 0), (0.096, 0.06, 0.096), t['gloves'], mat='gear')         # glove cuff
        # hand: palm + 4 fingers (two segments, curled) + thumb
        part(f'Hand_{side}', (0, -0.045, 0), (0.085, 0.09, 0.04), t['gloves'], mat='gear')
        o = RIG.rest_world(f'Hand_{side}')
        for k in range(4):
            x = -0.03 + k*0.02
            L = 0.045 - abs(k - 1.5)*0.006
            knuckle = mat4((0, -0.088, 0)) @ mat4((0, 0, 0), quat_axis([1, 0, 0], k1))
            b.box((x, -L/2 + 0.006, 0.0), (0.018, L, 0.02), t['gloves'], mat='gear', joint=J[f'Hand_{side}'],
                  M=mat4(o) @ knuckle)
            tipM = mat4(o) @ knuckle @ mat4((0, -L + 0.01, 0)) @ mat4((0, 0, 0), quat_axis([1, 0, 0], k2))
            b.box((x, -0.016, 0.0), (0.017, 0.034, 0.019), shade(t['gloves'], 1.15), mat='gear', joint=J[f'Hand_{side}'],
                  M=tipM)
        if fist is None:
            # thumb along the back of the palm: overlap the palm (back face z=+0.02) so it doesn't float 1 cm off the hand
            b.box((0.0, -0.035, 0.026), (0.024, 0.06, 0.024), t['gloves'], mat='gear', joint=J[f'Hand_{side}'],
                  M=mat4(o) @ mat4((sx*0.035, 0, 0), quat_axis([0, 0, 1], sx*20)))
        else:
            # thenar pad at the thumb side of the palm, thumb runs forward over the handle (palm side, -Z)
            b.box((sx*0.03, -0.03, -0.012), (0.03, 0.05, 0.03), t['gloves'], mat='gear', joint=J[f'Hand_{side}'], M=mat4(o))
            th = mat4(o) @ mat4((sx*0.04, -0.05, -0.03)) @ mat4((0, 0, 0), quat_axis([1, 0, 0], 40)) @ mat4((0, 0, 0), quat_axis([0, 0, 1], -sx*25))
            b.box((0, -0.025, 0), (0.022, 0.05, 0.022), t['gloves'], mat='gear', joint=J[f'Hand_{side}'], M=th)
        part(f'Hand_{side}', (0, -0.03, -0.021), (0.07, 0.04, 0.004), shade(t['gloves'], 0.75), mat='gear')  # knuckle pad
        part(f'UpperArm_{side}', (sx*0.056, -0.09, 0), (0.008, 0.06, 0.06), t['hatc'])               # team patch
    return b

FIST_HOLE = np.array([0.0, -0.08, -0.04])     # handle centre inside a closed fist, hand-local

def grip_hand(wp, wq, thumb_dir, front_dir, centre, hole=FIST_HOLE, left=False):
    """wrist position + rotation so the handle (weapon-local axis thumb_dir, pointing out of the thumb side of the
    fist) lies across the palm with the fingers wrapping toward front_dir (weapon-local), handle point centre at hole."""
    X = quat_rot(wq, np.asarray(thumb_dir, float)); X /= np.linalg.norm(X)
    if left: X = -X
    f = quat_rot(wq, np.asarray(front_dir, float)); f = f - np.dot(f, X)*X; f /= np.linalg.norm(f)
    Y = -f; Z = np.cross(X, Y)
    q = quat_from_basis(X, Y, Z)
    return wp + quat_rot(wq, np.asarray(centre, float)) - quat_rot(q, hole), q

def pose_for(weapon_t, weapon_r, hold, left=None, right=None):
    pose = {'WeaponSocket': {'t': np.asarray(weapon_t, float), 'r': weapon_r}}
    cache = {}
    wp, wq = RIG.world(pose, 'WeaponSocket', cache)
    H = HOLDS[hold]
    rq, rf = hand_rot(wq, H['rfing'])
    rw = wp + quat_rot(wq, H['rgrip']) - rf*0.05
    if right is not None: rw, rq = right
    two_bone(RIG, pose, 'UpperArm_R', 'LowerArm_R', 'Hand_R', rw, np.array([0.7, -0.9, 0.2]), end_rot=rq, cache=cache)
    lq, lf = hand_rot(wq, H['lfing'])
    lw = wp + quat_rot(wq, H['lgrip']) - lf*0.05
    if left is not None: lw, lq = left
    two_bone(RIG, pose, 'UpperArm_L', 'LowerArm_L', 'Hand_L', lw, np.array([-0.8, -0.9, -0.2]), end_rot=lq, cache=cache)
    return pose

def W(hold, dt=(0, 0, 0), dr=(0, 0, 0)):
    """weapon pose with offset dt (camera space) and euler delta dr (degrees, applied in camera space)"""
    H = FP_HOLD[hold]
    return H['t'] + np.asarray(dt, float), quat_mul(quat_euler(x=dr[0], y=dr[1], z=dr[2]), H['r'])

def frames(n, fn):
    return [fn(i, i/max(n, 1)) for i in range(n + 1)]

def a_idle(hold):
    def f(i, u):
        s = math.sin(2*math.pi*u); c = math.cos(2*math.pi*u)
        t, r = W(hold, (0.002*c, 0.003*s, 0), (0.6*s, 0.4*c, 0))
        return pose_for(t, r, hold)
    return frames(60, f)

def a_walk(hold):
    def f(i, u):
        s = math.sin(2*math.pi*u); s2 = math.sin(4*math.pi*u)
        t, r = W(hold, (0.012*s, -0.008*abs(s2), 0), (1.2*s2, 1.5*s, -1.5*s))
        return pose_for(t, r, hold)
    return frames(30, f)

def a_run(hold):
    def f(i, u):
        s = math.sin(2*math.pi*u); s2 = math.sin(4*math.pi*u)
        t, r = W(hold, (-0.03 + 0.02*s, -0.05 - 0.015*abs(s2), 0.04), (-12 + 3*s2, 28 + 3*s, 22 + 4*s))
        return pose_for(t, r, hold)
    return frames(21, f)

def a_draw(hold):
    n = 18
    def f(i, u):
        k = ease(u)
        t, r = W(hold, (0.04*(1 - k), -0.25*(1 - k), 0.06*(1 - k)), (-50*(1 - k), 0, 25*(1 - k)))
        return pose_for(t, r, hold)
    return frames(n, f)

def a_fire(hold):
    n = 8
    kick = 0.035 if hold == 'Rifle' else 0.03; rise = 4 if hold == 'Rifle' else 9
    def f(i, u):
        tt = i/FPS
        k = tt/0.03 if tt < 0.03 else math.exp(-(tt - 0.03)/0.06)
        t, r = W(hold, (0, 0.006*k, kick*k), (rise*k, 0, -1.5*k))
        return pose_for(t, r, hold)
    return frames(n, f)

def a_reload(hold):
    dur = 2.1 if hold == 'Rifle' else 1.6
    n = int(dur*FPS); s = dur/2.1
    H = HOLDS[hold]
    def f(i, u):
        tt = i/FPS
        cant = float(track([(0, [0]), (0.3*s, [1]), (1.7*s, [1]), (2.0*s, [0])], tt)[0])
        t, r = W(hold, (-0.03*cant, -0.03*cant, 0.03*cant), (10*cant, -8*cant, 30*cant))
        p0 = pose_for(t, r, hold)
        wp, wq = RIG.world(p0, 'WeaponSocket', {})
        lq, lf = hand_rot(wq, H['lfing'])
        grip = wp + quat_rot(wq, H['lgrip']) - lf*0.05
        mag = wp + quat_rot(wq, H['mag']) + np.array([-0.03, -0.05, 0.0])
        off = mag + np.array([-0.12, -0.35, 0.05])
        lw = track([(0, grip), (0.3*s, mag), (0.55*s, off), (0.95*s, off), (1.25*s, mag), (1.4*s, mag + np.array([0, 0.025, 0])),
                    (1.55*s, mag), (1.85*s, grip), (2.1*s, grip)], tt)
        lq2 = quat_mul(quat_euler(z=-40*cant), lq)
        return pose_for(t, r, hold, left=(lw, lq2))
    return frames(n, f)

def a_inspect(hold):
    n = int(2.6*FPS)
    def f(i, u):
        tt = i/FPS
        k1 = float(track([(0, [0]), (0.5, [1]), (1.2, [1]), (1.6, [0])], tt)[0])
        k2 = float(track([(1.3, [0]), (1.7, [1]), (2.2, [1]), (2.6, [0])], tt)[0])
        t, r = W(hold, (-0.06*k1 - 0.03*k2, 0.03*k1 + 0.02*k2, 0.04*k1), (8*k1 - 25*k2, -35*k1 + 10*k2, 55*k1 + 5*k2))
        return pose_for(t, r, hold)
    return frames(n, f)

def build(team):
    t = TEAMS[team]
    g = GLB()
    g.define_material('cloth', rough=0.92); g.define_material('gear', rough=0.72); g.define_material('skin', rough=0.6)
    node_of = {}
    for name, par, off in BONES: node_of[name] = g.node(name, t=off, r=FLIP if name == 'WeaponSocket' else None)
    for name, par, off in BONES:
        if par is not None: g.add_children(node_of[par], [node_of[name]])
    ibms = [np.linalg.inv(mat4(RIG.rest_world(n))) for n in RIG.names]
    skin = g.skin([node_of[n] for n in RIG.names], ibms, skeleton=node_of['Root'])
    mesh = g.mesh_from_builder(f'fp_arms_{team}', build_mesh(t), skinned=True)
    body = g.node('Arms', mesh=mesh, skin=skin)
    for hold in ('Rifle', 'Pistol'):
        for nm, fn in (('Idle', a_idle), ('Walk', a_walk), ('Run', a_run), ('Draw', a_draw), ('Fire', a_fire),
                       ('Reload', a_reload), ('Inspect', a_inspect)):
            bake(g, RIG, node_of, f'{nm}_{hold}', fn(hold), FPS, ('WeaponSocket',))
    root = g.node(f'FPArms_{team}', children=[node_of['Root'], body],
                  extras={'team': team, 'space': 'camera (looks -Z)', 'weapon_socket': 'WeaponSocket',
                          'note': 'parent this node to the camera; weapon glb goes under WeaponSocket'})
    path = f'{OUT}/fp_arms_{team}.glb'
    g.save(path, [root])
    return path

if __name__ == '__main__':
    for team in TEAMS: p = build(team); print(p, os.path.getsize(p))

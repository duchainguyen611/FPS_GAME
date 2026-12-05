"""First-person arms holding the knife (dao.glb). Camera space: camera at origin looking -Z.
Attach root to the camera, put weapons/dao.glb under bone 'WeaponSocket'."""
import os, math
import numpy as np
from glb import *
from rig import two_bone, bake
from character import TEAMS, track, ease, lerp
from fp_arms import RIG, BONES, FLIP, build_mesh, frames, grip_hand

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/fp_arms'
FPS = 30

# knife pose (camera space): handle in the right hand, blade forward and a bit up, edge down
BASE_T = np.array([0.165, -0.18, -0.4])
BASE_E = (18, 22, -35)      # knife tilted up, toward screen centre, flat of blade turned to the camera
def KR(pitch=0, yaw=0, roll=0):
    return quat_mul(quat_euler(x=pitch + BASE_E[0], y=yaw + BASE_E[1], z=roll + BASE_E[2]), FLIP)

GRIP = np.array([0, 0, -0.04])             # where the fist closes on the handle, knife-local
FING = np.array([0.55, -0.8, 0.0])         # fingers wrap the handle (knife-local)

FIST = (80, 95)                            # finger curl (knuckle, tip) for a closed hammer grip

def right_hand(kt, kr):
    # hammer grip: handle across the palm, blade out of the thumb side, edge toward the curled fingers
    return grip_hand(kt, kr, (0, 0, 1), (0, -1, 0), GRIP)

def left_fist(fwd=(0.1, -0.45, -1.0), thumb=(0.4, 1.0, 0.0)):
    f = np.asarray(fwd, float); f /= np.linalg.norm(f)
    Y = -f; X = np.cross(Y, np.asarray(thumb, float)); X /= np.linalg.norm(X); Z = np.cross(X, Y)
    return quat_from_basis(X, Y, Z)

LEFT_REST = np.array([-0.17, -0.185, -0.42])   # off-hand fist raised on the left, balancing the knife hand

def pose(kt, kr, left=None):
    p = {'WeaponSocket': {'t': np.asarray(kt, float), 'r': kr}}
    cache = {}
    rw, rq = right_hand(np.asarray(kt, float), kr)
    two_bone(RIG, p, 'UpperArm_R', 'LowerArm_R', 'Hand_R', rw, np.array([0.8, -0.9, 0.2]), end_rot=rq, cache=cache)
    lw, lq = left if left is not None else (LEFT_REST, left_fist())
    two_bone(RIG, p, 'UpperArm_L', 'LowerArm_L', 'Hand_L', lw, np.array([-0.8, -0.9, -0.1]), end_rot=lq, cache=cache)
    return p

def a_idle():
    def f(i, u):
        s = math.sin(2*math.pi*u); c = math.cos(2*math.pi*u)
        return pose(BASE_T + [0.002*c, 0.004*s, 0], KR(0.8*s, 0.5*c),
                    (LEFT_REST + [0, 0.004*c, 0], left_fist()))
    return frames(60, f)

def a_walk():
    def f(i, u):
        s = math.sin(2*math.pi*u); s2 = math.sin(4*math.pi*u)
        return pose(BASE_T + [0.012*s, -0.01*abs(s2), 0], KR(1.5*s2, 2*s, -2*s),
                    (LEFT_REST + [-0.008*s, -0.012*abs(s2), 0.01*s], left_fist()))
    return frames(30, f)

def a_run():
    def f(i, u):
        s = math.sin(2*math.pi*u); s2 = math.sin(4*math.pi*u)
        kt = BASE_T + [0.01, -0.06 + 0.035*s, 0.05 - 0.05*s]
        lw = LEFT_REST + [0.02, 0.02 - 0.035*s, 0.0 + 0.05*s]
        return pose(kt, KR(-18 + 6*s, 10, 10*s), (lw, left_fist((0.2, -0.2, -1.0))))
    return frames(21, f)

def a_draw():
    n = 15
    def f(i, u):
        k = ease(u)
        kt = BASE_T + np.array([0.06, -0.25, 0.08])*(1 - k)
        return pose(kt, KR(-70*(1 - k), 20*(1 - k), 60*(1 - k)),
                    (LEFT_REST + np.array([0, -0.15, 0.05])*(1 - k), left_fist()))
    return frames(n, f)

def slash(direction):
    """direction +1: right -> left forehand slash, -1: backhand left -> right"""
    n = int(0.5*FPS)
    if direction > 0:
        keys_t = [(0.0, BASE_T), (0.08, BASE_T + [0.08, 0.05, 0.05]), (0.2, BASE_T + [-0.3, -0.05, -0.06]),
                  (0.3, BASE_T + [-0.34, -0.09, -0.02]), (0.5, BASE_T)]
        keys_r = [(0.0, [0, 0, 0]), (0.08, [15, 35, -55]), (0.2, [-5, -45, -75]), (0.3, [-10, -50, -70]), (0.5, [0, 0, 0])]
    else:
        keys_t = [(0.0, BASE_T), (0.08, BASE_T + [-0.22, 0.06, 0.04]), (0.2, BASE_T + [0.08, -0.06, -0.08]),
                  (0.3, BASE_T + [0.1, -0.1, -0.03]), (0.5, BASE_T)]
        keys_r = [(0.0, [0, 0, 0]), (0.08, [15, -40, 60]), (0.2, [-5, 40, 80]), (0.3, [-10, 45, 75]), (0.5, [0, 0, 0])]
    def f(i, u):
        t = i/FPS
        kt = track(keys_t, t); e = track(keys_r, t)
        lw = LEFT_REST + np.array([-0.04, -0.02, 0.03])*math.sin(math.pi*min(1, t/0.5))
        return pose(kt, KR(e[0], e[1], e[2]), (lw, left_fist()))
    return frames(n, f)

def a_stab():
    n = int(0.95*FPS)
    keys_t = [(0.0, BASE_T), (0.25, BASE_T + [0.03, 0.04, 0.16]), (0.38, BASE_T + [-0.11, 0.06, -0.24]),
              (0.55, BASE_T + [-0.12, 0.06, -0.26]), (0.95, BASE_T)]
    keys_r = [(0.0, [0, 0, 0]), (0.25, [10, 8, -20]), (0.38, [12, 10, -15]), (0.55, [12, 10, -15]), (0.95, [0, 0, 0])]
    def f(i, u):
        t = i/FPS
        kt = track(keys_t, t); e = track(keys_r, t)
        lw = track([(0, LEFT_REST), (0.25, LEFT_REST + [0.04, 0.05, -0.06]), (0.38, LEFT_REST + [-0.04, -0.03, 0.06]),
                    (0.95, LEFT_REST)], t)
        return pose(kt, KR(e[0], e[1], e[2]), (lw, left_fist()))
    return frames(n, f)

def a_inspect():
    n = int(2.8*FPS)
    def f(i, u):
        t = i/FPS
        k1 = float(track([(0, [0]), (0.45, [1]), (1.2, [1]), (1.55, [0])], t)[0])     # show flat of blade
        k2 = float(track([(1.4, [0]), (1.8, [1]), (2.4, [1]), (2.8, [0])], t)[0])     # flip to spine/edge
        spin = 360*ease(min(1, max(0, (t - 1.5)/0.35)))                                 # quick twirl
        kt = BASE_T + np.array([-0.1, 0.06, 0.05])*k1 + np.array([-0.06, 0.04, 0.02])*k2
        return pose(kt, KR(15*k1 + 5*k2, -60*k1 - 20*k2, 75*k1 - 80*k2 + (spin if 1.5 <= t <= 1.85 else 0)),
                    (LEFT_REST + np.array([0.03, 0.02, 0.0])*k1, left_fist()))
    return frames(n, f)

def build(team):
    t = TEAMS[team]
    g = GLB()
    g.define_material('cloth', rough=0.92); g.define_material('gear', rough=0.72); g.define_material('skin', rough=0.6)
    node_of = {}
    for name, par, off in BONES:
        if name == 'WeaponSocket': node_of[name] = g.node(name, t=BASE_T, r=KR())
        else: node_of[name] = g.node(name, t=off)
    for name, par, off in BONES:
        if par is not None: g.add_children(node_of[par], [node_of[name]])
    ibms = [np.linalg.inv(mat4(RIG.rest_world(n))) for n in RIG.names]
    skin = g.skin([node_of[n] for n in RIG.names], ibms, skeleton=node_of['Root'])
    mesh = g.mesh_from_builder(f'fp_arms_knife_{team}', build_mesh(t), skinned=True)
    body = g.node('Arms', mesh=mesh, skin=skin)
    for nm, fr in (('Idle_Knife', a_idle()), ('Walk_Knife', a_walk()), ('Run_Knife', a_run()), ('Draw_Knife', a_draw()),
                   ('Slash_Knife', slash(+1)), ('Slash2_Knife', slash(-1)), ('Stab_Knife', a_stab()),
                   ('Inspect_Knife', a_inspect())):
        bake(g, RIG, node_of, nm, fr, FPS, ('WeaponSocket',))
    root = g.node(f'FPArmsKnife_{team}', children=[node_of['Root'], body],
                  extras={'team': team, 'space': 'camera (looks -Z)', 'weapon_socket': 'WeaponSocket', 'weapon': 'weapons/dao.glb',
                          'hit_frames': {'Slash_Knife': 0.16, 'Slash2_Knife': 0.16, 'Stab_Knife': 0.36}})
    path = f'{OUT}/fp_arms_knife_{team}.glb'
    g.save(path, [root])
    return path

if __name__ == '__main__':
    for team in TEAMS: p = build(team); print(p, os.path.getsize(p))

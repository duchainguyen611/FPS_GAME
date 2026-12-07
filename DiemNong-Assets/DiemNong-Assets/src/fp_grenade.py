"""First-person arms holding / throwing a grenade (luu_*.glb). Camera space: camera at origin looking -Z.
Attach root to the camera; put a grenade glb under bone 'WeaponSocket'.
Throw animations scale WeaponSocket to ~0 at the release moment (extras.release_time) so the held grenade
disappears exactly when the game spawns the thrown one."""
import os, math
import numpy as np
from glb import *
from rig import two_bone, bake
from character import TEAMS, track, ease
from fp_arms import RIG, BONES, FLIP, build_mesh, frames, grip_hand

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/fp_arms'
FPS = 30
BASE_T = np.array([0.14, -0.16, -0.38])
BASE_E = (10, 10, 8)
PIN = np.array([0.014, 0.068, -0.052])          # pin ring position, grenade-local
# Grenade upright in the fist: lever (+Z) against the palm on the far side, fingers wrapping the near side,
# forearm in from the lower right, pin ring (-Z) turned toward the left hand
NADE_YAW = FLIP
NADE_FIST = (50, 50)                             # knuckle / tip curl wrapping a ~7 cm body
NADE_HOLE = np.array([0.0, -0.07, -0.06])        # grenade axis inside that fist, hand-local
NADE_CENTRE = np.array([0.0, 0.01, 0.0])         # body centre, grenade-local

def GR(pitch=0, yaw=0, roll=0):
    return quat_mul(quat_euler(x=pitch + BASE_E[0], y=yaw + BASE_E[1], z=roll + BASE_E[2]), NADE_YAW)

def right_hand(gt, gr):
    """closed fist round the body: thumb on top by the fuse, palm on the lever, fingers wrapping the front"""
    return grip_hand(gt, gr, (0, 1, 0), (1, 0, 0), NADE_CENTRE, hole=NADE_HOLE)

def hand_q(fwd, thumb):
    f = np.asarray(fwd, float); f /= np.linalg.norm(f)
    Y = -f; X = np.cross(Y, np.asarray(thumb, float)); X /= np.linalg.norm(X); Z = np.cross(X, Y)
    return quat_from_basis(X, Y, Z)

LEFT_REST = np.array([-0.2, -0.22, -0.44])
FIST = hand_q((0.1, -0.45, -1.0), (0.4, 1.0, 0.0))
PINCH = hand_q((0.6, 0.1, -0.8), (0.0, 1.0, 0.3))        # finger through the ring
POINT = hand_q((0.15, 0.25, -1.0), (0.3, 1.0, 0.0))      # left arm aiming the throw

def pose(gt, gr, lw=None, lq=None, right=None):
    p = {'WeaponSocket': {'t': np.asarray(gt, float), 'r': gr}}
    cache = {}
    rw, rq = right if right is not None else right_hand(np.asarray(gt, float), gr)
    two_bone(RIG, p, 'UpperArm_R', 'LowerArm_R', 'Hand_R', rw, np.array([0.8, -0.9, 0.25]), end_rot=rq, cache=cache)
    two_bone(RIG, p, 'UpperArm_L', 'LowerArm_L', 'Hand_L', LEFT_REST if lw is None else lw,
             np.array([-0.8, -0.9, -0.1]), end_rot=FIST if lq is None else lq, cache=cache)
    return p

def a_idle():
    def f(i, u):
        s = math.sin(2*math.pi*u); c = math.cos(2*math.pi*u)
        return pose(BASE_T + [0.002*c, 0.004*s, 0], GR(0.8*s, 0.5*c), LEFT_REST + [0, 0.004*c, 0])
    return frames(60, f)

def a_walk():
    def f(i, u):
        s = math.sin(2*math.pi*u); s2 = math.sin(4*math.pi*u)
        return pose(BASE_T + [0.012*s, -0.01*abs(s2), 0], GR(1.5*s2, 2*s, -2*s), LEFT_REST + [-0.008*s, -0.012*abs(s2), 0.01*s])
    return frames(30, f)

def a_run():
    def f(i, u):
        s = math.sin(2*math.pi*u)
        return pose(BASE_T + [0.0, -0.06 + 0.035*s, 0.05 - 0.05*s], GR(-15 + 6*s, 5, 8*s),
                    LEFT_REST + [0.02, 0.02 - 0.035*s, 0.05*s], hand_q((0.2, -0.2, -1.0), (0.4, 1, 0)))
    return frames(21, f)

def a_draw():
    def f(i, u):
        k = ease(u)
        return pose(BASE_T + np.array([0.05, -0.25, 0.08])*(1 - k), GR(-60*(1 - k), 0, 40*(1 - k)),
                    LEFT_REST + np.array([0, -0.15, 0.05])*(1 - k))
    return frames(15, f)

def a_pullpin():
    """left hand grabs the ring and yanks it away (pin_pull_time = 0.42 s)"""
    n = int(0.9*FPS)
    def f(i, u):
        t = i/FPS
        lift = float(track([(0, [0]), (0.2, [1]), (0.75, [1]), (0.9, [0])], t)[0])
        gt = BASE_T + np.array([-0.06, 0.04, -0.02])*lift
        gr = GR(10*lift, 25*lift, 15*lift)
        ring = gt + quat_rot(gr, PIN)
        lw = track([(0, LEFT_REST), (0.3, ring + [-0.05, -0.02, 0.03]), (0.42, ring + [-0.06, -0.02, 0.03]),
                    (0.6, ring + [-0.22, -0.06, 0.06]), (0.9, LEFT_REST)], t)
        lq = FIST if t < 0.2 or t > 0.8 else PINCH
        return pose(gt, gr, lw, lq)
    return frames(n, f)

def a_throw():
    """overhand long throw: wind-up over the shoulder, release at 0.40 s, follow-through"""
    n = int(1.1*FPS)
    gk = [(0.0, BASE_T), (0.28, np.array([0.24, 0.02, 0.06])), (0.36, np.array([0.12, 0.04, -0.3])),
          (0.40, np.array([0.06, 0.0, -0.5])), (0.6, np.array([-0.04, -0.3, -0.45])), (1.1, np.array([0.12, -0.45, -0.3]))]
    ek = [(0.0, [0, 0, 0]), (0.28, [55, -10, -15]), (0.36, [20, -5, -10]), (0.40, [-20, 0, -5]), (0.6, [-60, 10, 20]),
          (1.1, [-70, 10, 30])]
    lk = [(0.0, LEFT_REST), (0.25, np.array([-0.12, -0.02, -0.6])), (0.38, np.array([-0.14, -0.04, -0.55])),
          (0.6, np.array([-0.24, -0.3, -0.35])), (1.1, np.array([-0.2, -0.45, -0.3]))]
    def f(i, u):
        t = i/FPS
        e = track(ek, t)
        lq = POINT if 0.1 < t < 0.45 else FIST
        return pose(track(gk, t), GR(*e), track(lk, t), lq)
    return frames(n, f), 0.40

def a_lob():
    """underhand short lob: swing down/back then up, release at 0.42 s"""
    n = int(1.0*FPS)
    gk = [(0.0, BASE_T), (0.25, np.array([0.2, -0.38, 0.0])), (0.42, np.array([0.08, -0.12, -0.5])),
          (0.6, np.array([0.04, 0.0, -0.55])), (1.0, np.array([0.12, -0.45, -0.3]))]
    ek = [(0.0, [0, 0, 0]), (0.25, [-50, 10, 10]), (0.42, [30, 0, 0]), (0.6, [45, 0, 0]), (1.0, [-60, 10, 30])]
    lk = [(0.0, LEFT_REST), (0.25, np.array([-0.15, -0.12, -0.55])), (0.6, np.array([-0.22, -0.25, -0.45])),
          (1.0, np.array([-0.2, -0.45, -0.3]))]
    def f(i, u):
        t = i/FPS
        return pose(track(gk, t), GR(*track(ek, t)), track(lk, t), POINT if 0.1 < t < 0.45 else FIST)
    return frames(n, f), 0.42

def hide_after(node, n_frames, release):
    times = np.arange(n_frames + 1)/FPS
    vals = np.array([[1, 1, 1] if t < release else [1e-4, 1e-4, 1e-4] for t in times], float)
    return [(node, 'scale', times, vals)]

def build(team):
    t = TEAMS[team]
    g = GLB()
    g.define_material('cloth', rough=0.92); g.define_material('gear', rough=0.72); g.define_material('skin', rough=0.6)
    node_of = {}
    for name, par, off in BONES:
        node_of[name] = g.node(name, t=BASE_T, r=GR()) if name == 'WeaponSocket' else g.node(name, t=off)
    for name, par, off in BONES:
        if par is not None: g.add_children(node_of[par], [node_of[name]])
    ibms = [np.linalg.inv(mat4(RIG.rest_world(n))) for n in RIG.names]
    skin = g.skin([node_of[n] for n in RIG.names], ibms, skeleton=node_of['Root'])
    mesh = g.mesh_from_builder(f'fp_arms_grenade_{team}', build_mesh(t, NADE_FIST), skinned=True)
    body = g.node('Arms', mesh=mesh, skin=skin)
    ws = node_of['WeaponSocket']
    one = lambda fr: [(ws, 'scale', np.arange(len(fr))/FPS, np.ones((len(fr), 3)))]
    for nm, fr in (('Idle_Grenade', a_idle()), ('Walk_Grenade', a_walk()), ('Run_Grenade', a_run()),
                   ('Draw_Grenade', a_draw()), ('PullPin_Grenade', a_pullpin())):
        bake(g, RIG, node_of, nm, fr, FPS, ('WeaponSocket',), extra=one(fr))
    for nm, (fr, rel) in (('Throw_Grenade', a_throw()), ('Lob_Grenade', a_lob())):
        bake(g, RIG, node_of, nm, fr, FPS, ('WeaponSocket',), extra=hide_after(ws, len(fr) - 1, rel))
    root = g.node(f'FPArmsGrenade_{team}', children=[node_of['Root'], body],
                  extras={'team': team, 'space': 'camera (looks -Z)', 'weapon_socket': 'WeaponSocket',
                          'weapons': ['weapons/luu_no.glb', 'weapons/luu_khoi.glb', 'weapons/luu_chop.glb', 'weapons/luu_chay.glb'],
                          'pin_pull_time': {'PullPin_Grenade': 0.42},
                          'release_time': {'Throw_Grenade': 0.40, 'Lob_Grenade': 0.42},
                          'note': 'hide grenade node PinRing at pin_pull_time; spawn the thrown grenade at release_time'})
    path = f'{OUT}/fp_arms_grenade_{team}.glb'
    g.save(path, [root])
    return path

if __name__ == '__main__':
    for team in TEAMS: p = build(team); print(p, os.path.getsize(p))

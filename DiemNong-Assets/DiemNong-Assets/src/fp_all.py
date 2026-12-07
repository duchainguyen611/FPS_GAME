"""First-person view models: one file per weapon per team, arms + weapon embedded, animations baked
against that weapon's own grip points. Camera space (camera at origin looking -Z): parent the root to the camera."""
import os, math, sys
import numpy as np
from glb import *
from rig import Rig, two_bone, bake
import fp_arms
from fp_arms import FLIP, build_mesh, grip_hand
from tp import hand_rot, track, ease, lerp, RGRIP, RFING, LFING
import arsenal as A

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/fp'
FPS = 30
ID = np.array([0, 0, 0, 1.0])
BONES = fp_arms.BONES + [('WeaponSocket_L', 'Root', (-0.16, -0.17, -0.42))]
RIG = Rig(BONES)
fp_arms.RIG = RIG          # build_mesh uses joint indices of the shared bones (unchanged)

TEAMS = {
    'police': dict(sleeve=hexc('#4a5236'), forearm=hexc('#4a5236'), skin=hexc('#c29470'), gloves=hexc('#18191b'), hatc=hexc('#a8231c')),
    'thief': dict(sleeve=hexc('#3a3c40'), forearm=None, skin=hexc('#b07f5c'), gloves=hexc('#b07f5c'), hatc=hexc('#6b5a3c')),
}

BASE = {'pistol': (0.11, -0.135, -0.45), 'dual': (0.16, -0.17, -0.42), 'smg': (0.15, -0.18, -0.4), 'rifle': (0.17, -0.19, -0.42),
        'sniper': (0.17, -0.2, -0.4), 'shotgun': (0.17, -0.2, -0.42), 'mg': (0.18, -0.22, -0.38)}
PISTOL_LF = (-0.85, -0.05, 0.4)
# Handgun grip (weapon-local): fist closed around the grip frame, index finger at the trigger, support hand cupping
# the shooting hand from the left side with its thumb forward under the slide.
PISTOL_FIST = (62, 85)
PISTOL_UP = (0.0, 0.961, 0.276)            # grip axis (bottom -> slide), matches arsenal.grip tilt 16 deg
PISTOL_HOLE = np.array([0.0, -0.072, -0.042])
PISTOL_R = dict(thumb=PISTOL_UP, front=(-0.45, 0, 0.9), centre=(0.0, -0.042, -0.024))
PISTOL_L = dict(thumb=(0.0, 0.85, 0.53), front=(0, -0.35, 1), centre=(0.024, -0.058, 0.004))

class FP:
    def __init__(self, s):
        self.s = s
        b = np.array(BASE[s.cls], float)
        lg = np.array(s.empties.get('LeftHandGrip', (0, 0, 0.3)), float)
        if s.cls not in ('pistol', 'dual'):
            b[2] += max(0.0, lg[2] - 0.3)*0.9
        b += np.array(s.fp.get('off', (0, 0, 0)))
        self.base = b; self.lg = lg
        self.lf = PISTOL_LF if s.cls == 'pistol' else LFING
        self.baseL = np.array([-b[0], b[1], b[2]])
        # Súng có tay cầm dọc (súng máy): tay trái nắm tay cầm từ dưới lên như nắm báng, tay phải nắm trọn báng
        self.fore = np.array([0.0, *s.fp['foregrip']]) if 'foregrip' in s.fp else None
        self.fist = s.cls in ('pistol', 'dual') or self.fore is not None

    def left_rest(self, wp, wq):
        """Left (support) hand at rest on the weapon: wrist position + rotation."""
        if self.fore is not None:
            return grip_hand(wp, wq, PISTOL_R['thumb'], PISTOL_R['front'], self.fore + np.array(PISTOL_R['centre']), PISTOL_HOLE, left=True)
        lq, lf = hand_rot(wq, self.lf)
        return wp + quat_rot(wq, self.lg) - lf*0.05, lq

    def W(self, dt=(0, 0, 0), dr=(0, 0, 0), left=False):
        base = self.baseL if left else self.base
        return base + np.asarray(dt, float), quat_mul(quat_euler(x=dr[0], y=dr[1], z=dr[2]), FLIP)

    def pose(self, wt, wr, left=None, right=None, wl=None):
        p = {'WeaponSocket': {'t': np.asarray(wt, float), 'r': wr}}
        if wl is not None: p['WeaponSocket_L'] = {'t': np.asarray(wl[0], float), 'r': wl[1]}
        else: p['WeaponSocket_L'] = {'t': RIG.offset['WeaponSocket_L'], 'r': FLIP}
        cache = {}
        wp, wq = RIG.world(p, 'WeaponSocket', cache)
        if self.fist:
            rw, rq = grip_hand(wp, wq, PISTOL_R['thumb'], PISTOL_R['front'], PISTOL_R['centre'], PISTOL_HOLE)
        else:
            rq, rf = hand_rot(wq, RFING); rw = wp + quat_rot(wq, RGRIP) - rf*0.05
        if right is not None: rw, rq = right
        two_bone(RIG, p, 'UpperArm_R', 'LowerArm_R', 'Hand_R', rw, np.array([0.8, -0.9, 0.25]), end_rot=rq, cache=cache)
        if self.s.cls == 'dual':
            lp, lqq = RIG.world(p, 'WeaponSocket_L', cache)
            lw, lq = grip_hand(lp, lqq, PISTOL_R['thumb'], PISTOL_R['front'], PISTOL_R['centre'], PISTOL_HOLE, left=True)
        elif self.s.cls == 'pistol':
            lw, lq = grip_hand(wp, wq, PISTOL_L['thumb'], PISTOL_L['front'], PISTOL_L['centre'], PISTOL_HOLE, left=True)
        else:
            lw, lq = self.left_rest(wp, wq)
        if left is not None: lw, lq = left
        two_bone(RIG, p, 'UpperArm_L', 'LowerArm_L', 'Hand_L', lw, np.array([-0.8, -0.9, -0.1]), end_rot=lq, cache=cache)
        return p

    def P(self, dt=(0, 0, 0), dr=(0, 0, 0), dtL=(0, 0, 0), drL=(0, 0, 0), **kw):
        wt, wr = self.W(dt, dr)
        wl = self.W(dtL, (drL[0], -drL[1], -drL[2]), left=True) if self.s.cls == 'dual' else None
        return self.pose(wt, wr, wl=wl, **kw)

def frames(n, fn): return [fn(i, i/max(n, 1)) for i in range(n + 1)]

# ------------------------------------------------------------------ animations (return frames, extra channel fn)
def a_idle(F):
    return frames(60, lambda i, u: F.P((0.002*math.cos(2*math.pi*u), 0.003*math.sin(2*math.pi*u), 0),
                                       (0.6*math.sin(2*math.pi*u), 0.4*math.cos(2*math.pi*u), 0),
                                       (0.002*math.sin(2*math.pi*u), 0.003*math.cos(2*math.pi*u), 0)))
def a_walk(F):
    def f(i, u):
        s = math.sin(2*math.pi*u); s2 = math.sin(4*math.pi*u)
        return F.P((0.012*s, -0.008*abs(s2), 0), (1.2*s2, 1.5*s, -1.5*s), (0.012*s, -0.008*abs(s2), 0), (1.2*s2, 1.5*s, -1.5*s))
    return frames(30, f)
def a_run(F):
    heavy = F.s.cls in ('mg', 'sniper', 'shotgun', 'rifle')
    def f(i, u):
        s = math.sin(2*math.pi*u); s2 = math.sin(4*math.pi*u)
        if F.s.cls in ('pistol', 'dual'):
            return F.P((0.0, -0.06 - 0.012*abs(s2), 0.05), (-25 + 3*s2, 8 + 3*s, 6*s), (0.0, -0.06 - 0.012*abs(s2), 0.05), (-25 + 3*s2, 8 + 3*s, 6*s))
        return F.P((-0.03 + 0.02*s, -0.05 - 0.015*abs(s2), 0.04), (-12 + 3*s2, 28 + 3*s, 22 + 4*s))
    return frames(21, f)
def a_draw(F):
    return frames(18, lambda i, u: F.P((0.04*(1 - ease(u)), -0.25*(1 - ease(u)), 0.06*(1 - ease(u))), (-50*(1 - ease(u)), 0, 25*(1 - ease(u))),
                                       (-0.04*(1 - ease(u)), -0.25*(1 - ease(u)), 0.06*(1 - ease(u))), (-50*(1 - ease(u)), 0, 25*(1 - ease(u)))))
def a_inspect(F):
    n = int(2.6*FPS)
    def f(i, u):
        t = i/FPS
        k1 = float(track([(0, [0]), (0.5, [1]), (1.2, [1]), (1.6, [0])], t)[0]); k2 = float(track([(1.3, [0]), (1.7, [1]), (2.2, [1]), (2.6, [0])], t)[0])
        return F.P((-0.06*k1 - 0.03*k2, 0.03*k1 + 0.02*k2, 0.04*k1), (8*k1 - 25*k2, -35*k1 + 10*k2, 55*k1 + 5*k2),
                   (0.03*k1, 0.02*k1, 0.02*k1), (5*k1, 20*k1, -30*k1))
    return frames(n, f)

KICK = {'pistol': (0.03, 9), 'dual': (0.03, 9), 'smg': (0.025, 3), 'rifle': (0.035, 4), 'sniper': (0.06, 10), 'shotgun': (0.07, 12), 'mg': (0.03, 3)}

def a_fire(F, left=False, N=None):
    """returns frames, extra(fn(node_ids)->channels)"""
    s = F.s; kick, rise = KICK[s.cls]
    if s.action == 'revolver': kick, rise = 0.04, 14
    dur = {'pump': 0.75, 'bolt': 1.15}.get(s.action, 0.25)
    n = int(dur*FPS); fr = []; pump_t = []; bolt_t = []
    for i in range(n + 1):
        t = i/FPS
        k = t/0.03 if t < 0.03 else math.exp(-(t - 0.03)/0.06)
        if s.action == 'pump' and t > 0.2:
            pk = float(track([(0.22, [0]), (0.4, [1]), (0.6, [0])], t)[0])
            wt, wr = F.W((0, 0.006*k, kick*k + 0.01*pk), (rise*k + 3*pk, 0, -1.5*k))
            p0 = F.pose(wt, wr); wp, wq = RIG.world(p0, 'WeaponSocket', {})
            lq, lf = hand_rot(wq, F.lf); lw = wp + quat_rot(wq, F.lg + np.array([0, 0, -0.08*pk])) - lf*0.05
            fr.append(F.pose(wt, wr, left=(lw, lq))); pump_t.append(-0.08*pk); continue
        if s.action == 'bolt' and t > 0.25:
            bk = float(track([(0.3, [0]), (0.45, [1]), (0.6, [1]), (0.75, [2]), (0.95, [0])], t)[0])
            cant = float(track([(0.25, [0]), (0.4, [1]), (0.85, [1]), (1.1, [0])], t)[0])
            wt, wr = F.W((0, 0.006*k - 0.02*cant, kick*k), (rise*k - 4*cant, 0, -12*cant))
            p0 = F.pose(wt, wr); wp, wq = RIG.world(p0, 'WeaponSocket', {})
            if bk > 0.01:
                lift = min(bk, 1.0); pull = max(0.0, bk - 1.0)
                bolt_local = np.array(s.parts['Bolt'][1]) + np.array([-0.035, 0.012*lift, -0.07*pull])
                rq, rf = hand_rot(wq, (0.2, -0.9, 0.4))
                rw = wp + quat_rot(wq, bolt_local) - rf*0.06
                fr.append(F.pose(wt, wr, right=(rw, rq))); bolt_t.append((lift, pull)); continue
            fr.append(p0); bolt_t.append((0, 0)); continue
        if s.cls == 'dual' and left:
            fr.append(F.P(dtL=(0, 0.006*k, kick*k), drL=(rise*k, 0, 1.5*k)))
        else:
            fr.append(F.P((0, 0.006*k, kick*k), (rise*k, 0, -1.5*k)))
        if s.action == 'pump': pump_t.append(0.0)
        if s.action == 'bolt': bolt_t.append((0, 0))
    def extra(ids):
        ch = []; times = np.arange(n + 1)/FPS
        if 'Pump' in ids and s.action == 'pump':
            base = np.array(s.parts['Pump'][1]); ch.append((ids['Pump'], 'translation', times, np.array([base + [0, 0, d] for d in pump_t])))
        if 'Bolt' in ids and s.action == 'bolt':
            base = np.array(s.parts['Bolt'][1])
            ch.append((ids['Bolt'], 'translation', times, np.array([base + [0, 0.012*l, -0.07*p] for l, p in bolt_t])))
            ch.append((ids['Bolt'], 'rotation', times, np.array([quat_euler(z=-70*l) for l, p in bolt_t])))
        if 'Cylinder' in ids:
            ch.append((ids['Cylinder'], 'rotation', times, np.array([quat_euler(z=60*min(1, t/0.12)) if t < 0.12 else quat_euler(z=0) for t in times])))
        return ch
    return fr, extra

def follow_mag(F, frs, times, t_grab, t_insert, mag_t):
    """Magazine node local translation/rotation so it rides in the left hand between grab and insert"""
    T, Rr = [], []; ref = None
    for p, t in zip(frs, times):
        c = {}
        wp, wq = RIG.world(p, 'WeaponSocket', c); hp, hq = RIG.world(p, 'Hand_L', c)
        if t < t_grab or t > t_insert or ref is None:
            if ref is None and t >= t_grab:
                magW = wp + quat_rot(wq, mag_t)
                ref = (quat_rot(quat_inv(hq), magW - hp), quat_mul(quat_inv(hq), wq))
            if t < t_grab or t > t_insert:
                T.append(np.array(mag_t, float)); Rr.append(ID); continue
        magW = hp + quat_rot(hq, ref[0]); mq = quat_mul(hq, ref[1])
        T.append(quat_rot(quat_inv(wq), magW - wp)); Rr.append(quat_norm(quat_mul(quat_inv(wq), mq)))
    return np.array(T), np.array(Rr)

def a_reload(F):
    s = F.s
    if s.reload == 'shell': return None
    if s.reload == 'dual':
        n = int(2.2*FPS)
        def f(i, u):
            t = i/FPS; k = float(track([(0, [0]), (0.35, [1]), (1.8, [1]), (2.2, [0])], t)[0])
            return F.P((0.04*k, -0.22*k, 0.05*k), (-35*k, 0, -20*k), (-0.04*k, -0.22*k, 0.05*k), (-35*k, 0, -20*k))
        return frames(n, f), (lambda ids: [])
    dur = {'pistol': 1.6, 'smg': 1.9, 'rifle': 2.1, 'sniper': 2.6, 'mg': 3.4, 'shotgun': 2.0}.get(s.cls, 2.0)
    if s.reload == 'revolver': dur = 2.4
    n = int(dur*FPS); sc = dur/2.1; times = np.arange(n + 1)/FPS
    frs = []
    mag_t = np.array(s.mag_t, float) if s.mag is not None else np.array([0, -0.05, 0.05])
    for i in range(n + 1):
        tt = i/FPS
        cant = float(track([(0, [0]), (0.3*sc, [1]), (1.7*sc, [1]), (2.0*sc, [0])], tt)[0])
        if s.reload == 'box':
            wt, wr = F.W((-0.02*cant, 0.02*cant, 0.04*cant), (6*cant, -12*cant, 12*cant))
        else:
            wt, wr = F.W((-0.03*cant, -0.03*cant, 0.03*cant), (10*cant, -8*cant, 30*cant))
        p0 = F.pose(wt, wr); wp, wq = RIG.world(p0, 'WeaponSocket', {})
        _, lf = hand_rot(wq, F.lf); grip, lq = F.left_rest(wp, wq)
        magW = wp + quat_rot(wq, mag_t) + quat_rot(wq, np.array([0.03, -0.03, 0.0])) - lf*0.03
        off = magW + np.array([-0.1, -0.35, 0.08])
        if s.reload == 'box':
            cover = wp + quat_rot(wq, np.array([0.0, 0.11, 0.05]))
            lw = track([(0, grip), (0.35*sc, cover), (0.6*sc, cover + np.array([0, 0.05, 0.02])), (0.8*sc, magW), (1.05*sc, off),
                        (1.3*sc, off), (1.55*sc, magW), (1.7*sc, cover), (1.85*sc, cover + np.array([0, -0.02, 0])), (2.05*sc, grip), (2.1*sc, grip)], tt)
        else:
            lw = track([(0, grip), (0.3*sc, magW), (0.55*sc, off), (0.95*sc, off), (1.25*sc, magW),
                        (1.4*sc, magW + np.array([0, 0.025, 0])), (1.55*sc, magW), (1.85*sc, grip), (2.1*sc, grip)], tt)
        frs.append(F.pose(wt, wr, left=(lw, quat_mul(quat_euler(z=-40*cant), lq))))
    sc_ = sc
    def extra(ids):
        ch = []
        if 'Magazine' in ids:
            t_grab = (0.3 if s.reload != 'box' else 0.8)*sc_; t_ins = (1.25 if s.reload != 'box' else 1.55)*sc_
            T, Rr = follow_mag(F, frs, times, t_grab, t_ins, mag_t)
            ch.append((ids['Magazine'], 'translation', times, T)); ch.append((ids['Magazine'], 'rotation', times, Rr))
        if 'Cylinder' in ids:
            ch.append((ids['Cylinder'], 'rotation', times, np.array([quat_euler(z=720*ease((t - 1.6*sc_)/0.4)) if t > 1.6*sc_ else ID for t in times])))
            base = np.array(s.parts['Cylinder'][1])
            ch.append((ids['Cylinder'], 'translation', times, np.array([base + [0.03*float(track([(0.2, [0]), (0.4, [1]), (1.5, [1]), (1.7, [0])], t)[0]), 0, 0] for t in times])))
        return ch
    return frs, extra

def a_shell(F, part):
    """shotgun tube reload in three clips: start / one shell (loop) / end"""
    s = F.s
    if part == 'start':
        n = int(0.35*FPS)
        return frames(n, lambda i, u: F.P((0.0, 0.02*ease(u), 0.02*ease(u)), (8*ease(u), 0, -25*ease(u)))), 'hide'
    if part == 'end':
        n = int(0.6*FPS) if s.action == 'pump' else int(0.35*FPS); out = []; pt = []
        for i in range(n + 1):
            t = i/FPS; k = 1 - ease(min(1, t/0.3))
            wt, wr = F.W((0.0, 0.02*k, 0.02*k), (8*k, 0, -25*k))
            if s.action == 'pump' and t > 0.25:
                pk = float(track([(0.25, [0]), (0.4, [1]), (0.6, [0])], t)[0])
                p0 = F.pose(wt, wr); wp, wq = RIG.world(p0, 'WeaponSocket', {})
                lq, lf = hand_rot(wq, F.lf); lw = wp + quat_rot(wq, F.lg + np.array([0, 0, -0.08*pk])) - lf*0.05
                out.append(F.pose(wt, wr, left=(lw, lq))); pt.append(-0.08*pk)
            else:
                out.append(F.pose(wt, wr)); pt.append(0.0)
        return out, ('pump', pt)
    n = int(0.55*FPS); out = []
    port_l = np.array(s.empties.get('ShellPort', (0, 0.01, 0.08)))
    for i in range(n + 1):
        t = i/FPS
        wt, wr = F.W((0.0, 0.02, 0.02), (8, 0, -25))
        p0 = F.pose(wt, wr); wp, wq = RIG.world(p0, 'WeaponSocket', {})
        lq, lf = hand_rot(wq, F.lf); grip = wp + quat_rot(wq, F.lg) - lf*0.05
        port = wp + quat_rot(wq, port_l + np.array([0.0, -0.04, -0.03])) - lf*0.03
        belt = np.array([-0.05, -0.45, -0.25])
        lw = track([(0, grip), (0.15, belt), (0.32, port), (0.42, port + quat_rot(wq, np.array([0, 0.02, 0.04]))), (0.55, grip)], t)
        out.append(F.pose(wt, wr, left=(lw, quat_mul(quat_euler(x=-30), lq))))
    return out, 'shell'

# ------------------------------------------------------------------ file assembly
def const_ch(node, path, val, n=2):
    return (node, path, np.array([0.0, 0.1]), np.array([val, val], float))

def build_fp(team, s, anims, skin_style):
    fist = PISTOL_FIST if s.cls in ('pistol', 'dual') or 'foregrip' in s.fp else None
    g = GLB(); A.materials(g)
    g.define_material('cloth', rough=0.92); g.define_material('gear', rough=0.72); g.define_material('skin', rough=0.6)
    node_of = {}
    for name, par, off in BONES:
        rot = FLIP if name in ('WeaponSocket', 'WeaponSocket_L') else None
        node_of[name] = g.node(name, t=off, r=rot)
    for name, par, off in BONES:
        if par is not None: g.add_children(node_of[par], [node_of[name]])
    ibms = [np.linalg.inv(mat4(RIG.rest_world(n))) for n in RIG.names]
    skin = g.skin([node_of[n] for n in RIG.names], ibms, skeleton=node_of['Root'])
    arms = g.node('Arms', mesh=g.mesh_from_builder(f'fp_arms_{team}', build_mesh(skin_style, fist), skinned=True), skin=skin)
    kids, mag, parts = A.add_weapon_nodes(g, s)
    wroot = g.node(f'Weapon_{s.id}', children=kids, extras=A.spec_extras(s)); g.add_children(node_of['WeaponSocket'], [wroot])
    ids = dict(parts)
    if mag is not None: ids['Magazine'] = mag
    if s.left is not None:
        lg = g.node(f'Weapon_{s.id}_L', mesh=g.mesh_from_builder(f'{s.id}_left', s.left)); g.add_children(node_of['WeaponSocket_L'], [lg])
    shell = None
    if s.reload == 'shell':
        sb = Builder(); sb.cyl((0, -0.06, 0.0), (0, -0.06, 0.065), 0.0095, hexc('#b3261e'), seg=8, mat='poly')
        sb.cyl((0, -0.06, -0.012), (0, -0.06, 0.0), 0.0098, BRASS_C, seg=8, mat='metal')
        shell = g.node('Shell', mesh=g.mesh_from_builder('shell', sb), t=(0.0, 0.0, 0.0), s=(1e-4, 1e-4, 1e-4))
        g.add_children(node_of['Hand_L'], [shell])
    defaults = []
    if mag is not None:
        defaults += [const_ch(mag, 'translation', s.mag_t), const_ch(mag, 'rotation', ID)]
    for pn, pidx in parts.items():
        defaults += [const_ch(pidx, 'translation', s.parts[pn][1]), const_ch(pidx, 'rotation', ID)]
    if shell is not None: defaults.append(const_ch(shell, 'scale', (1e-4, 1e-4, 1e-4)))
    names = []
    for nm, (fr, extra) in anims.items():
        ex = extra(ids) if callable(extra) else []
        if isinstance(extra, tuple) and extra[0] == 'pump' and 'Pump' in ids:
            times = np.arange(len(fr))/FPS
            ex = [(ids['Pump'], 'translation', times, np.array([np.array(s.parts['Pump'][1]) + [0, 0, d] for d in extra[1]]))]
        if extra == 'shell' and shell is not None:
            times = np.arange(len(fr))/FPS
            ex = [(shell, 'scale', times, np.array([[1, 1, 1] if 0.13 < t < 0.4 else [1e-4]*3 for t in times], float))]
        targeted = {(c[0], c[1]) for c in ex}
        ex += [d for d in defaults if (d[0], d[1]) not in targeted]
        bake(g, RIG, node_of, nm, fr, FPS, ('WeaponSocket', 'WeaponSocket_L'), extra=ex); names.append(nm)
    root = g.node(f'FP_{team}_{s.id}', children=[node_of['Root'], arms],
                  extras={'team': team, 'weapon': s.id, 'name': s.label, 'class': s.cls, 'space': 'camera (looks -Z)', 'clips': names})
    d = f'{OUT}/{team}'; os.makedirs(d, exist_ok=True)
    path = f'{d}/{s.id}.glb'; g.save(path, [root]); return path

BRASS_C = hexc('#b08d3c')

def gun_anims(s):
    F = FP(s); an = {}
    an['Idle'] = (a_idle(F), None); an['Walk'] = (a_walk(F), None); an['Run'] = (a_run(F), None)
    an['Draw'] = (a_draw(F), None); an['Inspect'] = (a_inspect(F), None)
    an['Fire'] = a_fire(F)
    if s.cls == 'dual': an['FireLeft'] = a_fire(F, left=True)
    if s.reload == 'shell':
        st, _ = a_shell(F, 'start'); an['ReloadStart'] = (st, None)
        sh, tag = a_shell(F, 'shell'); an['ReloadShell'] = (sh, 'shell')
        en, tag2 = a_shell(F, 'end'); an['ReloadEnd'] = (en, tag2)
    else:
        an['Reload'] = a_reload(F)
    return an

# ------------------------------------------------------------------ knife & grenades: reuse the dedicated modules' frames
def knife_grenade_anims(kind):
    import fp_knife, fp_grenade
    fp_knife.RIG = RIG; fp_grenade.RIG = RIG
    import rig as rigmod
    if kind == 'knife':
        return {'Idle': (fp_knife.a_idle(), None), 'Walk': (fp_knife.a_walk(), None), 'Run': (fp_knife.a_run(), None),
                'Draw': (fp_knife.a_draw(), None), 'Slash': (fp_knife.slash(+1), None), 'Slash2': (fp_knife.slash(-1), None),
                'Stab': (fp_knife.a_stab(), None), 'Inspect': (fp_knife.a_inspect(), None)}
    th, rel = fp_grenade.a_throw(); lb, rel2 = fp_grenade.a_lob()
    def hide(rel_t):
        def f(ids_):
            return [('__SOCKET__', rel_t)]
        return f
    return {'Idle': (fp_grenade.a_idle(), None), 'Walk': (fp_grenade.a_walk(), None), 'Run': (fp_grenade.a_run(), None),
            'Draw': (fp_grenade.a_draw(), None), 'PullPin': (fp_grenade.a_pullpin(), None),
            'Throw': (th, ('release', rel)), 'Lob': (lb, ('release', rel2))}

def build_fp_special(team, s, anims, skin_style, rest_t, rest_r, fist=None):
    """knife / grenade files (weapon socket hides itself at release for throws)"""
    g = GLB(); A.materials(g)
    g.define_material('cloth', rough=0.92); g.define_material('gear', rough=0.72); g.define_material('skin', rough=0.6)
    node_of = {}
    for name, par, off in BONES:
        if name == 'WeaponSocket': node_of[name] = g.node(name, t=rest_t, r=rest_r)
        else: node_of[name] = g.node(name, t=off, r=FLIP if name == 'WeaponSocket_L' else None)
    for name, par, off in BONES:
        if par is not None: g.add_children(node_of[par], [node_of[name]])
    ibms = [np.linalg.inv(mat4(RIG.rest_world(n))) for n in RIG.names]
    skin = g.skin([node_of[n] for n in RIG.names], ibms, skeleton=node_of['Root'])
    arms = g.node('Arms', mesh=g.mesh_from_builder(f'fp_arms_{team}', build_mesh(skin_style, fist), skinned=True), skin=skin)
    kids, mag, parts = A.add_weapon_nodes(g, s)
    wroot = g.node(f'Weapon_{s.id}', children=kids, extras=A.spec_extras(s)); g.add_children(node_of['WeaponSocket'], [wroot])
    ws = node_of['WeaponSocket']; names = []; extras_info = {}
    pin = parts.get('PinRing')
    for nm, (fr, tag) in anims.items():
        times = np.arange(len(fr))/FPS
        if isinstance(tag, tuple) and tag[0] == 'release':
            ex = [(ws, 'scale', times, np.array([[1, 1, 1] if t < tag[1] else [1e-4]*3 for t in times], float))]
            extras_info[nm] = tag[1]
        else:
            ex = [(ws, 'scale', np.array([0.0, 0.1]), np.ones((2, 3)))]
        if pin is not None:
            base = s.parts['PinRing'][1]
            if nm == 'PullPin':
                ex.append((pin, 'scale', times, np.array([[1, 1, 1] if t < 0.42 else [1e-4]*3 for t in times], float)))
            elif nm in ('Throw', 'Lob'):
                ex.append((pin, 'scale', np.array([0.0, 0.1]), np.full((2, 3), 1e-4)))
            else:
                ex.append((pin, 'scale', np.array([0.0, 0.1]), np.ones((2, 3))))
        bake(g, RIG, node_of, nm, fr, FPS, ('WeaponSocket',), extra=ex); names.append(nm)
    ex = {'team': team, 'weapon': s.id, 'name': s.label, 'class': s.cls, 'space': 'camera (looks -Z)', 'clips': names}
    if extras_info: ex['release_time'] = extras_info; ex['pin_pull_time'] = 0.42
    if s.cls == 'knife': ex['hit_time'] = {'Slash': 0.16, 'Slash2': 0.16, 'Stab': 0.36}
    root = g.node(f'FP_{team}_{s.id}', children=[node_of['Root'], arms], extras=ex)
    d = f'{OUT}/{team}'; os.makedirs(d, exist_ok=True)
    path = f'{d}/{s.id}.glb'; g.save(path, [root]); return path

def main(only=None):
    import fp_knife, fp_grenade
    for team, style in TEAMS.items():
        for f in A.GUNS:
            s = f()
            if only and s.id not in only: continue
            p = build_fp(team, s, gun_anims(s), style); print(p, os.path.getsize(p))
        if only and 'dao' not in only and not any(o.startswith('luu') for o in only): continue
        k = A.knife(); p = build_fp_special(team, k, knife_grenade_anims('knife'), style, fp_knife.BASE_T, fp_knife.KR(), fp_knife.FIST); print(p, os.path.getsize(p))
        gan = knife_grenade_anims('grenade')
        for gf in A.OTHERS[1:5]:
            s = gf(); p = build_fp_special(team, s, gan, style, fp_grenade.BASE_T, fp_grenade.GR(), fp_grenade.NADE_FIST); print(p, os.path.getsize(p))

if __name__ == '__main__':
    main(sys.argv[1:] or None)

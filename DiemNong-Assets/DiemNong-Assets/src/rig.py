"""Tiny FK/IK rig used to bake animations into glTF channels."""
import numpy as np
from glb import *

class Rig:
    def __init__(self, bones):
        # bones: list of (name, parent, offset)
        self.names = [b[0] for b in bones]
        self.parent = {b[0]: b[1] for b in bones}
        self.offset = {b[0]: np.asarray(b[2], float) for b in bones}
        self.index = {n: i for i, n in enumerate(self.names)}

    def rest_world(self, name):
        p = self.offset[name].copy(); q = self.parent[name]
        while q is not None:
            p += self.offset[q]; q = self.parent[q]
        return p

    def world(self, pose, name, cache=None):
        """returns (pos, quat) world for bone given pose {name: {'r':q, 't':t}}"""
        if cache is not None and name in cache: return cache[name]
        par = self.parent[name]
        lt = pose.get(name, {}).get('t', self.offset[name])
        lr = pose.get(name, {}).get('r', np.array([0, 0, 0, 1.0]))
        if par is None:
            res = (np.asarray(lt, float), np.asarray(lr, float))
        else:
            pp, pq = self.world(pose, par, cache)
            res = (pp + quat_rot(pq, lt), quat_norm(quat_mul(pq, lr)))
        if cache is not None: cache[name] = res
        return res

def basis_quat(y_axis, x_hint):
    Y = np.asarray(y_axis, float); Y /= np.linalg.norm(Y)
    X = np.asarray(x_hint, float); X = X - Y*np.dot(X, Y)
    if np.linalg.norm(X) < 1e-6:
        X = np.cross(Y, [0, 0, 1]) if abs(Y[2]) < 0.9 else np.cross(Y, [1, 0, 0])
    X /= np.linalg.norm(X); Z = np.cross(X, Y)
    return quat_from_basis(X, Y, Z)

def two_bone(rig, pose, b1, b2, b3, target, pole, end_rot=None, cache=None):
    """Solve b1(upper) b2(lower) so that b3 origin reaches target (world). pole = world point for joint direction.
    Writes local rotations into pose. end_rot = desired world quat of b3 (None -> follow b2)."""
    cache = {} if cache is None else cache
    par = rig.parent[b1]
    pp, pq = rig.world(pose, par, cache)
    S = pp + quat_rot(pq, rig.offset[b1])
    a = np.linalg.norm(rig.offset[b2]); b = np.linalg.norm(rig.offset[b3])
    T = np.asarray(target, float)
    dv = T - S; d = np.linalg.norm(dv)
    d = np.clip(d, abs(a - b) + 1e-4, a + b - 1e-4)
    dirv = dv/np.linalg.norm(dv)
    pv = np.asarray(pole, float) - S
    n = pv - dirv*np.dot(pv, dirv)
    if np.linalg.norm(n) < 1e-6: n = np.cross(dirv, [1, 0, 0])
    n /= np.linalg.norm(n)
    cosA = (a*a + d*d - b*b)/(2*a*d); sinA = np.sqrt(max(0, 1 - cosA*cosA))
    E = S + a*(cosA*dirv + sinA*n)
    Tc = S + dirv*d
    u = (E - S)/a; l = (Tc - E)/np.linalg.norm(Tc - E)
    hinge = np.cross(n, dirv); hinge /= np.linalg.norm(hinge)
    q1w = basis_quat(-u, hinge); q2w = basis_quat(-l, hinge)
    pose.setdefault(b1, {})['r'] = quat_mul(quat_inv(pq), q1w)
    pose.setdefault(b2, {})['r'] = quat_mul(quat_inv(q1w), q2w)
    if end_rot is not None:
        pose.setdefault(b3, {})['r'] = quat_mul(quat_inv(q2w), end_rot)
    else:
        pose.setdefault(b3, {})['r'] = np.array([0, 0, 0, 1.0])
    for k in (b1, b2, b3):
        cache.pop(k, None)
    return E

def bake(g, rig, node_of, name, frames, fps=30, trans_bones=(), extra=None):
    """frames: list of pose dicts. Writes rotation channels for every bone and translation for trans_bones."""
    n = len(frames)
    times = np.arange(n)/fps
    chans = []
    for bn in rig.names:
        qs = []
        prev = None
        for p in frames:
            q = np.asarray(p.get(bn, {}).get('r', [0, 0, 0, 1.0]), float)
            q = quat_norm(q)
            if prev is not None and np.dot(prev, q) < 0: q = -q
            qs.append(q); prev = q
        chans.append((node_of[bn], 'rotation', times, np.array(qs)))
        if bn in trans_bones:
            ts = [p.get(bn, {}).get('t', rig.offset[bn]) for p in frames]
            chans.append((node_of[bn], 'translation', times, np.array(ts, float)))
    chans += list(extra or [])
    g.animation(name, chans)

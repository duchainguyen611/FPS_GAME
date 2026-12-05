import sys, glob, os
from preview import *
from PIL import Image, ImageDraw
LIB = load('/home/claude/out/characters/tp_animations.glb')
def char_tris(path, anim, t, weapon=None, left=None):
    j,b = load(path); validate(j,b)
    A = sample_lib(LIB[0], LIB[1], anim, t, j) if anim else {}
    T,C = triangles(j,b,anim=A)
    import preview as PV
    info = dict(PV.TEXINFO)
    W = world_mats(j, A)
    for wp, sock in ((weapon,'WeaponSocket'),(left,'WeaponSocket_L')):
        if not wp: continue
        si=[i for i,n in enumerate(j['nodes']) if n['name']==sock][0]
        wj,wb=load(wp); WT,WC=triangles(wj,wb, hide=lambda n:n=='LeftGun')
        P=np.c_[WT.reshape(-1,3),np.ones(len(WT)*3)]@W[si].T
        T=np.concatenate([T,P[:,:3].reshape(-1,3,3)]); C=np.concatenate([C,WC])
    n0 = info['n']; extra = len(T) - n0
    PV.TEXINFO.clear(); PV.TEXINFO.update(uvs=np.concatenate([info['uvs'], np.zeros((extra,3,2),np.float32)]),
        tid=np.concatenate([info['tid'], np.full(extra,-1)]), texs=info['texs'], n=len(T))
    return T,C

"""Retarget the index-finger mesh in the authored idle pose; keep original skinning and clips."""
import copy
import json
import struct
from pathlib import Path

import numpy as np
from scipy.spatial.transform import Rotation

ROOT = Path(__file__).resolve().parents[2] / 'public/assets/fp'
PISTOLS = 'glock18 usp_s p250 cz75 p2000 five_seven dual_berettas deagle r8 tec9'.split()


def reshape_segment(points, normals, start, end, towards):
    # Preserve cross-section, face winding and the glove's existing vertex colours.
    center = points.mean(axis=0)
    _, axes = np.linalg.eigh(np.cov((points - center).T))
    axis = axes[:, -1]
    if axis @ towards < 0:
        axis = -axis
    destination = end - start
    length = np.linalg.norm(destination)
    target = destination / length
    turn = Rotation.align_vectors([target], [axis])[0].as_matrix()
    span = np.ptp(points @ axis)
    linear = turn @ (np.eye(3) + (length / span - 1) * np.outer(axis, axis))
    transformed = normals @ np.linalg.inv(linear)
    return (points-center) @ linear.T + (start+end)/2, transformed / np.linalg.norm(transformed, axis=1)[:, None]


def build(source, weapon):
    raw = source.read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20+size])
    data = bytearray(raw[28+size:])
    nodes = doc['nodes']
    ids = {n['name']: i for i,n in enumerate(nodes)}

    def attribute(index):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        width = {'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        dtype = {5126:'<f4',5123:'<u2',5121:'u1'}[a['componentType']]
        return np.frombuffer(data, dtype=dtype, count=a['count']*width,
                             offset=view.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,width)

    idle = next(c for c in doc['animations'] if c['name']=='Idle')
    pose = copy.deepcopy(nodes)
    for ch in idle['channels']:
        key = ch['target']
        pose[key['node']][key['path']] = attribute(idle['samplers'][ch['sampler']]['output'])[0]
    worlds = {}

    def visit(i, parent):
        n = pose[i]
        local = np.eye(4)
        local[:3,:3] = Rotation.from_quat(n.get('rotation',[0,0,0,1])).as_matrix() @ np.diag(n.get('scale',[1]*3))
        local[:3,3] = n.get('translation',[0]*3)
        worlds[i] = parent @ local
        for child in n.get('children',[]):
            visit(child,worlds[i])
    for root in doc['scenes'][0]['nodes']:
        visit(root,np.eye(4))

    skin = doc['skins'][0]
    arms = doc['meshes'][nodes[ids['Arms']]['mesh']]
    gear = next(p for p in arms['primitives'] if doc['materials'][p['material']]['name']=='gear')['attributes']
    positions,normals,joints = (attribute(gear[k]) for k in ('POSITION','NORMAL','JOINTS_0'))
    for side in (['R','L'] if weapon=='dual_berettas' else ['R']):
        hand = ids['Hand_'+side]
        joint = skin['joints'].index(hand)
        socket = ids['WeaponSocket' if side=='R' else 'WeaponSocket_L']
        matrix = np.linalg.inv(worlds[socket]) @ worlds[hand] @ attribute(skin['inverseBindMatrices'])[joint].reshape(4,4).T
        rot, origin = matrix[:3,:3], matrix[:3,3]
        indices = np.flatnonzero(joints[:,0]==joint)
        if len(indices)!=288:
            raise ValueError(f'Unexpected glove topology: {source}')
        # Each digit has two box segments, 24 face vertices each. Left glove is mirrored.
        first = 168 if side=='R' else 24
        pieces = [indices[first:first+24],indices[first+24:first+48]]
        sign = -1 if side=='R' else 1
        start = np.array([sign*0.045,-0.012,-0.03])
        knuckle = np.array([sign*0.021,-0.009,0.027])
        tip = np.array([sign*0.002,-0.008,0.031])
        for verts,p0,p1,direction in zip(pieces,[start,knuckle],[knuckle,tip],[[0,0,1],[-sign,0,0]]):
            p,n = reshape_segment(positions[verts]@rot.T+origin,normals[verts]@rot.T,p0,p1,direction)
            positions[verts] = (p-origin)@np.linalg.inv(rot).T
            normals[verts] = n@np.linalg.inv(rot).T
    pos_attr=doc['accessors'][gear['POSITION']]
    pos_attr.update(min=positions.min(axis=0).tolist(),max=positions.max(axis=0).tolist())

    # Bring the support palm around the single grip. Preserve the release and travel in reload/inspect.
    if weapon!='dual_berettas':
        shoulder = nodes[ids['UpperArm_L']]
        shoulder['translation'] = (np.array(shoulder['translation'])+[0.031,0.007,0.016]).tolist()
    else:
        # Translate each arm and its animated prop together, including the alternate firing clip.
        root = nodes[ids['Root']]
        for side, dx in [('R',-0.038),('L',0.038)]:
            children = [ids['UpperArm_'+side],ids['WeaponSocket' if side=='R' else 'WeaponSocket_L']]
            root['children'] = [i for i in root['children'] if i not in children]+[len(nodes)]
            nodes.append(dict(name='PairedGrip_'+side,translation=[dx,0,0],children=children))
    header = json.dumps(doc,separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    dest=source.with_name(weapon+'_v4.glb')
    dest.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(data),len(header),0x4E4F534A)+header+
                     struct.pack('<II',len(data),0x004E4942)+data)


if __name__=='__main__':
    for outfit in ('police','thief'):
        for weapon in PISTOLS:
            build(ROOT/outfit/(weapon+'_v3.glb'),weapon)

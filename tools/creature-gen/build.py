"""Dựng mô hình quái / Chiến Giáp: python build.py <con|all> [--out thư mục] [--xem thư mục ảnh] [--fp]
Khối đa giác (forge.py) → che khuất từng đỉnh (Blender, tia ngắn) → GLB ba lưới `tp` (cả người), `far` (bản nhẹ khi đứng xa) và `fp` (hai tay, chia mịn hơn).
Màu, nhám, kim loại, tự sáng nằm trên đỉnh, không có ảnh bề mặt nên nhìn gần không nhòe."""
import json, os, struct, subprocess, sys, tempfile, time
import numpy as np
import beasts, forge
try:
    import heroes
    HEROES = heroes.HEROES
except Exception as e:
    print('Chưa nạp được heroes.py:', e)
    HEROES = {}
BLENDER = 'D:/Blender/blender.exe'
HERE = os.path.dirname(os.path.abspath(__file__))
ALL = {**beasts.BEASTS, **HEROES}


def build(name, kind):
    forge.DETAIL = {'fp': 1.5, 'far': .5}.get(kind, 1.)
    forge.CLAW = 1.45 if kind == 'fp' else 1.
    s = ALL[name]()
    if kind == 'fp':   # góc nhìn thứ nhất: bắp tay chỉ giữ ống trong, bỏ giáp vai và bắp thịt kẻo thành quả cầu ở góc màn hình
        s.parts = [p for p in s.parts if p.bone[:-2] in forge.ARMS and (p.bone[:-2] != 'UpperArm' or p.L[:, :, 1].min() < -.29)]
    return s.mesh()


def glb(path, meshes):
    blob, views, acc, ms, nodes = b'', [], [], [], []

    def put(a, ct, ty, target, norm=False, mm=False):
        nonlocal blob
        b = a.tobytes(); blob += b'\0' * (-len(blob) % 4)
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b), 'target': target, **({'byteStride': a.dtype.itemsize * a.shape[1]} if a.ndim == 2 else {})})
        blob += b
        acc.append({'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': ty, **({'normalized': True} if norm else {}), **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if mm else {})})
        return len(acc) - 1
    u8 = lambda a: np.round(np.clip(a, 0, 1) * 255).astype('u1')
    for n, (P, N, C, S, X, J, W, A) in meshes.items():
        cols = [np.round(P, 5).astype('<f4'), np.concatenate([np.round(N * 127), np.zeros((len(N), 1))], 1).astype('i1'), u8(np.concatenate([C, S[:, 2:]], 1)), u8(np.concatenate([S[:, :2], A[:, None], X[:, None]], 1)), J.astype('u1'), W.astype('u1')]
        key = np.concatenate([np.round(P * 20000).astype('<i4').view('u1').reshape(len(P), -1)] + [c.view('u1').reshape(len(P), -1) for c in cols[1:]], 1)
        _, first, inv = np.unique(key.view([('', key.dtype)] * key.shape[1]), return_index=True, return_inverse=True)
        cols, I = [c[first] for c in cols], inv.reshape(-1)
        at = {'POSITION': put(cols[0], 5126, 'VEC3', 34962, mm=True), 'NORMAL': put(cols[1], 5120, 'VEC3', 34962, True), '_TINT': put(cols[2], 5121, 'VEC4', 34962, True), '_SURF': put(cols[3], 5121, 'VEC4', 34962, True),
              'JOINTS_0': put(cols[4], 5121, 'VEC4', 34962), 'WEIGHTS_0': put(cols[5], 5121, 'VEC4', 34962, True)}
        small = len(first) < 65536
        k = put(I.astype('<u2' if small else '<u4'), 5123 if small else 5125, 'SCALAR', 34963)
        ms.append({'name': n, 'primitives': [{'attributes': at, 'indices': k}]}); nodes.append({'mesh': len(ms) - 1, 'name': n})
        print(f'  {n}: {len(first)} đỉnh, {len(I) // 3} tam giác')
    blob += b'\0' * (-len(blob) % 4)
    js = json.dumps({'asset': {'version': '2.0', 'generator': 'creature-gen'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': ms, 'buffers': [{'byteLength': len(blob)}], 'bufferViews': views, 'accessors': acc}, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob)
    print(f'  {path}: {os.path.getsize(path) // 1024} KB')


def main():
    a = sys.argv[1:]
    opt = lambda k: a[a.index(k) + 1] if k in a else None
    out, xem = opt('--out'), opt('--xem')
    names = list(ALL) if a[0] == 'all' else a[0].split(',')
    tmp = tempfile.mkdtemp(prefix='creature_')
    kinds = ['tp', 'far', 'fp'] if out else ['fp' if '--fp' in a else 'tp']
    M = {}
    for n in names:
        t = time.time()
        for k in kinds:
            M[n, k] = m = build(n, k)
            np.savez(f'{tmp}/{n}.{k}.npz', P=m[0], N=m[1], C=m[2], S=m[3])
        print(f'{n}: {" + ".join(str(len(M[n, k][0]) // 3) for k in kinds)} tam giác, {time.time() - t:.1f} s', flush=True)
    r = subprocess.run([BLENDER, '--background', '--factory-startup', '--python', f'{HERE}/build_blender.py', '--', tmp, xem or '-'], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if 'XONG' not in r.stdout:
        print(r.stdout[-2500:], r.stderr[-2500:]); sys.exit(1)
    if out:
        os.makedirs(out, exist_ok=True)
        for n in names:
            glb(f'{out}/{n}.glb', {k: (*M[n, k], np.load(f'{tmp}/{n}.{k}.ao.npy')) for k in kinds})
    for f in os.listdir(tmp):
        os.remove(f'{tmp}/{f}')
    os.rmdir(tmp)


main()

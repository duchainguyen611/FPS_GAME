"""Đổi Chiến Giáp tạc bằng SDF (heroes.py) thành lưới đa giác tô màu trên đỉnh, cùng kiểu với quái (forge.py): không ảnh bề mặt, nhìn gần vẫn nét.

Mỗi khối ra một lưới riêng nên ranh giới giữa hai khối là giao tuyến hình học, luôn sắc:
  1. lưới dày bám cạnh giáp (dual contouring), các nhát khoét đứng sau trong danh sách trừ thẳng vào khối;
  2. lớp vẽ (`paint`: viền, hoa văn trống, mạch sáng) cắt tam giác đúng đường biên rồi tách đỉnh, màu không lem;
  3. meshoptimizer (giam_luoi.mjs) dồn tam giác về cạnh, sai số theo cỡ khối;
  4. bỏ mặt chìm, lấy pháp tuyến từ chính SDF, cạnh vát lồi được làm sáng.
Lưới dày cất trong thư mục tạm, ba mức (cả người, bản xa, hai tay) dùng chung.
"""
import hashlib, os, subprocess, sys, tempfile
import numpy as np
import forge
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from sdf import BI, NEAR, surface_nets

HERE = os.path.dirname(os.path.abspath(__file__))
JOBS = 2
VERSION = 3   # tăng khi đổi cách dựng lưới dày (dense, sample, refine, slice_by) để bỏ bản cất tạm
# Theo forge.DETAIL: hệ số sai số (m trên mỗi m cỡ khối, nhỏ nhất, lớn nhất), quy đổi màu → mét, bỏ khối nhỏ hơn, số tam giác tối đa (mức 1.5 còn bị build.py bỏ bớt giáp vai, ra khoảng 22 nghìn)
LEVEL = {1.: dict(err=(.006, .00035, .0011), tint=.006, tiny=0., most=48000),
         1.5: dict(err=(.004, .00022, .0007), tint=.008, tiny=0., most=33000),
         .5: dict(err=(.035, .003, .008), tint=.02, tiny=.03, most=22000)}   # 10 nghìn thì sai số bị nới tới 9 lần: mất đao, loang vàng
TORSO = ('Hips', 'Spine', 'Chest')
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
TET = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], np.float32)


def batched(f, P, n=60000):
    return np.concatenate([f(P[i:i + n]) for i in range(0, len(P), n)]) if len(P) > n else f(P)


def touch(a, b):
    """Hai khối cùng xương hoặc hai xương liền nhau. Ở thế tạc khiên vai lấn vào vùng đầu, vào trận thì không, nên không được cắt hay che nhau."""
    return NEAR[BI[a.bone], BI[b.bone]]


def field(s, i):
    """Khoảng cách của riêng khối i (hệ xương), đã trừ các nhát khoét đứng sau nó; và danh sách nhát khoét chạm tới."""
    q = s.prims[i]
    cuts = [c for c in s.prims[i + 1:] if c.op == 'cut' and touch(c, q) and (c.lo < q.hi).all() and (c.hi > q.lo).all()]

    def g(L):
        L = L.astype(np.float32)
        d = q.f(L)[0]
        if cuts:
            P = L @ q.R.T + q.t
            for c in cuts:
                d = np.maximum(d, -c.f(c.local(P))[0])
        return d
    return g, cuts


def sample(g, lo, hi, h):
    """Trường trên lưới đều bước h, chỉ tính ở gần mặt."""
    for _ in range(4):
        H = max(float((hi - lo).max()) / 26, 4 * h)
        n = np.ceil((hi - lo) / H).astype(int)
        C = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3)
        near = C[np.abs(batched(g, lo + (C + .5) * H)) < 1.8 * H]
        if not len(near):
            return None
        a, b = lo + near.min(0) * H, lo + (near.max(0) + 1) * H
        done = ((b - a) > .85 * (hi - lo)).all()
        lo, hi = a, b
        if done:
            break
    lo = lo - 3 * h
    n = np.ceil((hi + 3 * h - lo) / h / 4).astype(int)
    C = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3)
    d = batched(g, lo + (C + .5) * 4 * h)
    D = np.repeat(np.repeat(np.repeat(np.where(d < 0, -.05, .05).astype(np.float32).reshape(n), 4, 0), 4, 1), 4, 2)
    D = np.pad(D, ((0, 1),) * 3, mode='edge')
    M = np.zeros(D.shape, bool)
    c = C[np.abs(d) < 1.8 * 4 * h] * 4
    for x in range(5):
        for y in range(5):
            for z in range(5):
                M[c[:, 0] + x, c[:, 1] + y, c[:, 2] + z] = True
    k = np.argwhere(M)
    D[M] = batched(g, lo + k * h)
    return lo, D


def grad(g, P, e=.0004):
    return unit(sum(k * batched(g, P + e * k)[:, None] for k in TET))


def tri(V, Q, g):
    """Tứ giác → hai tam giác theo đường chéo nằm sát mặt hơn (giữ đúng cạnh gập)."""
    a = np.abs(batched(g, (V[Q[:, 0]] + V[Q[:, 2]]) / 2)) <= np.abs(batched(g, (V[Q[:, 1]] + V[Q[:, 3]]) / 2))
    return np.concatenate([Q[a][:, [0, 1, 2]], Q[a][:, [0, 2, 3]], Q[~a][:, [0, 1, 3]], Q[~a][:, [1, 2, 3]]])


def refine(V, F, lab, near, size):
    """Chia đôi cạnh dài hơn `size` ở những chỗ `near` (đường biên màu chạy qua), lưới vẫn liền."""
    n = len(V)
    E = np.sort(F[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2), 1)
    u, inv = np.unique(E[:, 0].astype(np.int64) * n + E[:, 1], return_inverse=True)
    a, b = u // n, u % n
    ln = np.linalg.norm(V[a] - V[b], axis=1)
    m = (ln > size) & (np.minimum(near[a], near[b]) < ln * 1.1)
    if not m.any():
        return V, F, lab, False
    new = np.where(m, n + np.cumsum(m) - 1, -1)
    V = np.concatenate([V, ((V[a[m]] + V[b[m]]) / 2).astype(np.float32)])
    M = new[inv.reshape(-1)].reshape(-1, 3)
    c = (M >= 0).sum(1)
    out, ol = [F[c == 0]], [lab[c == 0]]

    def turn(k, r):   # xoay tam giác để cạnh cần xét về vị trí 0
        i = np.nonzero(k)[0]
        ix = (r[i][:, None] + np.arange(3)) % 3
        return np.take_along_axis(F[i], ix, 1), np.take_along_axis(M[i], ix, 1), lab[i]
    f, e, l = turn(c == 1, np.argmax(M >= 0, 1))
    out += [np.stack([f[:, 0], e[:, 0], f[:, 2]], 1), np.stack([e[:, 0], f[:, 1], f[:, 2]], 1)]; ol += [l, l]
    f, e, l = turn(c == 2, (np.argmin(M, 1) + 1) % 3)
    out += [np.stack([e[:, 0], f[:, 1], e[:, 1]], 1), np.stack([f[:, 0], e[:, 0], f[:, 2]], 1), np.stack([e[:, 0], e[:, 1], f[:, 2]], 1)]; ol += [l, l, l]
    f, e, l = F[c == 3], M[c == 3], lab[c == 3]
    out += [np.stack([f[:, 0], e[:, 0], e[:, 2]], 1), np.stack([e[:, 0], f[:, 1], e[:, 1]], 1), np.stack([e[:, 2], e[:, 1], f[:, 2]], 1), e]; ol += [l] * 4
    return V, np.concatenate(out), np.concatenate(ol), True


def slice_by(V, F, lab, v, new):
    """Cắt tam giác theo đường v = 0, phần v < 0 mang nhãn `new`."""
    v = np.where(np.abs(v) < 1e-7, 1e-7, v)
    s = v < 0
    k = s[F].sum(1)
    out, ol = [F[k == 0], F[k == 3]], [lab[k == 0], np.full((k == 3).sum(), new)]
    i = np.nonzero((k == 1) | (k == 2))[0]
    if len(i):
        odd = np.argmax(s[F[i]] == (k[i] == 1)[:, None], 1)
        f = np.take_along_axis(F[i], (odd[:, None] + np.arange(3)) % 3, 1)
        n = len(V)
        E = np.sort(np.concatenate([f[:, [0, 1]], f[:, [0, 2]]]), 1)
        u, inv = np.unique(E[:, 0].astype(np.int64) * n + E[:, 1], return_inverse=True)
        a, b = u // n, u % n
        t = np.clip(v[a] / (v[a] - v[b]), .02, .98)[:, None]
        V = np.concatenate([V, (V[a] + (V[b] - V[a]) * t).astype(np.float32)])
        ab, ac = np.split(n + inv.reshape(-1), 2)
        one, l = np.where(k[i] == 1, new, lab[i]), np.where(k[i] == 1, lab[i], new)
        out += [np.stack([f[:, 0], ab, ac], 1), np.stack([ab, f[:, 1], f[:, 2]], 1), np.stack([ab, f[:, 2], ac], 1)]
        ol += [one, l, l]
    return V, np.concatenate(out), np.concatenate(ol)


def hidden(s, i, P):
    """Đỉnh chìm trong khối cùng xương (giáp cứng: 0,8 mm, vải và cơ: 4 mm), hoặc chìm sâu trong xương kề (cử động cũng không lộ)."""
    q = s.prims[i]
    A, B = np.full(len(P), .05, np.float32), np.full(len(P), .05, np.float32)
    lo, hi = P.min(0), P.max(0)
    for j, c in enumerate(s.prims):
        if c.op == 'paint' or j == i or not touch(c, q) or (c.lo > hi).any() or (c.hi < lo).any():
            continue
        k = np.nonzero(((P > c.lo) & (P < c.hi)).all(1))[0]
        if not len(k):
            continue
        d = c.f(c.local(P[k]))[0]
        if c.op == 'cut':
            A[k], B[k] = np.maximum(A[k], -d), np.maximum(B[k], -d)
            continue
        B[k] = np.minimum(B[k], d)
        if c.bone == q.bone and not c.wf:
            A[k] = np.minimum(A[k], d if q.rigid and c.rigid else d + .0032)
    return (A < -.0008) | (B < (-.015 if q.bone in TORSO else -.03))


def dense(s, i):
    """Lưới dày của khối i: đỉnh (hệ xương), tam giác, màu + nhám + kim loại + sáng, vị trí t, cỡ khối. None nếu khối chìm hẳn."""
    q = s.prims[i]
    g, cuts = field(s, i)
    if q.swept and not cuts:
        V, F, t = q.swept
        return V.astype(np.float32), F.astype(np.uint32), q.mat.at(t)[:, :6], t.astype(np.float32), np.full(len(V), -1, np.int32)
    c = np.array([[x, y, z] for x in (q.lo[0], q.hi[0]) for y in (q.lo[1], q.hi[1]) for z in (q.lo[2], q.hi[2])]) - q.t
    c = c @ q.R
    lo, hi = c.min(0), c.max(0)
    e = np.sort(q.hi - q.lo)
    r = sample(g, lo, hi, float(np.clip(e[1] / 16, .002, .008)))
    if r is None:
        return None
    V, _ = surface_nets(r[0], r[1], float(np.clip(e[1] / 16, .002, .008)))
    if not len(V) or hidden(s, i, V @ q.R.T + q.t).all():
        return None
    e = np.sort(np.ptp(V, axis=0))
    fine = q.bone == 'Head' or q.bone[:4] == 'Hand'
    h = float(np.clip(e[1] / 50, .0012, .002 if fine else .0026))
    if q.k > .008 or q.wf:
        h = float(np.clip(e[1] / 45, .002, .0042))
    lo, D = sample(g, V.min(0) - .012, V.max(0) + .012, h)
    V, Q = surface_nets(lo, D, h, lambda p: batched(g, p))
    F = tri(V, Q, g)
    lab = np.full(len(F), -1)
    own = {-1: q}
    if cuts:
        P = V[F].mean(1) @ q.R.T + q.t
        d = q.f(V[F].mean(1).astype(np.float32))[0]
        for j, c in enumerate(cuts):
            v = -c.f(c.local(P))[0]
            lab[v > d + 1e-5], own[-2 - j] = -2 - j, c
            d = np.maximum(d, v)
    W = V @ q.R.T + q.t
    for j in range(i + 1, len(s.prims)):
        c = s.prims[j]
        if c.op != 'paint' or not touch(c, q) or (c.lo > W.max(0)).any() or (c.hi < W.min(0)).any():
            continue
        W = V @ q.R.T + q.t
        near = np.nonzero(((W > c.lo - h) & (W < c.hi + h)).all(1))[0]
        f = lambda P: c.f(c.local(P.astype(np.float32)))[0]
        k = near[batched(f, W[near]) < h] if len(near) else near
        if not len(k) or not (s.dist(W[k].astype(np.float32)) > -.0015).any():
            continue

        def val():
            P = V @ q.R.T + q.t
            v = np.full(len(P), .05, np.float32)
            m = np.nonzero(((P > c.lo - h) & (P < c.hi + h)).all(1))[0]
            v[m] = batched(f, P[m])
            return v
        for _ in range(3):
            V, F, lab, more = refine(V, F, lab, np.abs(val()), .0011)
            if not more:
                break
        own[j] = c
        V, F, lab = slice_by(V, F, lab, val(), j)
    # Tách đỉnh theo mảng màu
    key, first, inv = np.unique(F.reshape(-1).astype(np.int64) * 4096 + np.repeat(lab, 3) + 64, return_index=True, return_inverse=True)
    V, l, F = V[key // 4096], np.repeat(lab, 3)[first], inv.reshape(-1, 3)
    S, t, P = np.zeros((len(V), 6), np.float32), np.zeros(len(V), np.float32), V @ q.R.T + q.t
    for a in np.unique(l):
        c, m = own[a], l == a
        t[m] = c.f(V[m] if a == -1 else c.local(P[m].astype(np.float32)))[1]
        S[m] = c.mat.at(t[m])[:, :6]
    if (l != -1).any():
        t = q.f(V.astype(np.float32))[1]
    return V.astype(np.float32), F.astype(np.uint32), S, np.asarray(t, np.float32), l.astype(np.int32)


def cache(name):
    k = hashlib.sha1(b''.join(open(f'{HERE}/{f}', 'rb').read() for f in ('heroes.py', 'sdf.py')) + bytes([VERSION])).hexdigest()[:10]
    return f'{tempfile.gettempdir()}/creature_gen_{name}_{k}'


def work(name, k):
    """Tiến trình con: lưới dày cho các khối k, k + JOBS, …"""
    import heroes
    s, d = heroes.SCULPTS[name](), cache(name)
    ids = [i for i, q in enumerate(s.prims) if q.op == 'add'][k::JOBS]
    out = {}
    for i in ids:
        r = dense(s, i)
        if r is not None:
            for n, a in zip('VFStl', r):
                out[f'{n}{i}'] = a
    np.savez(f'{d}/{k}.tmp.npz', **out)
    os.replace(f'{d}/{k}.tmp.npz', f'{d}/{k}.npz')


def load(name):
    d = cache(name)
    os.makedirs(d, exist_ok=True)
    todo = [k for k in range(JOBS) if not os.path.exists(f'{d}/{k}.npz')]
    ps = [subprocess.Popen([sys.executable, os.path.abspath(__file__), name, str(k)], env={**os.environ, 'OMP_NUM_THREADS': '1', 'OPENBLAS_NUM_THREADS': '1'}) for k in todo]
    if any(p.wait() for p in ps):
        raise RuntimeError(f'Không dựng được lưới dày cho {name}')
    out = {}
    for k in range(JOBS):
        z = np.load(f'{d}/{k}.npz')
        for f in z.files:
            out.setdefault(int(f[1:]), {})[f[0]] = z[f]
    return dict(sorted(out.items()))


def simplify(ms, d):
    """ms: [(V, F, màu (N, 4), sai số m, quy đổi màu → m)] → các tam giác giữ lại."""
    src, dst = f'{d}/vao.{os.getpid()}.bin', f'{d}/ra.{os.getpid()}.bin'
    with open(src, 'wb') as f:
        f.write(np.uint32(len(ms)).tobytes())
        for V, F, C, err, tint in ms:
            f.write(np.array([len(V), F.size], np.uint32).tobytes() + np.array([err, tint], np.float32).tobytes())
            f.write(V.astype('<f4').tobytes() + C.astype('<f4').tobytes() + F.astype('<u4').tobytes())
    subprocess.run(['node', f'{HERE}/giam_luoi.mjs', src, dst], check=True)
    b, out, o = np.fromfile(dst, '<u4'), [], 0
    for _ in ms:
        n = int(b[o])
        out.append(b[o + 1:o + 1 + n].reshape(-1, 3)); o += 1 + n
    os.remove(src); os.remove(dst)
    return out


class Mesh(forge.Sculpt):
    """Chiến Giáp đã thành đa giác; `parts` và `mesh()` dùng như của forge nên build.py không phân biệt."""

    def mesh(self, only=None):
        out = []
        for p in self.parts:
            if only and not only(p.bone):
                continue
            R, o = forge.BIND[p.bone]
            J, W = self.weights(p)
            L, t = p.L.reshape(-1, 3), p.t.reshape(-1)
            fx = np.asarray(p.flex(L, t), float) if callable(p.flex) else np.full(len(L), float(p.flex))
            out.append((L @ R.T + o, p.N.reshape(-1, 3) @ R.T, p.S.reshape(-1, 6)[:, :3], p.S.reshape(-1, 6)[:, 3:], fx, J, W))
        return [np.concatenate(x) for x in zip(*out)]


class Part(forge.Part):
    __slots__ = ('N',)


def finish(s, i, V, F, S, t, lab):
    """Tam giác đã giảm → khối: bỏ mặt chìm, pháp tuyến từ SDF, làm sáng cạnh vát."""
    q, g = s.prims[i], field(s, i)[0]
    L = V[F].astype(float)
    c = L.mean(1, keepdims=True)
    T = np.concatenate([L, c, (L + L[:, [1, 2, 0]]) / 2], 1)
    keep = ~hidden(s, i, (T.reshape(-1, 3) @ q.R.T + q.t)).reshape(len(L), -1).all(1)
    fn = np.cross(L[:, 1] - L[:, 0], L[:, 2] - L[:, 0])
    area = np.linalg.norm(fn, axis=1) / 2
    keep &= area > 1e-9
    L, c, F, fn, area = L[keep], c[keep], F[keep], fn[keep], area[keep]
    if not len(L):
        return None
    fu, m = unit(fn), len(L)
    # Hàn theo vị trí, rồi xét từng cạnh: mặt SDF hai bên cạnh lượn liền thì nối mượt, gập thật thì để sắc
    _, vid = np.unique(np.round(L.reshape(-1, 3) * 1e6).astype(np.int64), axis=0, return_inverse=True)
    vid = vid.reshape(m, 3)
    nv = vid.max() + 1
    A, B = vid.reshape(-1), vid[:, [1, 2, 0]].reshape(-1)
    key = np.minimum(A, B).astype(np.int64) * nv + np.maximum(A, B)
    o = np.argsort(key, kind='stable')
    j = np.nonzero(key[o][1:] == key[o][:-1])[0]
    h1, h2 = o[j], o[j + 1]   # hai nửa cạnh: góc 3f + k → góc kế
    nxt = lambda h: h // 3 * 3 + (h % 3 + 1) % 3
    Lr, cr = L.reshape(-1, 3), c[:, 0]
    mid = (Lr[h1] + Lr[nxt(h1)]) / 2
    side = lambda h: mid + (cr[h // 3] - mid) * np.minimum(.5, .001 / np.maximum(np.linalg.norm(cr[h // 3] - mid, axis=1), 1e-9))[:, None]
    ang = lambda a, b: np.degrees(np.arccos(np.clip((a * b).sum(1), -1, 1)))
    theta = ang(fu[h1 // 3], fu[h2 // 3])
    phi = ang(grad(g, side(h1)), grad(g, side(h2))) if len(h1) else theta
    wide = 4 * area / np.linalg.norm(L - L[:, [1, 2, 0]], axis=2).sum(1)
    soft = (theta < 2.5) | ((theta < 38) if q.swept else (phi < .62 * theta) & (theta < 75)) | ((theta < 35) & (np.minimum(wide[h1 // 3], wide[h2 // 3]) < .012))
    h1, h2 = h1[soft], h2[soft]
    flip = vid.reshape(-1)[h1] == vid.reshape(-1)[h2]
    a1, a2 = np.concatenate([h1, nxt(h1)]), np.concatenate([np.where(flip, h2, nxt(h2)), np.where(flip, nxt(h2), h2)])
    grp = connected_components(coo_matrix((np.ones(len(a1)), (a1, a2)), (3 * m, 3 * m)), False)[1]
    # Pháp tuyến theo diện tích: mặt lớn giữ phẳng, chỗ lượn dồn vào cạnh vát
    e = unit(L[:, [1, 2, 0]] - L)
    corner = np.arccos(np.clip(-(e * e[:, [2, 0, 1]]).sum(2), -1, 1))
    G = np.repeat(fu[:, None], 3, 1) if q.swept else grad(g, (L + (c - L) * .12).reshape(-1, 3)).reshape(m, 3, 3)
    G = np.where((G * fu[:, None]).sum(2, keepdims=True) < .5, fu[:, None], G)
    w = (corner * area[:, None]).reshape(-1)[:, None] * G.reshape(-1, 3)
    N = unit(np.stack([np.bincount(grp, w[:, k]) for k in range(3)], 1))[grp].reshape(m, 3, 3)
    # Cạnh vát lồi: mảnh hẹp nằm giữa hai mặt quay đi hướng khác
    e, dn = L - L[:, [1, 2, 0]], G - G[:, [1, 2, 0]]
    turn = np.degrees(np.arccos(np.clip((G * G[:, [1, 2, 0]]).sum(2), -1, 1))).max(1)
    rim = ((turn > 24) & ((e * dn).sum((1, 2)) > 0) & (wide < .008)).astype(float)
    C = S[F].astype(float)
    pit = lab[F[:, 0]] < -1   # lòng khe khoét: tối và lì
    C[pit, :, :3] *= .3
    C[pit, :, 3], C[pit, :, 4] = 1, 0
    live = (1 - np.clip(C[:, :, 5:] * 1.5, 0, 1)) * (0 if q.wf else 1)
    up = (N @ q.R.T)[:, :, 1:2]
    col = C[:, :, :3] * (1 + up * .13 * live)
    lit = np.clip(col * 1.35 + .13, 0, 1)
    C[:, :, :3] = np.clip(col + (lit - col) * .62 * rim[:, None, None] * live, 0, 1)
    p = Part()
    p.bone, p.L, p.P, p.S, p.N, p.t, p.rigid, p.wf, p.flex, p.crease = q.bone, L, L, C, N, t[F].astype(float), q.rigid, q.wf, q.flex, 0
    return p


def hero(name):
    import heroes
    lv = LEVEL[forge.DETAIL]
    s, M = heroes.SCULPTS[name](), load(name)
    scale = 1.
    for _ in range(6):   # nới sai số tới khi vừa ngân sách tam giác
        out, ids, ms = Mesh(detail=forge.DETAIL), [], []

        def put(i, F):
            p = finish(s, i, M[i]['V'], F, M[i]['S'], M[i]['t'], M[i]['l']) if len(F) else None
            if p is not None:
                out.parts.append(p)
        for i, m in M.items():
            q = s.prims[i]
            e = np.sort(np.ptp(m['V'], axis=0))
            long = e[2] > .3 and e[1] < .09   # lưỡi, cán vũ khí: mỏng nhưng đứng xa vẫn phải thấy
            if (forge.DETAIL > 1 and q.bone[:-2] not in forge.ARMS) or (not long and e[1] < lv['tiny'] * scale ** .5 and m['S'][:, 5].mean() < .3):
                continue
            if q.swept and len(m['F']) < 99 and forge.DETAIL >= 1:   # đã gọn sẵn
                put(i, m['F'])
                continue
            k, a, b = lv['err']
            fine = .65 if q.bone == 'Head' else 1.6 if q.k > .008 else 1
            err = float(np.clip(e[1] * k, a, b)) * fine * scale
            if len(np.unique(m['l'][m['l'] >= 0])) > 1:   # mặt trống, áo choàng thêu: giữ đủ cánh sao, chim Lạc
                err = min(err, 1.5 * a)
            if long and forge.DETAIL < 1:
                err = min(err, a)
            ids.append(i)
            ms.append((m['V'], m['F'], m['S'][:, [0, 1, 2, 5]], err, lv['tint'] * scale))
        for i, F in zip(ids, simplify(ms, cache(name))):
            put(i, F)
        n = sum(len(p.L) for p in out.parts)
        print(f'  mức {forge.DETAIL}: sai số x{scale:.2f} -> {n} tam giác', flush=True)
        if n <= lv['most']:
            break
        scale *= max(1.12, (n / lv['most']) ** 1.5)
    return out


if __name__ == '__main__':
    work(sys.argv[1], int(sys.argv[2]))

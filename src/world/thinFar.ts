/**
 * Thanh mảnh ở xa không nháy (người dùng 2027-01-02: "làm dày chi tiết mảnh cho cả 7 map"). Nan cửa, song sắt, khung kính, dây, cọc
 * mảnh hơn một điểm ảnh thì nhích chuột một chút là lúc trúng lúc trượt: lấp lánh. Mỗi thanh được ghi sẵn ở từng đỉnh hướng "ra khỏi lõi"
 * và nửa bề dày; shader nới nó ra theo khoảng cách cho đủ {@link THIN_FAR}.px điểm ảnh. Đứng gần thì không nới, hình y như cũ.
 * Va chạm, đạn, bóng đổ dùng hình gốc.
 */
import * as THREE from 'three';

export const THIN_FAR = {
  /** Bề dày tối thiểu trên màn hình, tính bằng điểm ảnh ở 1080p (màn khác thì cùng phần màn hình). Ngắm ống nhòm thì vật to ra, tự bớt nới. */
  px: 1.4,
  /** Nới nhiều nhất chừng này mỗi bên (m): nan xếp dày không dính hết vào nhau, thanh không lấn vật bên cạnh. */
  cap: 0.02,
  /** Chỉ tính là thanh khi nửa bề mỏng, nửa bề rộng (m) không quá chừng này, và dài gấp `long` lần bề rộng. */
  half: 0.06, wide: 0.08, long: 3,
  /** Mỏng hơn chừng này (nửa bề, m) là gân, nẹp nằm sát mặt khác: nới lên chỉ thành vân lấp lánh (tấm cân xe Khe Vọng). */
  flat: 0.004,
  /** Đỉnh cách nhau dưới chừng này (m) là một. */
  weld: 5e-4,
};

const SPAN = Math.SQRT2;
const VERT_HEAD = 'attribute vec4 dnThin;\n';
/** Lưới không có `dnThin` thì card tự cho (0, 0, 0, 1): không nới. Máy quay bóng đổ nhìn song song (cột 3 hàng 2 bằng 0) cũng không nới. */
const vertMove = () => `
  {
    vec4 dnAt = vec4( position, 1.0 );
    #ifdef USE_INSTANCING
      dnAt = instanceMatrix * dnAt;
    #endif
    float dnFar = - dot( vec4( modelViewMatrix[0].z, modelViewMatrix[1].z, modelViewMatrix[2].z, modelViewMatrix[3].z ), dnAt );
    float dnGrow = clamp( dnFar * ${(THIN_FAR.px / 1080).toExponential(5)} / projectionMatrix[1][1] - dnThin.w * ${THIN_FAR.half.toFixed(4)}, 0.0, ${THIN_FAR.cap.toFixed(4)} );
    transformed += dnThin.xyz * ( ${SPAN.toFixed(5)} * dnGrow * step( projectionMatrix[2][3], - 0.5 ) * inversesqrt( dot( modelViewMatrix[0].xyz, modelViewMatrix[0].xyz ) ) );
  }`;

let installed = false;
/** Gắn phần nới vào shader có sẵn của three. Phải gọi trước khi biên dịch vật liệu nào. */
export function installThinFar() {
  if (installed) return;
  installed = true;
  for (const id of ['standard', 'physical', 'lambert', 'phong', 'basic'] as const) {
    const s = THREE.ShaderLib[id], at = '#include <begin_vertex>';
    if (!s.vertexShader.includes(at)) throw new Error(`Shader ${id} của three đã đổi: thiếu begin_vertex`);
    s.vertexShader = VERT_HEAD + s.vertexShader.replace(at, at + vertMove());
  }
}

/** Các thanh mảnh của một lưới → thuộc tính `dnThin` (4 byte mỗi đỉnh), hoặc null nếu không có thanh nào. */
export function thinOffsets(pos: ArrayLike<number>, index: ArrayLike<number> | null): { data: Int8Array; bars: number } | null {
  const n = pos.length / 3, T = THIN_FAR;
  // Gộp đỉnh trùng chỗ (bảng băm mở), rồi nối các đỉnh chung tam giác thành từng khối rời
  const up = new Int32Array(n), size = 1 << Math.ceil(Math.log2(Math.max(8, n * 2))), slot = new Int32Array(size).fill(-1), q = new Int32Array(n * 3);
  for (let i = 0; i < n * 3; i++) q[i] = Math.round(pos[i] / T.weld);
  for (let i = 0, a = 0; i < n; i++, a += 3) {
    let h = (Math.imul(q[a], 73856093) ^ Math.imul(q[a + 1], 19349663) ^ Math.imul(q[a + 2], 83492791)) & (size - 1); up[i] = i;
    for (let j = slot[h]; ; h = (h + 1) & (size - 1), j = slot[h]) {
      if (j < 0) { slot[h] = i; break; }
      if (q[j * 3] === q[a] && q[j * 3 + 1] === q[a + 1] && q[j * 3 + 2] === q[a + 2]) { up[i] = j; break; }
    }
  }
  const root = (i: number) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  const m = index ? index.length : n;
  for (let t = 0; t + 2 < m; t += 3) {
    const a = root(index ? index[t] : t), b = root(index ? index[t + 1] : t + 1); if (a !== b) up[b] = a;
    const c = root(index ? index[t + 2] : t + 2); if (c !== a) up[c] = a;
  }
  const id = new Int32Array(n), of = new Int32Array(n).fill(-1); let k = 0;
  for (let i = 0; i < n; i++) { const r = root(i); if (of[r] < 0) of[r] = k++; id[i] = of[r]; }
  // Trục dài của từng khối: hướng các đỉnh tản ra nhiều nhất
  const S = new Float64Array(k * 10);
  for (let i = 0; i < n; i++) {
    const s = id[i] * 10, x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    S[s]++; S[s + 1] += x; S[s + 2] += y; S[s + 3] += z;
  }
  for (let c = 0; c < k; c++) { const s = c * 10; S[s + 1] /= S[s]; S[s + 2] /= S[s]; S[s + 3] /= S[s]; }
  for (let i = 0; i < n; i++) {
    const s = id[i] * 10, x = pos[i * 3] - S[s + 1], y = pos[i * 3 + 1] - S[s + 2], z = pos[i * 3 + 2] - S[s + 3];
    S[s + 4] += x * x; S[s + 5] += x * y; S[s + 6] += x * z; S[s + 7] += y * y; S[s + 8] += y * z; S[s + 9] += z * z;
  }
  const A = new Float32Array(k * 9), ext = new Float64Array(k * 6), ok = new Uint8Array(k);   // ba trục, biên theo ba trục
  for (let c = 0; c < k; c++) {
    const s = c * 10, N = S[s]; if (N < 6) continue;
    const xx = S[s + 4] / N, xy = S[s + 5] / N, xz = S[s + 6] / N, yy = S[s + 7] / N, yz = S[s + 8] / N, zz = S[s + 9] / N, all = xx + yy + zz;
    let ax = xx >= yy && xx >= zz ? 1 : 0.1, ay = yy > xx && yy >= zz ? 1 : 0.13, az = zz > xx && zz > yy ? 1 : 0.17;
    for (let r = 0; r < 24; r++) { const u = xx * ax + xy * ay + xz * az, v = xy * ax + yy * ay + yz * az, w = xz * ax + yz * ay + zz * az, l = Math.hypot(u, v, w) || 1; ax = u / l; ay = v / l; az = w / l; }
    const along = ax * (xx * ax + xy * ay + xz * az) + ay * (xy * ax + yy * ay + yz * az) + az * (xz * ax + yz * ay + zz * az);
    if (along < all * 0.85 || all - along > T.wide * T.wide + T.half * T.half) continue;   // không dài hẳn về một phía, hoặc quá dày
    let bx = Math.abs(ay) < 0.9 ? -az : 0, by = Math.abs(ay) < 0.9 ? 0 : az, bz = Math.abs(ay) < 0.9 ? ax : -ay; const l = Math.hypot(bx, by, bz); bx /= l; by /= l; bz /= l;
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    const dot = (px: number, py: number, pz: number, qx: number, qy: number, qz: number) => px * (xx * qx + xy * qy + xz * qz) + py * (xy * qx + yy * qy + yz * qz) + pz * (xz * qx + yz * qy + zz * qz);
    // Thân vuông, tròn: mọi hướng như nhau, giữ hướng ngang cho thẳng với cạnh
    const bb = dot(bx, by, bz, bx, by, bz), cc = dot(cx, cy, cz, cx, cy, cz), bc = dot(bx, by, bz, cx, cy, cz), turn = Math.abs(bb - cc) + Math.abs(bc) < (bb + cc) * 0.05 ? 0 : 0.5 * Math.atan2(2 * bc, bb - cc), C = Math.cos(turn), D = Math.sin(turn);
    A.set([ax, ay, az, bx * C + cx * D, by * C + cy * D, bz * C + cz * D, cx * C - bx * D, cy * C - by * D, cz * C - bz * D], c * 9);
    ext.set([Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity], c * 6); ok[c] = 1;
  }
  const along = (i: number, c: number, r: number) => A[c * 9 + r * 3] * (pos[i * 3] - S[c * 10 + 1]) + A[c * 9 + r * 3 + 1] * (pos[i * 3 + 1] - S[c * 10 + 2]) + A[c * 9 + r * 3 + 2] * (pos[i * 3 + 2] - S[c * 10 + 3]);
  for (let i = 0; i < n; i++) { const c = id[i]; if (!ok[c]) continue; for (let r = 0; r < 3; r++) { const v = along(i, c, r), e = c * 6 + r * 2; if (v < ext[e]) ext[e] = v; if (v > ext[e + 1]) ext[e + 1] = v; } }
  let bars = 0;
  for (let c = 0; c < k; c++) { if (!ok[c]) continue; const e = c * 6, h1 = (ext[e + 1] - ext[e]) / 2, h2 = (ext[e + 3] - ext[e + 2]) / 2, h3 = (ext[e + 5] - ext[e + 4]) / 2; if (h3 > T.half || h2 > T.wide || h3 < T.flat || h1 < h2 * T.long) ok[c] = 0; else bars++; }
  if (!bars) return null;
  const data = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const c = id[i]; if (!ok[c]) { data[i * 4 + 3] = 127; continue; }
    const e = c * 6, a = c * 9, h2 = (ext[e + 3] - ext[e + 2]) / 2, h3 = (ext[e + 5] - ext[e + 4]) / 2;
    const s2 = (along(i, c, 1) - (ext[e + 2] + ext[e + 3]) / 2) / h2 * Math.min(1, h3 / h2), s3 = (along(i, c, 2) - (ext[e + 4] + ext[e + 5]) / 2) / h3;
    for (let r = 0; r < 3; r++) data[i * 4 + r] = Math.round((A[a + 3 + r] * s2 + A[a + 6 + r] * s3) / SPAN * 127);
    data[i * 4 + 3] = Math.round(h3 / T.half * 127);
  }
  return { data, bars };
}

const done = new WeakSet<THREE.BufferGeometry>(), _s = new THREE.Vector3();
/** Lưới nào cần xét: mặt đục bình thường, đứng yên, phóng đều mọi chiều (hình .glb nén phóng 64 lần). Lá, kính, cờ bay thì thôi; vết dán phẳng lì thì thinOffsets tự bỏ. */
function wanted(o: THREE.Mesh) {
  const m = o.material as THREE.Material, g = o.geometry, a = g?.attributes;
  if (!o.isMesh || Array.isArray(m) || !m || (o as THREE.InstancedMesh).isInstancedMesh || (o as THREE.SkinnedMesh).isSkinnedMesh || o.userData.shadeProxy || o.userData.far || !a?.position || a.dnThin || a.aSway || a.aFly || done.has(g)) return false;
  if (m.transparent || m.alphaTest > 0 || !m.depthWrite || (m as THREE.ShaderMaterial).isShaderMaterial) return false;
  _s.setFromMatrixScale(o.matrixWorld); return _s.x > 0 && Math.abs(_s.y / _s.x - 1) < 0.01 && Math.abs(_s.z / _s.x - 1) < 0.01;
}
/** Đánh dấu mọi thanh mảnh dưới `root`, mỗi bước một lưới. Hình dùng lại ở trận sau thì không làm lại. */
export function* markThinSteps(root: THREE.Object3D): Generator<void, number, void> {
  const list: THREE.Mesh[] = []; let bars = 0; root.updateWorldMatrix(true, true); root.traverse((o) => { if (wanted(o as THREE.Mesh)) list.push(o as THREE.Mesh); });
  for (const o of list) {
    const g = o.geometry, p = g.attributes.position; if (done.has(g)) continue; done.add(g);
    const k = _s.setFromMatrixScale(o.matrixWorld).x; let P = p.array as ArrayLike<number>;
    if (Math.abs(k - 1) > 1e-3 || (p as unknown as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute || p.normalized || p.itemSize !== 3) { const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { c[i * 3] = p.getX(i) * k; c[i * 3 + 1] = p.getY(i) * k; c[i * 3 + 2] = p.getZ(i) * k; } P = c; }
    const r = thinOffsets(P, g.index?.array ?? null); if (r) { g.setAttribute('dnThin', new THREE.Int8BufferAttribute(r.data, 4, true)); bars += r.bars; }
    yield;
  }
  return bars;
}
export function markThin(root: THREE.Object3D): number { const it = markThinSteps(root); for (;;) { const r = it.next(); if (r.done) return r.value; } }

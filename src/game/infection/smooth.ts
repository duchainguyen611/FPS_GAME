import * as THREE from 'three';
import { hanMat } from '../vucDa/bosses/muot';
import { muotLuoi } from '../vucDa/species/muotLuoi';

/**
 * Làm mịn quái vật và Chiến Giáp ngay lúc tải, giữ nguyên dáng, màu và file gốc (cùng cách với boss Vượt ải):
 * hàn các mặt gãy của cùng một khối thành mặt cong rồi bo viền. Ngọc, cạnh vát, mép viền khác màu hay gãy gắt thì vẫn sắc.
 */
export const BEAST_SMOOTH = {
  /** Hai mặt gãy ít hơn góc này (cos) thì là một mặt cong. */ crease: 0.58,
  /** Hai mặt chênh màu quá tỉ lệ này thì là hai chi tiết khác nhau. */ tone: 0.6,
  /** Độ lệch cho phép khi bo tròn (m). Tay góc nhìn thứ nhất sát mắt nên mịn hơn; bản đứng xa chỉ hàn mặt, không thêm tam giác. */
  error: { tp: 0.0014, fp: 0.0009 }, /** Lượt chia thứ hai chỉ nới sai số chừng này. */ second: 1.3,
  /** Hai mặt lệch sắc quá chừng này thì không hàn: viền vải, viền giáp không lem. */ hue: 0.16, /** Thu đỉnh cũ vào gần hết thay vì cho thân phồng ra: đai, vảy ôm sát không bị thân lấn. */ shrink: 0.92,
  /** Tấm kim loại chỉ được xê dịch chừng này (m), chỗ phát sáng thì không: nét khảm, tia sét gắn sát mặt giáp không bị nuốt hay cụt đầu. */ plate: 0.0015,
} as const;

type V3 = [number, number, number];
/** Tâm, trục ngang, trục dọc (hệ mô hình lúc tạc), bán kính, khoảng sâu trước sau (m), 0: đĩa khảm trên giáp, 1: thêu trên vải. */
type Seal = [V3, V3, V3, number, number, number, 0 | 1];
/** Chỗ mang huy hiệu của ba Chiến Giáp (đo từ tools/creature-gen/heroes.py). */
const SEALS: Record<string, Seal[]> = {
  guardian: [
    [[0, 1.38, 0.21], [1, 0, 0], [0, 0.9976, -0.0698], 0.0782, -0.006, 0.0408, 0],
    [[0.1041, 1.7147, 0], [0, 0, -1], [-0.6428, 0.766, 0], 0.06, -0.03, 0.03, 1],
    [[0.3005, 1.6315, 0.02], [-0.2614, 0.3116, -0.9135], [-0.5872, 0.6998, 0.4067], 0.0561, -0.0049, 0.0336, 0],
    [[0.5149, 1.2435, 0.0342], [0.2367, 0.1986, -0.9511], [-0.6428, 0.766, 0], 0.0263, -0.0031, 0.0216, 0],
    [[-0.5149, 1.2435, 0.0342], [0.2367, -0.1986, 0.9511], [0.6428, 0.766, 0], 0.0263, -0.0031, 0.0216, 0],
    [[0, 1.083, 0.17], [1, 0, 0], [0, 1, 0], 0.0365, -0.0042, 0.0288, 0],
    [[0, 0.883, 0.1956], [1, 0, 0], [0, 0.9903, -0.1392], 0.0405, -0.03, 0.05, 1],
    [[-0.5831, 0.9679, 0.137], [0, 0, -1], [0.6428, 0.766, 0], 0.0365, -0.0028, 0.0192, 0],
    [[-0.626, 1.0039, 0.137], [0, 0, 1], [0.6428, 0.766, 0], 0.0365, -0.0028, 0.0192, 0],
    [[0, 1.12, -0.3], [-1, 0, 0], [0, 1, 0], 0.124, -0.09, 0.09, 1],
    [[0.15, 1.48, -0.2106], [-0.9613, -0.0288, -0.2741], [0, 0.9945, -0.1045], 0.0357, -0.0045, 0.0312, 0],
    [[-0.15, 1.48, -0.2053], [-0.9613, 0.0288, 0.2741], [0, 0.9945, -0.1045], 0.0357, -0.0045, 0.0312, 0],
  ],
  blade: [
    [[0, 1.415, 0.192], [1, 0, 0], [0, 0.9848, -0.1736], 0.0527, -0.0049, 0.0336, 0],
    [[0, 1.085, 0.145], [1, 0, 0], [0, 1, 0], 0.0289, -0.0038, 0.0264, 0],
    [[0, 0.883, 0.1716], [1, 0, 0], [0, 0.9903, -0.1392], 0.0342, -0.03, 0.05, 1],
  ],
  thunder: [
    [[0, 1.36, -0.225], [-1, 0, 0], [0, 0.9986, 0.0523], 0.1487, -0.0091, 0.0624, 0],
    [[0.6237, 1.002, 0.37], [0, 0, -1], [-0.6428, 0.766, 0], 0.0289, -0.0024, 0.0168, 0],
    [[0.5854, 0.9698, 0.37], [0, 0, 1], [-0.6428, 0.766, 0], 0.0289, -0.0024, 0.0168, 0],
    [[-0.5854, 0.9698, 0.37], [0, 0, -1], [0.6428, 0.766, 0], 0.0289, -0.0024, 0.0168, 0],
    [[-0.6237, 1.002, 0.37], [0, 0, 1], [0.6428, 0.766, 0], 0.0289, -0.0024, 0.0168, 0],
    [[0, 1.088, 0.2], [1, 0, 0], [0, 1, 0], 0.0476, -0.0049, 0.0336, 0],
    [[0, 1.09, -0.238], [-1, 0, 0], [0, 1, 0], 0.0374, -0.0042, 0.0288, 0],
  ],
};
/** Số hiệu huy hiệu trong shader (skinFx.ts): kiếm có cánh, hai kiếm bắt chéo, tia sét giữa cặp sừng. */
export const SEAL_KIND: Record<string, number> = { guardian: 1, blade: 2, thunder: 3 };

/**
 * Xoá hoa văn cũ nằm trên đỉnh và gắn toạ độ huy hiệu `_seal`: x, y trong đĩa (1 là mép), z là loại (+0,5 khi thêu trên vải, 0 là không có).
 * Mỗi tam giác chạm đĩa có đỉnh riêng nên huy hiệu không lem sang mảng bên cạnh.
 */
function addSeals(g: THREE.BufferGeometry, seals: Seal[], kind: number): THREE.BufferGeometry {
  const P = g.attributes.position.array, C = g.attributes.color.array, Q = g.attributes._surf.array, n = P.length / 3, ix = Uint32Array.from(g.index!.array), from: number[] = [], seal: number[] = [], tint: number[] = [], surf: number[] = [], pos: number[] = [], nor: number[] = [], N0 = g.attributes.normal.array;
  const p = new THREE.Vector3(), c = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), done = new Uint8Array(ix.length / 3);
  const tone = (i: number) => [C[i * 4], C[i * 4 + 1], C[i * 4 + 2]], glow = (i: number) => C[i * 4 + 3], gap = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]), middle = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1];
  for (const [at, ax, ay, r, back, front, on] of seals) {
    c.set(...at); x.set(...ax); y.set(...ay); z.crossVectors(x, y); const U = new Float32Array(n), V = new Float32Array(n), H = new Float32Array(n), flat = new Uint8Array(n), ring: number[] = [];
    const face: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = P[i * 3] - at[0], b = P[i * 3 + 1] - at[1], e = P[i * 3 + 2] - at[2], w = H[i] = a * z.x + b * z.y + e * z.z; if (w < back || w > front) continue;
      const u = U[i] = (a * x.x + b * x.y + e * x.z) / r, v = V[i] = (a * y.x + b * y.y + e * y.z) / r, d = Math.sqrt(u * u + v * v); flat[i] = 1; if (d > 1.03 && d < 1.7 && glow(i) < 0.05) ring.push(i); else if (d > 0.5 && d < 0.9) face.push(w);
    }
    if (!ring.length) continue;
    // Màu và chất của viền (đĩa): lấy màu gặp nhiều nhất quanh đĩa. Của vải (thêu): màu chiếm nhiều diện tích nhất, kẻo lẫn với hoa văn và viền vải
    let mid = [0, 0, 0], most = 0; for (let a = 0; a < ring.length; a += Math.ceil(ring.length / 60)) { const u = tone(ring[a]); let m = 0; for (const i of ring) if (gap(u, tone(i)) < 0.15) m++; if (m > most) { most = m; mid = u; } }
    if (on) { const area = new Map<string, [number, number[]]>(); most = 0; for (let t = 0; t < ix.length; t += 3) { const i = ix[t], j = ix[t + 1], k = ix[t + 2]; if (i >= n || j >= n || k >= n || !flat[i] || !flat[j] || !flat[k] || glow(i) > 0.05 || Math.hypot(U[i] + U[j] + U[k], V[i] + V[j] + V[k]) > 4.5) continue; const u = tone(i), at = u.map((v) => Math.round(v * 8)).join(), e = area.get(at) ?? [0, u]; e[0] += Math.abs((U[j] - U[i]) * (V[k] - V[i]) - (U[k] - U[i]) * (V[j] - V[i])); area.set(at, e); if (e[0] > most) { most = e[0]; mid = e[1]; } } }
    // Mặt đĩa cũ có núm tròn nhô ở giữa: ép phẳng để huy hiệu không phồng
    const mat = on ? 0 : middle(face) ?? 0;
    const same = ring.filter((i) => gap(tone(i), mid) < 0.3), chat = [0, 1, 3].map((q) => middle((same.length ? same : ring).map((i) => Q[i * 4 + q]))), keep: number[] = [], tri: number[] = [], own = new Map<number, number>();
    for (let t = 0; t < ix.length; t += 3) {
      const i = ix[t], j = ix[t + 1], k = ix[t + 2]; if (done[t / 3] || i >= n || j >= n || k >= n || !flat[i] || !flat[j] || !flat[k]) continue;
      if (!on && Math.max(Math.hypot(U[i], V[i]), Math.hypot(U[j], V[j]), Math.hypot(U[k], V[k])) > 1.32) continue;   // mảng bên cạnh, không phải đĩa
      if (Math.min(edge(U[i], V[i], U[j], V[j]), edge(U[j], V[j], U[k], V[k]), edge(U[k], V[k], U[i], V[i])) > 1.02 && !covers(U[i], V[i], U[j], V[j], U[k], V[k])) continue;
      done[t / 3] = 1; tri.push(t); if (on) for (const v of [i, j, k]) if (glow(v) < 0.05 && gap(tone(v), mid) < 0.3) keep.push(v);
    }
    for (const t of tri) for (let e = 0; e < 3; e++) {
      const v = ix[t + e]; let m = own.get(v);
      if (m === undefined) {
        m = n + from.length; own.set(v, m); from.push(v); seal.push(U[v], V[v], kind + on * 0.5); const d = Math.hypot(U[v], V[v]); let to = [...tone(v), glow(v)], q = [Q[v * 4], Q[v * 4 + 1], Q[v * 4 + 2], Q[v * 4 + 3]];
        if (!on) { if (d < 1.12) { to = [...mid, 0]; q = [chat[0], chat[1], 0.94, chat[2]]; } }
        else if (d < 1.06 && (glow(v) > 0.05 || gap(tone(v), mid) >= 0.3)) { let best = Infinity; to = [...mid, 0]; for (const j of keep) { const f = (U[j] - U[v]) ** 2 + (V[j] - V[v]) ** 2; if (f < best) { best = f; to = [...tone(j), 0]; } } q = [chat[0], chat[1], q[2], q[3]]; }
        tint.push(...to); surf.push(...q); p.fromArray(P, v * 3); const phang = !on && d < 0.9 && H[v] > mat - 0.002; if (phang) p.addScaledVector(z, mat - H[v]); pos.push(p.x, p.y, p.z); if (phang) nor.push(z.x, z.y, z.z); else nor.push(N0[v * 3], N0[v * 3 + 1], N0[v * 3 + 2]);
      }
      ix[t + e] = m;
    }
  }
  const o = new THREE.BufferGeometry(), N = n + from.length;
  for (const name in g.attributes) { const a = g.attributes[name] as THREE.BufferAttribute, w = a.itemSize, b = new (a.array.constructor as new (n: number) => Float32Array)(N * w); b.set(a.array as Float32Array); if (name === 'color') b.set(tint, n * w); else if (name === '_surf') b.set(surf, n * w); else if (name === 'position') b.set(pos, n * w); else if (name === 'normal') b.set(nor, n * w); else for (let i = 0; i < from.length; i++) for (let k = 0; k < w; k++) b[(n + i) * w + k] = a.array[from[i] * w + k]; o.setAttribute(name, new THREE.BufferAttribute(b, w)); }
  const s = new Float32Array(N * 3); s.set(seal, n * 3); o.setAttribute('_seal', new THREE.BufferAttribute(s, 3)); o.setIndex(new THREE.BufferAttribute(ix, 1)); g.dispose(); return o;
}
/** Khoảng cách từ tâm đĩa tới một cạnh. */
const edge = (a: number, b: number, c: number, d: number) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, -(a * u + b * v) / (u * u + v * v || 1))); return Math.hypot(a + u * t, b + v * t); };
/** Tam giác có trùm lên tâm đĩa không. */
const covers = (a: number, b: number, c: number, d: number, e: number, f: number) => { const p = a * d - b * c, q = c * f - d * e, r = e * b - f * a; return (p > 0 && q > 0 && r > 0) || (p < 0 && q < 0 && r < 0); };

/** Lưới một dạng vừa tải (`_TINT`, `_SURF` trên đỉnh) → lưới mịn cùng thuộc tính. Giải phóng lưới cũ. */
export function smoothCreature(form: string, part: 'tp' | 'far' | 'fp', src: THREE.BufferGeometry): THREE.BufferGeometry {
  const real = (name: string, as = name) => { const a = src.attributes[name] as THREE.BufferAttribute, w = a.itemSize; let o: Float32Array; if (a.array instanceof Float32Array && !(a as unknown as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) o = a.array.slice(); else { o = new Float32Array(a.count * w); for (let i = 0; i < a.count; i++) for (let k = 0; k < w; k++) o[i * w + k] = a.getComponent(i, k); } g.setAttribute(as, new THREE.BufferAttribute(o, w)); };
  let g = new THREE.BufferGeometry(); real('position'); real('normal'); real('_tint', 'color'); real('_surf'); real('skinWeight');
  g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from(src.attributes.skinIndex.array), 4)); g.setIndex(src.index!.clone());
  g = hanMat(g, { goc: BEAST_SMOOTH.crease, mau: BEAST_SMOOTH.tone, sac: BEAST_SMOOTH.hue });
  if (part !== 'far') g = muotLuoi(g, BEAST_SMOOTH.error[part], [1, BEAST_SMOOTH.second], BEAST_SMOOTH.shrink, (du, a, b) => (Math.max(du.color[a * 4 + 3], du.color[b * 4 + 3]) > 0.05 ? 0 : Math.max(du._surf[a * 4 + 1], du._surf[b * 4 + 1]) > 0.5 ? BEAST_SMOOTH.plate : Infinity));
  if (SEALS[form]) g = addSeals(g, SEALS[form], SEAL_KIND[form]);
  // Đóng gói lại như file gốc: màu, chất liệu, trọng số 8 bit; pháp tuyến 16 bit cho mặt cong không gợn sọc
  const o = new THREE.BufferGeometry(), pack = (name: string, as: string, A: typeof Uint8Array | typeof Int16Array, top: number) => { const a = g.attributes[name], b = new A(a.array.length); for (let i = 0; i < b.length; i++) b[i] = Math.round(Math.max(-1, Math.min(1, a.array[i])) * top); o.setAttribute(as, new THREE.BufferAttribute(b, a.itemSize, true)); };
  o.setAttribute('position', g.attributes.position); pack('normal', 'normal', Int16Array, 32767); pack('color', '_tint', Uint8Array, 255); pack('_surf', '_surf', Uint8Array, 255); pack('skinWeight', 'skinWeight', Uint8Array, 255);
  o.setAttribute('skinIndex', g.attributes.skinIndex); if (g.attributes._seal) o.setAttribute('_seal', g.attributes._seal); o.setIndex(g.index); o.name = src.name; src.dispose(); return o;
}

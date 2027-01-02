import * as THREE from 'three';
import { maCho, muotLuoi } from '../species/muotLuoi';

/**
 * Làm mịn hình boss ngay sau khi nặn, giữ nguyên dáng và màu: hàn các mặt gãy của cùng một khối tròn (chân, cổ, vai, đuôi) thành mặt cong,
 * rồi bo viền bằng {@link muotLuoi}. Mép vát của giáp khác màu với mặt giáp nên không bị hàn, vẫn sắc.
 */
export const HAN = {
  /** Hai mặt gãy ít hơn góc này (cos) thì coi là một mặt cong. */ goc: 0.45,
  /** Hai mặt chênh màu quá tỉ lệ này thì là hai chi tiết khác nhau. */ mau: 0.62,
  /** Độ lệch cho phép khi bo tròn (m): boss to và nhìn từ xa hơn quái con. */ saiSo: 0.007,
} as const;

/** Lưới nào chính mã của boss uốn từng khung hình (bàn tay rồng, mép miệng) thì đánh dấu để không đổi số đỉnh. */
export const giuLuoi = (g: THREE.BufferGeometry) => { g.userData.giu = true; return g; };

/** Đá, than thì phải còn mặt đẽo: các mặt mang màu `mau` (và thuộc xương `xuong` nếu có) không bị hàn thành mặt cong. */
export function giuDa(g: THREE.BufferGeometry, mau: number[], xuong?: number[]) {
  const M = mau.map((h) => { const c = new THREE.Color(h), d = Math.max(c.r, c.g, c.b); return [c.r / d, c.g / d, c.b / d]; });
  g.userData.da = (v: number) => {
    if (xuong && !xuong.includes(g.attributes.skinIndex.getX(v))) return false;
    const c = g.attributes.color, r = c.getX(v), y = c.getY(v), b = c.getZ(v), d = Math.max(r, y, b); return M.some((m) => Math.abs(r / d - m[0]) + Math.abs(y / d - m[1]) + Math.abs(b / d - m[2]) < 0.09);
  };
  return g;
}

/** Tính lại pháp tuyến và màu ở những chỗ hai mặt rời nhau đáng lẽ liền một khối. Không có chỗ nào thì trả lại lưới cũ. */
export function hanMat(g: THREE.BufferGeometry, han: { goc: number; mau: number; /** Lệch sắc quá chừng này (tổng ba kênh, so với kênh sáng nhất) là hai chi tiết khác nhau. */ sac?: number } = HAN): THREE.BufferGeometry {
  const p = g.attributes.position.array, c = g.attributes.color as THREE.BufferAttribute, w = c.itemSize, C = c.array, V = p.length / 3, ix = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: V }, (_, i) => i), K = ix.length, F = K / 3;
  const n = new Float32Array(K), L = new Float32Array(F), cho = maCho(p), dau = new Int32Array(V).fill(-1), ke = new Int32Array(K), chu = new Int32Array(V).fill(-1);
  for (let f = 0; f < F; f++) {
    const a = ix[f * 3] * 3, b = ix[f * 3 + 1] * 3, d = ix[f * 3 + 2] * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], u = p[d] - p[a], v = p[d + 1] - p[a + 1], q = p[d + 2] - p[a + 2];
    n[f * 3] = y * q - z * v; n[f * 3 + 1] = z * u - x * q; n[f * 3 + 2] = x * v - y * u; L[f] = Math.hypot(n[f * 3], n[f * 3 + 1], n[f * 3 + 2]);
    // `chu`: đỉnh duy nhất đứng ở chỗ này; −2 khi có hai đỉnh trở lên (chỗ có thể cần hàn)
    if (L[f] > 1e-10) for (let e = 0; e < 3; e++) { const k = f * 3 + e, h = cho[ix[k]]; ke[k] = dau[h]; dau[h] = k; chu[h] = chu[h] === -1 || chu[h] === ix[k] ? ix[k] : -2; }
  }
  const giong = (a: number, b: number) => { let lon = 0, lech = 0; if (w > 3 && Math.abs(C[a * w + 3] - C[b * w + 3]) > 0.04) return false; for (let r = 0; r < 3; r++) { const s = C[a * w + r], t = C[b * w + r]; if (s < 0 !== t < 0) return false; lon = Math.max(lon, s, t); lech = Math.max(lech, Math.abs(s - t)); } if (han.sac !== undefined) { const p = Math.max(C[a * w], C[a * w + 1], C[a * w + 2]) || 1, q = Math.max(C[b * w], C[b * w + 1], C[b * w + 2]) || 1; let e = 0; for (let r = 0; r < 3; r++) e += Math.abs(C[a * w + r] / p - C[b * w + r] / q); if (e > han.sac && lon > 0.12) return false; } return lech <= (1 - han.mau) * lon + 0.004; };
  const X = g.attributes.skinIndex?.array, W = g.attributes.skinWeight?.array, cungXuong = (a: number, b: number) => { if (X) for (let r = 0; r < 4; r++) if (Math.abs(W[a * 4 + r] - W[b * 4 + r]) > 0.01 || (W[a * 4 + r] > 0 && X[a * 4 + r] !== X[b * 4 + r])) return false; return true; };
  const tu: number[] = [], N: number[] = [], M: number[] = [], s = [0, 0, 0, 0];
  for (let h = 0; h < V; h++) {
    if (chu[h] !== -2) continue; const dauMoi = tu.length; let so = 0; for (let k = dau[h]; k >= 0; k = ke[k]) so++; if (so > 40) continue; const da = g.userData.da as ((v: number) => boolean) | undefined;
    for (let k = dau[h]; k >= 0; k = ke[k]) {
      const f = (k - (k % 3)) / 3, v = ix[k] >= V ? tu[ix[k] - V] : ix[k]; if (da?.(v)) continue; let x = 0, y = 0, z = 0, m = 0, them = false; s.fill(0);
      for (let j = dau[h]; j >= 0; j = ke[j]) {
        const e = (j - (j % 3)) / 3, u = ix[j] >= V ? tu[ix[j] - V] : ix[j], cung = u === v;
        if (!cung && ((n[f * 3] * n[e * 3] + n[f * 3 + 1] * n[e * 3 + 1] + n[f * 3 + 2] * n[e * 3 + 2]) / (L[f] * L[e]) < han.goc || !giong(v, u) || da?.(u))) continue;
        x += n[e * 3]; y += n[e * 3 + 1]; z += n[e * 3 + 2]; m++; for (let r = 0; r < w; r++) s[r] += C[u * w + r]; if (!cung) them = true;
      }
      const d = Math.hypot(x, y, z); if (!them || d < 1e-10) continue; x /= d; y /= d; z /= d;
      let trung = -1; for (let q = dauMoi; q < tu.length && trung < 0; q++) if (tu[q] === v || (cungXuong(tu[q], v))) { const e = N[q * 3] * x + N[q * 3 + 1] * y + N[q * 3 + 2] * z; if (e > 0.9999 && Math.abs(M[q * w] - s[0] / m) + Math.abs(M[q * w + 1] - s[1] / m) + Math.abs(M[q * w + 2] - s[2] / m) < 0.003) trung = q; }
      if (trung >= 0) { ix[k] = V + trung; continue; } ix[k] = V + tu.length; tu.push(v); N.push(x, y, z); for (let r = 0; r < w; r++) M.push(s[r] / m);
    }
  }
  if (!tu.length) return g;
  // Đỉnh cũ giữ nguyên, góc được hàn thành đỉnh mới nối vào sau
  const o = new THREE.BufferGeometry(); for (const ten in g.attributes) {
    const a = g.attributes[ten] as THREE.BufferAttribute, t = a.itemSize, b = new (a.array.constructor as new (n: number) => Float32Array)((V + tu.length) * t); b.set(a.array as Float32Array);
    if (ten === 'normal') b.set(N, V * 3); else if (ten === 'color') b.set(M, V * w); else for (let i = 0; i < tu.length; i++) for (let r = 0; r < t; r++) b[(V + i) * t + r] = a.array[tu[i] * t + r];
    o.setAttribute(ten, new THREE.BufferAttribute(b, t, a.normalized));
  }
  o.setIndex(new THREE.BufferAttribute(ix, 1)); o.userData = g.userData; g.dispose(); return o;
}

/** Lông trắng dịu lại (người dùng 2027-01-02: "giảm chói cả trong trận nhé"): màu nào sáng quá mức `DIU.tu` thì phần vượt chỉ còn `DIU.con`, giữ nguyên sắc; vàng, cam, đỏ không đụng tới. Boss nào cần thì đặt `root.userData.diuTrang`. */
const DIU = { tu: 0.3, con: 0.22 } as const;
function diuTrang(root: THREE.Object3D) {
  const xong = new Set<THREE.BufferAttribute>();
  root.traverse((o) => {
    const m = o as THREE.Mesh, mat = m.material as THREE.MeshStandardMaterial, c = m.geometry?.attributes.color as THREE.BufferAttribute | undefined; if (!m.isMesh || !mat.isMeshStandardMaterial || !mat.vertexColors || !c || xong.has(c)) return; xong.add(c);
    for (let i = 0; i < c.count; i++) { const r = c.getX(i), g = c.getY(i), b = c.getZ(i), L = 0.2126 * r + 0.7152 * g + 0.0722 * b; if (L > DIU.tu) { const u = Math.min(1, Math.max(0, (Math.min(r, g, b) / Math.max(r, g, b) - 0.15) / 0.3)), k = 1 + u * ((DIU.tu + (L - DIU.tu) * DIU.con) / L - 1); c.setXYZ(i, r * k, g * k, b * k); } }
    c.needsUpdate = true;
  });
}

/** Hàn và bo mịn mọi lớp da, giáp của một boss vừa nặn. Lưới sáng, lưới trong suốt, vải có ảnh và lưới tự uốn thì để yên. */
export function muotBoss(root: THREE.Object3D) {
  if (root.userData.diuTrang) diuTrang(root);
  const xong = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  // Boss đã nặn dày sẵn (rồng) thì chỉ bo chỗ lệch nhiều, để số tam giác không phình
  let tam = 0; root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g?.index) tam += g.index.count / 3; }); const saiSo = HAN.saiSo * Math.max(1, (tam / 9e4) ** 2);
  root.traverse((o) => {
    const m = o as THREE.Mesh, g = m.geometry, mat = m.material as THREE.MeshStandardMaterial; if (!m.isMesh || !mat.isMeshStandardMaterial || !mat.vertexColors || mat.transparent) return;
    const da = xong.get(g); if (da) { m.geometry = da; return; }
    const a = g.attributes; if (g.userData.giu || !a.color || !a.normal || a.uv || g.groups.length || (g as THREE.InstancedBufferGeometry).isInstancedBufferGeometry || Object.keys(g.morphAttributes).length) return;
    const cau = g.boundingSphere?.clone(), hop = g.boundingBox?.clone(), moi = muotLuoi(hanMat(g), saiSo); if (cau) moi.boundingSphere = cau; if (hop) moi.boundingBox = hop; xong.set(g, moi); m.geometry = moi;
  });
}

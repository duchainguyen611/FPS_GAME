import * as THREE from 'three';
import { clamp, css, dice, registerSheet, type C3, type Cell, type G } from '../outside/leaves';

/**
 * Ảnh lá, hoa và vỏ của cây TRONG map (người dùng 2026-12-30: "cây nào nhìn xấu quá bạn sửa đẹp và chân thực hơn"), vẽ bằng canvas,
 * không dùng ảnh ngoài. Mỗi ô là một nhành nhìn thẳng; kit.ts ghép hàng trăm nhành thành tán. Sáng tối theo nắng do vật liệu tính.
 * Cùng ngày người dùng xem bản lá tả thực rồi chốt "có nét giống cây nhưng không thực quá": lá to, ít, mỗi lá một màu phẳng, không gân.
 */

/** Một phiến lá một màu phẳng. `wide`: rộng / dài; `far`: chỗ rộng nhất (0 cuống … 1 mũi). */
function blade(g: G, x: number, y: number, a: number, len: number, wide: number, far: number, dark: C3, light: C3, t: number) {
  const c = Math.cos(a), s = Math.sin(a), w = len * wide, P = (u: number, v: number): [number, number] => [x + c * len * u - s * w * v, y + s * len * u + c * w * v];
  g.fillStyle = css(dark, light, clamp(t)); g.beginPath(); g.moveTo(...P(0, 0));
  g.quadraticCurveTo(...P(far * 0.6, 1.1), ...P(far, 0.54)); g.quadraticCurveTo(...P(far + (1 - far) * 0.8, 0.36), ...P(1, 0));
  g.quadraticCurveTo(...P(far + (1 - far) * 0.8, -0.36), ...P(far, -0.54)); g.quadraticCurveTo(...P(far * 0.6, -1.1), ...P(0, 0)); g.closePath(); g.fill();
}
function twig(g: G, x0: number, y0: number, x1: number, y1: number, w: number, col = '#54452f') { g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * 0.08, (y0 + y1) / 2 - (x1 - x0) * 0.08, x1, y1); g.stroke(); }

/** Nhành lá đơn mọc toả từ giữa ô: `n` lá dài `len` điểm ảnh; lá ngoài vẽ trước, lá giữa đè lên và sáng hơn. */
const sprig = (seed: number, n: number, len: number, wide: number, far: number, dark: C3, light: C3, dead = 0) => (g: G, w: number, h: number) => {
  const r = dice(seed), cx = w / 2, cy = h / 2, R1 = w / 2 - len * 0.62;
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + r() * 0.6, q = R1 * (0.6 + r() * 0.4); twig(g, cx, cy, cx + Math.cos(a) * q, cy + Math.sin(a) * q, 3.4 - i * 0.2); }
  for (let i = 0; i < n; i++) {
    const k = i / n, q = Math.sqrt(1 - k) * R1 * (0.72 + 0.32 * r()) * (0.86 + 0.14 * Math.sin(i * 1.7)), a = i * 2.39996 + r() * 0.5, L = len * (0.72 + r() * 0.5);
    const x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q, dry = r() < dead;
    blade(g, x, y, a + (r() - 0.5) * 1.5, L, wide * (0.85 + r() * 0.3), far, dry ? [118, 62, 26] : dark, dry ? [206, 132, 52] : light, clamp(0.14 + k * 0.62 + (r() - 0.5) * 0.12));
  }
};
/** Bàng: lá to xoè thành hoa thị quanh đầu cành, vài lá đã ngả đỏ. */
const rosette = (seed: number, red: number) => (g: G, w: number, h: number) => {
  const r = dice(seed);
  for (const [ox, oy, k, n] of [[-0.2, -0.17, 0.62, 9], [0.2, -0.14, 0.66, 9], [-0.12, 0.2, 0.62, 9], [0.2, 0.2, 0.56, 8], [0, 0, 0.78, 11]] as const) {
    const x = w * (0.5 + ox), y = h * (0.5 + oy);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + r() * 0.35 + ox * 9, rust = r() < red; blade(g, x + Math.cos(a) * 5, y + Math.sin(a) * 5, a, w * 0.34 * k * (0.84 + r() * 0.3), 0.52, 0.66, rust ? [150, 62, 34] : [50, 78, 34], rust ? [206, 112, 56] : [126, 156, 70], clamp(0.2 + k * 0.5 + (i % 2) * 0.12)); }
    g.fillStyle = '#7c8a44'; g.beginPath(); g.arc(x, y, 4 * k, 0, 7); g.fill();
  }
};
/** Liễu: mành lá rủ thẳng xuống, lá mảnh mọc xuôi hai bên. */
const willow = (seed: number) => (g: G, w: number, h: number) => {
  const r = dice(seed), N = 8;
  for (let i = 0; i < N; i++) {
    const x0 = w * (0.12 + (i / (N - 1)) * 0.76) + (r() - 0.5) * 12, y0 = r() * h * 0.13, L = h * (0.52 + r() * 0.33), bend = (r() - 0.5) * 22, tone = 0.24 + r() * 0.4, at = (t: number): [number, number] => [x0 + bend * t * t, y0 + L * t];
    g.strokeStyle = css([82, 84, 40], [150, 150, 84], tone); g.lineWidth = 1.6; g.beginPath(); for (let k = 0; k <= 12; k++) { const p = at(k / 12); if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.stroke();
    for (let y = 5; y < L; y += 13) { const p = at(y / L), e = r() < 0.5 ? 1 : -1; for (const d of [e, -e]) blade(g, p[0], p[1] + (d === e ? 0 : 3), 1.57 - d * (0.34 + r() * 0.2), 36 + r() * 12, 0.27, 0.45, [66, 90, 40], [158, 182, 96], clamp(tone + d * 0.08)); }
  }
};
/** Lá phượng: lá kép lông chim hai lần, mềm như lông vũ. */
function feather(g: G, x: number, y: number, a: number, len: number, tone: number) {
  const c = Math.cos(a), s = Math.sin(a), n = 10;
  g.strokeStyle = '#7f8b4a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + c * len, y + s * len); g.stroke();
  for (let i = 1; i <= n; i++) {
    const u = i / n, bx = x + c * len * u, by = y + s * len * u, l = len * 0.32 * Math.sin(3.14 * (0.16 + 0.78 * u));
    for (const e of [-1, 1]) {
      const q = a + e * (1.12 - u * 0.4), t = clamp(tone + e * 0.07);
      blade(g, bx, by, q, l * 1.12, 0.3, 0.45, [52, 80, 34], [140, 170, 78], t);
    }
  }
}
const plume = (seed: number) => (g: G, w: number, h: number) => { const r = dice(seed); for (let i = 0; i < 13; i++) { const a = i * 2.39996 + r() * 0.3, o = i < 8 ? w * 0.08 : 0; feather(g, w / 2 + Math.cos(a) * o, h / 2 + Math.sin(a) * o, a, w * (i < 8 ? 0.39 : 0.3) * (0.85 + r() * 0.2), 0.16 + (i / 13) * 0.46); } };
/** Chùm hoa phượng: năm cánh đỏ cam, một cánh vằn trắng, nhị dài. */
const flame = (seed: number) => (g: G, w: number, h: number) => {
  const r = dice(seed); for (let i = 0; i < 6; i++) feather(g, w / 2, h / 2, i * 1.05 + r() * 0.3, w * 0.42, 0.2 + r() * 0.25);
  const n = 20;
  for (let i = 0; i < n; i++) {
    const k = i / n, q = Math.sqrt(1 - k) * w * 0.34 * (0.7 + r() * 0.3), a = i * 2.39996, x = w / 2 + Math.cos(a) * q, y = h / 2 + Math.sin(a) * q, L = 25 + r() * 7, a0 = r() * 6.283, t0 = 0.18 + k * 0.4;
    for (let p = 0; p < 5; p++) blade(g, x, y, a0 + p * 1.2566, L, 0.72, 0.68, p ? [176, 36, 22] : [214, 104, 60], p ? [238, 88, 46] : [250, 196, 130], clamp(t0 + 0.12));
  }
};
/** Hoa giấy: từng chùm ba cánh mỏng, lẫn lá xanh. */
const paper = (seed: number) => (g: G, w: number, h: number) => {
  const r = dice(seed), n = 46; sprig(seed + 1, 18, 48, 0.6, 0.48, [48, 74, 34], [122, 150, 70])(g, w, h);
  for (let i = 0; i < n; i++) { const k = i / n, q = Math.sqrt(1 - k) * w * 0.42 * (0.7 + r() * 0.32), a = i * 2.39996 + r(), x = w / 2 + Math.cos(a) * q, y = h / 2 + Math.sin(a) * q, a0 = r() * 6.283; for (let p = 0; p < 3; p++) blade(g, x, y, a0 + p * 2.094, 20 + r() * 5, 0.86, 0.55, [150, 40, 96], [240, 126, 182], clamp(0.2 + k * 0.6));  }
};
/** Cây chậu lá dài cong từ gốc (gốc ở cạnh dưới ô). */
const strap = (seed: number) => (g: G, w: number, h: number) => {
  const r = dice(seed), n = 30;
  for (let i = 0; i < n; i++) {
    const s = ((i * 0.618) % 1) * 2 - 1, L = h * (0.62 + r() * 0.34) * (1 - Math.abs(s) * 0.2), x1 = w / 2 + s * w * 0.42, top = h - L * (1 - Math.abs(s) * 0.35), t = clamp(0.2 + (i / n) * 0.45 + (r() - 0.5) * 0.25), x0 = w / 2 + s * w * 0.06, mx = w / 2 + s * w * 0.18, m = 4.4 + r() * 2.6;
    for (const [e, k] of [[-1, -0.1], [1, 0.1]] as const) { g.fillStyle = css([36, 66, 28], [150, 182, 84], clamp(t + k)); g.beginPath(); g.moveTo(x0, h); g.quadraticCurveTo(mx + e * m, top - h * 0.06, x1, Math.min(h - 6, top + Math.abs(s) * h * 0.3)); g.quadraticCurveTo(mx, top - h * 0.05 + 4, x0, h); g.fill(); }
  }
};
/** Cây chậu tán tròn (gốc ở cạnh dưới ô): thân mảnh, lá dày. */
const shrub = (seed: number, dark: C3, light: C3) => (g: G, w: number, h: number) => {
  const r = dice(seed), n = 40; for (let i = 0; i < 6; i++) twig(g, w / 2 + (i - 2.5) * 3, h, w * (0.2 + i * 0.12), h * (0.3 + r() * 0.25), 3);
  for (let i = 0; i < n; i++) { const k = i / n, q = Math.sqrt(1 - k) * (0.74 + r() * 0.3), a = i * 2.39996, x = w / 2 + Math.cos(a) * q * w * 0.4, y = h * 0.47 + Math.sin(a) * q * h * 0.39, up = 0.5 - 0.5 * Math.sin(a) * q; blade(g, x, y, a + (r() - 0.5) * 1.6, 46 + r() * 14, 0.56, 0.48, dark, light, clamp(0.06 + up * 0.5 + k * 0.3)); }
};

const CELLS = {
  fig0: [0, 0, 256, 256, sprig(3, 34, 66, 0.6, 0.5, [48, 74, 34], [122, 152, 70])], fig1: [256, 0, 256, 256, sprig(8, 30, 70, 0.58, 0.5, [50, 76, 34], [128, 156, 72])],
  dau0: [512, 0, 256, 256, sprig(5, 44, 54, 0.56, 0.48, [54, 78, 40], [134, 158, 82])], bang0: [768, 0, 256, 256, rosette(4, 0.03)],
  plume: [0, 256, 256, 256, plume(6)], flame: [256, 256, 256, 256, flame(7)], bonsai: [512, 256, 256, 256, sprig(9, 80, 38, 0.6, 0.5, [40, 68, 34], [108, 144, 68])], paper: [768, 256, 256, 256, paper(11)],
  strap: [0, 512, 256, 256, strap(13)], shrub: [256, 512, 256, 256, shrub(15, [44, 70, 32], [128, 158, 72])], willow0: [512, 512, 256, 512, willow(17)], willow1: [768, 512, 256, 512, willow(21)],
  bang1: [0, 768, 256, 256, rosette(12, 0.14)], croton: [256, 768, 256, 256, shrub(19, [56, 76, 32], [166, 170, 78])],
} satisfies Record<string, Cell>;
export type LeafCell = keyof typeof CELLS;
/** Tờ ảnh lá của cây trong phố (leafSheet, leafSteps, cellUv của outside/leaves.ts). */
export const TREE_SHEET = registerSheet('trees', CELLS);
/** UV [u0, v0, u1, v1] của một ô, v0 ở cạnh dưới. */
export const leafUv = (id: LeafCell): readonly [number, number, number, number] => { const [x, y, w, h] = CELLS[id]; return [(x + 3) / 1024, 1 - (y + h - 1.5) / 1024, (x + w - 3) / 1024, 1 - (y + 3) / 1024]; };

let bark: THREE.Texture | null = null;
/** Vỏ cây xám nứt dọc, lặp kín cả hai chiều; màu từng loài nhân thêm ở đỉnh. */
export function barkTexture(): THREE.Texture {
  if (bark) return bark;
  if (typeof document === 'undefined') return new THREE.DataTexture(new Uint8Array([190, 190, 190, 255]), 1, 1);   // test chạy ngoài trình duyệt
  const W = 256, H = 512, c = document.createElement('canvas'), g = c.getContext('2d')!, r = dice(31); c.width = W; c.height = H;
  g.fillStyle = 'rgb(176,172,166)'; g.fillRect(0, 0, W, H); g.lineCap = 'round';
  const wrap = (x: number, y: number, m: number, draw: (x: number, y: number) => void) => { for (const dx of [0, x < m ? W : x > W - m ? -W : NaN]) for (const dy of [0, y > H - 190 ? -H : NaN]) if (dx === dx && dy === dy) draw(x + dx, y + dy); };
  // Vài mảng sáng tối lớn và ít rãnh dọc rộng, mờ: đủ ra vỏ cây, không tả từng vết nứt
  for (let i = 0; i < 46; i++) { const s = 34 + r() * 60, v = 150 + r() * 62, x0 = r() * W, y0 = r() * H; g.fillStyle = `rgba(${v},${v * 0.97},${v * 0.92},0.3)`; wrap(x0, y0, 46, (x, y) => { g.beginPath(); g.ellipse(x, y, s * 0.32, s, 0, 0, 7); g.fill(); }); }
  for (let i = 0; i < 44; i++) {
    const x0 = r() * W, y0 = r() * H, L = 70 + r() * 110, sw = 5 + r() * 8, q = r() * 6.28, lw = 5 + r() * 6, deep = 0.14 + r() * 0.16;
    wrap(x0, y0, 20, (x, y) => { for (let k = 0; k < 8; k++) { const at = (t: number): [number, number] => [x + Math.sin(q + t * 4) * sw * 0.5, y + L * t], m = Math.sin(((k + 0.5) / 8) * 3.1416); g.strokeStyle = `rgba(70,58,48,${deep})`; g.lineWidth = lw * m; g.lineCap = 'butt'; g.beginPath(); g.moveTo(...at(k / 8)); g.lineTo(...at((k + 1.04) / 8)); g.stroke(); } });
  }
  bark = new THREE.CanvasTexture(c); bark.wrapS = bark.wrapT = THREE.RepeatWrapping; bark.colorSpace = THREE.SRGBColorSpace; bark.anisotropy = 8;
  return bark;
}

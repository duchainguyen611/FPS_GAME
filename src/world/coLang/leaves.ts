import * as THREE from 'three';
import { dice } from './skins';

/**
 * Ảnh lá có nền trong của Di Tích Cổ (vẽ bằng canvas, không dùng ảnh ngoài): lá sứ, tán đa, cỏ, dây leo, lá sen, lá rụng;
 * và ba dáng thông cho rừng xa. Viền trong suốt được tô sẵn màu lá để nhìn xa không bị viền đen.
 */
type G = CanvasRenderingContext2D;
const W = 1024;
/** Ô ảnh [x, y, rộng, cao] theo điểm ảnh, gốc ở góc trên trái. */
const CELL = {
  leaf: [0, 0, 128, 384], leafOld: [128, 0, 128, 384], flower: [256, 0, 256, 256], clump: [512, 0, 512, 512],
  fern: [256, 256, 256, 128], tuft: [0, 384, 256, 256], tuftDry: [256, 384, 256, 256],
  spill: [0, 640, 512, 128], ivy: [512, 512, 256, 512], lotus: [768, 512, 256, 256], petal: [768, 768, 128, 256],
  fall0: [896, 768, 64, 128], fall1: [960, 768, 64, 128], fall2: [896, 896, 64, 128], fall3: [960, 896, 64, 128],
  weed: [0, 768, 256, 256], ivyLow: [256, 768, 256, 256],
} as const;
export type LeafCell = keyof typeof CELL;
/** UV [u0, v0, u1, v1] của một ô (v0 ở mép dưới ảnh). */
export const leafUv = (c: LeafCell): number[] => { const [x, y, w, h] = CELL[c]; return [(x + 1.5) / W, 1 - (y + h - 1.5) / W, (x + w - 1.5) / W, 1 - (y + 1.5) / W]; };

const rgb = (r: number, g: number, b: number, k = 1) => `rgb(${(r * k) | 0},${(g * k) | 0},${(b * k) | 0})`;
/** Một lá thuôn từ (0, 0) dài `l` lên trên, rộng `w`, gân giữa sáng. */
function blade(g: G, l: number, w: number, fill: string, rib: string, veins = 0) {
  g.fillStyle = fill; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w * 0.9, -l * 0.28, w * 0.86, -l * 0.8, 0, -l); g.bezierCurveTo(-w * 0.86, -l * 0.8, -w * 0.9, -l * 0.28, 0, 0); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.14)'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w * 0.9, -l * 0.28, w * 0.86, -l * 0.8, 0, -l); g.fill();
  g.strokeStyle = rib; g.lineWidth = Math.max(0.8, w * 0.06); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * 0.97); g.stroke();
  g.lineWidth = Math.max(0.6, w * 0.025);
  for (let i = 1; i <= veins; i++) { const y = -l * (0.08 + (i / veins) * 0.82), s = w * 0.62 * Math.sin((i / (veins + 1)) * Math.PI * 0.94 + 0.1); g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(s * 0.6, y - l * 0.02, s, y - l * 0.05); g.moveTo(0, y); g.quadraticCurveTo(-s * 0.6, y - l * 0.02, -s, y - l * 0.05); g.stroke(); }
}
/** Búi cỏ: nhiều lá mảnh cong từ gốc. */
function tuft(g: G, w: number, h: number, seed: number, hue: number[], dry: number[]) {
  const R = dice(seed);
  for (let i = 0; i < 110; i++) {
    const t = R(), x0 = w / 2 + (R() - 0.5) * w * 0.34, lean = (R() - 0.5) * 1.5, top = h * (0.3 + R() * 0.66), x1 = x0 + lean * w * 0.42, k = 0.5 + 0.6 * (i / 110) + R() * 0.12, c = R() < 0.3 ? dry : hue;
    g.fillStyle = rgb(c[0], c[1], c[2], k); g.beginPath(); g.moveTo(x0 - 2.6 - t * 2, h); g.quadraticCurveTo(x0 + (x1 - x0) * 0.3 - 1.5, h - top * 0.7, x1, h - top); g.quadraticCurveTo(x0 + (x1 - x0) * 0.3 + 3, h - top * 0.62, x0 + 2.6 + t * 2, h); g.fill();
  }
}
/** Dây leo rủ: thân mảnh và lá tim xếp như vảy. */
function ivy(g: G, w: number, h: number, seed: number, n: number) {
  const R = dice(seed), leaf = (x: number, y: number, s: number, a: number, k: number) => {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = rgb(64 + R() * 26, 80 + R() * 22, 40, k); g.beginPath(); g.moveTo(0, s); g.bezierCurveTo(-s * 1.1, s * 0.2, -s * 0.8, -s * 0.7, 0, -s * 0.35); g.bezierCurveTo(s * 0.8, -s * 0.7, s * 1.1, s * 0.2, 0, s); g.fill();
    g.strokeStyle = 'rgba(150,160,104,0.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s * 0.3); g.lineTo(0, s * 0.85); g.stroke(); g.restore();
  };
  const vines = Array.from({ length: 9 }, () => ({ x: w * (0.1 + R() * 0.8), l: h * (0.42 + R() * R() * 0.56), p: R() * 6 }));
  for (const v of vines) { g.strokeStyle = '#3f3626'; g.lineWidth = 2.4; g.beginPath(); for (let y = 0; y < v.l; y += 8) g.lineTo(v.x + Math.sin(y * 0.018 + v.p) * w * 0.05, y); g.stroke(); }
  for (let i = 0; i < n; i++) { const v = vines[(R() * vines.length) | 0], t = R(), y = t * v.l, s = (6 + R() * 9) * (1 - t * 0.35); leaf(Math.min(w - s, Math.max(s, v.x + Math.sin(y * 0.018 + v.p) * w * 0.05 + (R() - 0.5) * w * 0.2 * (1.1 - t))), Math.max(s, y), s, (R() - 0.5) * 1.5, 0.5 + 0.62 * (i / n)); }
}
const DRAW: Record<LeafCell, (g: G, w: number, h: number) => void> = {
  leaf: (g, w, h) => { g.translate(w / 2, h - 2); blade(g, h - 6, w * 0.52, rgb(86, 112, 56), 'rgba(168,182,118,0.9)', 15); },
  leafOld: (g, w, h) => { g.translate(w / 2, h - 2); blade(g, h - 6, w * 0.5, rgb(150, 138, 62), 'rgba(206,190,120,0.9)', 14); const R = dice(9); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(98,66,34,${0.2 + R() * 0.4})`; g.beginPath(); g.ellipse((R() - 0.5) * w * 0.5, -30 - R() * (h - 70), 2 + R() * 7, 2 + R() * 9, R() * 3, 0, 7); g.globalCompositeOperation = 'source-atop'; g.fill(); } g.globalCompositeOperation = 'source-over'; },
  // Chùm hoa đại: năm cánh trắng, họng vàng
  flower: (g, w, h) => {
    const R = dice(17);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, d = Math.sqrt(i / 9) * w * 0.33; g.save(); g.translate(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d); g.rotate(R() * 6); const s = w * (0.13 + R() * 0.03);
      for (let p = 0; p < 5; p++) { g.save(); g.rotate((p / 5) * 6.283); const q = g.createLinearGradient(0, 0, 0, -s); q.addColorStop(0, '#e8b23c'); q.addColorStop(0.36, '#f3e2b4'); q.addColorStop(0.6, '#f4efe2'); q.addColorStop(1, '#d9cfc4'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * 0.62, -s * 0.3, s * 0.5, -s, s * 0.1, -s); g.bezierCurveTo(-s * 0.34, -s * 0.96, -s * 0.3, -s * 0.3, 0, 0); g.fill(); g.restore(); }
      g.restore();
    }
  },
  // Cụm tán đa: hàng trăm lá nhỏ, dưới tối trên sáng, mép thưa
  clump: (g, w, h) => {
    const R = dice(23);
    for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = R() * w * 0.34; g.strokeStyle = '#3a3226'; g.lineWidth = 2 + R() * 3; g.beginPath(); g.moveTo(w / 2, h * 0.6); g.quadraticCurveTo(w / 2 + Math.cos(a) * d * 0.5, h * 0.5 + Math.sin(a) * d * 0.7, w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d); g.stroke(); }
    for (let i = 0; i < 620; i++) {
      const t = i / 620, a = R() * 6.28, d = Math.sqrt(R()) * w * 0.45 * (0.78 + 0.22 * Math.sin(a * 5 + 1)), x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d * 0.92, k = (0.34 + t * 0.62) * (1.16 - (y / h) * 0.42);
      g.save(); g.translate(x, y); g.rotate(a + 1.57 + (R() - 0.5) * 1.8); blade(g, 24 + R() * 16, 9 + R() * 5, rgb(68 + R() * 24, 90 + R() * 16, 54, k), `rgba(150,160,100,${0.12 + t * 0.2})`); g.restore();
    }
  },
  fern: (g, w, h) => { const R = dice(29); for (let i = 0; i < 13; i++) { const a = -1.57 + (i / 12 - 0.5) * 2.5, l = h * (0.72 + R() * 0.4); g.save(); g.translate(w / 2, h); g.rotate(a + 1.57); for (let q = 0; q < 20; q++) { const t = q / 20, s = 18 * Math.sin((t * 0.86 + 0.1) * 3.1); g.strokeStyle = rgb(70, 92, 44, 0.6 + t * 0.5); g.lineWidth = 3.4 - t * 2; g.beginPath(); g.moveTo(-s, -l * t - s * 0.5); g.lineTo(0, -l * t); g.lineTo(s, -l * t - s * 0.5); g.stroke(); } g.restore(); } },
  tuft: (g, w, h) => tuft(g, w, h, 31, [84, 100, 48], [140, 128, 74]),
  tuftDry: (g, w, h) => tuft(g, w, h, 37, [116, 112, 64], [92, 102, 52]),
  // Dải đất cỏ lấn lên mặt gạch: mép trên rách
  spill: (g, w, h) => {
    const R = dice(41);
    for (let i = 0; i < 900; i++) { const x = R() * w, e = 0.42 + 0.3 * Math.sin(x * 0.034) * Math.sin(x * 0.0123 * 2 + 1), y = h - R() ** 1.5 * h * e * 1.35, s = 3 + R() * 9; g.fillStyle = `rgba(${R() < 0.5 ? '70,60,42' : '74,78,42'},${0.8 + R() * 0.2})`; for (const dx of [-w, 0, w]) { g.beginPath(); g.ellipse(x + dx, y, s, s * 0.6, R() * 3, 0, 7); g.fill(); } }
    for (let i = 0; i < 700; i++) { const x = R() * w, y = h - R() ** 1.4 * h * 0.62, l = 6 + R() * 16, a = -1.57 + (R() - 0.5) * 2; g.strokeStyle = rgb(80 + R() * 50, 92 + R() * 26, 44, 0.7 + R() * 0.4); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  },
  ivy: (g, w, h) => ivy(g, w, h, 43, 560),
  ivyLow: (g, w, h) => ivy(g, w, h, 47, 300),
  // Lá sen nhìn từ trên: mép lượn, gân toả, khuyết ở cuống
  lotus: (g, w, h) => {
    const c = w / 2, r = w * 0.485, R = dice(53), q = g.createRadialGradient(c, c, 4, c, c, r); q.addColorStop(0, rgb(146, 158, 96)); q.addColorStop(0.16, rgb(88, 118, 66)); q.addColorStop(0.75, rgb(70, 104, 62)); q.addColorStop(1, rgb(104, 108, 56));
    g.fillStyle = q; g.beginPath(); for (let i = 0; i <= 90; i++) { const a = 0.1 + (i / 90) * 6.08, m = r * (0.95 + 0.035 * Math.sin(a * 9) + 0.015 * Math.sin(a * 23)); g.lineTo(c + Math.cos(a) * m, c + Math.sin(a) * m); } g.lineTo(c + 8, c); g.closePath(); g.fill();
    g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(166,184,120,0.42)';
    for (let i = 0; i < 22; i++) { const a = 0.24 + (i / 22) * 6; g.lineWidth = 2.2; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * r * 0.62, c + Math.sin(a) * r * 0.62); g.stroke(); g.lineWidth = 1.2; for (const e of [-0.1, 0.1]) { g.beginPath(); g.moveTo(c + Math.cos(a) * r * 0.6, c + Math.sin(a) * r * 0.6); g.lineTo(c + Math.cos(a + e) * r, c + Math.sin(a + e) * r); g.stroke(); } }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${R() < 0.6 ? '96,78,40' : '40,56,34'},${0.12 + R() * 0.3})`; g.beginPath(); g.ellipse(R() * w, R() * h, 3 + R() * 16, 3 + R() * 10, R() * 3, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  },
  petal: (g, w, h) => { const q = g.createLinearGradient(0, h, 0, 0); q.addColorStop(0, '#efe2c8'); q.addColorStop(0.4, '#eec3cc'); q.addColorStop(1, '#c9607e'); g.fillStyle = q; g.beginPath(); g.moveTo(w / 2, h - 2); g.bezierCurveTo(w * 1.08, h * 0.66, w * 0.96, h * 0.2, w / 2, 3); g.bezierCurveTo(w * 0.04, h * 0.2, -w * 0.08, h * 0.66, w / 2, h - 2); g.fill(); g.strokeStyle = 'rgba(180,80,110,0.28)'; g.lineWidth = 1.5; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(w / 2, h - 6); g.quadraticCurveTo(w / 2 + i * w * 0.13, h * 0.5, w / 2 + i * 3, 12); g.stroke(); } },
  fall0: (g, w, h) => { g.translate(w / 2, h - 3); blade(g, h - 8, w * 0.5, rgb(142, 104, 52), 'rgba(196,164,104,0.8)', 9); },
  fall1: (g, w, h) => { g.translate(w / 2, h - 3); blade(g, h - 8, w * 0.42, rgb(108, 74, 42), 'rgba(160,122,80,0.8)', 9); },
  fall2: (g, w, h) => { g.translate(w / 2, h - 3); blade(g, h - 8, w * 0.5, rgb(164, 136, 66), 'rgba(110,84,46,0.8)', 8); },
  fall3: (g, w, h) => { g.translate(w / 2, h - 3); blade(g, h - 8, w * 0.46, rgb(88, 94, 48), 'rgba(150,146,94,0.8)', 8); },
  // Bèo tấm loang trên mặt nước
  weed: (g, w, h) => { const R = dice(59); for (let i = 0; i < 1500; i++) { const a = R() * 6.28, d = R() ** 0.7 * w * 0.47 * (0.72 + 0.28 * Math.sin(a * 3 + 1) * Math.cos(a * 5)), s = 2.4 + R() * 3.4; g.fillStyle = rgb(84 + R() * 40, 106 + R() * 30, 48, 0.62 + R() * 0.5); g.beginPath(); g.ellipse(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, s, s * 0.8, R() * 3, 0, 7); g.fill(); } },
};

/** Tô màu lá vào vùng trong suốt (mỗi ô `cell` điểm một màu trung bình) rồi trả ảnh dữ liệu. */
function bleed(c: HTMLCanvasElement, cell: number): THREE.DataTexture {
  const w = c.width, h = c.height, im = c.getContext('2d')!.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4);
  for (let cy = 0; cy < h; cy += cell) for (let cx = 0; cx < w; cx += cell) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = cy; y < cy + cell; y += 2) for (let x = cx; x < cx + cell; x += 2) { const i = (y * w + x) * 4; if (im[i + 3] > 128) { r += im[i]; g += im[i + 1]; b += im[i + 2]; n++; } }
    if (n) { r /= n; g /= n; b /= n; } else { r = 70; g = 76; b = 44; }
    for (let y = cy; y < cy + cell; y++) for (let x = cx; x < cx + cell; x++) {
      const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, a = im[i + 3];
      if (a > 40) { out[o] = im[i]; out[o + 1] = im[i + 1]; out[o + 2] = im[i + 2]; } else { out[o] = r; out[o + 1] = g; out[o + 2] = b; }
      out[o + 3] = a;
    }
  }
  const t = new THREE.DataTexture(out, w, h); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
/** Ánh viền hoàng hôn: điểm lá sát mép trên trái (phía mặt trời) ngả sang màu nắng, `k` độ đậm. */
function rimLight(g: G, x: number, y: number, w: number, h: number, k: number, step: number) {
  const im = g.getImageData(x, y, w, h), d = im.data, A = (i: number, j: number) => (i < 0 || j < 0 ? 0 : d[(j * w + i) * 4 + 3]);
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const o = (j * w + i) * 4; if (d[o + 3] < 90) continue; const e = (A(i - step, j - step) < 60 ? 0.6 : 0) + (A(i - step * 2, j - step * 2) < 60 ? 0.4 : 0); if (!e) continue; const q = e * k; d[o] += (255 - d[o]) * q; d[o + 1] += (178 - d[o + 1]) * q; d[o + 2] += (112 - d[o + 2]) * q; }
  g.putImageData(im, x, y);
}
const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = W; return c; };
let leaves: THREE.DataTexture | null = null, pines: THREE.DataTexture | null = null;
/** Ảnh gộp mọi loại lá. */
export function leafTexture(): THREE.DataTexture {
  if (leaves) return leaves;
  const c = canvas(), g = c.getContext('2d', { willReadFrequently: true })!;
  for (const id of Object.keys(CELL) as LeafCell[]) { const [x, y, w, h] = CELL[id]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); DRAW[id](g, w, h); g.restore(); }
  rimLight(g, ...CELL.clump, 0.18, 3);
  return leaves = bleed(c, 64);
}
/** Ba dáng thông già cạnh nhau (mỗi cây một phần ba ảnh): thân cao trơ, tán dẹt lệch, chùm lá kim. */
export function pineTexture(): THREE.DataTexture {
  if (pines) return pines;
  const c = canvas(), g = c.getContext('2d', { willReadFrequently: true })!, R = dice(67);
  // Chùm lá kim vẽ sẵn rồi đóng dấu
  const tufts = [0, 1, 2, 3].map((v) => {
    const t = document.createElement('canvas'); t.width = t.height = 72; const q = t.getContext('2d')!;
    for (let i = 0; i < 90; i++) { const a = -1.57 + (R() - 0.5) * 3.9, l = 16 + R() * 18, k = (0.5 + (i / 90) * 0.7) * (0.72 + v * 0.17); q.strokeStyle = rgb(70 + v * 9, 84 + v * 7, 52, k); q.lineWidth = 1.3; q.beginPath(); q.moveTo(36 + (R() - 0.5) * 12, 42 + (R() - 0.5) * 6); q.lineTo(36 + Math.cos(a) * l, 42 + Math.sin(a) * l * 0.82); q.stroke(); }
    return t;
  });
  for (let n = 0; n < 3; n++) {
    const x0 = n * 341 + 170, lean = (R() - 0.5) * 60, X = (t: number) => x0 + lean * t * t + Math.sin(t * 5 + n) * 7, Y = (t: number) => W - 2 - t * (W - 70), from = 0.4 + n * 0.07;
    g.strokeStyle = '#5a4636'; g.lineCap = 'round';
    for (let i = 0; i < 40; i++) { const t = i / 40; g.lineWidth = 19 * (1 - t * 0.82); g.strokeStyle = rgb(98 + t * 26, 74 + t * 8, 56, 0.72 + 0.2 * Math.sin(i * 2.1)); g.beginPath(); g.moveTo(X(t), Y(t)); g.lineTo(X((i + 1.2) / 40), Y((i + 1.2) / 40)); g.stroke(); }
    const B = 19;
    for (let i = 0; i < B; i++) {   // cành từ dưới lên, tán hình ô lệch
      const t = from + (i / B) * (0.99 - from), side = i % 2 ? 1 : -1, l = 148 * Math.sin(((t - from) / (1.06 - from)) * 2.5 + 0.5) * (0.62 + R() * 0.45), x1 = X(t) + side * l, y1 = Y(t) - 8 - R() * 34 - l * 0.12, light = 0.4 + (i / B) * 0.6;
      g.strokeStyle = rgb(84, 66, 50, 0.8); g.lineWidth = 6 * (1.25 - t); g.beginPath(); g.moveTo(X(t), Y(t)); g.quadraticCurveTo(X(t) + side * l * 0.5, Y(t) - 2, x1, y1); g.stroke();
      const m = 6 + ((l / 16) | 0);
      for (let q = 0; q < m; q++) { const p = 0.24 + 0.8 * (q / m), bx = X(t) + side * l * p + (R() - 0.5) * 18, by = Y(t) + (y1 - Y(t)) * p * p - 5 + (R() - 0.5) * 22, s = 46 + R() * 28; g.drawImage(tufts[Math.min(3, Math.max(0, ((light + R() * 0.45) * 2.8) | 0))], bx - s / 2, by - s * 0.62, s, s * 0.86); }
    }
  }
  for (let n = 0; n < 3; n++) rimLight(g, n * 341, 0, 341, W, 0.62, 4);
  return pines = bleed(c, 32);
}

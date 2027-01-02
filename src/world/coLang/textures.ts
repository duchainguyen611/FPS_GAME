import * as THREE from 'three';
import { hash } from '../saPa/kit';
import { fbm, make, rgb, S, specks, type G } from '../saPa/textures';
import { ALTAR, CL, HALL, HUTS, MOUND, POND, SOLIDS, TOWER } from './layout';

/** Ảnh bề mặt của Di Tích Cổ, vẽ bằng canvas lúc dựng map (không dùng ảnh ngoài). Mọi ảnh lặp liền mép. */
export const TILE = { granite: 2.4, moss: 2.6, brick: 1.6, plaster: 3.4, lacquer: 1.8, royal: 1.7, slate: 1.7, grass: 5, court: 2.4, deck: 2 } as const;
export type Skin = keyof typeof TILE;

/** Nhân sáng / pha màu theo nhiễu mượt lặp mép: `f` trả [r, g, b] mới. */
function shade(g: G, f: (r: number, gr: number, b: number, x: number, y: number) => [number, number, number]) {
  const im = g.getImageData(0, 0, S, S), d = im.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; [d[i], d[i + 1], d[i + 2]] = f(d[i], d[i + 1], d[i + 2], x, y); }
  g.putImageData(im, 0, 0);
}
/** Khối xây so le: `rows` hàng, viên dài `w0`..`w1` điểm ảnh, mạch `gap`. */
function courses(g: G, rows: number, w0: number, w1: number, gap: number, seed: number, mortar: string, color: (r: number, i: number, k: number) => string) {
  g.fillStyle = mortar; g.fillRect(0, 0, S, S);
  const H = S / rows;
  for (let r = 0; r < rows; r++) {
    const n = Math.max(2, Math.round(S / (w0 + hash(r, seed) * (w1 - w0)))), W = S / n, off = (r % 2) * W * 0.5;
    for (let i = 0; i < n; i++) for (const dx of [0, -S]) {
      const x = i * W + off + dx, k = 0.84 + hash(i, r, seed + 1) * 0.28, y = r * H;
      g.fillStyle = color(r, i, k); g.fillRect(x + gap / 2, y + gap / 2, W - gap, H - gap);
      g.fillStyle = 'rgba(255,248,230,0.13)'; g.fillRect(x + gap / 2, y + gap / 2, W - gap, 2.5);
      g.fillStyle = 'rgba(12,10,8,0.24)'; g.fillRect(x + gap / 2, y + H - gap / 2 - 3, W - gap, 3);
    }
  }
}
/** Rêu xanh loang ở chỗ nhiễu cao. */
const mossy = (g: G, seed: number, lo: number, hi: number, max: number) => shade(g, (r, gr, b, x, y) => {
  const n = fbm(x, y, 5, seed, 5), t = Math.min(1, Math.max(0, (n - lo) / (hi - lo))), k = t * t * (3 - 2 * t) * max, v = 0.75 + 0.5 * fbm(x, y, 32, seed + 9, 2);
  return [r + (74 * v - r) * k, gr + (92 * v - gr) * k, b + (48 * v - b) * k];
});
/** Ngói ống tráng men: v chạy dọc mái. */
function glazed(g: G, base: [number, number, number], seed: number) {
  const N = 8, W = S / N, R = 7, H = S / R;
  for (let i = 0; i < N; i++) for (let r = 0; r < R; r++) {
    const k = 0.82 + hash(i, r, seed) * 0.3, x = i * W, y = r * H, c = (m: number) => rgb(base[0], base[1], base[2], k * m), gr = g.createLinearGradient(x, 0, x + W, 0);
    gr.addColorStop(0, c(0.3)); gr.addColorStop(0.22, c(0.44)); gr.addColorStop(0.3, c(0.7)); gr.addColorStop(0.5, c(1.25)); gr.addColorStop(0.62, c(1.05)); gr.addColorStop(0.76, c(0.6)); gr.addColorStop(1, c(0.3));
    g.fillStyle = gr; g.fillRect(x, y, W + 0.5, H + 0.5);
    g.fillStyle = 'rgba(14,10,6,0.5)'; g.fillRect(x + W * 0.24, y + H - 5, W * 0.52, 5);
    g.fillStyle = 'rgba(255,246,214,0.28)'; g.fillRect(x + W * 0.42, y + 3, W * 0.1, H - 12);
  }
  specks(g, 240, seed + 3, ['rgba(40,46,24,0.3)', 'rgba(24,20,14,0.28)'], 2, 10);
}

const PAINT: Record<Skin, (g: G) => void> = {
  // Đá thanh Huế xẻ vuông, xám lạnh, vệt rêu nhẹ
  granite: (g) => { courses(g, 5, 120, 190, 5, 11, '#4a4a46', (r, i, k) => rgb(150 + hash(i, r, 12) * 10, 152, 146, k)); specks(g, 1500, 13, ['rgba(40,42,40,0.2)', 'rgba(220,222,214,0.18)'], 0.6, 2.4); mossy(g, 15, 0.56, 0.78, 0.55); },
  // Đá cổ phủ rêu dày
  moss: (g) => { courses(g, 7, 90, 150, 6, 21, '#3a3a33', (r, i, k) => rgb(132 + hash(i, r, 22) * 14, 130, 116, k)); specks(g, 900, 23, ['rgba(30,30,24,0.24)', 'rgba(206,204,184,0.14)'], 0.8, 4); mossy(g, 25, 0.44, 0.68, 0.72); },
  // Gạch vồ nâu đỏ
  brick: (g) => { courses(g, 11, 84, 96, 5, 31, '#5e554a', (r, i, k) => rgb(146 + hash(i, r, 32) * 24, 98 + hash(i, r, 33) * 14, 78, k)); specks(g, 900, 34, ['rgba(40,24,16,0.22)', 'rgba(214,180,150,0.14)'], 0.8, 3.4); mossy(g, 35, 0.58, 0.8, 0.6); },
  // Vôi vàng cung đình loang nước mưa
  plaster: (g) => {
    g.fillStyle = '#efe6d2'; g.fillRect(0, 0, S, S);
    shade(g, (r, gr, b, x, y) => { const k = 0.8 + 0.34 * fbm(x, y, 4, 41, 5), s = 1 - 0.13 * Math.min(1, Math.max(0, (fbm(x, y, 7, 43, 5) - 0.52) * 4.5)); return [r * k * s, gr * k * s, b * k * s * 0.98]; });
    for (let i = 0; i < 46; i++) { const x = hash(i, 45) * S, h = 60 + hash(i, 46) * 240; g.fillStyle = `rgba(66,56,40,${0.03 + hash(i, 47) * 0.06})`; g.fillRect(x, 0, 3 + hash(i, 48) * 10, h); }
    specks(g, 500, 49, ['rgba(70,58,40,0.18)', 'rgba(255,250,236,0.2)'], 0.7, 3);
  },
  // Gỗ sơn son
  lacquer: (g) => {
    g.fillStyle = '#d6c2b6'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${hash(i, 51) < 0.6 ? '50,20,14' : '255,226,206'},${0.04 + hash(i, 52) * 0.09})`; g.fillRect(hash(i, 53) * S, 0, 0.8 + hash(i, 54) * 3, S); }
    shade(g, (r, gr, b, x, y) => { const k = 0.86 + 0.26 * fbm(x, y, 6, 55, 4); return [r * k, gr * k, b * k]; });
  },
  royal: (g) => glazed(g, [70, 124, 134], 61),    // ngói men lam ngọc (hư cấu)
  slate: (g) => glazed(g, [104, 112, 96], 71),    // ngói âm dương phủ rêu
  // Cỏ úa lẫn đất, rêu
  grass: (g) => {
    g.fillStyle = '#7d7a58'; g.fillRect(0, 0, S, S);
    shade(g, (_r, _g, _b, x, y) => { const n = fbm(x, y, 5, 81, 5), t = Math.min(1, Math.max(0, (n - 0.42) * 5)), k = 0.72 + 0.5 * fbm(x, y, 24, 83, 3); return [(120 + (82 - 120) * t) * k, (104 + (102 - 104) * t) * k, (78 + (50 - 78) * t) * k]; });
    for (let i = 0; i < 3600; i++) { const x = hash(i, 85) * S, y = hash(i, 86) * S, a = -1.57 + (hash(i, 87) - 0.5) * 1.6, l = 4 + hash(i, 88) * 9; g.strokeStyle = ['rgba(70,88,40,0.5)', 'rgba(142,140,84,0.42)', 'rgba(54,62,32,0.45)'][i % 3]; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    specks(g, 500, 89, ['rgba(168,160,136,0.5)', 'rgba(64,56,44,0.45)'], 0.6, 2.2);
  },
  // Gạch Bát Tràng lát sân, rêu trong mạch
  court: (g) => {
    g.fillStyle = '#4d4f38'; g.fillRect(0, 0, S, S);
    const N = 6, W = S / N;
    for (let r = 0; r < N; r++) for (let i = 0; i < N; i++) {
      const k = 0.82 + hash(i, r, 91) * 0.3, warm = hash(i, r, 92) * 22;
      g.fillStyle = rgb(158 + warm, 118 + warm * 0.4, 92, k); g.beginPath(); g.roundRect(i * W + 3, r * W + 3, W - 6, W - 6, 5); g.fill();
      g.fillStyle = 'rgba(255,236,210,0.13)'; g.fillRect(i * W + 6, r * W + 4, W - 12, 3);
    }
    specks(g, 1100, 93, ['rgba(40,30,22,0.18)', 'rgba(236,214,188,0.14)'], 0.8, 3.4); mossy(g, 95, 0.56, 0.8, 0.62);
  },
  // Ván sàn lim
  deck: (g) => {
    const N = 9, H = S / N;
    for (let i = 0; i < N; i++) {
      g.fillStyle = rgb(142, 100, 68, 0.82 + hash(i, 101) * 0.32); g.fillRect(0, i * H, S, H);
      for (let j = 0; j < 22; j++) { g.fillStyle = `rgba(${hash(i, j, 102) < 0.6 ? '50,30,18' : '222,184,140'},${0.05 + hash(i, j, 103) * 0.12})`; g.fillRect(0, i * H + hash(i, j, 104) * H, S, 0.8 + hash(i, j, 105) * 1.8); }
      g.fillStyle = 'rgba(16,9,5,0.85)'; g.fillRect(0, i * H, S, 2.6);
    }
  },
};
const cached = new Map<string, THREE.CanvasTexture>();
/** UV của lưới tính bằng mét nên chia theo số mét một ảnh phủ. */
export function surface(id: Skin): THREE.CanvasTexture {
  let t = cached.get(id);
  if (!t) { t = make(S, S, PAINT[id]); t.repeat.set(1 / TILE[id], 1 / TILE[id]); cached.set(id, t); }
  return t;
}

// ───────────── Ảnh gộp: hoành phi, bông sen đá, hoa văn mây ─────────────

const AW = 2048, AH = 2048;
const uvOf = (x: number, y: number, w: number, h: number) => [(x + 2) / AW, 1 - (y + h - 2) / AH, (x + w - 2) / AW, 1 - (y + 2) / AH];
/** Dùng cùng tên cho biển, sơ đồ chỉ đường và hai nhà ở góc thành. */
const PLACES = [
  { ...HALL, sign: 'SẢNH TRUNG TÂM' }, { ...TOWER, sign: 'GÁC CANH' },
  { ...MOUND, sign: 'HẦM ĐÁ' }, { ...ALTAR, sign: 'ĐÀI QUAN SÁT' }, ...HUTS,
] as const;
export const SIGNS = ['DI TÍCH CỔ', ...PLACES.map(p => p.sign), 'HỒ BÍCH LIÊN', 'CŨI SẮT'] as const;
export const ATLAS = {
  sign: (t: (typeof SIGNS)[number]) => { const i = SIGNS.indexOf(t); return uvOf((i % 3) * 682, Math.floor(i / 3) * 200, 682, 200); },
  lotus: uvOf(0, 640, 768, 768),
  screen: uvOf(0, 1416, 1536, 512),
  plan: uvOf(784, 640, 480, 178),
  /** Gỗ chạm mây, sơn son thếp vàng (cửa, tủ gỗ). */
  carved: uvOf(1280, 640, 512, 768),
  /** Dải mây cuốn quanh cột sơn son (lặp liền mép ngang). */
  band: uvOf(1536, 1416, 512, 256),
};
/** Một cánh sen nhọn mọc từ gốc toạ độ lên trên (−y), dài `l`, nửa bề rộng `w`, có gân giữa. */
function petal(g: G, l: number, w: number, ink: string, dark: string, line: number) {
  g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-w * 1.25, -l * 0.3, -w * 0.95, -l * 0.74, 0, -l); g.bezierCurveTo(w * 0.95, -l * 0.74, w * 1.25, -l * 0.3, 0, 0); g.closePath();
  g.fillStyle = ink; g.fill(); g.strokeStyle = dark; g.lineWidth = line; g.lineJoin = 'round'; g.stroke();
  g.lineWidth = line * 0.55; for (const k of [-0.42, 0, 0.42]) { g.beginPath(); g.moveTo(k * w * 0.5, -l * 0.34); g.quadraticCurveTo(k * w * 1.3, -l * 0.6, k * w * 0.35, -l * (k ? 0.82 : 0.88)); g.stroke(); }
}
/** Bông sen nở nhìn từ trên xuống, ba lớp cánh quanh gương sen (người dùng 2026-12-30: map không dùng hoa văn mặt trống). */
function lotus(g: G, cx: number, cy: number, R: number, tones: readonly [string, string, string], dark: string) {
  [[10, 0.98, 0.25, 0], [10, 0.78, 0.2, 0.5], [7, 0.54, 0.17, 0.25]].forEach(([n, l, w, off], j) => { for (let i = 0; i < n; i++) { g.save(); g.translate(cx, cy); g.rotate(((i + off) / n) * Math.PI * 2); petal(g, R * l, R * w, tones[j], dark, R * 0.016); g.restore(); } });
  g.fillStyle = dark; g.beginPath(); g.arc(cx, cy, R * 0.2, 0, 7); g.fill(); g.fillStyle = tones[2]; g.beginPath(); g.arc(cx, cy, R * 0.17, 0, 7); g.fill();
  g.fillStyle = dark; for (let i = 0; i < 8; i++) { const a = (i / 7) * Math.PI * 2, r = i < 7 ? R * 0.105 : 0; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, R * 0.026, 0, 7); g.fill(); }
}
/** Dải mây cuộn. */
function clouds(g: G, x: number, y: number, w: number, r: number, ink: string) {
  g.strokeStyle = ink; g.lineWidth = r * 0.22; g.lineCap = 'round';
  for (let cx = x + r; cx < x + w - r * 0.5; cx += r * 2.3) { g.beginPath(); for (let t = 0; t < 9.6; t += 0.25) { const k = r * (1 - t / 11); g.lineTo(cx + Math.cos(t) * k, y - Math.sin(t) * k); } g.stroke(); g.beginPath(); g.moveTo(cx + r, y); g.quadraticCurveTo(cx + r * 1.2, y + r * 1.1, cx + r * 1.9, y + r * 0.7); g.stroke(); }
}
/** Bảng chỉ đường trong sảnh, vẽ từ mặt bằng thật của thành. */
function drawPlan(g: G) {
  g.save();
  g.translate(784, 640);
  g.fillStyle = '#163b3d'; g.fillRect(0, 0, 480, 178);
  g.strokeStyle = '#d9b676'; g.lineWidth = 2; g.strokeRect(5, 5, 470, 168);
  const scale = 72 / CL.halfZ, X = (x: number) => 109 + x * scale, Z = (z: number) => 89 + z * scale;
  g.strokeRect(X(-CL.halfX), Z(-CL.halfZ), CL.halfX * 2 * scale, CL.halfZ * 2 * scale);
  g.fillStyle = '#40878d';
  g.fillRect(X(POND.x0), Z(POND.z0), (POND.x1 - POND.x0) * scale, (POND.z1 - POND.z0) * scale);
  g.fillStyle = '#c4c7a6';
  for (const s of SOLIDS) if (s.y0 <= 0 && s.y1 > 0.5)
    g.fillRect(X(s.x0), Z(s.z0), Math.max(1, (s.x1 - s.x0) * scale), Math.max(1, (s.z1 - s.z0) * scale));
  g.fillStyle = '#ffe7ac'; g.font = 'bold 20px serif'; g.fillText('SƠ ĐỒ THÀNH CỔ', 337, 37);
  g.fillRect(220, 54, 234, 1);
  PLACES.forEach((p, i) => {
    const x = 227 + (i % 2) * 125, y = 78 + Math.floor(i / 2) * 32;
    g.fillStyle = '#fff1ca'; g.font = 'bold 11px sans-serif';
    g.fillText(p.sign, x + 60, y, 92);
    for (const [u, v] of [[x, y], [X((p.x0 + p.x1) / 2), Z((p.z0 + p.z1) / 2)]]) {
      g.fillStyle = '#a13d28'; g.beginPath(); g.arc(u, v, 9, 0, 2 * Math.PI); g.fill();
      g.fillStyle = '#fff1ca'; g.fillText(String(i + 1), u, v + 1);
    }
  });
  g.restore();
}

function drawAtlas(g: G) {
  g.fillStyle = '#6a5a44'; g.fillRect(0, 0, AW, AH);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGNS.forEach((text, i) => {
    // Ba biển một hàng: vẽ ở khổ 1024 rồi ép ngang, dán lên bảng 1024 : 200 thì chữ về đúng dáng
    const x = 0, y = Math.floor(i / 3) * 200, stone = i >= 3 && text !== HUTS[0].sign;
    g.save(); g.translate((i % 3) * 682, 0); g.scale(682 / 1024, 1);
    g.fillStyle = stone ? '#55564f' : '#5c1712'; g.fillRect(x, y, 1024, 200);
    for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(0,0,0,${0.03 + hash(i, k, 7) * 0.09})`; g.fillRect(x, y + hash(i, k, 8) * 200, 1024, 3); }
    const gold = stone ? '#d8cba0' : '#f2c65a';
    g.strokeStyle = gold; g.lineWidth = 7; g.strokeRect(x + 12, y + 12, 1000, 176); g.lineWidth = 2.5; g.strokeRect(x + 25, y + 25, 974, 150);
    clouds(g, x + 30, y + 100, 110, 28, gold); clouds(g, x + 890, y + 100, 110, 28, gold);
    g.fillStyle = gold; g.font = `700 ${text.length > 12 ? 84 : 106}px "Times New Roman", serif`; g.fillText(text, x + 512, y + 106, 688);
    g.restore();
  });
  drawPlan(g);
  // Bông sen trên đá, mây cuộn bốn góc
  g.fillStyle = '#5a5b52'; g.fillRect(0, 640, 768, 768); lotus(g, 384, 1024, 366, ['#8f8059', '#ad9a68', '#c9b27a'], '#3c3b31');
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.save(); g.translate(384, 1024); g.scale(sx, sy); clouds(g, 236, -302, 130, 46, '#a4925f'); g.restore(); }
  // Cửa chạm
  g.fillStyle = '#5a1812'; g.fillRect(1280, 640, 512, 768);
  for (let i = 0; i < 4; i++) { const x = 1280 + i * 128; g.fillStyle = '#7a261a'; g.fillRect(x + 8, 650, 112, 748); g.strokeStyle = '#d6a444'; g.lineWidth = 4; g.strokeRect(x + 16, 662, 96, 400); g.strokeRect(x + 16, 1080, 96, 300); g.lineWidth = 2.5; for (let k = 0; k < 9; k++) { const y = 690 + k * 42; g.beginPath(); g.moveTo(x + 64, y - 16); g.lineTo(x + 100, y + 4); g.lineTo(x + 64, y + 24); g.lineTo(x + 28, y + 4); g.closePath(); g.stroke(); } clouds(g, x + 18, 1180, 96, 24, '#d6a444'); clouds(g, x + 18, 1290, 96, 24, '#d6a444'); }
  // Bình phong: bông sen giữa, mây hai bên, sóng nước
  g.fillStyle = '#5c5d54'; g.fillRect(0, 1416, 1536, 512); g.strokeStyle = '#c9b27a'; g.lineWidth = 10; g.strokeRect(20, 1436, 1496, 472);
  lotus(g, 768, 1650, 204, ['#9c8c60', '#bba871', '#d9c489'], '#3e3d33');
  for (const [x, y] of [[60, 1530], [120, 1660], [60, 1770], [1010, 1530], [1070, 1660], [1010, 1770]]) clouds(g, x, y, 440, 44, '#c9b27a');
  for (let r = 0; r < 2; r++) for (let x = 40; x < 1490; x += 48) { g.lineWidth = 4; g.beginPath(); g.arc(x + (r % 2) * 24, 1894, 24 + r * 10, Math.PI, 0); g.stroke(); }
  // Dải mây quanh cột
  g.fillStyle = '#6a1a12'; g.fillRect(1536, 1416, 512, 256);
  for (let i = 0; i < 4; i++) { clouds(g, 1536 + i * 128 + 6, 1500, 100, 34, '#d2a046'); clouds(g, 1536 + i * 128 + 30, 1606, 80, 24, '#b88636'); }
  for (const [y, h] of [[1420, 8], [1660, 8]]) { g.fillStyle = '#d2a046'; g.fillRect(1536, y, 512, h); }
  // Bụi thời gian: loang sẫm, xước, thếp vàng sờn trên mọi tấm
  for (let i = 0; i < 520; i++) { const x = hash(i, 201) * AW, y = hash(i, 202) * 1930, r = 14 + hash(i, 203) * 60; g.fillStyle = `rgba(${hash(i, 204) < 0.7 ? '20,16,12' : '120,112,92'},${0.03 + hash(i, 205) * 0.07})`; g.beginPath(); g.ellipse(x, y, r, r * (0.4 + hash(i, 206)), hash(i, 207) * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 2600; i++) { const x = hash(i, 211) * AW, y = hash(i, 212) * 1930; g.fillStyle = `rgba(${hash(i, 213) < 0.7 ? '26,18,12' : '176,164,136'},${0.12 + hash(i, 214) * 0.3})`; g.fillRect(x, y, 1 + hash(i, 215) * 3, 1 + hash(i, 216) * 9); }
}
export function atlas(): THREE.CanvasTexture {
  let t = cached.get('atlas');
  if (!t) cached.set('atlas', t = make(AW, AH, drawAtlas, false));
  return t;
}

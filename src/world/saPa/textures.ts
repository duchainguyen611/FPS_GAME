import * as THREE from 'three';
import { hash } from './kit';

/** Ảnh bề mặt của map Sa Pa, vẽ bằng canvas lúc dựng map (không dùng ảnh ngoài). Mọi ảnh lặp liền mép. */
export const S = 512;
/** Số mét một ảnh phủ. */
export const TILE = { planks: 2, stone: 2.4, clay: 3, tiles: 2, paving: 3.2, dirt: 5, straw: 1.2 } as const;

export type G = CanvasRenderingContext2D;
/** Ảnh vẽ bằng canvas (Di Tích Cổ dùng chung các hàm vẽ này). */
export function make(w: number, h: number, draw: (g: G) => void, repeat = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Nhiễu nhiều tầng, lặp liền mép sau `S` điểm ảnh; `f`: số ô ở tầng đầu. */
export function fbm(x: number, y: number, f: number, seed: number, oct = 4) {
  let v = 0, a = 0.5, n = f;
  for (let o = 0; o < oct; o++) {
    const px = (x / S) * n, py = (y / S) * n, i = Math.floor(px), j = Math.floor(py), u = px - i, w = py - j;
    const s = u * u * (3 - 2 * u), t = w * w * (3 - 2 * w), h = (p: number, q: number) => hash(p % n, q % n, seed + o);
    v += a * ((h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t);
    a *= 0.5; n *= 2;
  }
  return v / (1 - 0.5 ** oct);
}
/** Phủ tuyết loang tự nhiên lên ảnh: chỗ nhiễu vượt `lo` bắt đầu có tuyết, từ `hi` là kín `max`. */
function dust(g: G, seed: number, f: number, lo: number, hi: number, max: number) {
  const im = g.getImageData(0, 0, S, S), d = im.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = fbm(x, y, f, seed, 5), t = Math.min(1, Math.max(0, (n - lo) / (hi - lo))), k = t * t * (3 - 2 * t) * max, i = (y * S + x) * 4;
    d[i] += (236 - d[i]) * k; d[i + 1] += (241 - d[i + 1]) * k; d[i + 2] += (248 - d[i + 2]) * k;
  }
  g.putImageData(im, 0, 0);
}
/** Chấm loang lặp liền mép. */
export function specks(g: G, n: number, seed: number, colors: string[], r0: number, r1: number) {
  for (let i = 0; i < n; i++) {
    const x = hash(i, seed) * S, y = hash(i, seed + 1) * S, r = r0 + hash(i, seed + 2) * (r1 - r0);
    g.fillStyle = colors[Math.floor(hash(i, seed + 3) * colors.length)];
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      if (x + dx < -r || x + dx > S + r || y + dy < -r || y + dy > S + r) continue;
      g.beginPath(); g.ellipse(x + dx, y + dy, r, r * (0.6 + hash(i, seed + 4) * 0.4), hash(i, seed + 5) * 3, 0, 7); g.fill();
    }
  }
}
export const rgb = (r: number, g: number, b: number, k = 1) => `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;

const PAINT: Record<keyof typeof TILE, (g: G) => void> = {
  // Ván gỗ pơ mu dựng đứng, bạc màu sương gió
  planks: (g) => {
    const N = 10, W = S / N;
    for (let i = 0; i < N; i++) {
      const k = 0.82 + hash(i, 1) * 0.3, x = i * W;
      g.fillStyle = rgb(196, 170, 138, k); g.fillRect(x, 0, W, S);
      for (let j = 0; j < 26; j++) {
        g.fillStyle = `rgba(${hash(i, j, 2) < 0.6 ? '84,60,38' : '232,214,184'},${0.05 + hash(i, j, 3) * 0.16})`;
        g.fillRect(x + hash(i, j, 4) * W, 0, 0.6 + hash(i, j, 5) * 1.8, S);
      }
      if (hash(i, 7) < 0.7) {   // mắt gỗ
        const y = hash(i, 8) * (S - 60) + 30, cx = x + W * (0.3 + hash(i, 9) * 0.4);
        for (let r = 9; r > 1; r -= 2) { g.strokeStyle = `rgba(70,46,28,${0.16 + (9 - r) * 0.05})`; g.lineWidth = 1.4; g.beginPath(); g.ellipse(cx, y, r * 0.7, r * 1.5, 0, 0, 7); g.stroke(); }
      }
      g.fillStyle = 'rgba(28,18,10,0.85)'; g.fillRect(x, 0, 2.4, S);
      g.fillStyle = 'rgba(255,240,214,0.25)'; g.fillRect(x + 2.4, 0, 1.4, S);
      for (const y of [22, S / 2, S - 22]) { g.fillStyle = 'rgba(40,32,28,0.8)'; g.beginPath(); g.arc(x + W / 2, y, 1.8, 0, 7); g.fill(); }
    }
  },
  // Đá hộc xếp thành hàng so le, mạch vữa sẫm
  stone: (g) => {
    g.fillStyle = '#6b665f'; g.fillRect(0, 0, S, S);
    const rows = 9, H = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = -hash(r, 21) * 60;
      const cuts: number[] = [];
      while (x < S) { cuts.push(x); x += 44 + hash(r, x, 22) * 58; }
      cuts.forEach((c, i) => {
        const next = i + 1 < cuts.length ? cuts[i + 1] : cuts[0] + S;
        const w = next - c - 5, k = 0.8 + hash(r, i, 23) * 0.38, warm = hash(r, i, 24) * 14;
        for (const dx of [0, S, -S]) {
          const px = c + dx + 2, py = r * H + 2.5, h = H - 5, b = 7;
          if (px > S || px + w < 0) continue;
          g.fillStyle = rgb(176 + warm, 170 + warm * 0.5, 160, k);
          g.beginPath(); g.roundRect(px, py, w, h, b); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.roundRect(px + 2, py + 1, w - 4, 5, 3); g.fill();
          g.fillStyle = 'rgba(30,26,24,0.25)'; g.beginPath(); g.roundRect(px + 2, py + h - 6, w - 4, 6, 3); g.fill();
        }
      });
    }
    specks(g, 900, 31, ['rgba(60,56,50,0.16)', 'rgba(230,228,220,0.14)', 'rgba(96,110,70,0.14)'], 1, 5);
  },
  // Tường trình đất vàng, lớp đầm ngang
  clay: (g) => {
    g.fillStyle = '#d8c3a0'; g.fillRect(0, 0, S, S);
    specks(g, 500, 41, ['rgba(150,120,84,0.12)', 'rgba(248,226,184,0.14)', 'rgba(120,88,54,0.08)'], 8, 40);
    for (let r = 0; r < 6; r++) {
      const y = (r * S) / 6;
      g.strokeStyle = 'rgba(96,66,36,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y + 1);
      for (let x = 0; x <= S; x += 16) g.lineTo(x, y + 1 + (hash(x % S, r, 42) - 0.5) * 4);
      g.stroke();
    }
    specks(g, 1400, 43, ['rgba(92,66,40,0.35)', 'rgba(250,236,206,0.3)'], 0.6, 2.2);
  },
  // Ngói âm dương: v chạy dọc mái
  tiles: (g) => {
    const N = 10, W = S / N, R = 7, H = S / R;
    for (let i = 0; i < N; i++) for (let r = 0; r < R; r++) {
      const k = 0.76 + hash(i, r, 51) * 0.4, x = i * W, y = r * H;
      const gr = g.createLinearGradient(x, 0, x + W, 0);
      const c = (m: number) => rgb(150, 132, 122, k * m);
      gr.addColorStop(0, c(0.32)); gr.addColorStop(0.2, c(0.62)); gr.addColorStop(0.55, c(1.12)); gr.addColorStop(0.85, c(0.72)); gr.addColorStop(1, c(0.32));
      g.fillStyle = gr; g.fillRect(x, y, W + 0.5, H + 0.5);
      g.fillStyle = 'rgba(20,14,12,0.55)'; g.fillRect(x + 4, y + H - 5, W - 8, 5);
      g.fillStyle = 'rgba(255,240,230,0.16)'; g.fillRect(x + 12, y, W - 26, 4);
    }
    specks(g, 260, 53, ['rgba(236,240,246,0.35)', 'rgba(70,84,54,0.22)'], 2, 9);
  },
  // Đá phiến lát sân
  paving: (g) => {
    g.fillStyle = '#7d7970'; g.fillRect(0, 0, S, S);
    const N = 4, W = S / N;
    for (let r = 0; r < N; r++) for (let i = 0; i < N; i++) {
      const off = (r % 2) * W * 0.5, split = hash(i, r, 61) < 0.45;
      for (const [ox, w] of split ? [[0, W * 0.46], [W * 0.46, W * 0.54]] : [[0, W]]) for (const dx of [0, -S]) {
        const k = 0.86 + hash(i + ox, r, 62) * 0.24, x = i * W + off + ox + dx, cool = hash(i, r + ox, 63) * 10;
        g.fillStyle = rgb(186 - cool, 182, 172 + cool, k);
        g.beginPath(); g.roundRect(x + 2, r * W + 2, w - 4, W - 4, 6); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 8, r * W + 4); g.lineTo(x + w - 8, r * W + 4); g.stroke();
      }
    }
    specks(g, 900, 64, ['rgba(58,54,48,0.12)', 'rgba(240,242,246,0.16)'], 0.8, 3);
    dust(g, 66, 4, 0.5, 0.78, 0.6);
  },
  // Đường đất lẫn sỏi và tuyết tan
  dirt: (g) => {
    g.fillStyle = '#a08c74'; g.fillRect(0, 0, S, S);
    const im = g.getImageData(0, 0, S, S), d = im.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = 0.72 + 0.5 * fbm(x, y, 5, 71, 5) + (hash(x, y) - 0.5) * 0.08, i = (y * S + x) * 4;
      d[i] *= k; d[i + 1] *= k; d[i + 2] *= k;
    }
    g.putImageData(im, 0, 0);
    specks(g, 1300, 77, ['rgba(84,74,64,0.5)', 'rgba(190,184,174,0.5)', 'rgba(140,130,118,0.5)'], 0.6, 2.4);
    dust(g, 74, 4, 0.42, 0.66, 0.9);
  },
  straw: (g) => {
    g.fillStyle = '#b8a98a'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) {
      const x = hash(i, 81) * S, y = hash(i, 82) * S, a = (hash(i, 83) - 0.5) * 0.7, l = 20 + hash(i, 84) * 50;
      g.strokeStyle = ['rgba(98,82,58,0.45)', 'rgba(226,212,178,0.5)', 'rgba(152,134,100,0.5)'][i % 3]; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  },
};
const cached = new Map<string, THREE.CanvasTexture>();
/** Ảnh bề mặt lặp; UV của lưới tính bằng mét nên chia theo số mét một ảnh phủ. */
export function surface(id: keyof typeof TILE): THREE.CanvasTexture {
  let t = cached.get(id);
  if (!t) { t = make(S, S, PAINT[id]); t.repeat.set(1 / TILE[id], 1 / TILE[id]); cached.set(id, t); }
  return t;
}

// ───────────── Ảnh gộp: biển hiệu, cửa, cửa sổ, thổ cẩm ─────────────

const AW = 2048, AH = 2048;
/** Ô trong ảnh gộp → [u0, v0, u1, v1]. */
const uvOf = (x: number, y: number, w: number, h: number) => [(x + 2) / AW, 1 - (y + h - 2) / AH, (x + w - 2) / AW, 1 - (y + 2) / AH];
export const ATLAS = {
  door: [0, 1, 2].map((i) => uvOf(i * 256, 0, 256, 512)),
  window: [0, 1, 2].map((i) => uvOf(768 + i * 256, 0, 256, 256)),
  /** Cửa sổ sáng đèn. */
  windowLit: [0, 1].map((i) => uvOf(768 + i * 256, 256, 256, 256)),
  shelf: uvOf(1280, 256, 512, 256),
  fire: uvOf(1792, 256, 256, 256),
  brocade: [0, 1, 2, 3].map((i) => uvOf(0, 512 + i * 128, 1024, 128)),
  sign: (i: number) => uvOf((i % 2) * 1024, 1024 + Math.floor(i / 2) * 85, 1024, 85),
  stele: uvOf(1024, 512, 1024, 512),
};

function drawAtlas(g: G, signs: string[]) {
  g.fillStyle = '#7a6248'; g.fillRect(0, 0, AW, AH);
  // Cửa gỗ hai cánh
  const doors = [['#6b4327', '#8a5a36'], ['#2f5a58', '#417673'], ['#7a2f24', '#98443a']];
  doors.forEach(([body, panel], i) => {
    const x = i * 256;
    g.fillStyle = '#3a2718'; g.fillRect(x, 0, 256, 512);
    for (const sx of [x + 12, x + 130]) {
      g.fillStyle = body; g.fillRect(sx, 12, 114, 500);
      for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(0,0,0,${0.12 + hash(i, k) * 0.1})`; g.fillRect(sx + k * 23, 12, 2, 500); }
      for (const [y, h] of [[34, 170], [230, 80], [336, 150]]) {
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(sx + 14, y, 88, h);
        g.fillStyle = panel; g.fillRect(sx + 18, y + 5, 82, h - 7);
        g.fillStyle = 'rgba(255,240,210,0.16)'; g.fillRect(sx + 18, y + h - 6, 82, 3);
      }
    }
    g.fillStyle = '#c8a24a'; for (const sx of [x + 112, x + 144]) { g.beginPath(); g.arc(sx, 270, 8, 0, 7); g.fill(); }
  });
  // Cửa sổ: song gỗ, cánh mở, kính sương
  const win = (x: number, y: number, frame: string, lit: boolean, kind: number) => {
    g.fillStyle = frame; g.fillRect(x, y, 256, 256);
    const gr = g.createLinearGradient(0, y + 20, 0, y + 236);
    if (lit) { gr.addColorStop(0, '#ffd98a'); gr.addColorStop(1, '#e79a42'); } else { gr.addColorStop(0, '#a9bccb'); gr.addColorStop(0.5, '#5d7080'); gr.addColorStop(1, '#333d47'); }
    g.fillStyle = gr; g.fillRect(x + 18, y + 18, 220, 220);
    if (!lit) { g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.moveTo(x + 40, y + 18); g.lineTo(x + 100, y + 18); g.lineTo(x + 40, y + 180); g.lineTo(x + 18, y + 180); g.lineTo(x + 18, y + 80); g.fill(); }
    g.fillStyle = frame;
    if (kind === 0) { g.fillRect(x + 122, y + 18, 12, 220); g.fillRect(x + 18, y + 122, 220, 10); }
    else for (let k = 1; k < 7; k++) g.fillRect(x + 18 + k * 31, y + 18, 9, 220);
    g.fillStyle = 'rgba(255,240,214,0.25)'; g.fillRect(x, y, 256, 5); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y + 246, 256, 10);
    g.fillStyle = 'rgba(244,248,252,0.9)';   // tuyết đọng bậu cửa
    g.beginPath(); g.moveTo(x + 18, y + 238); for (let k = 0; k <= 11; k++) g.lineTo(x + 18 + k * 20, y + 226 - hash(k, x) * 10); g.lineTo(x + 238, y + 238); g.fill();
  };
  win(768, 0, '#5a3c26', false, 0); win(1024, 0, '#2f5a58', false, 1); win(1280, 0, '#6d2d24', false, 0);
  win(768, 256, '#5a3c26', true, 0); win(1024, 256, '#4a3020', true, 1);
  g.fillStyle = '#ffffff'; g.fillRect(1536, 0, 512, 256);   // ô trắng cho hình phát sáng (WHITE trong kit.ts)
  // Kệ hàng quán chợ
  g.fillStyle = '#2c2018'; g.fillRect(1280, 256, 512, 256);
  for (let r = 0; r < 3; r++) {
    g.fillStyle = '#74502f'; g.fillRect(1286, 330 + r * 80, 500, 9);
    for (let i = 0; i < 17; i++) {
      const c = ['#c8452f', '#e0a53a', '#4f7f45', '#d9cdb0', '#7a3f6a', '#3d6f8a'][Math.floor(hash(i, r, 91) * 6)], h = 26 + hash(i, r, 92) * 30, x = 1294 + i * 29;
      g.fillStyle = c; g.beginPath(); g.roundRect(x, 330 + r * 80 - h, 23, h, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 4, 330 + r * 80 - h + 6, 4, h - 10);
    }
  }
  // Lửa bếp
  g.fillStyle = '#120a06'; g.fillRect(1792, 256, 256, 256);
  for (let i = 0; i < 26; i++) {
    const x = 1920 + (hash(i, 95) - 0.5) * 170, h = 60 + hash(i, 96) * 130, w = 16 + hash(i, 97) * 22;
    g.fillStyle = ['rgba(255,110,24,0.6)', 'rgba(255,176,56,0.6)', 'rgba(255,232,150,0.55)'][i % 3];
    g.beginPath(); g.moveTo(x - w, 500); g.quadraticCurveTo(x - w, 500 - h * 0.6, x, 500 - h); g.quadraticCurveTo(x + w, 500 - h * 0.6, x + w, 500); g.fill();
  }
  // Thổ cẩm: hoa văn hình học
  const sets = [['#8d1f2c', '#f0c24a', '#1f3a68', '#f4efe2'], ['#1f2b4d', '#d8442f', '#e9b93f', '#5fa08a'], ['#24201f', '#c9304a', '#f0d9a0', '#3f86a8'], ['#5c1f4a', '#ef8f3c', '#f4e6c8', '#2f6b57']];
  sets.forEach((c, i) => {
    const y = 512 + i * 128;
    g.fillStyle = c[0]; g.fillRect(0, y, 1024, 128);
    for (const [dy, h, k] of [[6, 5, 1], [16, 3, 2], [109, 3, 2], [117, 5, 1], [36, 2, 3], [90, 2, 3]]) { g.fillStyle = c[k]; g.fillRect(0, y + dy, 1024, h); }
    for (let x = 0; x < 1024; x += 64) {
      g.fillStyle = c[1]; g.beginPath(); g.moveTo(x + 32, y + 40); g.lineTo(x + 58, y + 64); g.lineTo(x + 32, y + 88); g.lineTo(x + 6, y + 64); g.fill();
      g.fillStyle = c[2]; g.beginPath(); g.moveTo(x + 32, y + 49); g.lineTo(x + 48, y + 64); g.lineTo(x + 32, y + 79); g.lineTo(x + 16, y + 64); g.fill();
      g.fillStyle = c[3]; g.fillRect(x + 27, y + 59, 10, 10);
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x + k * 16, y + 34); g.lineTo(x + k * 16 + 8, y + 24); g.lineTo(x + k * 16 + 16, y + 34); g.fill(); g.beginPath(); g.moveTo(x + k * 16, y + 94); g.lineTo(x + k * 16 + 8, y + 104); g.lineTo(x + k * 16 + 16, y + 94); g.fill(); }
    }
  });
  // Bình phong: chữ khắc nền đá sẫm
  g.fillStyle = '#5d5a55'; g.fillRect(1024, 512, 1024, 512);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${hash(i, 99) < 0.5 ? '30,28,26' : '220,218,210'},0.1)`; g.beginPath(); g.arc(1024 + hash(i, 100) * 1024, 512 + hash(i, 101) * 512, 1 + hash(i, 102) * 8, 0, 7); g.fill(); }
  g.strokeStyle = '#c9a75a'; g.lineWidth = 8; g.strokeRect(1056, 544, 960, 448); g.lineWidth = 3; g.strokeRect(1072, 560, 928, 416);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ecd08a';
  g.font = '700 150px Georgia, "Times New Roman", serif'; g.fillText('CHỢ PHIÊN', 1536, 700);
  g.font = '700 118px Georgia, "Times New Roman", serif'; g.fillText('SA PA', 1536, 860);
  // Biển gỗ
  signs.forEach((text, i) => {
    const x = (i % 2) * 1024, y = 1024 + Math.floor(i / 2) * 85, [bg, fg] = [['#5b3620', '#ffe2a6'], ['#1f4b48', '#f6ecd2'], ['#7a2419', '#ffe9bf'], ['#ead9b4', '#5a2414']][i % 4];
    g.fillStyle = bg; g.fillRect(x, y, 1024, 85);
    for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(0,0,0,${0.03 + hash(i, k, 7) * 0.07})`; g.fillRect(x, y + hash(i, k, 8) * 85, 1024, 2); }
    g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(x + 7, y + 7, 1010, 71);
    g.fillStyle = fg; g.font = '700 54px "Segoe UI", system-ui, sans-serif';
    // Biển thật rộng `w` m, cao 0,55 m: bù méo theo tỉ lệ ô ảnh (xem SIGN_H trong build.ts)
    g.save(); g.translate(x + 512, y + 45); g.scale(signScale[i] ?? 1, 1); g.fillText(text, 0, 0, 970 / (signScale[i] ?? 1)); g.restore();
  });
}
const signScale: number[] = [];
/** Ảnh gộp cho các biển hiệu `signs` (chữ, bề ngang / cao của biển thật). */
export function atlas(signs: { text: string; ratio: number }[]): THREE.CanvasTexture {
  let t = cached.get('atlas');
  if (!t) {
    signs.forEach((s, i) => { signScale[i] = (1024 / 85) / s.ratio; });
    cached.set('atlas', t = make(AW, AH, (g) => drawAtlas(g, signs.map((s) => s.text)), false));
  }
  return t;
}

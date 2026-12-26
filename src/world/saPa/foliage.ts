import * as THREE from 'three';
import { rng } from './skins';

/** Ảnh lá có nền trong của Bản Mây, vẽ bằng canvas: ba dáng sa mộc đọng tuyết, cây trụi lá, chùm hoa đào, bụi cỏ khô. */
const W = 1024;
type G = CanvasRenderingContext2D;
const uv = (x: number, y: number, w: number, h: number) => [(x + 1.5) / W, 1 - (y + h - 1.5) / W, (x + w - 1.5) / W, 1 - (y + 1.5) / W];
/** Ô ảnh [x, y, rộng, cao] (điểm ảnh, gốc trên trái). */
const CELLS = [[0, 0, 256, 512], [256, 0, 256, 512], [512, 0, 256, 512], [768, 0, 256, 512], [0, 512, 256, 256], [256, 512, 256, 256], [512, 512, 256, 128], [768, 512, 256, 128], [0, 768, 512, 256], [512, 640, 512, 384]];
/** UV từng ô: `pine` (3 dáng), `bare` cây trụi, `blossom` (2), `tuft` cỏ khô (2), `bush` bụi rậm đọng tuyết. */
export const ATLASF = {
  pine: [0, 1, 2].map((i) => uv(i * 256, 0, 256, 512)), bare: uv(768, 0, 256, 512),
  blossom: [uv(0, 512, 256, 256), uv(256, 512, 256, 256)], tuft: [uv(512, 512, 256, 128), uv(768, 512, 256, 128)], bush: uv(0, 768, 512, 256),
};

/** Sa mộc: thân thẳng, cành mọc tầng rũ nhẹ, lá kim từng chùm, tuyết đọng mặt trên cành. */
function pine(g: G, x0: number, seed: number, width: number, snow: number) {
  const r = rng(seed), cx = x0 + 128, top = 10, bot = 498, H = bot - top;
  g.strokeStyle = '#3c2f28'; for (let i = 0; i < 12; i++) { g.lineWidth = 1.5 + i * 0.75; const y = top + (H * i) / 12; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx, y + H / 12 + 1); g.stroke(); }
  const tiers = 25;
  for (let t = tiers - 1; t >= 0; t--) {   // vẽ từ dưới lên: tầng trên đè tầng dưới
    const q = (t + 0.4) / tiers, y = top + 6 + q * (H - 70), half = width * (0.05 + 0.95 * q ** 0.82) * (0.78 + r() * 0.36), n = 7 + Math.floor(q * 9);
    for (let b = 0; b < n; b++) {
      const side = (b + 0.5) / n * 2 - 1, len = half * Math.abs(side) ** 0.7 * (0.8 + r() * 0.3) + 5, s = Math.sign(side) || 1, droop = 0.18 + r() * 0.3 + q * 0.16, ey = y + len * droop + (r() - 0.5) * 8, my = y + len * droop * 0.25 - 3;
      const depth = 0.55 + 0.45 * Math.abs(side), base = [26 + r() * 14, 46 + r() * 18, 36 + r() * 12];
      const K = 7 + Math.floor(len / 4);
      for (let k = 0; k < K; k++) {
        const u = (k + 0.5) / K, bx = cx + s * len * u, by = y + (my - y) * 2 * u * (1 - u) + (ey - y) * u * u, nl = (9 + r() * 9) * (1 - u * 0.45) * (0.7 + q * 0.5);
        for (let m = 0; m < 5; m++) { const a = (s > 0 ? 0.35 : Math.PI - 0.35) + (r() - 0.5) * 2.3 + (s > 0 ? 0.25 : -0.25), v = depth * (0.7 + r() * 0.75); g.strokeStyle = `rgb(${base[0] * v | 0},${base[1] * v | 0},${base[2] * v | 0})`; g.lineWidth = 1.5 + r() * 1.3; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * nl, by + Math.abs(Math.sin(a)) * nl * 0.75 + (r() - 0.35) * 2); g.stroke(); }
        if (r() < snow * (0.55 + 0.45 * Math.abs(side))) { const v = 196 + r() * 52, rw = 2.4 + r() * 4.4; g.fillStyle = `rgba(${v * 0.93 | 0},${v * 0.97 | 0},${v | 0},0.96)`; g.beginPath(); g.ellipse(bx, by - 1.2, rw, rw * (0.34 + r() * 0.2), s * 0.35, 0, 7); g.fill(); g.fillStyle = 'rgba(120,140,168,0.5)'; g.beginPath(); g.ellipse(bx, by + 0.7, rw * 0.9, 0.9, s * 0.35, 0, 7); g.fill(); }
      }
    }
  }
}

function bare(g: G, x0: number, seed: number) {
  const r = rng(seed), grow = (x: number, y: number, a: number, l: number, w: number, d: number) => {
    const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; g.strokeStyle = d % 2 ? '#4a3e38' : '#57493f'; g.lineWidth = Math.max(1.3, w); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + ex) / 2 + (r() - 0.5) * l * 0.3, (y + ey) / 2, ex, ey); g.stroke();
    if (w > 1.2 && Math.abs(Math.cos(a)) > 0.35) { g.strokeStyle = 'rgba(232,240,248,0.92)'; g.lineWidth = Math.max(1.1, w * 0.45); g.beginPath(); g.moveTo(x, y - w * 0.5); g.quadraticCurveTo((x + ex) / 2, (y + ey) / 2 - w * 0.5, ex, ey - w * 0.3); g.stroke(); }
    if (d < 6) { const n = d < 2 ? 3 : 2; for (let i = 0; i < n; i++) grow(ex, ey, a + (i - (n - 1) / 2) * (0.62 + r() * 0.3) + (r() - 0.5) * 0.4, l * (0.66 + r() * 0.18), w * 0.62, d + 1); }
  };
  grow(x0 + 128, 506, -Math.PI / 2, 118, 13, 0);
}

function blossom(g: G, x0: number, y0: number, seed: number) {
  const r = rng(seed), C = [x0 + 128, y0 + 128];
  g.lineCap = 'round';
  for (let i = 0; i < 7; i++) { const a = r() * 6.28, l = 60 + r() * 50; g.strokeStyle = '#54403a'; g.lineWidth = 2 + r() * 2; g.beginPath(); g.moveTo(C[0] - Math.cos(a) * 20, C[1] - Math.sin(a) * 20); g.quadraticCurveTo(C[0] + Math.cos(a + 0.4) * l * 0.5, C[1] + Math.sin(a + 0.4) * l * 0.5, C[0] + Math.cos(a) * l, C[1] + Math.sin(a) * l); g.stroke(); }
  const flower = (x: number, y: number, s: number, far: number) => {
    const t = r() * 6.28, sq = 0.62 + r() * 0.38, hue = r();
    g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.scale(1, sq);
    for (let p = 0; p < 5; p++) { g.save(); g.rotate(t + p * 1.2566); const v = far * (0.92 + r() * 0.14), c = hue < 0.55 ? [246, 172, 190] : hue < 0.85 ? [250, 206, 216] : [226, 116, 148]; g.fillStyle = `rgb(${c[0] * v | 0},${c[1] * v | 0},${c[2] * v | 0})`; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(s * 0.62, -s * 0.25, s * 0.5, -s * 1.08, 0, -s * 0.94); g.bezierCurveTo(-s * 0.5, -s * 1.08, -s * 0.62, -s * 0.25, 0, 0); g.fill(); g.strokeStyle = 'rgba(190,80,112,0.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 0.7); g.stroke(); g.restore(); }
    g.fillStyle = `rgba(176,48,84,${0.85 * far})`; g.beginPath(); g.arc(0, 0, s * 0.2, 0, 7); g.fill();
    g.fillStyle = '#ffe08c'; for (let q = 0; q < 6; q++) { const a = q * 1.05; g.fillRect(Math.cos(a) * s * 0.34 - 0.8, Math.sin(a) * s * 0.34 - 0.8, 1.6, 1.6); }
    g.restore();
  };
  for (let i = 0; i < 62; i++) { const a = r() * 6.28, d = r() ** 0.62 * 104, f = i < 22 ? 0.66 : i < 42 ? 0.84 : 1; flower(C[0] + Math.cos(a) * d, C[1] + Math.sin(a) * d, 11 + r() * 8, f); }
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 30 + r() * 84; g.fillStyle = r() < 0.6 ? '#c8486e' : '#8a9a4c'; g.beginPath(); g.ellipse(C[0] + Math.cos(a) * d, C[1] + Math.sin(a) * d, 3.2, 5, a, 0, 7); g.fill(); }
}

function tuft(g: G, x0: number, y0: number, w: number, h: number, seed: number, n: number, snow: number) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = x0 + w * (0.5 + (r() - 0.5) * 0.72), l = h * (0.35 + r() * 0.6) * (1 - Math.abs(x - x0 - w / 2) / w * 0.9), lean = (x - x0 - w / 2) * 0.35 + (r() - 0.5) * w * 0.16, v = 0.62 + r() * 0.5, c = r() < 0.75 ? [186, 160, 112] : [132, 124, 78];
    g.strokeStyle = `rgb(${c[0] * v | 0},${c[1] * v | 0},${c[2] * v | 0})`; g.lineWidth = 1.6 + r() * 1.8; g.beginPath(); g.moveTo(x, y0 + h - 1); g.quadraticCurveTo(x + lean * 0.3, y0 + h - l * 0.7, Math.min(x0 + w - 4, Math.max(x0 + 4, x + lean)), y0 + h - l); g.stroke();
    if (r() < snow) { g.fillStyle = 'rgba(232,240,249,0.95)'; g.beginPath(); g.ellipse(x + lean * 0.5, y0 + h - l * 0.72, 3 + r() * 6, 2 + r() * 2.4, 0, 0, 7); g.fill(); }
  }
}

let tex: THREE.DataTexture | null = null;
/** Ảnh lá dùng chung (1024²). Điểm trong suốt được tô màu trung bình của ô để nhìn xa không viền đen. */
export function foliageMap(): THREE.DataTexture {
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d', { willReadFrequently: true })!;
  pine(g, 0, 3, 104, 0.5); pine(g, 256, 7, 84, 0.72); pine(g, 512, 11, 116, 0.34); bare(g, 768, 5);
  blossom(g, 0, 512, 21); blossom(g, 256, 512, 34); tuft(g, 512, 512, 256, 128, 41, 90, 0.12); tuft(g, 768, 512, 256, 128, 47, 64, 0.3); tuft(g, 0, 768, 512, 256, 53, 420, 0.4);
  const s = g.getImageData(0, 0, W, W).data, o = new Uint8Array(W * W * 4);
  for (const [x0, y0, w, h] of CELLS) {
    let R = 0, G2 = 0, B = 0, n = 0;
    for (let y = y0; y < y0 + h; y += 2) for (let x = x0; x < x0 + w; x += 2) { const i = (y * W + x) * 4; if (s[i + 3] > 128) { R += s[i]; G2 += s[i + 1]; B += s[i + 2]; n++; } }
    n = n || 1; R /= n; G2 /= n; B /= n;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = (y * W + x) * 4, j = ((W - 1 - y) * W + x) * 4, a = s[i + 3], k = a / 255; o[j] = s[i] * k + R * (1 - k); o[j + 1] = s[i + 1] * k + G2 * (1 - k); o[j + 2] = s[i + 2] * k + B * (1 - k); o[j + 3] = a; }
  }
  tex = new THREE.DataTexture(o, W, W, THREE.RGBAFormat); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

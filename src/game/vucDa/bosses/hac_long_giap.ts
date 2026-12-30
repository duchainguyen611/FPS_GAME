import * as THREE from 'three';
import type { armorCarving } from '../models';
import type { XYZ } from '../sculpt';
import { hash } from '../../../world/saPa/kit';

type Chisel = InstanceType<ReturnType<typeof armorCarving>>;
type Knot = [number, number, number, number, number?];
const { PI, cos, sin } = Math;
const bronze = 0x885126, gold = 0xd79745, light = 0xffda86, ink = 0x141820;
const X: XYZ = [1, 0, 0], Y: XYZ = [0, 1, 0];

/** Giáp ống lồng lên vảy. Vẽ trước khi chuẩn hoá chiều dài cánh tay để nẹp, đinh và dây tết cùng co theo khuỷu. */
export function armBands(c: Chisel, upper: boolean) {
  const bands = upper ? [[1.45, 1.26, 2.17], [2.57, 0.7, 2.03], [3.13, 0.47, 1.91]] : [[5.95, 0.44, 1.34], [6.32, 1.55, 1.23]];
  for (const [z, h, r] of bands) {
    c.sweep(ink, [[0, 0, z - 0.38, r * 0.61], [0, 0, z, r], [0, 0, z + h, r * 0.94], [0, 0, z + h + 0.27, r * 0.73]], X, 24, 2);
    for (const u of [0, 1]) {
      c.ring(bronze, r * (1 - u * 0.06), 0.108, [0, 0, z + h * u], 24);
      c.ring(light, r * (1 - u * 0.06) + 0.065, 0.046, [0, 0, z + h * u], 24);
    }
    const n = upper ? 16 : 10;
    for (let j = 0; j < n; j++) {
      const a = j * 2 * PI / n;
      const at = (d: number, t: number): XYZ => {
        const b = a + d * PI / n, radius = r * (1 - 0.06 * t) + 0.032;
        return [cos(b) * radius, sin(b) * radius, z + h * t];
      };
      if (h > 1) {
        for (const s of [-1, 1]) c.sweep(gold, [[...at(s, 0.1), 0.013], [...at(s * 0.56, 0.49), 0.063], [...at(0, 0.9), 0.021]], Y, 5, 2);
        c.scale(gold, at(0, 0.08), [0, 0, h * 0.48], [cos(a), sin(a), 0], 0.16, 0.086);
      } else c.add(new THREE.OctahedronGeometry(0.113).translate(...at(0, 0.5)), gold);
    }
  }
}

/** Chạm lửa cuộn và vảy rồng lên mỗi nửa ngực. Các nét chạy theo độ cong của giáp, chừa đúng hai móc tời. */
export function chestRelief(c: Chisel, bend: (x: number) => number) {
  const line = (color: number, points: number[][]) => c.sweep(color, points.map(([x, y, w]): Knot => [x, y, bend(x) - 0.13, w]), Y, 6, 3);
  // Vuốt khép quanh lõi: bốn nanh cong mỗi góc, ngọn móc cùng một chiều
  for (const v of [1, -1]) for (let i = 0; i < 4; i++) {
    const a = (i + 0.55) * PI / 8.4, b = a + 0.3 * v, r = i % 2 ? 1.16 : 1.38;
    line(i % 2 ? bronze : gold, [[0.3 * cos(a), 0.3 * sin(a) * v, 0.05], [0.66 * cos(a), 0.66 * sin(a) * v, 0.15], [r * 0.76 * cos((a + b) / 2), r * 0.76 * sin((a + b) / 2) * v, 0.1], [r * cos(b), r * sin(b) * v, 0.004]]);
  }
  // Lưỡi lửa: bốc từ dưới hai móc, vòng ra mép giáp rồi quắp ngọn vào trong
  const flames = [
    [[0.42, 1.62, 0.02], [1.02, 1.42, 0.15], [1.72, 1.56, 0.2], [2.12, 2.12, 0.14], [1.98, 2.74, 0.06], [1.66, 2.86, 0.004]],
    [[1.2, 1.12, 0.02], [2.02, 1.02, 0.14], [2.74, 1.34, 0.18], [2.98, 1.92, 0.1], [2.78, 2.34, 0.004]],
    [[2.42, 0.42, 0.02], [2.94, 0.5, 0.14], [3.42, 0.92, 0.12], [3.5, 1.42, 0.05], [3.3, 1.66, 0.004]],
    [[2.36, -0.42, 0.02], [2.84, -0.5, 0.13], [3.22, -0.12, 0.1], [3.36, 0.36, 0.004]],
    [[2.12, -1.06, 0.02], [2.62, -1.22, 0.11], [2.98, -0.94, 0.08], [3.08, -0.56, 0.004]],
  ];
  for (const f of flames) {
    line(gold, f);
    line(light, f.slice(0, -1).map(([x, y, w], i) => [x + 0.02, y + 0.03 + (i === 0 ? 0.02 : 0), w * 0.34]));
    line(bronze, f.slice(1).map(([x, y, w]) => [x - 0.24, y + 0.14, w * 0.5]));
  }
  // Ba hàng vảy lợp ở cổ giáp
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) {
    const x = 0.42 + i * 0.44 + j * 0.2, y = 2.42 + j * 0.34 + x * 0.2;
    if (x < 1.62) c.scale(j % 2 ? gold : bronze, [x, y, bend(x) - 0.1], [0.02, -0.46, 0], [0, 0.2, -1], 0.2, 0.09);
  }
  for (const [x, y, r] of [[1.49, -1.51, 0.45], [2, -1.99, 0.28], [0.9, -2.1, 0.27]]) {
    const path = Array.from({ length: 17 }, (_, i) => {
      const a = 8.1 * i / 16, d = r * i / 16;
      return [x + d * cos(a), y - d * sin(a), 0.02 + 0.04 * i / 16];
    });
    path.push([x * 0.6, -2.84, 0.008]);
    line(gold, path);
  }
}

/** Đai vảy quấn bụng, khoá hình đầu rồng. */
export function girdle(c: Chisel) {
  for (const [y, w, col] of [[2.47, 0.64, ink], [2, 0.14, bronze], [2.99, 0.16, bronze], [2, 0.07, light], [3, 0.07, gold]]) {
    c.sweep(col, Array.from({ length: 19 }, (_, j): Knot => {
      const a = (j - 9) * PI / 14, r = col === light || col === gold ? 3.23 : 3.11;
      return [-0.26 + r * sin(a), y + 0.21 * cos(3 * a), 0.48 - r * cos(a), w, w * 0.49];
    }), Y, 8, 2);
  }
  for (const s of [-1, 1]) {
    const crest = (col: number, pts: Knot[]) => c.sweep(col, pts.map(([x,y,z,w]): Knot => [s*x - 0.26,y,z,w]), Y, 7, 3, 0.18);
    // Mặt nạ rồng: sừng vểnh lên quắp vào, mắt xếch, hai nanh cắm xuống
    crest(bronze, [[0, 2.36, -2.9, 0.3], [0.4, 2.5, -2.88, 0.34], [0.74, 2.42, -2.76, 0.2], [0.98, 2.1, -2.62, 0.01]]);
    crest(gold, [[0.26, 2.62, -2.92, 0.12], [0.62, 2.92, -2.84, 0.17], [0.86, 3.34, -2.68, 0.12], [0.74, 3.8, -2.58, 0.06], [0.5, 3.98, -2.6, 0.004]]);
    crest(gold, [[0.04, 2.08, -3.02, 0.2], [0.42, 1.94, -2.98, 0.17], [0.7, 1.62, -2.84, 0.09], [0.66, 1.2, -2.76, 0.004]]);
    crest(ink, [[0.16, 2.3, -3.2, 0.02], [0.42, 2.42, -3.18, 0.14], [0.72, 2.66, -3.02, 0.01]]);
    crest(light, [[0.22, 2.32, -3.3, 0.01], [0.42, 2.41, -3.31, 0.055], [0.64, 2.58, -3.14, 0.006]]);
    crest(light, [[0.2, 1.92, -3.12, 0.1], [0.25, 1.52, -3.1, 0.075], [0.17, 1.02, -2.98, 0.004]]);
  }
}

const paint = (size: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d')!;
  g.fillStyle = '#080406'; g.fillRect(0, 0, size, size); g.translate(size / 2, size / 2); g.scale(size / 2, size / 2); draw(g);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
/** Lõi ngực: nhân trắng nóng, hai lớp lưỡi lửa xoáy cùng chiều, vỏ đá nung rạn ở vành ngoài. */
export function emberFace(): THREE.CanvasTexture {
  return paint(512, (g) => {
    const back = g.createRadialGradient(0, 0, 0.1, 0, 0, 1); back.addColorStop(0, '#ffb347'); back.addColorStop(0.55, '#c2500f'); back.addColorStop(0.86, '#5a1c08'); back.addColorStop(1, '#210a06'); g.fillStyle = back; g.fillRect(-1, -1, 2, 2);
    for (const [n, r0, r1, turn, hex] of [[11, 0.34, 0.95, 0.62, '#f08a22'], [8, 0.26, 0.74, 0.5, '#ffd278']] as const) for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2, w = PI / n * 0.92, at = (r: number, u: number): [number, number] => [cos(a + u) * r, sin(a + u) * r], R = r1 * (0.86 + 0.14 * hash(i, n));
      g.fillStyle = hex; g.beginPath(); g.moveTo(...at(r0 * 0.6, -w)); g.quadraticCurveTo(...at((r0 + R) * 0.62, -w * 0.3 + turn * 0.2), ...at(R, turn)); g.quadraticCurveTo(...at((r0 + R) * 0.42, w * 0.9 + turn * 0.1), ...at(r0 * 0.6, w)); g.fill();
    }
    g.strokeStyle = '#1c0805'; g.lineWidth = 0.02; for (let i = 0; i < 26; i++) { const a = hash(i, 4) * PI * 2, r = 0.8 + hash(i, 9) * 0.12; g.beginPath(); g.moveTo(cos(a) * r, sin(a) * r); g.lineTo(cos(a + 0.07) * (r + 0.09), sin(a + 0.07) * (r + 0.09)); g.lineTo(cos(a - 0.03) * 1.05, sin(a - 0.03) * 1.05); g.stroke(); }
    const eye = g.createRadialGradient(0, 0, 0, 0, 0, 0.44); eye.addColorStop(0, '#ffffff'); eye.addColorStop(0.5, '#fff1c0'); eye.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = eye; g.beginPath(); g.arc(0, 0, 0.44, 0, 7); g.fill();
  });
}
/** Mắt rồng cháy giữa vành nanh (pha 2): tròng xoè tia lửa, con ngươi xếch dọc đen kịt. */
export function irisFace(): THREE.CanvasTexture {
  return paint(1024, (g) => {
    const back = g.createRadialGradient(0, 0, 0.12, 0, 0, 1); back.addColorStop(0, '#ff9d2e'); back.addColorStop(0.34, '#8a2a08'); back.addColorStop(0.7, '#3a0f07'); back.addColorStop(0.93, '#0d0506'); back.addColorStop(1, '#050304'); g.fillStyle = back; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill();
    for (let i = 0; i < 340; i++) {
      const a = hash(i, 1) * PI * 2, r0 = 0.14 + 0.3 * hash(i, 2), r1 = 0.55 + 0.38 * hash(i, 3), bow = (hash(i, 4) - 0.5) * 0.16, k = hash(i, 5);
      g.strokeStyle = k < 0.45 ? '#7a2308' : k < 0.8 ? '#d9650f' : '#ffc45a'; g.globalAlpha = 0.45 + 0.5 * hash(i, 6); g.lineWidth = 0.004 + 0.013 * hash(i, 7);
      g.beginPath(); g.moveTo(cos(a) * r0, sin(a) * r0); g.quadraticCurveTo(cos(a + bow) * (r0 + r1) / 2, sin(a + bow) * (r0 + r1) / 2, cos(a) * r1, sin(a) * r1); g.stroke();
    }
    g.globalAlpha = 1; g.strokeStyle = '#ffb040'; g.lineWidth = 0.022; g.beginPath(); g.arc(0, 0, 0.955, 0, 7); g.stroke();
    const slit = (w: number, h: number) => { g.beginPath(); g.moveTo(0, -h); g.quadraticCurveTo(w, 0, 0, h); g.quadraticCurveTo(-w, 0, 0, -h); g.closePath(); };
    g.fillStyle = '#ffce6a'; slit(0.33, 0.9); g.fill(); g.fillStyle = '#020102'; slit(0.26, 0.86); g.fill();
  });
}

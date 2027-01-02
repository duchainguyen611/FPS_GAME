import * as THREE from 'three';
import { clamp, mix, span } from './ty_rat_khung';

/**
 * Đường Xà Hậu bò vào sân trong phim ra mắt: lượn trên mép vách trái, đổ xuống gờ đá, quấn dọc cầu ống, thả mình xuống kênh nước, vòng ngầm ra sau sân
 * rồi rẽ nước lao tới chỗ đứng cuối. Cả thân đi đúng đường đầu đã đi: đốt thứ i nằm sau đầu i khúc. Lưu mặt tựa (chỗ da chạm đá, ống, sàn) và hướng lưng.
 * Toạ độ theo boss ở chỗ đứng cuối (x, y cao, z sau lưng); chỗ đứng cuối là (25; 38,3) của sân.
 */
const B = 0.2, V = THREE.Vector3;
/** Trục cầu ống (toạ độ sân y, độ cao) và nửa bề ngang, nửa bề cao của giàn. */
const CAU = { y: 30.7, h: 8.3, a: 0.92, b: 1.08 } as const;
type P6 = [x: number, y: number, h: number, nx: number, ny: number, nh: number];

function moc(): { diem: P6[]; ten: Record<string, number> } {
  const d: P6[] = [], ten: Record<string, number> = {}, len = (x: number, y: number, h: number) => d.push([x, y, h, 0, 0, 1]);
  // Trên vách: từ sau sườn đồi trườn ra, men theo mép
  len(-16, 15.5, 19.6); len(-12, 16.2, 19.6); len(-8.4, 17.4, 18.6); ten.mep = d.length; len(-5.3, 19.6, 16.7); len(-4.5, 22.3, 16.25); len(-4.7, 25, 16.1); ten.do = d.length; len(-5.0, 27, 15.4); len(-4.6, 28.6, 13.1); len(-3.6, 30.1, 11.1); len(-2.1, 30.75, 9.75);
  // Quấn cầu: góc 0 trên nóc, π/2 phía sân, π dưới bụng
  ten.cau = d.length; const V1 = 1.25, X0 = -0.6, X1 = 14.2; for (let i = 0; i <= 26; i++) { const u = i / 26, a = V1 * 2 * Math.PI * u ** 1.25, s = Math.sin(a), c = Math.cos(a), r = (Math.abs(s) ** 4 + Math.abs(c) ** 4) ** -0.25; d.push([mix(X0, X1, u), CAU.y - s * r * CAU.a, CAU.h + c * r * CAU.b, 0, -s, c]); }
  // Buông khỏi cầu, rơi thẳng xuống kênh
  ten.roi = d.length; d.push([15.5, 29.6, 7.4, 0.2, -0.95, 0.3]); d.push([16.35, 29.3, 5.6, 0.4, -0.9, 0.1]); d.push([16.7, 29.15, 3.3, 0.5, -0.85, 0]); d.push([16.7, 29.1, 1.2, 0.5, -0.85, 0]); ten.nuoc = d.length; d.push([16.6, 29.3, -0.7, 0.3, -0.9, 0.2]); d.push([16.4, 30.3, -2.2, 0, -0.5, 0.8]); len(16, 32.2, -2.7);
  // Lặn ngầm vòng ra góc sau bên trái
  len(14, 35.6, -2.7); len(10.4, 37.6, -2.7); len(6.6, 38.2, -2.7); len(4, 37.3, -2.6); len(2.8, 37.7, -2.4); ten.song = d.length; len(3.7, 38.7, -1.9);
  // Rẽ nước: lưng xé mặt nước, uốn chữ S tới sau chỗ đứng; thân nằm lại đúng hình này lúc nó nói
  for (let i = 0; i <= 18; i++) { const u = i / 18, x = mix(5.6, 22.9, u); len(x, 40.25 + 1.35 * Math.cos((x - 22.9) * 0.82), mix(-1.3, -0.42, span(u, 0, 0.3)) + 0.55 * span(u, 0.84, 1)); }
  ten.ngoi = d.length; len(23.9, 41.35, 0.2); len(24.7, 40.7, 0.1); len(25, 39.9, 0); len(25, 39.3, 0);
  return { diem: d, ten };
}

export class Duong {
  /** Mặt tựa và hướng lưng, mỗi {@link B} mét một điểm; điểm cuối là gốc cổ lúc dựng người. */ private readonly p: Float32Array; private readonly n: Float32Array; readonly dai: number;
  /** Quãng đường (mét) lúc đầu tới từng chặng. */ readonly chang: Record<string, number> = {};
  constructor() {
    const { diem, ten } = moc(), at = diem.map(([x, y, h]) => new V(25 - x, h, y - 38.3)), up = diem.map(([, , , x, y, h]) => new V(-x, h, y).normalize()), c = new THREE.CatmullRomCurve3(at, false, 'centripetal'), M = 2400, q: number[] = [], m: number[] = [], t = new V(), u = new V(); let s = 0, next = 0; const last = at.length - 1, o = at[0].clone();
    for (let i = 0; i <= M; i++) {
      const k = i / M; c.getPoint(k, t); s += t.distanceTo(o); o.copy(t); const f = k * last, j = Math.min(last - 1, Math.floor(f)); for (const id in ten) if (this.chang[id] === undefined && f >= ten[id]) this.chang[id] = s;
      if (s >= next) { q.push(t.x, t.y, t.z); u.lerpVectors(up[j], up[j + 1], span(f - j, 0, 1)).normalize(); m.push(u.x, u.y, u.z); next += B; }
    }
    this.p = Float32Array.from(q); this.n = Float32Array.from(m); this.dai = (q.length / 3 - 1) * B;
  }
  /** Chỗ tựa ở mét thứ `s`; trước điểm đầu thì kéo thẳng ra (còn khuất sau đồi). */
  tai(s: number, out: THREE.Vector3, lung?: THREE.Vector3) {
    const { p, n } = this, N = p.length / 3, f = s / B, i = clamp(Math.floor(f), 0, N - 2), k = s < 0 ? f : clamp(f - i), a = i * 3, b = a + 3; out.set(mix(p[a], p[b], k), mix(p[a + 1], p[b + 1], k), mix(p[a + 2], p[b + 2], k));
    if (lung) { const e = clamp(k); lung.set(mix(n[a], n[b], e), mix(n[a + 1], n[b + 1], e), mix(n[a + 2], n[b + 2], e)).normalize(); } return out;
  }
}

/** Giờ phim đầu vươn cao hết cỡ: trước đó cả thân chạy theo {@link Duong}, từ đó về sau là thế đứng thường. */
export const VUON = 4.35;
/** Mốc giờ phim → đầu đã tới mét thứ mấy (chặng + lệch). Cổ dựng thêm `co` mét qua khỏi cuối đường. */
const GIO: readonly (readonly [number, string, number])[] = [[-2.9, 'mep', -5.6], [-1.25, 'do', 0.6], [-0.35, 'cau', 1], [1.05, 'roi', 0.5], [1.7, 'nuoc', 0], [2.42, 'song', 0.4], [2.8, 'song', 4.6], [3.5, 'ngoi', 0.5]];
/** Đầu đã đi bao nhiêu mét ở giờ phim `i`: đi qua đúng các mốc, tốc độ liền mạch, không lùi. */
export function quang(d: Duong, i: number, co: number) {
  const n = GIO.length, T = (k: number) => (k < n ? GIO[k][0] : VUON), S = (k: number) => (k < n ? d.chang[GIO[k][1]] + GIO[k][2] : d.dai + co), doc = (k: number) => (S(k + 1) - S(k)) / (T(k + 1) - T(k)), m = (k: number) => { if (k <= 0) return doc(0); if (k >= n) return 0; const a = doc(k - 1), b = doc(k); return (2 * a * b) / (a + b); };
  if (i <= T(0)) return S(0) + (i - T(0)) * doc(0); if (i >= VUON) return S(n);
  let k = 0; while (k < n - 1 && i >= T(k + 1)) k++; const h = T(k + 1) - T(k), u = (i - T(k)) / h, q = u * u, c = q * u;
  return S(k) * (2 * c - 3 * q + 1) + m(k) * h * (c - 2 * q + u) + S(k + 1) * (3 * q - 2 * c) + m(k + 1) * h * (c - q);
}

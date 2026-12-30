/** Số mẫu độ to mỗi giây của một tiếng kêu. */
export const ENV_RATE = 100;
/** Hàm há nhanh hơn khép (giây), như miệng thật. */
const ATTACK = 0.018, RELEASE = 0.07;

/**
 * Độ há miệng 0…1 theo thời gian của một tiếng kêu, tính từ chính sóng âm: chỗ nào to thì há rộng, chỗ nào lặng thì khép.
 * So với mức to của riêng tiếng đó nên con kêu nhỏ vẫn há đủ.
 */
export function mouthCurve(wave: Float32Array, rate: number): Float32Array {
  const step = rate / ENV_RATE, n = Math.ceil(wave.length / step), rms = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, Math.floor((i - 0.5) * step)), b = Math.min(wave.length, Math.floor((i + 1.5) * step));
    let s = 0;
    for (let j = a; j < b; j++) s += wave[j] * wave[j];
    rms[i] = Math.sqrt(s / Math.max(1, b - a));
  }
  const loud = Float32Array.from(rms).sort()[Math.floor(n * 0.92)] || 1, out = new Float32Array(n);
  let v = 0;
  for (let i = 0; i < n; i++) {
    const want = Math.min(1, Math.max(0, (rms[i] / loud - 0.05) / 0.95)) ** 0.65;
    v += (want - v) * (1 - Math.exp(-1 / ENV_RATE / (want > v ? ATTACK : RELEASE)));
    out[i] = v;
  }
  return out;
}

/** Đọc đường cong ở giây `t`, nối mượt giữa hai mẫu; ngoài tiếng kêu thì 0. */
export function curveAt(c: Float32Array, t: number): number {
  const i = t * ENV_RATE, k = Math.floor(i);
  if (k < 0 || k >= c.length) return 0;
  return c[k] + ((c[k + 1] ?? 0) - c[k]) * (i - k);
}

/** Độ to (căn trung bình bình phương) của quãng 50 ms to nhất trong `secs` giây đầu: để các tệp thu to nhỏ khác nhau phát ra nghe bằng nhau. */
export function loudest(d: Float32Array, rate: number, secs: number): number {
  const n = Math.max(1, Math.round(0.05 * rate)), end = Math.min(d.length, Math.round(secs * rate));
  let top = 0;
  for (let i = 0; i < end; i += n) { let s = 0; const to = Math.min(end, i + n); for (let j = i; j < to; j++) s += d[j] * d[j]; top = Math.max(top, s / n); }
  return Math.sqrt(top);
}

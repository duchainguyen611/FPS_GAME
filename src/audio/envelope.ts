/** Số mẫu độ to mỗi giây của một tiếng kêu. */
export const ENV_RATE = 100;
/** Hàm há nhanh hơn khép (giây), như miệng thật. */
const ATTACK = 0.022, RELEASE = 0.05;
/** Chỉ nghe dải nguyên âm (Hz): giọng quái có tiếng gằn trầm kéo liên tục qua cả phụ âm, tính cả dải đó thì miệng cứ há lưng chừng. */
const VOWEL = [300, 2600] as const;
/** Chỗ lõm giữa hai âm tiết tìm trong chừng này giây quanh mỗi lúc; lõm dưới `FLAT` phần thì coi là một tiếng kéo dài, quá `FULL` phần thì khép hẳn ở chỗ lõm. */
const DIP = 0.13, CREST = 0.16, FLAT = 0.12, FULL = 0.4;

/**
 * Độ há miệng 0…1 theo thời gian của một tiếng kêu, tính từ chính sóng âm: âm tiết nào to thì há rộng, giữa hai âm tiết và chỗ lặng thì khép.
 * So với mức to của riêng tiếng đó nên con kêu nhỏ vẫn há đủ.
 */
export function mouthCurve(wave: Float32Array, rate: number): Float32Array {
  const step = rate / ENV_RATE, n = Math.ceil(wave.length / step), loud = new Float32Array(n), power = new Float64Array(wave.length + 1);
  const high = Math.exp((-2 * Math.PI * VOWEL[0]) / rate), low = 1 - Math.exp((-2 * Math.PI * VOWEL[1]) / rate);
  for (let j = 0, was = 0, h = 0, l = 0; j < wave.length; j++) { h = high * (h + wave[j] - was); was = wave[j]; l += (h - l) * low; power[j + 1] = power[j] + l * l; }
  for (let i = 0; i < n; i++) { const a = Math.max(0, Math.floor((i - 0.5) * step)), b = Math.min(wave.length, Math.floor((i + 1.5) * step)); loud[i] = Math.sqrt(Math.max(0, power[b] - power[a]) / Math.max(1, b - a)); }
  const full = Float32Array.from(loud).sort()[Math.floor(n * 0.92)] || 1, out = new Float32Array(n), dip = Math.round(DIP * ENV_RATE), crest = Math.round(CREST * ENV_RATE);
  for (let i = 0, v = 0; i < n; i++) {
    let lo = Infinity, hi = 0;
    for (let j = Math.max(0, i - dip); j <= Math.min(n - 1, i + dip); j++) lo = Math.min(lo, loud[j]);
    for (let j = Math.max(0, i - crest); j <= Math.min(n - 1, i + crest); j++) hi = Math.max(hi, loud[j]);
    const level = Math.min(1, Math.max(0, (loud[i] / full - 0.05) / 0.95)) ** 0.5, depth = hi > 0 ? (hi - lo) / hi : 0, split = Math.min(1, Math.max(0, (depth - FLAT) / (FULL - FLAT)));
    const want = level * (1 - split * (1 - Math.min(1, hi > lo ? (1.25 * (loud[i] - lo)) / (hi - lo) : 1)));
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

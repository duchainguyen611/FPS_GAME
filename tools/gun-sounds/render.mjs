/**
 * Dựng tiếng súng ngoài trình duyệt, đúng công thức noiseBurst / tone của src/audio/audio.ts, để đo hai khẩu nghe khác nhau bao nhiêu
 * và ghi file WAV nghe thử. Dùng ở scripts/gun-sounds.mjs và tests/weaponShots.test.ts.
 */
const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);

/** Hệ số biquad như Web Audio: Q của lowpass / highpass tính bằng dB, của bandpass là Q thường. */
function biquad(type, hz, q, rate) {
  const w = 2 * Math.PI * Math.min(hz, rate * 0.49) / rate, c = Math.cos(w), s = Math.sin(w), a = type === 'bandpass' ? s / (2 * q) : s / (2 * 10 ** (q / 20)), n = 1 + a;
  const b = type === 'bandpass' ? [a, 0, -a] : type === 'lowpass' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -(1 + c), (1 + c) / 2];
  return [b[0] / n, b[1] / n, b[2] / n, -2 * c / n, (1 - a) / n];
}
const wave = { sine: (p) => Math.sin(2 * Math.PI * p), triangle: (p) => 1 - 4 * Math.abs(((p + 0.25) % 1) - 0.5), sawtooth: (p) => 2 * ((p + 0.5) % 1) - 1, square: (p) => (p % 1 < 0.5 ? 1 : -1) };

/** Cộng một phát bắn vào `out` từ giây `at`. */
export function addShot(out, rate, layers, at = 0, seed = 1) {
  const r = rng(seed * 7919 + 13);
  for (const l of layers) {
    const i0 = Math.round((at + l.at) * rate), n = Math.min(out.length - i0, Math.ceil((l.dur + 0.02) * rate)), k = Math.log(0.001 / l.gain) / l.dur;
    if (l.type === 'noise') {
      const [b0, b1, b2, a1, a2] = biquad(l.filter, l.freq, l.q, rate); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < n; i++) { const x = r() * 2 - 1, y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; out[i0 + i] += y * l.gain * Math.exp(k * Math.min(l.dur, i / rate)); }
    } else {
      let p = 0; const s = Math.log(l.f1 / l.f0) / l.dur;
      for (let i = 0; i < n; i++) { const t = Math.min(l.dur, i / rate); out[i0 + i] += wave[l.wave](p) * l.gain * Math.exp(k * t); p += l.f0 * Math.exp(s * t) / rate; }
    }
  }
  return out;
}

const RATE = 24000, EDGES = [0, 0.012, 0.035, 0.08, 0.16, 0.32, 0.6, 0.95], BANDS = Array.from({ length: 19 }, (_, i) => 55 * (11000 / 55) ** (i / 18));
/** Dấu tiếng của một khẩu: mức dB của từng dải tần trong từng đoạn thời gian, so với chỗ to nhất; trung bình vài lần vì nhiễu ngẫu nhiên. */
export function shotPrint(layers, runs = 4) {
  const T = EDGES.length - 1, B = BANDS.length - 1, e = new Float64Array(T * B);
  for (let s = 1; s <= runs; s++) {
    const x = addShot(new Float32Array(RATE), RATE, layers, 0, s);
    for (let b = 0; b < B; b++) {
      const f = Math.sqrt(BANDS[b] * BANDS[b + 1]), [b0, b1, b2, a1, a2] = biquad('bandpass', f, f / (BANDS[b + 1] - BANDS[b]), RATE); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let t = 0, i = 0; t < T; t++) { let sum = 0; const i1 = Math.round(EDGES[t + 1] * RATE), i0 = i; for (; i < i1; i++) { const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; sum += y * y; } e[t * B + b] += sum / (i1 - i0) / runs; }
    }
  }
  const top = Math.max(...e); return Array.from(e, (v) => Math.max(-42, 10 * Math.log10(v / top + 1e-9)));
}
/** Hai dấu tiếng lệch nhau trung bình bao nhiêu dB (0: y hệt). Bỏ chỗ cả hai cùng im. */
export function printGap(a, b) { let s = 0, n = 0; for (let i = 0; i < a.length; i++) if (a[i] > -42 || b[i] > -42) { s += (a[i] - b[i]) ** 2; n++; } return Math.sqrt(s / n); }

/** Độ to: mức hiệu dụng của 50 ms to nhất, bỏ bớt trầm dưới 150 Hz (tai nghe kém ở đó), tính bằng dB. */
export function shotLoud(layers, runs = 4) {
  let sum = 0; const [b0, b1, b2, a1, a2] = biquad('highpass', 150, 0, RATE), w = Math.round(0.05 * RATE);
  for (let s = 1; s <= runs; s++) {
    const x = addShot(new Float32Array(RATE), RATE, layers, 0, s); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, run = 0, top = 0; const e = new Float64Array(RATE);
    for (let i = 0; i < RATE; i++) { const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; e[i] = y * y; run += e[i] - (i >= w ? e[i - w] : 0); top = Math.max(top, run); }
    sum += top / w / runs;
  }
  return 10 * Math.log10(sum);
}

/** `full`: mức ứng với to nhất của file; bỏ trống thì phóng cho vừa đầy, hai file khác nhau không so độ to được. */
export function wav(x, rate, full = 0) {
  let top = full || 0.001; if (!full) for (const v of x) top = Math.max(top, Math.abs(v)); const b = Buffer.alloc(44 + x.length * 2), k = 30000 / top;
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(v * k))), 44 + i * 2)); return b;
}

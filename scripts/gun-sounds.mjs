/**
 * Đo tiếng bắn của mọi khẩu: mỗi súng mới giống khẩu nào nhất, lệch bao nhiêu dB. Thêm `wav` để ghi file nghe thử
 * (một phát, rồi một loạt đúng tốc độ bắn) vào production/qa/evidence/tieng-sung/.
 * Dùng: node scripts/gun-sounds.mjs [wav]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { addShot, printGap, shotLoud, shotPrint, wav } from '../tools/gun-sounds/render.mjs';
const server = await createServer({ server: { middlewareMode: true, watch: null, hmr: false }, logLevel: 'error', appType: 'custom' });
const { WEAPON_SHOTS } = await server.ssrLoadModule('/src/audio/gunSynth.ts'), { GUN_CLIPS } = await server.ssrLoadModule('/src/audio/gunClips.ts'), { WEAPONS } = await server.ssrLoadModule('/src/game/weapons.ts'), { isFunGun } = await server.ssrLoadModule('/src/game/gunRigs.ts'); await server.close();
const N = (at, dur, freq, q, gain, filter = 'bandpass') => ({ type: 'noise', at, dur, freq, q, gain, filter }), T = (at, dur, f0, f1, gain) => ({ type: 'tone', at, dur, f0, f1, gain, wave: 'sine' });
/** AK-47 giữ tiếng gốc trong audio.ts nên không có trong bảng. */
const all = { ak47: [N(0, 0.22, 850, 0.8, 1), N(0, 0.06, 4000, 0.7, 0.5, 'highpass'), T(0, 0.12, 140, 45, 0.9)], ...WEAPON_SHOTS }, ids = Object.keys(all), prints = Object.fromEntries(ids.map((k) => [k, shotPrint(all[k])]));
const id = (k) => k.replace(':s', ''), near = (k) => ids.filter((o) => id(o) !== id(k)).map((o) => [o, printGap(prints[k], prints[o])]).sort((a, b) => a[1] - b[1]);
const old = ids.filter((k) => !isFunGun(id(k))).map((k) => near(k).filter(([o]) => !isFunGun(id(o)))[0][1]).sort((a, b) => a - b);
console.log(`súng cũ với nhau: khẩu giống nhất lệch ${old[0].toFixed(1)}–${old.at(-1).toFixed(1)} dB, giữa ${old[old.length >> 1].toFixed(1)}`);
const louds = (sil) => { const v = ids.filter((k) => !isFunGun(id(k)) && k.endsWith(':s') === sil).map((k) => shotLoud(all[k])).sort((a, b) => a - b); return `${v[0].toFixed(1)} tới ${v.at(-1).toFixed(1)}`; }; console.log(`độ to súng cũ: ${louds(false)} dB, giảm thanh ${louds(true)} dB`);
for (const k of ids.filter((k) => isFunGun(id(k)))) console.log(`${k.padEnd(12)} ${WEAPONS[id(k)].name.padEnd(12)} ${String(WEAPONS[id(k)].rpm).padStart(5)} phát/phút  to ${shotLoud(all[k]).toFixed(1)} dB  gần nhất: ${near(k).slice(0, 2).map(([o, d]) => `${o} ${d.toFixed(1)}`).join(', ')}`);
if (process.argv[2] === 'wav') {
  const dir = 'production/qa/evidence/tieng-sung', rate = 44100; mkdirSync(dir, { recursive: true });
  // Súng có file thu sẵn (GUN_CLIPS): hai phát liền đúng nhịp, kèm tiếng kéo chốt nếu có
  const pcm = (n) => { const b = readFileSync(`public/assets/audio/guns/${n}.wav`).subarray(44); return Float32Array.from({ length: b.length >> 1 }, (_, i) => b.readInt16LE(i * 2) / 32768); };
  const real = (k) => { const c = GUN_CLIPS[k], step = 60 / WEAPONS[k].rpm, s = pcm(c.shot), parts = [[s, 0, c.shotGain], ...(c.bolt ? [[pcm(c.bolt.file), c.bolt.at, c.bolt.gain]] : [])], x = new Float32Array(Math.round((step + 3.8) * rate)); for (const at of [0.05, 0.05 + step]) for (const [y, t, g] of parts) { const o = Math.round((at + t) * rate); y.forEach((v, i) => { x[o + i] += v * g; }); } return x; };
  const clip = (k) => { if (GUN_CLIPS[k]) return real(k); const d = WEAPONS[id(k)], step = 60 / d.rpm, n = step > 0.35 ? 2 : Math.min(d.mag, Math.round(1.1 / step)), tail = Math.max(1.2, ...all[k].map((l) => l.at + l.dur)) + 0.15, x = new Float32Array(Math.round((2 * tail + n * step) * rate)); addShot(x, rate, all[k], 0.05, 1); for (let i = 0; i < n; i++) addShot(x, rate, all[k], tail + i * step, i + 2); return x; };
  for (const k of ids.filter((k) => isFunGun(id(k)))) writeFileSync(`${dir}/${WEAPONS[id(k)].name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/ /g, '_')}__${id(k)}.wav`, wav(clip(k), rate, 1)); console.log('đã ghi', dir);
}

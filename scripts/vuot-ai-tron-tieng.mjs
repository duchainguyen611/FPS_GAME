// Đo độ êm của tiếng trong Vượt ải: 12 giây đấu boss đông tiếng, dựng nhanh qua OfflineAudioContext, bộ trộn tắt và bật (src/audio/mix.ts).
// Chạy: node scripts/vuot-ai-tron-tieng.mjs [thư mục xuất wav]
import fs from 'node:fs'; import path from 'node:path'; import { createServer } from 'vite'; import { chromium } from 'playwright';
const out = process.argv[2], VOL = Number(process.env.VOL ?? 0.7);
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const base = server.resolvedUrls.local[0];
let browser; for (const channel of ['chrome', 'msedge', undefined]) { try { browser = await chromium.launch({ channel, args: ['--mute-audio'] }); break; } catch { /* thử tiếp */ } }
const run = async ({ calm, solo, vol }) => {
  const page = await (await browser.newContext()).newPage();
  await page.route('**/play/do-tieng.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>do</title>' }));
  await page.goto(base + 'play/do-tieng.html');
  const r = await page.evaluate(async ({ calm, solo, vol }) => {
    const { Audio3D } = await import('/src/audio/audio.ts'), { Vector3 } = await import('/node_modules/three/build/three.module.js').catch(() => import('three'));
    let s = 7919; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const rate = 48000, secs = 12, off = new OfflineAudioContext(2, rate * secs, rate), A = new Audio3D(), Real = window.AudioContext;
    off.close = off.resume = async () => {}; window.AudioContext = function () { return off; };
    A.volume = vol; A.ensure(); window.AudioContext = Real; A.revive = () => {}; A.setCalm(calm);
    const lines = ['creatures/noi/suu_0']; await A.preloadCries(['noi/suu_1', 'suu_gu']);
    if (solo) for (const b of Object.keys(A.buses)) if (b !== solo && !(solo === 'rest' && b !== 'voice')) A.buses[b].disconnect();
    if (solo === 'skill+') A.buses.skill.connect(A.master);
    const v = (x, z) => new Vector3(x, 1.4, z), boss = v(0, -11), ev = [], at = (t, f) => ev.push([t, f]);
    const every = (a, b, gap, f) => { for (let t = a; t < b; t += gap) at(t, f); };
    every(0.2, 11.8, 0.092, () => A.shot('rifle', null, 'm4a1')); every(0.25, 11.8, 0.3, () => A.hit(false));
    every(0.1, 11.8, 0.1, () => A.shot('rifle', v(-3, -4), 'ak47')); every(0.13, 11.8, 0.075, () => A.shot('heavy', v(4, -3), 'm249')); every(0.17, 11.8, 0.088, () => A.shot('rifle2', v(2, 4), 'famas'));
    every(0.2, 11.8, 0.15, () => A.impact(v(1, -10), 'metal'));
    at(1, () => A.bossSkill('quake', boss, 2, true)); at(3, () => A.bossSkill('quake', boss, 0.6)); at(3.4, () => A.explosion(boss, false));
    at(4, () => A.bossSkill('flame', boss, 2, true)); for (const t of [6, 6.8, 7.6]) at(t, () => A.bossSkill('flame', boss, 0.8));
    at(6.4, () => A.bossSay('suu', 'noi/suu_1')); at(9, () => A.bossSkill('metal', boss, 1, true)); at(10, () => A.bossSkill('metal', boss, 0.4)); at(10.2, () => A.mobCry('suu', v(5, -8), 1, 3));
    const slot = new Map(); for (const [t, f] of ev) { const k = Math.max(1, Math.round(t * rate / 128)); slot.set(k, [...(slot.get(k) ?? []), f]); }
    let low = 0;
    for (const [k, fs] of slot) off.suspend(k * 128 / rate).then(() => { try { fs.forEach((f) => f()); A.setListener(v(0, 0), 0, 0, -1); if (A.limiter) low = Math.min(low, A.limiter.comp.reduction); } finally { OfflineAudioContext.prototype.resume.call(off); } });
    const say = A.cries.get('noi/suu_1')?.duration ?? 0, buf = await off.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1);
    // Độ to theo tai người: lọc K (ITU BS.1770) rồi lấy trung bình bình phương
    const k = new OfflineAudioContext(2, L.length, rate), src = k.createBufferSource(), hp = k.createBiquadFilter(), sh = k.createBiquadFilter(); src.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 38; hp.Q.value = -6; sh.type = 'highshelf'; sh.frequency.value = 1500; sh.gain.value = 4;
    src.connect(hp).connect(sh).connect(k.destination); src.start(); const w = await k.startRendering(), a = w.getChannelData(0), b = w.getChannelData(1);
    const loud = (t0, t1) => { let e = 0; const i0 = Math.round(t0 * rate), i1 = Math.round(Math.min(secs, t1) * rate); for (let i = i0; i < i1; i++) e += a[i] * a[i] + b[i] * b[i]; return +(-0.7 + 10 * Math.log10(e / (i1 - i0) + 1e-12)).toFixed(1); };
    let peak = 0, over = 0; for (let i = 0; i < L.length; i++) { const m = Math.max(Math.abs(L[i]), Math.abs(R[i])); peak = Math.max(peak, m); if (m > 1) over++; }
    const pcm = new Int16Array(L.length * 2); if (!solo) for (let i = 0; i < L.length; i++) { pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
    let bin = ''; if (!solo) { const u = new Uint8Array(pcm.buffer); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768)); }
    return { peak: +peak.toFixed(2), 've %': +(100 * over / L.length).toFixed(2), 'nén dB': +low.toFixed(1), 'cả đoạn': loud(0, 12), 'báo chiêu': loud(1.1, 1.9), 'boss đánh': loud(3, 3.6), 'boss nói': loud(6.5, 6.4 + say), 'chỉ súng': loud(5.2, 5.9), say: +say.toFixed(2), wav: bin && btoa(bin) };
  }, { calm, solo, vol });
  await page.close(); return r;
};
const jobs = [[false], [true], ...['voice', 'rest', 'own', 'squad', 'skill'].flatMap((s) => [[false, s], [true, s]])];
const res = []; for (let i = 0; i < jobs.length; i += 4) res.push(...await Promise.all(jobs.slice(i, i + 4).map(([calm, solo]) => run({ calm, solo, vol: VOL }))));
jobs.forEach(([calm, solo], i) => { const { wav, ...r } = res[i]; console.log((calm ? 'SAU  ' : 'TRƯỚC') + ' ' + (solo ?? 'tất cả').padEnd(7), JSON.stringify(r));
  if (out && wav) { const d = Buffer.from(wav, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, calm ? 'sau.wav' : 'truoc.wav'), Buffer.concat([h, d])); } });
await browser.close(); await server.close();

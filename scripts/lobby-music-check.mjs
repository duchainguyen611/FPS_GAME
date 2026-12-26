// Kiểm tra nhạc sảnh trong trình duyệt thật: phát sau cú bấm đầu, tắt khi vào trận, phát lại khi về; xuất WAV và đo dải tần.
// Chạy: node scripts/lobby-music-check.mjs [thư mục ra]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.argv[2] ?? 'production/qa/evidence/lobby-music';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['msedge', 'chrome', undefined]) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] }); break; } catch { /* thử tiếp */ }
}
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.setDefaultTimeout(180000);
  page.on('pageerror', (e) => ok(false, `lỗi trang: ${e.message}`));
  // Nhớ đoạn nhạc đã soạn để đo
  await page.addInitScript(() => {
    const s = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { if (this.loop && this.buffer?.duration > 60) window.__song = this.buffer; return s.apply(this, a); };
  });
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game && document.getElementById('loading').classList.contains('hidden'));
  const st = () => page.evaluate(() => { const m = window.__game.lobbyMusic; return { on: m.playing, ctx: m.ctx?.state ?? null, gain: m.gain?.gain.value ?? 0 }; });
  ok(!(await st()).on, 'chưa bấm gì thì chưa phát');
  const t0 = Date.now();
  await page.mouse.click(800, 5);
  await page.waitForFunction(() => !!window.__song);
  console.log(`soạn nhạc xong sau ${Date.now() - t0} ms`);
  await page.waitForTimeout(3000);
  let s = await st(); ok(s.on && s.ctx === 'running' && s.gain > 0.1, `ở sảnh đang phát ${JSON.stringify(s)}`);
  await page.screenshot({ path: `${dir}/sanh.png` });
  await page.evaluate(() => window.__game.startPractice());
  await page.waitForTimeout(2500);
  s = await st(); ok(!s.on && s.ctx === 'suspended', `vào trận đã tắt ${JSON.stringify(s)}`);
  await page.evaluate(() => window.__game.quit());
  await page.waitForTimeout(2500);
  s = await st(); ok(s.on && s.ctx === 'running' && s.gain > 0.1, `về sảnh phát lại ${JSON.stringify(s)}`);
  await page.evaluate(() => { const g = window.__game; g.settings.music = 'off'; g.applySettings(false); });
  await page.waitForTimeout(1500);
  s = await st(); ok(!s.on && s.ctx === 'suspended', `tắt Nhạc trong cài đặt ${JSON.stringify(s)}`);
  // Năng lượng trên 2,5 / 5 kHz, đỉnh, độ to, độ lệch ở chỗ lặp
  const r = await page.evaluate(async () => {
    const b = window.__song, rms = (d) => Math.sqrt(d.reduce((a, v) => a + v * v, 0) / d.length);
    const high = async (f) => {
      const c = new OfflineAudioContext(1, b.length, b.sampleRate), n = c.createBufferSource(); n.buffer = b;
      let last = n; for (let i = 0; i < 3; i++) { const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = f; last.connect(h); last = h; }
      last.connect(c.destination); n.start(); return rms((await c.startRendering()).getChannelData(0));
    };
    const L = b.getChannelData(0), R = b.getChannelData(1), all = rms(L), db = (v) => +(20 * Math.log10(v)).toFixed(1);
    let peak = 0, step = 0; for (let i = 0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); if (i) step = Math.max(step, Math.abs(L[i] - L[i - 1])); }
    const secs = []; for (let i = 0; i < b.duration; i += 6) secs.push(db(rms(L.slice(i * b.sampleRate, (i + 6) * b.sampleRate))));
    const pcm = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { pcm[i * 2] = L[i] * 32767; pcm[i * 2 + 1] = R[i] * 32767; }
    const u = new Uint8Array(pcm.buffer); let str = ''; for (let i = 0; i < u.length; i += 32768) str += String.fromCharCode(...u.subarray(i, i + 32768));
    return { sr: b.sampleRate, duration: b.duration, peak, rmsDb: db(all), over2500Db: db((await high(2500)) / all), over5000Db: db((await high(5000)) / all), seam: Math.abs(L[0] - L[L.length - 1]), maxStep: step, secs, pcm: btoa(str) };
  });
  const { pcm, ...info } = r; console.log(info);
  ok(r.over2500Db < -25, 'dải trên 2,5 kHz rất nhỏ (không chói)');
  ok(r.seam <= r.maxStep, 'chỗ lặp không có tiếng "bụp"');
  const data = Buffer.from(pcm, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(r.sr, 24); h.writeUInt32LE(r.sr * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  writeFileSync(`${dir}/nhac-sanh.wav`, Buffer.concat([h, data]));
} finally { await browser?.close(); await server.close(); }
console.log(fails ? `${fails} mục hỏng` : 'Tất cả đạt');
process.exit(fails ? 1 : 0);

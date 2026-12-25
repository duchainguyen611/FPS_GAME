// Tiếng của một trận Đại Dịch thật (16 bot bắn nhau) dựng qua OfflineAudioContext: tìm mẫu NaN, chỗ tắt tiếng, và thời gian máy cần để tính tiếng.
// AUDIO_OLD=1: không gỡ chuỗi tiếng đã phát xong (như trước 2026-12-25) để so sánh.
// Chạy: node scripts/audio-load.mjs [giây=60] [hạt giống=1]
import { createServer } from 'vite';
import { chromium } from 'playwright';
const seconds = Number(process.argv[2] ?? 60), seed = Number(process.argv[3] ?? 1);
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['chrome', 'msedge', undefined]) { try { browser = await chromium.launch({ channel, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('LỖI', e.stack.slice(0, 600)));
await page.route('**/src/main.ts*', (route) => route.fulfill({ contentType: 'text/javascript', body: `
  import { Game, DEFAULT_SETTINGS } from './game/game.ts';
  Game.prototype.frame = Game.prototype.prewarm = () => {};
  Game.prototype.buildMapScene = function () { return new this.scene.constructor(); };
  window.__game = new Game(document.getElementById('game'), { ...DEFAULT_SETTINGS });` }));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
page.setDefaultTimeout(0);
const r = await page.evaluate(async ({ seconds, seed, old }) => {
  let s = seed * 7919;
  Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = window.__game, rate = 48000, off = new OfflineAudioContext(2, rate * seconds, rate), A = g.audio, counts = {};
  off.close = off.resume = async () => {};
  const real = window.AudioContext;
  window.AudioContext = function () { return off; };
  A.ctx = null;
  A.ensure();
  window.AudioContext = real;
  if (old) A.sweep = () => {};
  A.ensure = () => {}; A.pause = () => {}; A.resume = async () => {};
  g.startInfection();
  g.humans = []; g.player.human = false; g.running = false;
  const m = g.inf;
  while (m.rules.phase === 'prep') { const c = A.ctx; A.ctx = null; g.tick(1 / 60); A.ctx = c; }
  for (const k of ['createOscillator', 'createBufferSource', 'createBiquadFilter', 'createGain']) { const f = off[k].bind(off); off[k] = () => { counts[k] = (counts[k] ?? 0) + 1; return f(); }; }
  let play = 0, shots = 0, peakShots = 0, inSec = 0, sec = 0;
  const shot = A.shot.bind(A); A.shot = (...a) => { if (a[0] !== 'knife') { shots++; inSec++; } return shot(...a); };
  const step = () => {
    const t0 = performance.now(), who = g.chars.find((c) => c.alive && c.team === 'blue') ?? g.chars[0];
    A.setListener({ x: who.pos.x, y: who.pos.y + 1.6, z: who.pos.z }, -Math.sin(who.yaw), 0, -Math.cos(who.yaw));
    g.tick(1 / 60);
    if (Math.floor(off.currentTime) !== sec) { sec = Math.floor(off.currentTime); peakShots = Math.max(peakShots, inSec); inSec = 0; }
    play += performance.now() - t0;
  };
  for (let i = 1; i < seconds * 60; i++) off.suspend(i / 60).then(() => { try { step(); } finally { OfflineAudioContext.prototype.resume.call(off); } });
  const marks = []; let mw = performance.now(), mp = 0; for (let i = 10; i < seconds; i += 10) off.suspend(i + 0.005).then(() => { const w = performance.now(); marks.push(+(((w - mw) - (play - mp)) / 100).toFixed(1)); mw = w; mp = play; OfflineAudioContext.prototype.resume.call(off); });
  const t0 = performance.now(), buf = await off.startRendering(), wall = performance.now() - t0;
  const L = buf.getChannelData(0), R = buf.getChannelData(1), per = [];
  let nan = -1;
  for (let i = 0; i < seconds; i++) { let e = 0; for (let k = i * rate; k < (i + 1) * rate; k++) { const v = Math.max(Math.abs(L[k]), Math.abs(R[k])); if (!Number.isFinite(L[k] + R[k])) { if (nan < 0) nan = k / rate; } else if (v > e) e = v; } per.push(+e.toFixed(2)); }
  return { voices: A.voices, marks, nan, peak: per, shots, peakShots, counts, audioMs: Math.round(wall - play), gameMs: Math.round(play), phase: m.rules.phase };
}, { seconds, seed, old: !!process.env.AUDIO_OLD });
console.log(JSON.stringify(r));
console.log(`% máy tính tiếng mỗi 10 giây: ${r.marks.join(' ')}`);
console.log(`NaN: ${r.nan < 0 ? 'không' : `từ giây ${r.nan.toFixed(2)}`} | tính tiếng ${(r.audioMs / seconds / 10).toFixed(1)}% thời gian thật | còn nối ${r.voices} chuỗi | ${r.shots} phát, đông nhất ${r.peakShots}/giây`);
await browser.close(); await server.close();

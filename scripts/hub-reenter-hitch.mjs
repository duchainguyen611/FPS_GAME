/**
 * Đo khựng: đổi mức đồ họa ở sảnh và trong trận, chơi lần lượt các chế độ giải trí rồi thoát, bấm lại Đấu giải trí.
 *   URL=http://localhost:5317/ node scripts/hub-reenter-hitch.mjs [mức đồ họa]
 * Mỗi đoạn in khung chậm nhất, số khung > 50 ms, shader / ảnh nạp thêm. PROF=1: thêm hàm ăn thời gian nhất. NOQ=1: bỏ phần đổi mức; QS=ultra,high: các mức thử; NOMAPS=1: không chờ dựng các bản đồ; MODES=gungame,infection; MATCHQ=1: chỉ đổi mức trong trận; HUBONLY=1: chỉ phần sảnh.
 */
import { chromium } from 'playwright';
const q0 = process.argv[2] ?? 'high', url = process.env.URL ?? 'http://localhost:5317/';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.setDefaultTimeout(60000);
p.on('console', (m) => { if (/prewarm|CONTEXT|context|khôi phục/i.test(m.text())) console.log('   ·', m.text().slice(0, 160)); });
p.on('framenavigated', (f) => { if (f === p.mainFrame()) console.log('   · tải trang', f.url()); });
p.on('crash', () => console.log('TRANG SẬP'));
p.on('pageerror', (e) => console.log('LỖI', e.stack?.slice(0, 300)));
await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0.3, difficulty: 'normal' })), q0);
await p.goto(url + 'play/');
await p.waitForFunction(() => !!window.__game && document.getElementById('loading').classList.contains('hidden'));
const maps = ['da_nang', 'sai_gon', 'ha_noi', 'co_lang', 'sa_pa', 'khe_vong', 'hue'];
if (!process.env.NOMAPS) await p.waitForFunction((m) => m.every((id) => window.__game.mapBuilt(id)), maps);
await p.waitForTimeout(4000);
await p.evaluate(() => {
  const g = window.__game, r = g.renderer;
  window.__watch = () => { const w = { max: 0, slow: [], on: true, pg: r.info.programs.length, tx: r.info.memory.textures, t0: performance.now() }; let l = w.t0; const go = () => { const n = performance.now(); if (n - l > 50) w.slow.push(`${Math.round(n - l)}@${((l - w.t0) / 1000).toFixed(1)}s`); w.max = Math.max(w.max, n - l); l = n; if (w.on) requestAnimationFrame(go); }; requestAnimationFrame(go); window.__w = w; };
  window.__stop = () => { const w = window.__w; w.on = false; return `heap ${Math.round(performance.memory.usedJSHeapSize / 1e6)} MB, hình ${r.info.memory.geometries} | chậm nhất ${Math.round(w.max)} ms | >50 ms: ${w.slow.join(', ') || 'không'} | shader +${r.info.programs.length - w.pg} (tổng ${r.info.programs.length}) ảnh +${r.info.memory.textures - w.tx}`; };
});
const cdp = await p.context().newCDPSession(p);
if (process.env.PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); }
async function step(name, act, ms = 3500) {
  if (process.env.PROF) await cdp.send('Profiler.start');
  await p.evaluate(() => window.__watch());
  await act();
  await p.waitForTimeout(ms);
  console.log(`${name}: ${await p.evaluate(() => window.__stop())}`);
  if (process.env.PROF) {
    const { profile } = await cdp.send('Profiler.stop'), by = new Map(profile.nodes.map((x) => [x.id, x])), self = new Map();
    profile.samples.forEach((s, i) => { const x = by.get(s), k = `${x.callFrame.functionName} ${x.callFrame.url.split('/').pop().split('?')[0]}:${x.callFrame.lineNumber}`; self.set(k, (self.get(k) ?? 0) + profile.timeDeltas[i] / 1000); });
    console.log([...self].filter(([k]) => !/^\((idle|program)/.test(k)).sort((a, c) => c[1] - a[1]).slice(0, 12).map(([k, v]) => `     ${v.toFixed(0)} ms ${k}`).join('\n'));
  }
}
const pick = (m) => p.evaluate((m) => document.getElementById(m).click(), m);
const quality = (q) => p.evaluate((q) => document.querySelector(`.seg[data-key="quality"] button[data-v="${q}"]`).click(), q);
const only = (process.env.MODES ?? 'gungame,infection,vucda,teamdeathmatch,deathmatch').split(',');
if (!process.env.NOQ && !process.env.MATCHQ) for (const q of (process.env.QS?.split(',') ?? ['low', 'ultra', 'medium', q0])) await step(`sảnh → ${q}`, () => quality(q));
if (process.env.HUBONLY) { await b.close(); process.exit(0); }
await step('mở Đấu giải trí lần 1', () => p.click('#tab-fun'));
for (const m of only) await step(`chọn ${m}`, () => pick(m), 1800);
for (const m of only) {
  await step(`bấm lại ${m}`, () => pick(m), 400);
  await step(`vào trận ${m}`, async () => { await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running); }, 2500);
  if (m === only[0] && !process.env.NOQ) for (const q of (process.env.QS?.split(',') ?? ['low', 'ultra', 'medium', q0])) await step(`   trong trận → ${q}`, () => quality(q), 6000);
  await step(`   chơi ${m}`, () => p.evaluate(() => { window.__game.paused = false; }), 1500);
  await step(`thoát ${m}`, () => p.evaluate(() => document.getElementById('quit').click()), 1800);
  const next = only[(only.indexOf(m) + 1) % only.length];
  await step(`rồi chọn ${next}`, () => pick(next), 1800);
}
await b.close();

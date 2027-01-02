/**
 * FPS lúc đánh thật: người chơi bám theo một đồng đội (vị trí, hướng nhìn, bắn nhau thật), ghi FPS từng đoạn và các khung khựng kèm hàm gây ra.
 * Cần máy chủ: node scripts/serve-static.mjs 5391
 *   node scripts/fps-fight.mjs <chế độ[:bản đồ]> [mức đồ họa] ; SEC=30 số giây đo; PROF=1 in hàm tốn CPU, việc trong khung khựng (thêm TREE=0.05: cây chi phí, bỏ nhánh dưới 0,05 ms); URL=…
 */
import { chromium } from 'playwright';
import os from 'node:os';
import { spawn } from 'node:child_process';
const [kind, map] = (process.argv[2] ?? 'teamdeathmatch').split(':'), q = process.argv[3] ?? 'high', sec = Number(process.env.SEC ?? 30);
const busy = async () => { const at = () => os.cpus().reduce((s, c) => { const t = Object.values(c.times).reduce((a, b) => a + b); return [s[0] + c.times.idle, s[1] + t]; }, [0, 0]); const a = at(); await new Promise((r) => setTimeout(r, 700)); const z = at(); return Math.round(100 * (1 - (z[0] - a[0]) / (z[1] - a[1]))); };
console.log('tải CPU máy lúc bắt đầu', await busy(), '%');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.setDefaultTimeout(60000); p.on('pageerror', (e) => console.log('LỖI', e.message.slice(0, 200)));
await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, volume: 0.3, difficulty: 'normal' })), q);
await p.goto(process.env.URL ?? `http://localhost:${process.env.PORT ?? 5391}/play/?taihet`); await p.waitForFunction(() => document.getElementById('loading').classList.contains('hidden'));
await p.click(kind === 'bomb' ? '#tab-normal' : '#tab-fun'); if (kind !== 'bomb') await p.click(`#${kind}`);
if (map) await p.evaluate((m) => { window.__game.settings.map = m; }, map);
await p.waitForTimeout(300); await p.click(kind === 'bomb' ? '#play' : '#dm-start');
await p.waitForFunction(() => document.getElementById('match-load').classList.contains('hidden') && window.__game.running);
await p.evaluate(() => {
  const g = window.__game, R = g.renderer, gl = R.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), F = window.__F = [], wait = []; window.__t0 = performance.now();
  const adv = g.advance, ren = g.render; let ta = 0;
  g.advance = function (dt) { const t = performance.now(), r = adv.call(this, dt); ta = performance.now() - t; return r; };
  g.render = function (a, dt) { let qy = null; if (ext && wait.length < 8) { qy = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, qy); } R.info.autoReset = false; R.info.reset(); const t = performance.now(), r = ren.call(this, a, dt), tr = performance.now() - t; if (qy) gl.endQuery(ext.TIME_ELAPSED_EXT); const f = { t: performance.now(), ta, tr, c: R.info.render.calls, tri: R.info.render.triangles, pg: R.info.programs.length, tx: R.info.memory.textures, geo: R.info.memory.geometries, gpu: 0, px: R.getPixelRatio(), pf: g.postfx.perf }; F.push(f); if (qy) wait.push([qy, f]);
    while (wait.length && gl.getQueryParameter(wait[0][0], gl.QUERY_RESULT_AVAILABLE)) { const [x, k] = wait.shift(); k.gpu = gl.getQueryParameter(x, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(x); } return r; };
  // Bám theo một đồng đội đang sống; nó chết thì đổi người (khung đó là nhảy chỗ, đánh dấu để bỏ qua)
  let who = null; const tick = () => { if (!g.running) return; requestAnimationFrame(tick); const me = g.player; if (!me?.alive) return; me.health = 100; if (!who?.alive) { who = g.chars.find((c) => c !== me && c.alive && c.team === me.team) ?? null; window.__hop = performance.now(); } if (!who) return; me.pos.copy(who.pos); me.prevPos.copy(who.prevPos); me.yaw = who.yaw; me.pitch = who.pitch; };
  requestAnimationFrame(tick); new PerformanceObserver((l) => { for (const e of l.getEntries()) (window.__L ??= []).push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] });
});
await p.waitForTimeout(7000);
const cd = await p.context().newCDPSession(p); if (process.env.PROF) { await cd.send('Profiler.enable'); await cd.send('Profiler.setSamplingInterval', { interval: 250 }); await cd.send('Profiler.start'); }
// Tải cả máy và xung card mỗi giây: máy bận vì chương trình khác thì số FPS không dùng được
const load = []; let was = os.cpus().map((c) => c.times); const smi = spawn('nvidia-smi', ['--query-gpu=clocks.gr,utilization.gpu,power.draw', '--format=csv,noheader,nounits', '-lms', '1000'], { stdio: ['ignore', 'pipe', 'ignore'] }); let card = ''; smi.stdout.on('data', (d) => { card = String(d).trim().split('\n').at(-1); }); smi.on('error', () => {});
await p.evaluate(() => { window.__F.length = 0; window.__p0 = performance.now(); }); const t0 = Date.now();
const timer = setInterval(() => { const now = os.cpus().map((c) => c.times); let idle = 0, all = 0; now.forEach((n, i) => { const o = was[i]; idle += n.idle - o.idle; all += Object.values(n).reduce((a, c) => a + c) - Object.values(o).reduce((a, c) => a + c); }); was = now; load.push([(Date.now() - t0) / 1000, Math.round(100 * (1 - idle / all)), ...card.split(',').map(Number)]); }, 1000);
await p.waitForTimeout(sec * 1000); clearInterval(timer); smi.kill();
const { F, p0 } = await p.evaluate(() => ({ F: window.__F.slice(), p0: window.__p0 })), prof = process.env.PROF ? (await cd.send('Profiler.stop')).profile : null;
const m = (l) => l.reduce((a, c) => a + c, 0) / Math.max(1, l.length), pc = (l, k) => [...l].sort((a, c) => a - c)[Math.floor(l.length * k)] ?? 0;
F.forEach((f, i) => { f.dt = i ? f.t - F[i - 1].t : 4; });
const near = (n, k) => { const [a, c] = n.slice(5).split('-').map(Number); return Math.round(m(load.filter((x) => x[0] > a && x[0] <= c + 1).map((x) => x[k] || 0))); };
const say = (n, l) => console.log(`${n}: ${Math.round(1000 / m(l.map((f) => f.dt)))} FPS, 1% thấp ${Math.round(1000 / pc(l.map((f) => f.dt), 0.99))} | luật ${m(l.map((f) => f.ta)).toFixed(2)} (99%: ${pc(l.map((f) => f.ta), 0.99).toFixed(1)}) vẽ ${m(l.map((f) => f.tr)).toFixed(2)} (99%: ${pc(l.map((f) => f.tr), 0.99).toFixed(1)}) GPU ${m(l.map((f) => f.gpu).filter(Boolean)).toFixed(2)} (99%: ${pc(l.map((f) => f.gpu), 0.99).toFixed(1)}) | ${Math.round(m(l.map((f) => f.c)))} lệnh vẽ, ${Math.round(m(l.map((f) => f.tri)) / 1e3)}k tam giác | shader ${l.at(-1).pg}, ảnh ${l.at(-1).tx}, hình ${l.at(-1).geo}, tỉ lệ ${l.at(-1).px}, giảm tải ${l.at(-1).pf}${n.startsWith('giây') ? ` | máy: CPU ${near(n, 1)} %, card ${near(n, 2)} MHz ${near(n, 3)} %` : ''}`);
console.log(`== ${kind} ${await p.evaluate(() => window.__game.map.id)} ${q}, ${await p.evaluate(() => window.__game.chars.length)} người`); const step = Math.max(5, sec / 6); for (let s = 0; s < sec; s += step) { const l = F.filter((f) => f.t - p0 >= s * 1000 && f.t - p0 < (s + step) * 1000); if (l.length > 5) say(`giây ${s}-${s + step}`, l); } say('CẢ ĐOẠN', F);
const slow = F.filter((f) => f.dt > 9); console.log(`khung > 9 ms: ${slow.length}/${F.length}, > 16 ms: ${slow.filter((f) => f.dt > 16).length}; do luật ${slow.filter((f) => f.ta > 5).length}, do vẽ ${slow.filter((f) => f.tr > 6).length}, do GPU ${slow.filter((f) => f.gpu > 7).length}; nặng nhất ${[...slow].sort((a, c) => c.dt - a.dt).slice(0, 8).map((f) => `${f.dt.toFixed(0)}(luật ${f.ta.toFixed(0)} vẽ ${f.tr.toFixed(0)} gpu ${f.gpu.toFixed(0)})`).join(' ')}`);
if (prof) {
  const N = new Map(prof.nodes.map((n) => [n.id, n])), par = new Map(); for (const n of prof.nodes) for (const k of n.children ?? []) par.set(k, n.id);
  const nm = (n) => `${n.callFrame.functionName || '?'}@${n.callFrame.url.split('/').pop().split('?')[0].replace('.ts', '').replace(/-C.*$/, '')}:${n.callFrame.lineNumber + 1}`, skip = /^\((root|program|idle)/;
  const add = (w, id, v) => { const seen = new Set(), o = nm(N.get(id)); w.own.set(o, (w.own.get(o) ?? 0) + v); for (let x = id; x; x = par.get(x)) { const k = nm(N.get(x)); if (!seen.has(k)) { seen.add(k); w.tot.set(k, (w.tot.get(k) ?? 0) + v); } } w.sum += v; }, nu = () => ({ own: new Map(), tot: new Map(), sum: 0 });
  const all = nu(), bad = nu(), win = slow.map((f) => [f.t - p0 - f.dt, f.t - p0 + 1]); let at = 0, w = 0;
  prof.samples.forEach((id, i) => { const d = (prof.timeDeltas[i] ?? 0) / 1000; at += d; add(all, id, d); while (w < win.length && at > win[w][1]) w++; if (w < win.length && at >= win[w][0]) add(bad, id, d); });
  if (process.env.TREE) {   // cây chi phí của một khung: gộp các nhánh cùng tên
    const kids = new Map(), mk = () => ({ v: 0, k: new Map() }), root = mk(); let t = 0;
    prof.samples.forEach((id, i) => { const d = (prof.timeDeltas[i] ?? 0) / 1000, path = []; for (let x = id; x; x = par.get(x)) path.unshift(nm(N.get(x))); let o = root; for (const k of path) { if (!o.k.has(k)) o.k.set(k, mk()); o = o.k.get(k); o.v += d; } });
    const min = Number(process.env.TREE) || 0.05, walk = (o, d) => { for (const [k, c] of [...o.k].sort((a, z) => z[1].v - a[1].v)) { if (c.v / F.length < min || d > 15) break; const own = c.v - [...c.k.values()].reduce((a, x) => a + x.v, 0); if (!skip.test(k) || d === 0) console.log(`${' '.repeat(d)}${k.replace('three.module', '3').replace(/three_examples_jsm_postprocessing_/, '')} ${(c.v / F.length).toFixed(2)}${own / F.length > 0.04 ? ` (tự ${(own / F.length).toFixed(2)})` : ''}`); walk(c, d + 1); } }; walk(root, 0);
  }
  const top = (mm, n, s) => [...mm].filter(([k]) => !skip.test(k)).sort((a, c) => c[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${(v / s).toFixed(2)}`).join(', ');
  console.log(`ms mỗi khung, TỰ THÂN: ${top(all.own, 24, F.length)}\nms mỗi khung, CẢ NHÁNH: ${top(all.tot, 46, F.length)}\nKHUNG KHỰNG, tự thân: ${top(bad.own, 22, Math.max(1, slow.length))}\nKHUNG KHỰNG, cả nhánh: ${top(bad.tot, 46, Math.max(1, slow.length))}`);
}
await b.close();

/**
 * Sức thật của game trên máy này: bỏ chặn 240 Hz, cho người chơi đứng ở nhiều chỗ có giao tranh, xoay liên tục, rồi đo FPS, thời gian CPU, thời gian GPU
 * mỗi khung và hàm tốn CPU nhất. Cần máy chủ: node scripts/serve-static.mjs 5391
 *   node scripts/fps-budget.mjs <chế độ[:bản đồ],…> [mức đồ họa,…] ; SEC=8 số giây đo; PROF=1 in hàm tốn CPU; URL=…
 */
import { chromium } from 'playwright';
import os from 'node:os';
const jobs = (process.argv[2] ?? 'bomb:hue').split(','), qs = (process.argv[3] ?? 'high').split(','), sec = Number(process.env.SEC ?? 8);
const cpus = async () => { const at = () => os.cpus().reduce((s, c) => { const t = Object.values(c.times).reduce((a, b) => a + b); return [s[0] + c.times.idle, s[1] + t]; }, [0, 0]); const a = at(); await new Promise((r) => setTimeout(r, 700)); const z = at(); return Math.round(100 * (1 - (z[0] - a[0]) / (z[1] - a[1]))); };
console.log('tải CPU máy lúc bắt đầu', await cpus(), '%');
const [W, H] = (process.env.SIZE ?? '1920x1080').split('x').map(Number), SIZE = { width: W, height: H };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', ...(process.env.CAP ? [] : ['--disable-frame-rate-limit', '--disable-gpu-vsync']), '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
for (const q of qs) {
  const p = await b.newPage({ viewport: SIZE }); p.setDefaultTimeout(60000); p.on('pageerror', (e) => console.log('LỖI', e.message.slice(0, 200)));
  await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0.3, difficulty: 'normal' })), q);
  await p.goto(process.env.URL ?? 'http://localhost:5391/play/?taihet'); await p.waitForFunction(() => document.getElementById('loading').classList.contains('hidden'));
  const cd = await p.context().newCDPSession(p);
  for (const job of jobs) {
    const [kind, map] = job.split(':');
    await p.click(kind === 'bomb' ? '#tab-normal' : kind === 'aim' ? '#open-aim' : '#tab-fun'); if (kind !== 'bomb' && kind !== 'aim') await p.click(`#${kind}`);
    if (map) await p.evaluate((m) => { window.__game.settings.map = m; }, map);
    await p.waitForTimeout(300); await p.click(kind === 'bomb' ? '#play' : kind === 'aim' ? '#aim .go' : '#dm-start');
    await p.waitForFunction(() => document.getElementById('match-load').classList.contains('hidden') && window.__game.running);
    await p.evaluate(() => {
      const g = window.__game, gl = g.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (g.match.phase === 'freeze') g.match.timeLeft = 0.1;
      const S = window.__S = { cpu: [], adv: [], ren: [], gpu: [], dt: [], calls: [], tris: [], on: false }, wait = [];
      if (!g.__meter) { g.__meter = 1;
        const adv = g.advance, ren = g.render; let ta = 0;
        g.advance = function (dt) { const t = performance.now(); const r = adv.call(this, dt); ta = performance.now() - t; return r; };
        g.render = function (a, dt) { const S = window.__S; let qy = null; if (S.on && ext && wait.length < 8) { qy = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, qy); } this.renderer.info.autoReset = false; this.renderer.info.reset(); const t = performance.now(); const r = ren.call(this, a, dt), tr = performance.now() - t; if (qy) { gl.endQuery(ext.TIME_ELAPSED_EXT); wait.push(qy); }
          while (wait.length && gl.getQueryParameter(wait[0], gl.QUERY_RESULT_AVAILABLE)) { const x = wait.shift(); S.gpu.push(gl.getQueryParameter(x, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(x); }
          if (S.on) { S.adv.push(ta); S.ren.push(tr); S.cpu.push(ta + tr); S.calls.push(this.renderer.info.render.calls); S.tris.push(this.renderer.info.render.triangles); } return r; };
      }
      let last = 0, hop = 0, k = 0; const tick = (t) => { if (!g.running) return; if (S.on && last) S.dt.push(t - last); last = t; const me = g.player; if (me && me.alive) { me.health = 100; me.yaw += 0.6 * 0.004; if (!window.__STAY && t > hop) { hop = t + 1000; const o = g.chars.filter((c) => c !== me && c.alive); const c = o[k++ % o.length]; if (c) { me.pos.set(c.pos.x, c.pos.y, c.pos.z); me.prevPos.copy(me.pos); me.yaw = c.yaw; } } } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    });
    if (process.env.STAY) await p.evaluate(() => { window.__STAY = 1; }); await p.waitForTimeout(2500); if (process.env.PROF) { await cd.send('Profiler.enable'); await cd.send('Profiler.setSamplingInterval', { interval: 300 }); await cd.send('Profiler.start'); }
    await p.evaluate(() => { window.__S.on = true; }); await p.waitForTimeout(sec * 1000);
    const r = await p.evaluate(() => { const S = window.__S; S.on = false; const g = window.__game, m = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), pc = (l, k) => [...l].sort((a, b) => a - b)[Math.floor(l.length * k)] ?? 0, f = (x) => +x.toFixed(2); return { fps: Math.round(1000 / m(S.dt)), low: Math.round(1000 / pc(S.dt, 0.99)), cpu: f(m(S.cpu)), cpu99: f(pc(S.cpu, 0.99)), luat: f(m(S.adv)), ve: f(m(S.ren)), gpu: f(m(S.gpu)), gpu99: f(pc(S.gpu, 0.99)), calls: Math.round(m(S.calls)), tris: Math.round(m(S.tris) / 1000), fx: g.postfx.describe(), map: g.map.id, scale: g.load.scale }; });
    console.log(`${q} ${kind} ${r.map}: ${r.fps} FPS (1% thấp ${r.low}) | CPU ${r.cpu} ms (99%: ${r.cpu99}) = luật ${r.luat} + vẽ ${r.ve} | GPU ${r.gpu} ms (99%: ${r.gpu99}) | ${r.calls} lệnh vẽ, ${r.tris}k tam giác | ${r.fx} ${r.scale}`);
    if (process.env.PROF) {
      const { profile: P } = await cd.send('Profiler.stop'); const N = new Map(P.nodes.map((n) => [n.id, n])), self = new Map(), par = new Map(); P.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (P.timeDeltas[i] ?? 0) / 1000)); for (const n of P.nodes) for (const k of n.children ?? []) par.set(k, n.id);
      const nm = (n) => `${n.callFrame.functionName || '?'}@${n.callFrame.url.split('/').pop().split('?')[0].replace('.ts', '').replace(/-C.*$/, '')}`, tot = new Map(), own = new Map(), sum = [...self.values()].reduce((a, b) => a + b, 0);
      for (const [id, v] of self) { const seen = new Set(); own.set(nm(N.get(id)), (own.get(nm(N.get(id))) ?? 0) + v); let x = id; while (x) { const k = nm(N.get(x)); if (!seen.has(k)) { seen.add(k); tot.set(k, (tot.get(k) ?? 0) + v); } x = par.get(x); } }
      const top = (m, n) => [...m].filter(([k]) => !/^\(root/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${(100 * v / sum).toFixed(1)}`).join(', '); console.log(`  TỰ THÂN %: ${top(own, 28)}\n  CẢ NHÁNH %: ${top(tot, 45)}`);
    }
    await p.evaluate(() => document.getElementById('quit').click()); await p.waitForTimeout(300);
  }
  await p.close();
}
await b.close();

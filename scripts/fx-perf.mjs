/**
 * Giá của khói, lửa, nổ: thời gian GPU và CPU mỗi khung khi có / không có từng hiệu ứng (đo xen kẽ, cùng chỗ đứng), và khung chậm nhất lúc nổ lần đầu.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/fx-perf.mjs [high|low|…] ; SIZE=1920x1080
 */
import { chromium } from 'playwright';
const quality = process.argv[2] ?? 'high', base = process.env.SHOT_URL ?? 'http://localhost:5199/', [W, H] = (process.env.SIZE ?? '1920x1080').split('x').map(Number);
let b;
for (const channel of ['msedge', 'chrome', undefined]) { try { b = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-frame-rate-limit', '--disable-gpu-vsync', '--disable-renderer-backgrounding'] }); break; } catch { /* thử trình duyệt khác */ } }
const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage();
p.on('pageerror', (e) => console.log('pageerror', e.message));
await p.addInitScript((quality) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', map: 'hue', quality, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), quality);
await p.goto(base + 'play/?taihet', { timeout: 60000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 40000 });
const r = await p.evaluate(async () => {
  const g = window.__game, C = await import('/src/world/collision.ts'); g.startPractice('hue', 0, 'defend'); await new Promise((r) => setTimeout(r, 5000)); g.adaptResolution = () => {};
  const gl = g.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), me = g.player, V = me.pos.constructor, q = [], ren = g.render; let S = null, last = 0;
  me.pos.set(-8.84, 0, 43.26); me.yaw = -Math.PI / 2; me.pitch = 0;
  g.render = function (a, dt) { const s = S; let qy = null; if (s && ext && q.length < 12) { qy = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, qy); } const t = performance.now(), r = ren.call(this, a, dt), e = performance.now(); if (qy) { gl.endQuery(ext.TIME_ELAPSED_EXT); q.push([qy, s]); }
    while (q.length && gl.getQueryParameter(q[0][0], gl.QUERY_RESULT_AVAILABLE)) { const [x, z] = q.shift(); z.gpu.push(gl.getQueryParameter(x, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(x); }
    if (s) { s.cpu.push(e - t); if (last) s.dt.push(t - last); s.n = Math.max(s.n, this.effects.gas.count); } last = t; return r; };
  const at = (d) => { const v = new V(me.pos.x + d, 0, me.pos.z); const y = C.supportBelow(g.boxes, v.x, 1, v.z, 0.1, 5); v.y = (Number.isFinite(y) ? y : 0) + 0.06; return v; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), rec = async (ms) => { const s = { gpu: [], cpu: [], dt: [], n: 0 }; last = 0; S = s; await wait(ms); S = null; await wait(60); return s; };
  const clear = () => { g.grenades.clear(); g.effects.clearDecals(); }, m = (l) => { const o = [...l].sort((a, b) => a - b); return o.length ? o[Math.floor(o.length / 2)] : 0; };
  const first = {}; // khung chậm nhất trong 0,4 giây đầu, lần đầu tiên hiện
  const hit = async (k, f) => { clear(); await wait(200); const a = await rec(400); f(); const z = await rec(400); first[k] = [Math.max(...a.dt), Math.max(...z.dt)].map((x) => +x.toFixed(1)); };
  await hit('khói', () => g.grenades.spawnSmoke(at(8), g.time)); await hit('lửa', () => { const p = at(6); g.grenades.spawnFire(p, me, g.time); g.presentDetonate('luuChay', p, false); });
  await hit('lựu nổ', () => g.presentDetonate('luuNo', at(7), false)); await hit('bom', () => g.presentExplode(at(18)));
  const sm = (d) => { g.grenades.spawnSmoke(at(d), g.time - 3); }, T = {
    'không có gì': () => {}, 'khói cách 8 m': () => sm(8), 'khói sát mặt (4,2 m)': () => sm(4.2), 'đứng trong khói': () => sm(0.8), '3 đám khói': () => { sm(6); sm(10); sm(14); }, 'lửa cách 5 m': () => g.grenades.spawnFire(at(5), me, g.time - 1), 'lửa + 2 khói': () => { g.grenades.spawnFire(at(5), me, g.time - 1); sm(9); sm(13); }, 'bom nổ cách 12 m': () => g.presentExplode(at(12)),
  }, R = {};
  for (let k = 0; k < 3; k++) for (const [n, f] of Object.entries(T)) { clear(); await wait(80); f(); await wait(120); const s = await rec(650), o = R[n] ??= { gpu: [], cpu: [], n: 0 }; o.gpu.push(m(s.gpu)); o.cpu.push(m(s.cpu)); o.n = Math.max(o.n, s.n); }
  return { first, rows: Object.entries(R).map(([n, o]) => [n, m(o.gpu), m(o.cpu), o.n]) };
});
const z = r.rows[0];
console.log(`${quality} ${W}x${H}`); for (const [n, g, c, k] of r.rows) console.log(`${n.padEnd(22)} GPU ${g.toFixed(2)} ms (${g - z[1] >= 0 ? '+' : ''}${(g - z[1]).toFixed(2)})  CPU vẽ ${c.toFixed(2)} ms (${c - z[2] >= 0 ? '+' : ''}${(c - z[2]).toFixed(2)})  ${k} mảnh`);
console.log('khung chậm nhất [trước, lúc hiện lần đầu] ms:', JSON.stringify(r.first));
await b.close();

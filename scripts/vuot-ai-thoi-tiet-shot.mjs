/**
 * Đi bộ qua cổng ở một lối thường và một hầm nối, ghi thời tiết từng 0,1 giây, in bước nhảy lớn nhất trước và sau khi có trộn, chụp ảnh dọc đường:
 *   node scripts/vuot-ai-thoi-tiet-shot.mjs [1,4]     (đi từ ải nào; ải 4 → 5 là hầm nối sang khe khác)
 * Ảnh: production/qa/evidence/vuot-ai/thoi-tiet/. "Trước": chênh giữa hai bảng số của hai sân, đúng bằng cú nhảy của bản cũ.
 */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const legs = (process.argv[2] ?? '1,4').split(',').map(Number), dir = 'production/qa/evidence/vuot-ai/thoi-tiet'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: 'node_modules/.vite-thoi-tiet' }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.setDefaultTimeout(110000); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 400)); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('LỖI console', m.text().slice(0, 300)); } });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'commit' }); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda'); await p.waitForTimeout(1500);
await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc?.phase === 'prep' && !window.__game.hold && !window.__game.rehearsing && !window.__game.vuc.scene);   // chờ hết phim mở màn
for (const f of legs) {
  const old = await p.evaluate(async (f) => {
    const g = window.__game, m = g.vuc, K = await import('/src/world/kheVong/layout.ts'), A = await import('/src/world/kheVong/air.ts'); g.paused = false; g.input.locked = true;
    m.jump(f); await new Promise((r) => setTimeout(r, 1200)); m.run.seals = f; m.reward(); m.takeGifts();
    const G = m.march, a = K.room(G.from), at = K.toWorld(G.from, a.width / 2, a.depth - 12), me = g.player;
    // Đội đi trước 3 m, người chơi đi thẳng giữa lối 5,5 m/giây; dừng ở 24 m sau cổng (14 m trong sân mới)
    const L = window.__log = [], fog = g.scene.fog, hex = (c) => c.getHex(); let d = -12, last = g.time; window.__stop = false;
    g.chars.forEach((c) => { if (c !== me) { c.pos.set(at.x + 1.6, 0, at.z); c.prevPos.copy(c.pos); } });
    const loop = () => {
      const t = g.time, dt = Math.min(0.05, Math.max(0, t - last)), cross = K.crosses(G.from, 'exit'); last = t;
      if (d < 24 && !(cross && m.march?.step < 2 && d > 6)) d += dt * 5.5;
      const place = (c, e, x) => { const q = cross && m.stage === G.to ? K.toWorld(G.to, K.room(G.to).width / 2 + x, e - 10) : e < 10 || cross ? K.toWorld(G.from, a.width / 2 + x, a.depth + Math.min(e, cross ? 9 : 99)) : K.toWorld(G.to, K.room(G.to).width / 2 + x, e - 10); c.pos.set(q.x, m.floorAt(q.x, q.z), q.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); };
      place(me, d, 0); me.yaw = 0; me.pitch = 0.1; g.chars.forEach((c, i) => { if (c !== me) place(c, d + 2 + i * 0.6, (i % 2 ? 1 : -1) * 2); });
      window.__d = d; if (!window.__stop) requestAnimationFrame(loop); }; loop();
    const tick = setInterval(() => { L.push({ t: g.time, d: +d.toFixed(1), s: m.stage, fog: hex(fog.color), sun: hex(g.sun.color), sunK: g.sun.intensity, far: fog.far, top: hex(g.skyMat.uniforms.top.value), ck: g.skyMat.uniforms.cloudK.value }); if (window.__stop) clearInterval(tick); }, 100);
    const n = A.kheVongAir(G.from).mood, w = A.kheVongAir(G.to).mood; return { from: G.from, to: G.to, a: { fog: n.fog, sun: n.sun, sunK: n.sunK, far: n.visibility, top: n.top }, b: { fog: w.fog, sun: w.sun, sunK: w.sunK, far: w.visibility, top: w.top } };
  }, f);
  for (const [i, d] of [-11, -2, 4, 11.5, 17, 23.5].entries()) { await p.waitForFunction((d) => window.__d >= d, d); await p.screenshot({ path: `${dir}/ai${f}_${i}.png` }); }
  await p.waitForTimeout(3500); await p.screenshot({ path: `${dir}/ai${f}_6.png` });
  const L = await p.evaluate(() => { window.__stop = true; return window.__log; }), gap = (x, y) => Math.max(...[16, 8, 0].map((s) => Math.abs(((x >> s) & 255) - ((y >> s) & 255))));
  const most = (g) => Math.max(...L.slice(1).map((o, i) => g(L[i], o) / Math.max(1, (o.t - L[i].t) / 0.1))), A = old.a, B = old.b, end = L.at(-1);
  console.log(`ải ${f} (sân ${old.from} → ${old.to}), ${L.length} mẫu · bước lớn nhất mỗi 0,1 giây, trước → sau`);
  console.log(`  sương ${gap(A.fog, B.fog)} → ${most((x, y) => gap(x.fog, y.fog)).toFixed(1)} /255 · màu nắng ${gap(A.sun, B.sun)} → ${most((x, y) => gap(x.sun, y.sun)).toFixed(1)} · đỉnh trời ${gap(A.top, B.top)} → ${most((x, y) => gap(x.top, y.top)).toFixed(1)}`);
  console.log(`  độ mạnh nắng ${Math.abs(A.sunK - B.sunK).toFixed(2)} → ${most((x, y) => Math.abs(x.sunK - y.sunK)).toFixed(3)} · tầm nhìn ${Math.abs(A.far - B.far)} → ${most((x, y) => Math.abs(x.far - y.far)).toFixed(1)} m · cuối cùng đúng trời sân mới: ${gap(end.fog, B.fog) <= 1 && gap(end.sun, B.sun) <= 1 && Math.abs(end.far - B.far) < 0.5}`);
}
console.log('lỗi', bad); await b.close(); await server.close(); process.exit(0);

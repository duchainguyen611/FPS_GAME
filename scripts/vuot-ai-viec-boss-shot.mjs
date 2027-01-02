/**
 * Ảnh nhiệm vụ kết liễu boss → production/qa/evidence/vuot-ai/nhiem-vu-boss/ :
 *   node scripts/vuot-ai-viec-boss-shot.mjs [can,lat,…]
 * `CO=1920x1080` đổi cỡ màn hình. Mỗi việc năm ảnh: `_hiep` (hiệp quái), `_truoc` (boss còn nhiều máu, thẻ một dòng), `_dien` (còn 9% máu, boss hoá điên, thẻ mở đủ),
 * `_trung` (đòn kết liễu đang bay tới), `_guc` (boss gục). Boss được ghim gần món cho cả hai vào khung hình, mọi thứ còn lại đi qua đúng luật.
 */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const ALL = ['can', 'lat', 'voi', 'ray', 'hon', 'lo', 'bay', 'guong', 'dua', 'bang', 'set', 'trong'], what = (process.argv[2] ?? ALL.join()).split(','), dir = 'production/qa/evidence/vuot-ai/nhiem-vu-boss'; mkdirSync(dir, { recursive: true });
const [W, H] = (process.env.CO ?? '1280x720').split('x').map(Number), tag = process.env.CO ? `_${W}` : '';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-viec-boss-${what[0]}` }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: W, height: H } }); p.setDefaultTimeout(120000); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 400)); });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'commit' }); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
await p.waitForTimeout(2000); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc && window.__game.vuc.phase === 'prep'); const t0 = await p.evaluate(() => window.__game.time); await p.waitForFunction((t) => window.__game.time > t + 1.5, t0);
await p.evaluate(async () => { const g = window.__game; g.paused = false; g.input.locked = true; window.__pin = null; window.__K = await import('/src/world/kheVong/layout.ts'); window.__S = (await import('/src/game/vucDa/config.ts')).SIDE; window.__Y = (await import('/src/game/vucDa/run.ts')).YARDS;
  const loop = () => { try { window.__pin?.(g); } catch (e) { console.error(e); } requestAnimationFrame(loop); }; loop(); });
for (const kind of what) {
  await p.evaluate(async (kind) => { const g = window.__game, m = g.vuc; window.__pin = null; m.jump(1, Object.keys(window.__Y).find((k) => window.__Y[k].boss === window.__S[kind].yard)); m.startWave(0); window.__pin = () => { for (const c of g.chars) m.slot(c).guard = 1e9; }; await new Promise((r) => setTimeout(r, 4500)); }, kind); await p.screenshot({ path: `${dir}/${kind}_hiep${tag}.png` });
  await p.evaluate(async (kind) => {
    const g = window.__game, m = g.vuc, S = window.__S, q = m.quest, me = g.player; window.__pin = null; window.__fin = () => { const b = m.boss; b.phase = 2; b.puzzle.load(2); b.hp = b.max * 0.2; m.directBoss(me, 1e9); };
    window.__boss = Object.keys(window.__Y).find((k) => window.__Y[k].boss === S[kind].yard); m.jump(1, window.__boss, 'boss'); m.boss.skipIntro();
    for (let i = 0; i < 80 && !(m.phase === 'boss' && m.boss?.vulnerable); i++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 900));
    const N = m.side.nodes, f = (n, r) => ({ x: n.x - Math.sin(n.yaw) * r, z: n.z - Math.cos(n.yaw) * r }), mid = () => ({ x: (N[0].x + N[1].x + N[2].x) / 3, z: (N[0].z + N[1].z + N[2].z) / 3 }), c = m.cart, ready = N[kind === 'hon' ? q.work.live : 0];
    const at = { can: () => f(N[0], 5), lat: () => f(N[2], 6), voi: () => f(N[0], 7), ray: () => window.__K.railAt(c.went + 9), hon: () => ({ x: ready.x, z: ready.z + 6 }), lo: () => f(N[0], 6), bay: () => ({ x: N[0].x + 1.5, z: N[0].z }), guong: () => ({ x: N[0].x, z: N[0].z + 9 }), bang: () => ({ x: N[0].x + 1.5, z: N[0].z }), set: mid }[kind]?.() ?? { x: m.boss.x, z: m.boss.z };
    // Người đứng cách boss 11 m, chỗ nào đứng được và gần món nhất; việc phải đứng vào món thì đứng đúng món
    let spot = null, best = 1e9; const n0 = kind === 'lat' ? N[2] : ready;
    for (let a = 0; a < 6.28; a += 0.2) for (const r of [9, 11, 13]) { const x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r, d = Math.hypot(x - n0.x, z - n0.z); if (window.__K.inRoom(m.stage, x, z, 1.5) && m.fits(x, m.floorAt(x, z), z) && d > 3 && d < best) { best = d; spot = { x, z }; } }
    if (kind === 'guong') spot = N[0];
    window.__act = null; const id = me.id;
    window.__pin = () => { if (m.boss) { m.boss.x = at.x; m.boss.z = at.z; } for (const c of g.chars) { m.slot(c).guard = 1e9; c.health = Math.max(c.health, 80); } const y = m.floorAt(spot.x, spot.z); me.pos.set(spot.x, y, spot.z); me.vel.set(0, 0, 0); const dx = at.x - spot.x, dz = at.z - spot.z; me.yaw = Math.atan2(-dx, -dz); me.pitch = -0.02; window.__act?.(); };
    const shoot = (n) => { for (let i = 0; i < 80 && q.aim(n.id); i++) q.shot(n.id, 90, me); };
    window.__go = () => {
      const s = m.side, ready = N.find((n) => n.state === 'ready') ?? N[0]; q.join(me);
      if (kind === 'can' || kind === 'hon') { const S1 = S[kind]; q.done(ready); q.nova(ready, S1.r, S1.blow, id); }
      else if (kind === 'lat' || kind === 'lo') { s.got = s.need - 1; q.play.used(q, N[0], me); }
      else if (kind === 'ray') { s.got = 2; shoot(N.find((n) => n.state === 'ready')); }
      else if (kind === 'dua') { s.got = s.need - 1; s.until = m.time + 9; spot = N[(s.need - 1) % N.length]; spot = { x: spot.x, z: spot.z }; let k = 0; window.__act = () => { if (s.done || k > 400) return; k++; const n = N[k % N.length]; me.pos.set(n.x, n.y, n.z); }; }
      else if (kind === 'set') N.forEach(shoot);
      else if (kind === 'trong') { window.__act = () => { const n = N.find((v) => v.id === q.work.seq[s.got]); if (n && !s.done && q.aim(n.id)) q.shot(n.id, 30, me); }; }
      else if (kind !== 'guong') { s.got = s.need - 1; shoot(ready); }
    };
  }, kind);
  await p.waitForTimeout(1200); await p.screenshot({ path: `${dir}/${kind}_truoc${tag}.png` });
  await p.evaluate(() => window.__fin()); await p.waitForFunction(() => window.__game.vuc.boss?.fin === 1); await p.waitForTimeout(1100); await p.screenshot({ path: `${dir}/${kind}_dien${tag}.png` });
  await p.evaluate(() => window.__go()); await p.waitForFunction(() => window.__game.vuc.boss?.fin === 2, null, { timeout: 20000 }).catch(() => console.log(kind, 'CHƯA KẾT LIỄU'));
  await p.waitForTimeout(450); await p.screenshot({ path: `${dir}/${kind}_trung${tag}.png` });
  await p.waitForFunction(() => window.__game.vuc.phase === 'slain', null, { timeout: 8000 }).catch(() => console.log(kind, 'BOSS CHƯA GỤC')); await p.waitForTimeout(700); await p.screenshot({ path: `${dir}/${kind}_guc${tag}.png` });
  console.log(kind, await p.evaluate(() => { const v = window.__game.vuc; return `${v.phase} · quái ${v.mobs.list.length}`; }));
}
console.log(bad ? `HỎNG ${bad}` : 'XONG'); await b.close(); await server.close(); process.exit(bad ? 1 : 0);

// node scripts/vuot-ai-sat-tuong.mjs <boss,…|all> [giây mỗi pha] [hạt giống] : khoảng cách từ thân boss tới vách sân và tới nhà/tường cao, theo thời gian; cả đội bị dời ngẫu nhiên khắp sân. Chạy lại khi đổi hình thân, chỗ gốc hay cách đi của boss (người dùng 2026-12-30: "đừng cho boss đi sát tường nhé")
// XEM=<mét>: in từng lúc thân hở vách dưới chừng đó
import { createServer } from 'vite';
const [who = 'all', secs = '30', seed = '7'] = process.argv.slice(2);
const s = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, cacheDir: 'node_modules/.vite-xuyen' });
const load = (p) => s.ssrLoadModule(p), { bench } = await load('/tests/vucDa/drive.ts'), L = await load('/src/world/kheVong/layout.ts'), { BOSSES } = await load('/src/game/vucDa/config.ts'), { BOSS_IDS } = await load('/src/game/vucDa/zodiac.ts'), { BOSS_BODY } = await load('/src/game/vucDa/bosses/bodies.ts');
const kinds = (who === 'all' ? BOSS_IDS : who.split(',')).filter((k) => k !== 'hac_long_dia_tam'), pct = (l, p) => l.sort((a, b) => a - b)[Math.floor(l.length * p)]?.toFixed(1);
for (const kind of kinds) {
  const b = bench('thuong', +seed), m = b.mode; m.jump(1, kind, 'boss'); const boss = m.boss, r = L.room(m.stage), T = BOSSES[kind].thresholds; let q = +seed * 977; const rnd = () => (q = (q * 1664525 + 1013904223) >>> 0) / 4294967296;
  const spots = []; for (let x = 1; x < r.width; x += 1.5) for (let y = 1; y < r.depth; y += 1.5) { const w = L.toWorld(m.stage, x, y); if (m.fits(w.x, m.floorAt(w.x, w.z), w.z) && !L.overHole(w.x, w.z)) spots.push(w); }
  const tall = r.pieces.filter((p) => p.kind === 'solid' && Math.max(p.top, { bamboo: 5.5, shed: 4.8, rock: 9 }[p.name] ?? 0) >= 3);
  const gap = () => { const c = Math.cos(boss.yaw), z0 = Math.sin(boss.yaw); let rim = 1e9, wall = 1e9; for (const [, ax, , az, bx, , bz] of BOSS_BODY[kind].phases[boss.phase].parts) for (const [lx, lz] of [[ax, az], [bx, az], [ax, bz], [bx, bz]]) { const p = L.toRoom(m.stage, boss.x + lx * c + lz * z0, boss.z - lx * z0 + lz * c); rim = Math.min(rim, p.x, p.y, r.width - p.x, r.depth - p.y); for (const t of tall) wall = Math.min(wall, Math.hypot(Math.max(Math.abs(p.x - t.x) - t.w / 2, 0), Math.max(Math.abs(p.y - t.y) - t.d / 2, 0))); } return [rim, wall]; };
  const home = L.toRoom(m.stage, boss.home.x, boss.home.z); boss.x = boss.home.x; boss.z = boss.home.z; const hg = gap(); const dv = m.devices.map((d) => { const p = L.toRoom(m.stage, d.x, d.z); return Math.min(p.x, p.y, r.width - p.x, r.depth - p.y); });
  boss.skipIntro(); b.run(0.1); const all = [], walls = [], by = {}, lands = [], sh = []; let casts = 0, seen = -9;
  for (let ph = 0; ph < 3; ph++) {
    if (ph) { boss.hp = (boss.max * T[ph - 1]) / 100 - 1; boss.due = true; } let next = 0, was = '';
    for (const end = m.time + +secs; m.time < end;) {
      if (m.time > next) { next = m.time + 5; for (const c of b.chars) { const w = spots[Math.floor(rnd() * spots.length)]; c.pos.set(w.x, m.floorAt(w.x, w.z), w.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); } }
      for (const c of b.chars) { m.slot(c).guard = 1e9; c.health = Math.max(c.health, 60); } boss.hp = Math.max(boss.hp, ph < 2 ? (boss.max * T[ph]) / 100 + 40 : 400); b.step(); const [g, w] = gap(); all.push(g); if (g < +(process.env.XEM ?? -9) && m.time > seen + 0.5) { seen = m.time; const p = L.toRoom(m.stage, boss.x, boss.z); console.log(`  ${kind} pha ${ph + 1} giây ${m.time.toFixed(1)} ${boss.state} ${boss.action} ở ${p.x.toFixed(1)},${p.y.toFixed(1)} xoay ${boss.yaw.toFixed(1)} hở ${g.toFixed(1)} giữ ${boss.margin.toFixed(1)} ghìm ${boss.snug.toFixed(1)} nép ${boss.tight}`); } walls.push(w); (by[boss.state] ??= []).push(g); if (boss.state === 'shift' && was !== 'shift') sh.push(g.toFixed(1)); if (boss.state === 'warn' && was !== 'warn') casts++; was = boss.state;
    }
  }
  const under = (l, v) => `${Math.round((100 * l.filter((x) => x < v).length) / l.length)}%`;
  console.log(`${kind.padEnd(11)} sân ${r.width}×${r.depth} | nhà ${home.x.toFixed(0)},${home.y.toFixed(0)} cách vách ${hg[0].toFixed(1)} tường ${hg[1] > 99 ? '-' : hg[1].toFixed(1)} | đạo cụ gần vách nhất ${Math.min(...dv).toFixed(1)} | VÁCH <1m ${under(all, 1)} <2m ${under(all, 2)} <3m ${under(all, 3)} sát nhất ${pct(all, 0)} | TƯỜNG CAO <0,5m ${under(walls, 0.5)} <1m ${under(walls, 1)} | chuyển pha ở ${sh} | chiêu ${casts} bỏ ${m.stats.skipped} | <2m theo lúc: ${Object.entries(by).map(([k, l]) => `${k} ${under(l, 2)}`).join(' ')}`);
}
await s.close(); process.exit(0);

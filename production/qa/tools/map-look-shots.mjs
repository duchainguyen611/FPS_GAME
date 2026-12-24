// Chụp 4 map đặt bom + Sa Pa ở chỗ cố định để so màu / ánh sáng trước và sau; in độ sáng, độ ngả vàng (R−B) trung bình.
// Chạy từ gốc dự án: node production/qa/tools/map-look-shots.mjs <thư mục ra> [quality=high]
import { chromium } from 'playwright'; import { createServer } from 'vite'; import { mkdirSync } from 'node:fs';
const out = process.argv[2], q = process.argv[3] ?? 'high'; mkdirSync(out, { recursive: true });
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
// [tên, x, y, z, nhìn x, z, bia địch phía trước]
const SPOTS = {
  hue: [['khuB', -36, 0, 34, -52, 14], ['pho', -60, 0, -58, -36, -58], ['khuA', 33, 2, 20, 55, 28]],
  ha_noi: [['ho', 42, 0, -12, 42, 6], ['khuA', -35, 0, -19, -20, 20], ['ho2', 28, 0, 6, 44, 6]],
  sai_gon: [['khuA', -66, 0, 15, -40, 40], ['khuB', 44, 0, 34, 52, 10], ['khuC', -4, 0, 25, -4, 50]],
  da_nang: [['khuB', -42, 4, -18, -60, -36], ['khuB2', -60, 4, -34, -40, -18], ['khuA', 45, 4, -33, 55, -10]],
  sa_pa: [['pho', 0, 0, 0, 10, 10]],
};
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => console.log('pageerror', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 400)); });
  await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: q, map: 'hue', voice: 'off', music: 'off', ambient: 'off', volume: 0 })), q);
  await p.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' }); await p.waitForFunction(() => !!window.__game, null, { timeout: 90000 });
  await p.addStyleTag({ content: 'body > *:not(canvas):not(#game) { opacity: 0 !important; }' });
  for (const [m, spots] of Object.entries(SPOTS)) {
    await p.evaluate(async (m) => { const g = window.__game; if (m !== 'sa_pa') { await (await import('/src/game/assets.ts')).loadMapModel(m); g.settings.map = m; g.startPractice(m, 1, 'attack'); } else g.startTeamDeathmatch('sa_pa'); }, m);
    await p.waitForTimeout(1500);
    for (const [n, x, y, z, lx, lz] of spots) {
      await p.evaluate(([x, y, z, lx, lz, m]) => { const g = window.__game, me = g.player; if (m === 'sa_pa') { const s = g.map.tdmSpawns.attack[0]; x = s.x; y = s.y ?? 0; z = s.z; lx = 0; lz = 0; }
        me.pos.set(x, y, z); me.prevPos.copy(me.pos); me.yaw = Math.atan2(-(lx - x), -(lz - z)); me.pitch = 0;
        const t = g.chars.find((c) => c !== me); if (t && m !== 'sa_pa') { const d = Math.hypot(lx - x, lz - z), px = -(lz - z) / d, pz = (lx - x) / d; t.pos.set(x + (lx - x) / d * 9 - px * 2.2, y, z + (lz - z) / d * 9 - pz * 2.2); t.prevPos.copy(t.pos); } }, [x, y, z, lx, lz, m]);
      await p.waitForTimeout(600); await p.screenshot({ path: `${out}/${m}_${n}.png` });
    }
    await p.evaluate(() => window.__game.quit());
  }
} finally { await b.close(); await server.close(); }

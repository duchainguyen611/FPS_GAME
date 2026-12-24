// Đèn trời trong trận phải đúng LIGHTING.skyIntensity (không giữ mức sáng hơn của sảnh), dù map trận trùng hay khác map ở sảnh;
// thoát về sảnh thì sáng lại. Chạy từ gốc dự án: node production/qa/tools/match-light-check.mjs
import { chromium } from 'playwright'; import { createServer } from 'vite';
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => { bad++; console.log('pageerror', e.message); });
  await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: 'hue', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await p.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' }); await p.waitForFunction(() => !!window.__game, null, { timeout: 90000 }); await p.waitForTimeout(1500);
  const rows = await p.evaluate(async () => {
    const g = window.__game, want = (await import('/src/game/graphics.ts')).LIGHTING.skyIntensity, { loadMapModel } = await import('/src/game/assets.ts');
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = [];
    const modes = { 'đặt bom': (m) => { g.settings.map = m; g.startMatch(); }, 'phòng tập': (m) => g.startPractice(m, 0, 'attack'), 'tử chiến': (m) => g.startDeathmatch(m), 'vua súng': (m) => g.startGunGame(m), 'đấu đội': () => g.startTeamDeathmatch('sa_pa') };
    const run = async (name, m) => { const lobby = g.hemi.intensity; modes[name](m); await wait(500); const v = g.hemi.intensity; g.quit(); await wait(300); out.push({ name, m, sanh: +lobby.toFixed(3), tran: +v.toFixed(3), ok: Math.abs(v - want) < 1e-6 && g.hemi.intensity > want }); };
    for (const m of ['hue', 'ha_noi', 'sai_gon', 'da_nang']) { await loadMapModel(m); g.settings.map = m; g.useMap(m); await wait(300); await run('đặt bom', m); }
    for (const n of ['phòng tập', 'tử chiến', 'vua súng', 'đấu đội']) if (n) await run(n, 'da_nang');
    return out;
  });
  for (const r of rows) { if (!r.ok) bad++; console.log(r.ok ? 'ĐẠT ' : 'HỎNG', r.name, r.m, 'sảnh', r.sanh, 'trận', r.tran); }
} finally { await b.close(); await server.close(); }
process.exitCode = bad ? 1 : 0;

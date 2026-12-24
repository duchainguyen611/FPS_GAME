// Kiểm tra Vua súng (người dùng 2026-12-23): lên cấp tự đưa súng + hoạt ảnh rút, sniper không tự ngắm,
// bắn tốn đạn, còn sống B không mở bảng, chết bấm B chọn súng cho lần hồi sinh. Chạy: node scripts/gungame-pick-b.mjs
import { createServer } from 'vite';
import { chromium } from 'playwright';
const out = 'production/qa/evidence/2026-12-23-gungame-';
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ }
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#tab-fun'); await page.click('#gungame'); await page.waitForTimeout(300); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live', null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const ev = (f) => page.evaluate(f);
  console.log('đầu trận, bảng mở?', await ev(() => !!window.__game.ggPicker));
  // Bắn tốn đạn
  const ammo = await ev(() => { const g = window.__game, p = g.player; p.nextFire = 0; p.drawEnd = 0; const a = p.weapon.mag; g.tryFire(p, true); return [a, p.weapon.mag]; });
  console.log('đạn trước/sau 1 phát:', ammo.join(' → '));
  // Lên cấp lúc còn sống (rifle → mg), đang bắn
  const kill = () => ev(() => { const g = window.__game, p = g.player; const v = g.chars.find((c) => c.alive && c !== p); v.isSpawnProtected = () => false; v.spawnProtectedUntil = 0; g.applyDamage(p, v, p.weapon.def, 999, 1, 'chest', 5); });
  await ev(() => { window.__game.player.gg.kills = 4; });
  await kill();
  await page.waitForTimeout(150);
  console.log('sau lên cấp:', await ev(() => { const g = window.__game, p = g.player; return { weapon: p.weapon.def.id, picker: !!g.ggPicker, rútCònGiây: +(p.drawEnd - g.time).toFixed(2), clip: g.viewmodel.guns?.get?.(p.weapon.def.id)?.glb?.oneName ?? '?' }; }));
  await page.screenshot({ path: out + 'levelup-draw.png' });
  // MG → sniper, lúc khẩu cũ còn hẹn ngắm lại (như vừa bắn AWP)
  await ev(() => { const p = window.__game.player; p.gg.kills = 4; p.rescopeLevel = 1; p.rescopeAt = window.__game.time + 0.1; });
  await kill();
  await page.waitForTimeout(800);
  console.log('lên sniper sau 0,8 s:', await ev(() => { const p = window.__game.player; return { weapon: p.weapon.def.id, scope: p.scope }; }));
  await page.screenshot({ path: out + 'sniper-noscope.png' });
  // Còn sống bấm B
  await page.keyboard.press('KeyB'); await page.waitForTimeout(150);
  console.log('còn sống bấm B, bảng mở?', await ev(() => !!window.__game.ggPicker));
  // Chết rồi bấm B, chọn khẩu 2
  await ev(() => { const g = window.__game, p = g.player; const k = g.chars.find((c) => c.alive && c !== p); p.spawnProtectedUntil = 0; g.applyDamage(k, p, k.weapon.def, 999, 1, 'chest', 5); });
  await page.waitForTimeout(300);
  console.log('vừa chết, bảng tự mở?', await ev(() => !!window.__game.ggPicker));
  await page.keyboard.press('KeyB'); await page.waitForTimeout(400);
  console.log('chết bấm B, bảng mở?', await ev(() => !!window.__game.ggPicker));
  await page.screenshot({ path: out + 'picker-dead.png' });
  await page.keyboard.press('Digit2'); await page.waitForTimeout(4000);
  console.log('hồi sinh:', await ev(() => { const g = window.__game, p = g.player; return { alive: p.alive, weapon: p.weapon.def.id, chọn: p.ggPick[p.gg.level] }; }));
  // Thời gian hồi sinh: chết không bấm B → 3 s; bấm B chọn nhanh → 3 s; mở bảng mà không chọn → 5 s
  const dieAt = async (mode) => {
    await ev(() => { const g = window.__game, p = g.player; const k = g.chars.find((c) => c.alive && c !== p); p.spawnProtectedUntil = 0; g.applyDamage(k, p, k.weapon.def, 999, 1, 'chest', 5); });
    await page.waitForTimeout(200);
    if (mode !== 'none') await page.keyboard.press('KeyB');
    if (mode === 'quick') { await page.waitForTimeout(500); await page.keyboard.press('Digit1'); }
    await page.waitForFunction(() => window.__game.player.alive, null, { timeout: 15000 });
    return ev(() => { const g = window.__game, p = g.player; return +(g.time - p.deathTime).toFixed(1); });
  };
  for (const m of ['none', 'quick', 'think']) console.log('hồi sinh sau (giây) —', m, await dieAt(m));
} finally { await browser.close(); await server.close(); }

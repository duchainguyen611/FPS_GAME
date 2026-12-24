// Kiểm tra bot Vua súng: bot cấp Dao có lao vào chém không, bot cấp Lựu đạn có ném không.
// Chạy: node scripts/gungame-bot-knife.mjs
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/gungame-bot';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* tiếp */ }
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#tab-fun'); await page.click('#gungame');
  await page.waitForTimeout(300);
  await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live', null, { timeout: 120000 });
  for (const mode of ['knife', 'grenade']) {
    const r = await page.evaluate(async (mode) => {
      const g = window.__game, p = g.player;
      // Chỉ giữ người chơi và 1 bot (các bot khác bị đánh dấu chết, không hồi sinh trong lúc đo)
      const b = g.chars.find((c) => c !== p && !c.human);
      for (const c of g.chars) if (c !== p && c !== b) { c.alive = false; c.deathTime = 1e9; }
      p.isSpawnProtected = () => false; p.health = 100000;
      b.gg.level = mode === 'knife' ? 7 : 6; b.gg.kills = 0; g.ggEquip(b);
      // Đặt bot cách người chơi ~12 m trên cùng một nền trống
      const ox = p.pos.x, oz = p.pos.z;
      // Tìm chỗ cách 10 m mà bot nhìn thấy người chơi (modeControl trả true = có đường nhìn)
      let found = false;
      for (let k = 0; k < 24 && !found; k++) {
        const a = k / 24 * Math.PI * 2;
        b.pos.set(ox + Math.cos(a) * 10, p.pos.y, oz + Math.sin(a) * 10); b.prevPos.copy(b.pos);
        if (!g.nav.isFree(b.pos.x, b.pos.z, b.pos.y)) continue;
        const save = b.grenades.slice(); found = g.modeControl(b, 0); b.grenades = save; b.refreshGrenadeSlot?.();
      }
      const hp0 = p.health; let minD = 99, swings = 0, lastShot = b.lastShotTime, throws = 0, lastNade = b.ggNadeAt;
      const t0 = performance.now();
      while (performance.now() - t0 < 10000) {
        await new Promise((r) => setTimeout(r, 100));
        p.pos.set(ox, p.pos.y, oz);   // người chơi đứng yên
        minD = Math.min(minD, Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z));
        if (b.lastShotTime !== lastShot) { swings++; lastShot = b.lastShotTime; }
        if (b.ggNadeAt !== lastNade) { throws++; lastNade = b.ggNadeAt; }
      }
      const los = (() => { const e = new p.pos.constructor(); b.eye(e); const tgt = p.pos.clone(); tgt.y += 1.2; return g.boxes ? window.__los?.(e, tgt) : null; })();
      return { co_duong_nhin: found, slots: Object.keys(b.slots).join(','), nades: b.grenades.join(','), level: b.gg.level, mode, cam: b.weapon.def.id, gan_nhat_m: +minD.toFixed(1), lan_chem: swings, lan_nem: throws, mau_mat: hp0 - p.health, bot_state: g.bots.find((x) => x.c === b)?.state };
    }, mode);
    console.log(r);
    await page.screenshot({ path: `${dir}/${mode}.png` });
  }
} finally {
  await browser?.close();
  await server.close();
}

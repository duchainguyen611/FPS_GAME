/**
 * Bằng chứng hình của súng lò rèn trong game thật, ngay trên sân Vượt ải (chế độ duy nhất có súng này): mỗi khẩu một ảnh 4 ô — cầm yên, đang nạp (tháo băng), đang nạp (lắp băng), người thứ ba cầm súng.
 * Tự mở máy chủ (cổng tự chọn, bộ nhớ đệm riêng), hai trang chạy cùng lúc.
 * Dùng: node scripts/forge-guns-shots.mjs [ải 1–13] [mã súng…]  → production/qa/evidence/vuc-da-lo-ren/<mã súng>.jpg
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { openServer } from './forge-guns-server.mjs';
const [yard = '1', ...want] = process.argv.slice(2), guns = want.length ? want : ['forge_crossbow', 'forge_cannon', 'forge_flame', 'forge_drum', 'forge_ray'];
const dir = 'production/qa/evidence/vuc-da-lo-ren', W = 1120, H = 630; mkdirSync(dir, { recursive: true });
const server = await openServer();
let browser; for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử trình duyệt tiếp theo */ } }
async function run(list) {
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (/mô hình|shader|THREE\.WebGLProgram/i.test(m.text())) console.log(m.text().slice(0, 300)); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })));
  await page.goto(server.url + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.evaluate(async (yard) => {
    const g = window.__game; g.startVucDa('normal'); await new Promise((ok) => { const t = setInterval(() => { if (g.running && g.vuc) { clearInterval(t); ok(); } }, 50); });
    g.vuc.moveTo(yard); g.vuc.setPhase('prep', 1e6); await new Promise((ok) => { const t = setInterval(() => { if (g.shownYard === yard) { clearInterval(t); ok(); } }, 50); });
    await (await import('/src/world/kheVong/skins.ts')).photosReady(); const { toWorld } = await import('/src/world/kheVong/layout.ts');
    const st = document.createElement('style'); st.textContent = 'body > *:not(canvas):not(:has(canvas)), #menu, #hud { display: none !important; }'; document.head.append(st);
    window.__newWeapon = (await import('/src/game/character.ts')).newWeapon;
    // Người mẫu: đứng yên ngoài nắng, cách máy quay 2,1 m; ngoài lúc chụp người thứ ba thì cất xuống dưới đất
    const A = toWorld(yard, 24, 6, 0), B = toWorld(yard, 24, 26, 0), spot = toWorld(yard, 24, 13, 0), look = Math.atan2(A.x - B.x, A.z - B.z);
    window.__look = look; const me = g.player, bot = g.chars.find((c) => c !== me); window.__bot = bot; window.__tp = null;
    let vm = g.viewmodel.root.visible; try { Object.defineProperty(g.viewmodel.root, 'visible', { get: () => vm && !window.__tp, set: (v) => { vm = v; } }); } catch { /* bỏ qua */ }
    const home = { x: A.x, y: A.y, z: A.z, yaw: look };
    setInterval(() => {
      if (!bot) return; for (const c of g.chars) if (c !== me && c !== bot) { c.pos.y = -60; c.prevPos.copy(c.pos); } const t = window.__tp; me.health = bot.health = 100; bot.alive = true; bot.vel.set(0, 0, 0); bot.pitch = 0; bot.action = null; bot.reloadEnd = 0; bot.weapon.mag = bot.weapon.def.mag;
      if (t) { bot.pos.set(spot.x, spot.y, spot.z); bot.yaw = t.yaw; const d = 1.3; me.pos.set(spot.x + Math.sin(t.cam) * d, spot.y, spot.z + Math.cos(t.cam) * d); me.yaw = t.cam; me.pitch = -0.3; for (const m of g.models.values()) if (m.setOutline && !m.__noOl) { m.setOutline(false); m.setOutline = () => {}; m.__noOl = true; } me.vel.set(0, 0, 0); me.prevPos.copy(me.pos); }
      else { bot.pos.set(home.x, -60, home.z); if (window.__was !== null) { me.pos.set(home.x, home.y, home.z); me.vel.set(0, 0, 0); me.prevPos.copy(me.pos); } me.yaw = home.yaw; me.pitch = 0; }
      window.__was = t;      // về chỗ đứng một lần rồi để người chơi tự chạm đất, giữ đúng dáng cầm lúc đứng yên
      bot.prevPos.copy(bot.pos);
    }, 4);
  }, +yard);
  await page.waitForTimeout(1200);
  for (const id of list) {
    const shots = [], snap = async (name) => shots.push([name, (await page.screenshot({ type: 'jpeg', quality: 92 })).toString('base64')]);
    const d = await page.evaluate((id) => {
      const g = window.__game, me = g.player, w = window.__newWeapon(id); window.__tp = null; me.slots.primary = w; me.current = 'knife'; me.switchTo('primary', g.time);
      const b = window.__bot; b.slots.primary = window.__newWeapon(id); b.current = 'primary'; b.drawEnd = 0; return { at: g.time, draw: w.def.drawTime, name: w.def.name };
    }, id);
    await page.waitForFunction((t) => window.__game.time > t, d.at + d.draw + 1.2, { polling: 'raf' }); await snap(`${d.name}: cầm yên`);
    await page.evaluate(() => { const g = window.__game; g.player.weapon.mag = 1; g.player.startReload(g.time); });
    for (const [f, n] of [[0.14, 'nạp 14%'], [0.6, 'nạp 60%']]) {
      await page.waitForFunction((f) => { const g = window.__game, me = g.player; return !me.isReloading(g.time) || 1 - (me.reloadEnd - g.time) / me.weapon.def.reloadTime >= f; }, id === 'forge_flame' ? f + 0.14 : f, { polling: 'raf' }); await snap(n);
    }
    await page.waitForFunction(() => { const g = window.__game; return !g.player.isReloading(g.time); });
    await page.evaluate(() => { window.__tp = { cam: window.__look + 0.3, yaw: window.__look + 0.3 + Math.PI + 1.15 }; }); await page.waitForTimeout(900); await snap('người thứ ba');
    const b64 = await page.evaluate(async ({ shots, W, H }) => {
      const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W * 2; c.height = H * 2;
      for (const [i, [name, b]] of shots.entries()) { const im = new Image(); im.src = 'data:image/jpeg;base64,' + b; await im.decode(); const px = (i % 2) * W, py = (i >> 1) * H; x.drawImage(im, px, py); x.fillStyle = '#000b'; x.font = 'bold 26px sans-serif'; x.fillRect(px, py, x.measureText(name).width + 24, 42); x.fillStyle = '#fff'; x.fillText(name, px + 12, py + 30); }
      return c.toDataURL('image/jpeg', 0.9).split(',')[1];
    }, { shots, W, H });
    writeFileSync(`${dir}/${id}.jpg`, Buffer.from(b64, 'base64')); console.log('xong', `${dir}/${id}.jpg`);
  }
}
try { await Promise.all([run(guns.filter((_, i) => i % 2 === 0)), run(guns.filter((_, i) => i % 2 === 1))]); } finally { await browser.close(); await server.close(); }

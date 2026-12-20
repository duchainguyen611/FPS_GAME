// Ảnh mẫu dựng lại nhân vật (police_dac_nhiem): 3 góc, ngồi, chạy, hai phe ở 30 m, tay FP.
// Chạy: node scripts/character-rebuild-shots.mjs <nhãn> [--v2off] [--map=hue] [--set=character-tactical]
//   → production/qa/evidence/character-rebuild/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'after';
const off = process.argv.includes('--v2off');
const map = process.argv.find((x) => x.startsWith('--map='))?.slice(6) ?? 'hue';
const dir = `production/qa/evidence/${process.argv.find((x) => x.startsWith('--set='))?.slice(6) ?? 'character-rebuild'}/${label}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.warn('console:', m.text()); });
  await page.addInitScript(([off, map]) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map, difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
    if (off) localStorage.setItem('diem-nong-char-v2', 'off'); else localStorage.removeItem('diem-nong-char-v2');
  }, [off, map]);
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps, .hud, #minimap { visibility: hidden !important; }' });
  await page.waitForTimeout(2500);
  // Tìm sân trống dài (cho ảnh 30 m)
  await page.evaluate(() => {
    const g = window.__game;
    const free = (x0, x1, z0, z1) => !g.boxes.some((b) => b.maxX > x0 && b.minX < x1 && b.maxZ > z0 && b.minZ < z1 && b.maxY > 0.1 && b.minY < 3);
    let best = null;
    for (const L of [33, 26, 20]) {
      for (let r = 0; r < 90 && !best; r++) for (let a = 0; a < 32 && !best; a++) {
        const cx = Math.round(Math.cos(a / 32 * 6.283) * r), cz = Math.round(Math.sin(a / 32 * 6.283) * r);
        if (free(cx - 2.5, cx + 2.5, cz - 1.5, cz + L)) best = { x: cx, z: cz, L };
        else if (free(cx - 1.5, cx + L, cz - 2.5, cz + 2.5)) best = { x: cx, z: cz, L, alongX: true };
      }
      if (best) break;
    }
    window.__spot = best;
    console.warn('spot ' + JSON.stringify(best));
  });
  const set = (opts) => page.evaluate((o) => {
    const g = window.__game, p = g.player, S = window.__spot;
    const W = (u, v) => S.alongX ? { x: S.x + v, z: S.z + u } : { x: S.x + u, z: S.z + v };   // u: ngang, v: dọc sân
    const cop = g.chars.find((c) => c.id === 7);                 // id 7 → police_dac_nhiem (variant 7 % 5 = 2)
    const thief = g.chars.find((c) => c !== p && c.side === 'attack');
    clearInterval(window.__hold);
    const hold = () => {
      for (const c of g.chars) {
        if (c === p) continue;
        const use = c === cop ? o.cop : c === thief && o.thief ? o.thief : null;
        c.alive = true; c.health = 100;
        const at = use ? W(use.u, use.v) : W(40 + c.id, 40);
        c.pos.set(at.x, use ? 0 : -50, at.z); c.prevPos.copy(c.pos);
        const yaw0 = S.alongX ? Math.PI / 2 : 0;
        c.yaw = (use?.yaw ?? 0) + yaw0;
        const run = use?.run ?? 0;
        c.vel.set(S.alongX ? 0 : 0, 0, 0);
        if (run) { c.vel.set(-Math.sin(c.yaw) * run, 0, -Math.cos(c.yaw) * run); }
        c.wantCrouch = !!use?.crouch; c.crouchAmt = use?.crouch ? 1 : 0;
      }
      // Tắt viền đỏ "dưới tâm ngắm" để thấy rõ chi tiết
      for (const m of g.models.values()) if (m.setOutline && !m.__noOl) { m.setOutline(false); m.setOutline = () => {}; m.__noOl = true; }
      g.match.timeLeft = Math.max(g.match.timeLeft, 30);
      const cam = W(o.cam.u, o.cam.v);
      p.pos.set(cam.x, 0, cam.z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0);
      p.yaw = (S.alongX ? Math.PI / 2 : 0) + o.cam.yaw; p.pitch = o.cam.pitch ?? 0;
    };
    hold();
    window.__hold = setInterval(hold, 5);
  }, opts);
  // Mặt nhân vật: yaw π → nhìn về +v (về phía máy quay đặt ở v lớn)
  const shots = [
    ['truoc', { cop: { u: 0, v: 2, yaw: Math.PI }, cam: { u: 0, v: 3.6, yaw: 0, pitch: -0.15 } }],
    ['cheo34', { cop: { u: 0, v: 2, yaw: Math.PI * 0.75 }, cam: { u: 0, v: 3.6, yaw: 0, pitch: -0.15 } }],
    ['sau', { cop: { u: 0, v: 2, yaw: 0 }, cam: { u: 0, v: 3.6, yaw: 0, pitch: -0.15 } }],
    ['ngoi', { cop: { u: 0, v: 2, yaw: Math.PI * 0.8, crouch: true }, cam: { u: 0, v: 3.4, yaw: 0, pitch: -0.3 } }],
    ['chay', { cop: { u: 0, v: 2, yaw: Math.PI / 2, run: 5 }, cam: { u: 0, v: 3.8, yaw: 0, pitch: -0.12 } }],
    ['can_nguc', { cop: { u: 0, v: 2, yaw: Math.PI }, cam: { u: 0.25, v: 2.8, yaw: 0.0, pitch: -0.32 } }],
    ['can_tay_a', { cop: { u: 0, v: 2, yaw: Math.PI * 1.5 }, cam: { u: 0, v: 2.9, yaw: 0, pitch: -0.25 } }],
    ['can_tay_b', { cop: { u: 0, v: 2, yaw: Math.PI * 0.5 }, cam: { u: 0, v: 2.9, yaw: 0, pitch: -0.25 } }],
    ['hai_phe_30m', { cop: { u: -0.8, v: 0, yaw: Math.PI }, thief: { u: 0.8, v: 0, yaw: Math.PI }, cam: { u: 0, v: 30, yaw: 0.06, pitch: 0.03 } }],
  ];
  for (const [name, o] of shots) {
    await set(o);
    await page.waitForTimeout(name === 'chay' ? 900 : 700);
    await page.screenshot({ path: `${dir}/${name}.png` });
  }
  // Chết: đứng nghiêng 3/4 rồi trúng đạn, chụp sau 0,4 s và 2,5 s
  await set({ cop: { u: 0, v: 2, yaw: Math.PI * 0.75 }, cam: { u: 0, v: 3.6, yaw: 0, pitch: -0.25 } });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    clearInterval(window.__hold);
    const g = window.__game, cop = g.chars.find((c) => c.id === 7);
    g.applyDamage(g.player, cop, g.player.weapon.def, 999, 1, 'chest', 3);
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/chet_04s.png` });
  await page.waitForTimeout(2100);
  await page.screenshot({ path: `${dir}/chet_25s.png` });
} finally {
  await browser.close();
  await server.close();
}
console.log('Đã chụp vào', dir);

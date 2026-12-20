// Kiểm mảnh dán mỏng (khiên vai, logo ngực, cấp hiệu cổ, kính) khi viền đỏ ngắm bật và ở 2–20 m.
// Chạy: node scripts/outline-check.mjs [nhãn=sau] → production/qa/evidence/police-swat/outline-check/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'after';
const off = process.argv.includes('--v2off');
const map = process.argv.find((x) => x.startsWith('--map='))?.slice(6) ?? 'hue';
const dir = `production/qa/evidence/police-swat/outline-check/${label}`;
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
  await page.addInitScript(([off, map, noLift]) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map, difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
    if (off) localStorage.setItem('diem-nong-char-v2', 'off'); else localStorage.removeItem('diem-nong-char-v2');
    if (noLift) localStorage.setItem('diem-nong-decal-lift', 'off'); else localStorage.removeItem('diem-nong-decal-lift');
  }, [off, map, process.argv.includes('--nolift')]);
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
    const cop = g.chars.filter((c) => c !== p && c.side === 'defend')[o.ci ?? 0];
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
      for (const m of g.models.values()) if (m.setOutline) m.setOutline(!!o.ol);
      g.match.timeLeft = Math.max(g.match.timeLeft, 30);
      const cam = W(o.cam.u, o.cam.v);
      p.pos.set(cam.x, 0, cam.z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0);
      p.yaw = (S.alongX ? Math.PI / 2 : 0) + o.cam.yaw; p.pitch = o.cam.pitch ?? 0;
    };
    hold();
    window.__hold = setInterval(hold, 5);
  }, opts);
  const shots = [];
  for (let ci = 0; ci < 5; ci++) {
    shots.push([`ngam_vai_${ci}`, { ol: 1, ci, cop: { u: 0, v: 2, yaw: Math.PI * 1.5 }, cam: { u: -0.1, v: 2.7, yaw: 0, pitch: -0.05 } }]);
    shots.push([`ngam_nguc_${ci}`, { ol: 1, ci, cop: { u: 0, v: 2, yaw: Math.PI }, cam: { u: 0, v: 2.7, yaw: 0, pitch: -0.1 } }]);
  }
  for (const d of [2, 5, 10, 20]) shots.push([`xa_${d}m`, { ci: 0, cop: { u: 0, v: 0, yaw: Math.PI * 0.85 }, cam: { u: 0, v: d, yaw: Math.max(0.15, 0.6 / d), pitch: -0.02 } }]);   // lệch tâm ngắm để viền đỏ không bật
  const xaOnly = process.argv.includes('--xa');
  for (const [name, o] of shots) {
    if (xaOnly && !name.startsWith('xa')) continue;
    await set(o);
    // 3 khung liên tiếp để bắt nhấp nháy
    for (let f = 0; f < (name.startsWith('xa') ? 3 : 1); f++) { await page.waitForTimeout(f ? 120 : 600); await page.screenshot({ path: `${dir}/${name}${f ? '_' + f : ''}.png` });
      if (name.startsWith('xa')) {   // ảnh cắt sát nhân vật (chiếu điểm ngực lên màn hình)
        const r = await page.evaluate(() => { const g = window.__game, c = g.chars.filter((c) => c !== g.player && c.side === 'defend')[0]; const v = c.pos.clone(); v.y += 1.0; v.project(g.camera); const h = 900 / (2 * Math.tan(g.camera.fov * Math.PI / 360) * g.camera.position.distanceTo(c.pos)); return { x: (v.x + 1) * 800, y: (1 - v.y) * 450, h }; });
        const hh = Math.max(40, r.h * 1.1);
        await page.screenshot({ path: `${dir}/${name}_can${f ? '_' + f : ''}.png`, clip: { x: Math.max(0, r.x - hh * 0.6), y: Math.max(0, r.y - hh * 0.9), width: hh * 1.2, height: hh * 1.6 } });
      }
    }
  }
} finally { await browser.close(); await server.close(); }
console.log('Đã chụp vào', dir);

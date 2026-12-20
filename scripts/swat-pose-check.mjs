// Kiểm tư thế 5 đặc nhiệm: đứng/đi/chạy/ngồi/nhảy/bắn/nạp/đặt bom/gỡ bom/chết (chỉ chụp, không sửa).
// Chạy: node scripts/swat-pose-check.mjs → production/qa/evidence/police-swat/codex-check/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'after';
const off = process.argv.includes('--v2off');
const map = process.argv.find((x) => x.startsWith('--map='))?.slice(6) ?? 'hue';
const dir = 'production/qa/evidence/police-swat/codex-check';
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
      for (const m of g.models.values()) if (m.setOutline && !m.__noOl) { m.setOutline(false); m.setOutline = () => {}; m.__noOl = true; }
      g.match.timeLeft = Math.max(g.match.timeLeft, 30);
      const cam = W(o.cam.u, o.cam.v);
      p.pos.set(cam.x, 0, cam.z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0);
      p.yaw = (S.alongX ? Math.PI / 2 : 0) + o.cam.yaw; p.pitch = o.cam.pitch ?? 0;
    };
    hold();
    window.__hold = setInterval(hold, 5);
  }, opts);
  const shots = [];
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const pose = (ci, kind) => page.evaluate(([ci, kind]) => {
    const g = window.__game, p = g.player;
    const cop = g.chars.filter((c) => c !== p && c.side === 'defend')[ci];
    clearInterval(window.__pose);
    const t0 = g.time;
    const f = () => {
      const t = g.time;
      cop.onGround = kind !== 'nhay';
      cop.walking = kind === 'di';
      if (kind === 'ban') { if (t > cop.lastShotTime + 0.12) cop.lastShotTime = t; }
      if (kind === 'nap') cop.reloadEnd = t0 + 30;
      if (kind === 'datbom') cop.action = { kind: 'plant', start: t0, end: t0 + 30 };
      else if (kind === 'gobom') cop.action = { kind: 'defuse', start: t0, end: t0 + 30 };
      else cop.action = null;
      if (kind === 'di') cop.vel.set(-Math.sin(cop.yaw) * 2, 0, -Math.cos(cop.yaw) * 2);
    };
    f(); window.__pose = setInterval(f, 5);
  }, [ci, kind]);
  const base = { cop: { u: 0, v: 2, yaw: Math.PI * 0.75 }, cam: { u: 0, v: 3.7, yaw: 0, pitch: -0.15 } };
  const list = [['dung', {}], ['di', {}], ['chay', { run: 5 }], ['ngoi', { crouch: true }], ['nhay', {}], ['ban', {}], ['nap', {}], ['datbom', {}], ['gobom', {}]];
  for (let ci = 0; ci < 5; ci++) {
    for (const [k, extra] of (ci === 0 ? list : [['dung', {}], ['chay', { run: 5 }], ['ngoi', { crouch: true }]])) {
      await set({ ci, cop: { ...base.cop, ...extra }, cam: base.cam });
      await pose(ci, k);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${dir}/dn${ci}_${k}.png` });
    }
  }
  await set({ ci: 0, ...base });
  await pose(0, 'dung');
  await page.waitForTimeout(400);
  await page.evaluate(() => { clearInterval(window.__hold); clearInterval(window.__pose); const g = window.__game, p = g.player; const cop = g.chars.filter((c) => c !== p && c.side === 'defend')[0]; g.applyDamage(p, cop, p.weapon.def, 999, 1, 'chest', 3); });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${dir}/dn0_chet.png` });
  const info = await page.evaluate(() => {
    const g = window.__game;
    return g.chars.filter((c) => c.side === 'defend').map((c) => { const m = g.models.get(c.id); let f = null; m?.root?.traverse?.(() => {}); return c.id; });
  });
  console.log('defend ids', JSON.stringify(info), 'console errors', errs.length, JSON.stringify(errs.slice(0, 5)));
} finally {
  await browser.close();
  await server.close();
}

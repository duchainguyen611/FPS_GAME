// Ảnh kiểm hoạt ảnh đặt / gỡ bom ở nhiều mốc tiến độ — góc nhìn thứ nhất (fp_) và thứ ba (tp_).
// Chạy: node scripts/plant-defuse-shots.mjs [nhãn=moi] [fp|tp] → production/qa/evidence/plant-defuse-anim2/<nhãn>/
// Giữ khung: mỗi requestAnimationFrame đặt lại action.start/end theo g.time để tiến độ đứng yên (tắt updateActions).
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const label = process.argv[2] ?? 'moi';
const only = process.argv[3];
const P = `production/qa/evidence/plant-defuse-anim2/${label}`;
mkdirSync(P, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
const errs = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(async () => {
    const g = window.__game;
    g.updateActions = () => {};
    g.bots.length = 0;   // bot đứng yên
    const { newWeapon } = await import('/src/game/character.ts');
    window.__bomb = newWeapon('bom');
    window.__pinFn = null;
    const loop = () => { try { window.__pinFn?.(g); } catch (e) { console.error(String(e)); } requestAnimationFrame(loop); };
    loop();
  });
  const shoot = async (path) => { await page.waitForTimeout(250); await page.screenshot({ path }); console.log('chụp', path); };
  const pct = (f) => String(Math.round(f * 100)).padStart(2, '0');

  if (only !== 'tp') {
    await page.evaluate(() => { const p = window.__game.player; p.slots.bomb = window.__bomb; p.current = 'bomb'; p.pitch = -0.15; });
    await page.waitForTimeout(500);
    const pin = (kind, f, kit) => page.evaluate(([kind, f, kit]) => {
      window.__pinFn = (g) => { const p = g.player; const d = kind === 'plant' ? 3 : kit ? 5 : 10; p.kit = kit; p.current = kind === 'plant' ? 'bomb' : 'knife'; p.action = { kind, start: g.time - d * f, end: g.time + d * (1 - f) }; p.vel.x = p.vel.z = 0; };
    }, [kind, f, kit]);
    await page.evaluate(() => { window.__pinFn = (g) => { g.player.action = null; g.player.current = 'bomb'; }; });
    await shoot(`${P}/fp_cam_bom.png`);
    for (const f of [0.08, 0.2, 0.3, 0.5, 0.75, 0.93, 0.99]) { await pin('plant', f, false); await shoot(`${P}/fp_dat_${pct(f)}.png`); }
    for (const kit of [false, true]) for (const f of [0.04, 0.12, 0.3, 0.5, 0.7, 0.98]) { await pin('defuse', f, kit); await shoot(`${P}/fp_go_${kit ? 'bo' : 'kim'}_${pct(f)}.png`); }
    await page.evaluate(() => { window.__pinFn = null; const p = window.__game.player; p.action = null; p.current = 'knife'; });
  }

  if (only !== 'fp') {
    // Một bot đứng yên, người chơi đứng chéo trước mặt nhìn xuống
    const tp = (setup, path, side = 0.6) => page.evaluate(([setup, side]) => {
      const g = window.__game, p = g.player;
      const c = window.__tpBot ??= g.chars.find((x) => x !== p && x.alive && x.side === 'attack') ?? g.chars.find((x) => x !== p && x.alive);
      window.__tpPos ??= c.pos.clone();
      window.__pinFn = (g) => {
        c.pos.copy(window.__tpPos); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.health = 100; c.alive = true; c.yaw = 0; c.spawnProtectedUntil = 0;
        // eslint-disable-next-line no-new-func
        new Function('g', 'c', setup)(g, c);
        const yaw = c.yaw + side;
        p.pos.set(c.pos.x - Math.sin(yaw) * 2.3, c.pos.y, c.pos.z - Math.cos(yaw) * 2.3); p.prevPos.copy(p.pos);
        p.yaw = Math.atan2(-(c.pos.x - p.pos.x), -(c.pos.z - p.pos.z)); p.pitch = -0.3;
      };
    }, [setup, side]).then(() => shoot(path));
    for (const f of [0.1, 0.3, 0.5, 0.95]) await tp(`c.slots.bomb = window.__bomb; c.current='bomb'; c.kit=false; c.action={kind:'plant',start:g.time-3*${f},end:g.time+3*(1-${f})}`, `${P}/tp_dat_${pct(f)}.png`);
    await tp(`c.slots.bomb = window.__bomb; c.current='bomb'; c.kit=false; c.action={kind:'plant',start:g.time-1.5,end:g.time+1.5}`, `${P}/tp_dat_50_ben.png`, 1.5);
    for (const f of [0.2, 0.5]) await tp(`delete c.slots.bomb; c.current='knife'; c.kit=false; c.action={kind:'defuse',start:g.time-10*${f},end:g.time+10*(1-${f})}`, `${P}/tp_go_kim_${pct(f)}.png`);
    await tp(`delete c.slots.bomb; c.current='knife'; c.kit=false; c.action={kind:'defuse',start:g.time-5,end:g.time+5}`, `${P}/tp_go_kim_50_ben.png`, 1.5);
    await tp(`delete c.slots.bomb; c.current='knife'; c.kit=true; c.action={kind:'defuse',start:g.time-2.5,end:g.time+2.5}`, `${P}/tp_go_bo_50.png`);
  }
  console.log('lỗi console', errs.length, JSON.stringify(errs.slice(0, 5)));
} finally { await browser.close(); await server.close(); }

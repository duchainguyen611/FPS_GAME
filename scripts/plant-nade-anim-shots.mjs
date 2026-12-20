// Ảnh kiểm hoạt ảnh: đổi lựu (rút từng quả), đặt bom, gỡ bom — góc nhìn thứ nhất (FP) và thứ ba (TP).
// Chạy: node scripts/plant-nade-anim-shots.mjs → production/qa/evidence/grenade-draw/, plant-defuse-anim/
// Cách giữ khung: mỗi requestAnimationFrame đặt lại drawEnd / action.start,end theo g.time để tiến độ đứng yên
// đúng giá trị cần chụp (tắt updateActions để game không huỷ thao tác vì không giữ phím E).
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const N = 'production/qa/evidence/grenade-draw', P = 'production/qa/evidence/plant-defuse-anim';
mkdirSync(N, { recursive: true }); mkdirSync(P, { recursive: true });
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
  await page.evaluate(() => {
    const g = window.__game;
    g.updateActions = () => {};
    window.__pinFn = null;
    const loop = () => { try { window.__pinFn?.(g); } catch (e) { console.error(String(e)); } requestAnimationFrame(loop); };
    loop();
  });
  const settle = () => page.waitForTimeout(250);
  const shoot = async (path) => { await settle(); await page.screenshot({ path }); console.log('chụp', path); };

  // ---- FP: đổi lựu ----
  await page.evaluate(() => {
    const g = window.__game, p = g.player;
    p.grenades = ['luuNo', 'luuChop', 'luuKhoi', 'luuChay', 'luuMoi'];
    p.refreshGrenadeSlot('luuNo');
    p.switchTo('grenade', g.time);
    p.pitch = -0.1;
  });
  await page.waitForTimeout(800);
  await shoot(`${N}/fp_0_dang_cam_luuNo.png`);
  for (const id of ['luuChop', 'luuKhoi']) {
    await page.evaluate(() => { const g = window.__game; g.player.cycleGrenade(g.time); });
    for (const f of [0.15, 0.5, 0.85]) {
      await page.evaluate((f) => { window.__pinFn = (g) => { const p = g.player; p.drawEnd = g.time + p.weapon.def.drawTime * (1 - f); }; }, f);
      await shoot(`${N}/fp_${id}_rut_${Math.round(f * 100)}.png`);
    }
    await page.evaluate(() => { window.__pinFn = null; });
    await page.waitForTimeout(700);
    await shoot(`${N}/fp_${id}_xong.png`);
  }

  // ---- FP: đặt bom / gỡ bom ----
  await page.evaluate(async () => {
    const g = window.__game, p = g.player;
    const { newWeapon } = await import('/src/game/character.ts');
    window.__bomb = newWeapon('bom');
    p.slots.bomb = window.__bomb;
    p.current = 'bomb';
  });
  await page.waitForTimeout(500);
  const pin = (kind, f, kit) => page.evaluate(([kind, f, kit]) => {
    window.__pinFn = (g) => { const p = g.player; const d = kind === 'plant' ? 3 : kit ? 5 : 10; p.kit = kit; p.action = { kind, start: g.time - d * f, end: g.time + d * (1 - f) }; p.vel.x = p.vel.z = 0; };
  }, [kind, f, kit]);
  for (const f of [0.1, 0.5, 0.97]) { await pin('plant', f, false); await shoot(`${P}/fp_dat_bom_${Math.round(f * 100)}.png`); }
  for (const kit of [false, true]) for (const f of [0.15, 0.5, 0.98]) { await pin('defuse', f, kit); await shoot(`${P}/fp_go_bom_${kit ? 'bo_go' : 'kim'}_${Math.round(f * 100)}.png`); }
  await page.evaluate(() => { window.__pinFn = null; const p = window.__game.player; p.action = null; p.current = 'knife'; });

  // ---- TP: một bot, người chơi đứng trước mặt nhìn vào ----
  const tp = (setup, path) => page.evaluate(([setup]) => {
    const g = window.__game, p = g.player;
    const c = window.__tpBot ??= g.chars.find((x) => x !== p && x.alive && x.side === 'attack') ?? g.chars.find((x) => x !== p && x.alive);
    window.__tpPos ??= c.pos.clone();
    window.__pinFn = (g) => {
      c.pos.copy(window.__tpPos); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.health = 100; c.alive = true;
      // eslint-disable-next-line no-new-func
      new Function('g', 'c', setup)(g, c);
      const yaw = c.yaw + 0.6;
      p.pos.set(c.pos.x - Math.sin(yaw) * 2.2, c.pos.y, c.pos.z - Math.cos(yaw) * 2.2); p.prevPos.copy(p.pos);
      p.yaw = Math.atan2(-(c.pos.x - p.pos.x), -(c.pos.z - p.pos.z)); p.pitch = -0.32;
    };
  }, [setup]).then(() => shoot(path));
  await page.evaluate(() => { const c = window.__game.chars; for (const x of c) if (x !== window.__game.player) x.health = 100; });
  await tp("c.grenades=['luuNo','luuChop','luuKhoi']; c.current='grenade'; if(!c.slots.grenade) c.refreshGrenadeSlot('luuNo'); c.action=null; c.drawEnd=g.time+c.weapon.def.drawTime*0.85", `${N}/tp_rut_luu_15.png`);
  await tp("c.current='grenade'; c.action=null; c.drawEnd=g.time+c.weapon.def.drawTime*0.5", `${N}/tp_rut_luu_50.png`);
  await tp("c.current='grenade'; c.action=null; c.drawEnd=0", `${N}/tp_rut_luu_xong.png`);
  await tp("c.slots.bomb = window.__bomb; c.current='bomb'; c.kit=false; c.action={kind:'plant',start:g.time-1.5,end:g.time+1.5}", `${P}/tp_dat_bom_50.png`);
  await tp("c.current='knife'; c.kit=false; c.action={kind:'defuse',start:g.time-5,end:g.time+5}", `${P}/tp_go_bom_kim.png`);
  await tp("c.current='knife'; c.kit=true; c.action={kind:'defuse',start:g.time-2.5,end:g.time+2.5}", `${P}/tp_go_bom_bo_go.png`);
  await tp("c.action=null; c.current='knife'", `${P}/tp_sau_khi_huy.png`);
  console.log('lỗi console', errs.length, JSON.stringify(errs.slice(0, 5)));
} finally { await browser.close(); await server.close(); }

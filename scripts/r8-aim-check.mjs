// Đo Cối Xay (R8): đạn lệch bao nhiêu độ so với tâm lúc bấm. node scripts/r8-aim-check.mjs
// Ba kiểu: đứng yên bấm từng phát, vừa rê tâm 90°/giây vừa bấm, giữ chuột phải quạt cò hết băng.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#deathmatch'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
const out = await page.evaluate(async () => {
  const { WEAPONS } = await import('/src/game/weapons.ts');
  const g = window.__game, p = g.player, h = g.humans.find((x) => x.c === p) ?? g.humans[0], D = 180 / Math.PI;
  g.paused = false; g.requestedFrame = () => {};
  const inp = { locked: true, mouseLeft: false, mouseRight: false, click: false, isDown: () => false, wasPressed: () => false, wasClicked() { return this.click; }, wasRightClicked: () => false, takeMouse: () => ({ x: 0, y: 0 }), consumeMouse: () => ({ x: 0, y: 0 }), wheel: 0, takeWheel: () => 0 };
  const shots = []; g.traceShot = (c, d, e, dir) => { shots.push([Math.atan2(-dir.x, -dir.z), Math.asin(dir.y), p.yaw, p.pitch]); return e.clone().add(dir); }; g.presentShot = () => {};
  const w = { def: WEAPONS.r8, mag: 8, reserve: 8 }; p.slots.secondary = w; p.current = 'secondary'; g.match.phase = 'live';
  const fresh = () => { p.recoil = 0; p.nextFire = p.drawEnd = p.reloadEnd = 0; w.mag = 8; p.vel.set(0, 0, 0); p.onGround = true; p.yaw = 0; p.pitch = 0; shots.length = 0; };
  h.input = inp; const real = h.c ? h : g.humans[0];
  const step = () => { g.time += 1 / 128; g.humanControl(real, 1 / 128); p.vel.set(0, 0, 0); p.onGround = true; p.tickWeapon?.(g.time, 1 / 128, inp.mouseLeft || inp.mouseRight); inp.click = false; };
  const ang = (s, y, x) => Math.hypot(Math.atan2(Math.sin(s[0] - y), Math.cos(s[0] - y)), s[1] - x) * D;
  const sum = (a) => ({ n: a.length, tb: +(a.reduce((m, v) => m + v, 0) / a.length).toFixed(2), max: +Math.max(...a).toFixed(2) });
  fresh(); inp.click = inp.mouseLeft = true; const dbg = { can: p.canFire(g.time), phase: g.match.phase, alive: p.alive, w: p.weapon.def.id, busy: !!p.action, same: real.c === p, paused: g.paused, menu: g.buyMenu.open, map: !!g.mapOpen }; step(); dbg.n = shots.length;
  const still = [], flick = [], fan = [];
  for (let r = 0; r < 40; r++) {
    fresh();
    for (let k = 0; k < 4; k++) { inp.click = inp.mouseLeft = true; step(); inp.mouseLeft = false; for (let i = 0; i < 110; i++) step(); }
    still.push(...shots.map((s) => ang(s, 0, 0)));
    fresh(); let y0 = 0;
    for (let k = 0; k < 3; k++) { shots.length = 0; y0 = p.yaw; inp.click = inp.mouseLeft = true; step(); inp.mouseLeft = false; for (let i = 0; i < 110; i++) { p.yaw += (90 / D) / 128; step(); } if (shots[0]) flick.push(ang(shots[0], y0, 0)); }
    fresh(); inp.mouseRight = true; for (let i = 0; i < 300 && w.mag > 0; i++) step(); inp.mouseRight = false; fan.push(...shots.map((s) => ang(s, 0, 0)));
  }
  return { dbg, 'đứng yên': sum(still), 'đang rê tâm': sum(flick), 'quạt cò': sum(fan) };
});
console.log(JSON.stringify(out));
await browser.close(); await server.close();

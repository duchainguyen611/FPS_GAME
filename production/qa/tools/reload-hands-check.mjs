// Soi hai tay khi nạp đạn góc nhìn thứ nhất: 8 khung / khẩu ghép thành 1 tấm, kèm số đo vị trí màn hình (NDC) của bàn tay L/R.
// Chạy: TAG=truoc|sau SIDE=attack|defend node production/qa/tools/reload-hands-check.mjs ak47,m4a4,...
// → production/qa/evidence/reload-hands-2026-12-24/<TAG>/<phe>/<súng>.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const guns = process.argv.slice(2).flatMap((a) => a.split(',')).filter(Boolean);
const side = process.env.SIDE ?? 'attack', team = side === 'attack' ? 'thief' : 'police', tag = process.env.TAG ?? 'truoc';
const dir = `production/qa/evidence/reload-hands-2026-12-24/${tag}/${team}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
  if (process.env.STEADY) await page.addInitScript((k) => { window.__vmReloadSteady = Number(k); }, process.env.STEADY);   // STEADY=0: trước khi sửa
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  for (const id of guns) {
    const dur = await page.evaluate(async (id) => {
      const g = window.__game, me = g.player, mod = await import('/src/game/character.ts');
      const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
      return w.def.reloadTime * (w.def.shellReload ? Math.min(4, w.def.mag) : 1);
    }, id);
    await page.waitForTimeout(1800);
    if (process.env.RAW) await page.evaluate((id) => { const e = window.__game.viewmodel.guns.get(id); if (e?.glb) e.glb.hands = null; }, id);   // RAW=1: clip gốc thuần, tắt rig tay
    await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = me.weapon.def.shellReload ? me.weapon.def.mag - 3 : 1; me.weapon.reserve = Math.max(me.weapon.reserve, me.weapon.def.mag); me.reloadEnd = 0; me.startReload(g.time); });
    const r0 = Date.now(), shots = [], nums = [];
    const N = 8, span = dur * 1000 + 300;
    for (let i = 0; i < N; i++) {
      const ms = Math.round(100 + (span - 100) * i / (N - 1));
      await page.waitForTimeout(Math.max(0, ms - (Date.now() - r0)));
      const real = Date.now() - r0;
      const shot = await page.screenshot({ type: 'jpeg', quality: 70 });
      const m = await page.evaluate(async (id) => {
        const THREE = await import('/node_modules/.vite/deps/three.js');
        const g = window.__game, e = g.viewmodel.guns.get(id), root = e.g, cam = g.vmCamera;
        const out = {}, _v = new THREE.Vector3();
        for (const s of ['L', 'R']) {
          const h = root.getObjectByName('FingerHand_' + s);
          if (!h) { out[s] = 'none'; continue; }
          let vis = true; for (let p = h; p; p = p.parent) if (!p.visible) vis = false;
          const c = new THREE.Vector3(); let n = 0; h.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) { o.getWorldPosition(_v); c.add(_v); n++; } }); c.divideScalar(Math.max(1, n)).project(cam);
          out[s] = (vis ? '' : 'HID ') + c.x.toFixed(2) + ',' + c.y.toFixed(2);
        }
        return out;
      }, id);
      shots.push(shot.toString('base64')); nums.push(`${real}ms L(${m.L}) R(${m.R})`);
    }
    console.log(id, team, '\n  ' + nums.join('\n  '));
    const sheet = await page.evaluate(async ({ shots, nums, title }) => {
      const c = document.createElement('canvas'); c.width = 1920; c.height = 270 * 2 + 30; const x = c.getContext('2d');
      x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#ff0'; x.font = '18px sans-serif'; x.fillText(title, 6, 20);
      for (let i = 0; i < shots.length; i++) {
        const im = new Image(); im.src = 'data:image/jpeg;base64,' + shots[i]; await im.decode();
        const cx = (i % 4) * 480, cy = 30 + Math.floor(i / 4) * 270;
        x.drawImage(im, 0, 0, 1280, 720, cx, cy, 480, 270); x.fillText(nums[i].split(' ')[0], cx + 4, cy + 20);
      }
      return c.toDataURL('image/png').split(',')[1];
    }, { shots, nums, title: `${id} ${team} reload ${tag}` });
    writeFileSync(`${dir}/${id}.png`, Buffer.from(sheet, 'base64'));
    await page.waitForTimeout(Math.max(0, dur * 1000 + 1200 - (Date.now() - r0)));
  }
} finally { await browser.close(); await server.close(); }

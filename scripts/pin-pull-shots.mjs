// Chuỗi khung hình rút chốt lựu góc nhìn thứ nhất + khoảng cách đầu ngón kẹp tới khoen: node scripts/pin-pull-shots.mjs [tiền tố=sau] [phe=defend]
// → production/qa/evidence/job-b-2026-12-25/pin_<tiền tố>_<lựu>.png (bảng 8 khung), in số đo từng khung.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const tag = process.argv[2] ?? 'sau', side = process.argv[3] ?? 'defend', dir = 'production/qa/evidence/job-b-2026-12-25';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, quality: 'high', map: 'hue', voice: 'off', music: 'off', ambient: 'off', volume: 0 })), side);
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
await page.click('#play', { timeout: 120000 });
await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
await page.waitForTimeout(4000);
const out = await page.evaluate(async () => {
  const g = window.__game, p = g.player, res = {};
  g.paused = true; g.frame = () => {}; g.update = () => {};
  const { PIN_TIME } = await import('/src/game/viewmodel.ts');
  const V = g.camera.position.constructor;
  const measure = (vm) => { const pin = vm.guns.get(vm.shown).glb?.pin; if (!pin) return {}; const a = new V(), b = new V(), c = new V(); vm.root.updateMatrixWorld(true); pin.tips(a, b); pin.rim(c); const mm = (v) => +(v * 1000).toFixed(1); return { ngonCai: mm(a.distanceTo(c)), ngonTro: mm(b.distanceTo(c)), khoenHien: pin.ring.visible && pin.ring.scale.x > 0.5 }; };
  for (const id of ['luuNo', 'luuChop', 'luuKhoi', 'luuChay', 'luuMoi']) {
    p.grenades = [id]; p.refreshGrenadeSlot(id); p.current = 'grenade'; p.pitch = 0; p.vel.set(0, 0, 0); p.drawEnd = 0; p.pinPulled = false;
    const vm = g.viewmodel, dt = 1 / 120, frames = [], data = [];
    let t = g.time + 5;
    const tick = () => { t += dt; vm.update(p, dt, t, 0, 0); };
    for (let i = 0; i < 240; i++) tick();
    const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; const x = cv.getContext('2d');
    const at = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.32, 0.5]; let n = 0, el = 0;
    p.pinPulled = true;
    while (n < at.length) {
      if (el >= at[n] - 1e-6) {
        g.vmCamera?.updateMatrixWorld?.(true);
        g.postfx.render(true, t);
        x.drawImage(g.renderer.domElement, (n % 4) * 480, Math.floor(n / 4) * 540, 480, 540 * 0.5);
        const s = g.renderer.domElement; x.drawImage(s, s.width * 0.3, s.height * 0.35, s.width * 0.55, s.height * 0.65, (n % 4) * 480, Math.floor(n / 4) * 540 + 270, 480, 270);
        x.fillStyle = '#ff0'; x.font = '22px sans-serif'; x.fillText(`${id} ${at[n].toFixed(2)} s`, (n % 4) * 480 + 8, Math.floor(n / 4) * 540 + 24);
        data.push({ t: at[n], ...(measure(vm) ) });
        n++;
      }
      tick(); el += dt;
    }
    p.pinPulled = false;
    res[id] = { png: cv.toDataURL('image/png'), data };
  }
  return res;
});
for (const [id, r] of Object.entries(out)) { writeFileSync(`${dir}/pin_${tag}_${id}.png`, Buffer.from(r.png.split(',')[1], 'base64')); console.log(id, JSON.stringify(r.data)); }
await browser.close(); await server.close();

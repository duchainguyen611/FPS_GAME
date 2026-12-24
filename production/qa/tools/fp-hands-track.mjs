// Đo tay bám súng trong game: suốt lúc nạp đạn / kiểm súng / bắn, ghi vị trí cổ tay phải, trái trong hệ toạ độ súng (cm)
// mỗi 40 ms, rồi in độ lệch so với lúc đứng yên và bước nhảy lớn nhất giữa hai mẫu liền nhau (tay bị kéo giật).
// Chạy: [SIDE=attack|defend] node production/qa/tools/fp-hands-track.mjs <súng,súng,…> [reload|inspect|fire]
import { createServer } from 'vite';
import { chromium } from 'playwright';
const guns = (process.argv[2] ?? 'glock18').split(',');
const what = process.argv[3] ?? 'reload';
const side = process.env.SIDE ?? 'attack';
// Tắt HMR và theo dõi file: agent khác sửa mã giữa chừng không làm trang tải lại
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['msedge', undefined, 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(({ side }) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' }));
  }, { side });
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate(async ({ side }) => {
    const g = window.__game;
    g.startPractice('hue', 0, side);
    for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden');
    const THREE = await import('/node_modules/.vite/deps/three.js');
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    // Vị trí cổ tay (gốc xương Hand_*) trong hệ súng đang hiện, cm
    window.__probe = (id) => {
      g.vmScene.updateMatrixWorld(true);
      let gun = null; const h = {};
      g.vmScene.traverse((o) => {
        if (!shown(o)) return;
        if (o.name === 'Weapon_' + id) gun = o;
        if (o.name === 'Hand_R' || o.name === 'Hand_L') h[o.name] = o;
      });
      if (!gun) return null;
      const inv = gun.matrixWorld.clone().invert();
      const out = {};
      for (const k of ['Hand_R', 'Hand_L']) if (h[k]) { const p = h[k].getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).multiplyScalar(100); out[k] = [p.x, p.y, p.z]; }
      return out;
    };
    window.__track = async (id, ms, step) => {
      const out = [], t0 = performance.now();
      while (performance.now() - t0 < ms) { out.push([Math.round(performance.now() - t0), window.__probe(id)]); await new Promise((r) => setTimeout(r, step)); }
      return out;
    };
  }, { side });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1000);
  for (const id of guns) {
    await page.evaluate(() => { const g = window.__game; g.player.switchTo('knife', g.time); });
    await page.waitForTimeout(400);
    const info = await page.evaluate(async ({ id }) => {
      const g = window.__game, me = g.player;
      const mod = await import('/src/game/character.ts');
      const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
      return { rt: w.def.reloadTime, shell: !!w.def.shellReload, rpm: w.def.rpm };
    }, { id });
    await page.waitForTimeout(2200);
    const rest = await page.evaluate(({ id }) => window.__probe(id), { id });
    let dur;
    if (what === 'reload') {
      const fill = await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = Math.max(0, Math.min(5, me.weapon.def.mag - 3)); me.startReload(g.time); return me.weapon.def.mag - me.weapon.mag; });
      dur = (info.shell ? 0.3 + fill * info.rt : info.rt) * 1000 + 400;
    } else if (what === 'inspect') { await page.evaluate(() => window.__game.viewmodel.inspect()); dur = 2800; }
    else {
      await page.evaluate(({ rpm }) => { const g = window.__game; g.viewmodel.onShot(); window.__fireT = setInterval(() => g.viewmodel.onShot(), 60000 / rpm); }, info);
      dur = 1200;
    }
    const tr = await page.evaluate(({ id, dur }) => window.__track(id, dur, 40), { id, dur });
    if (what === 'fire') await page.evaluate(() => clearInterval(window.__fireT));
    const d = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : NaN);
    const res = {};
    for (const k of ['Hand_R', 'Hand_L']) {
      let maxOff = 0, maxOffT = 0, maxJump = 0, maxJumpT = 0, prev = null;
      for (const [t, p] of tr) {
        if (!p || !p[k]) continue;
        const o = d(p[k], rest?.[k]); if (o > maxOff) { maxOff = o; maxOffT = t; }
        if (prev) { const j = d(p[k], prev); if (j > maxJump) { maxJump = j; maxJumpT = t; } }
        prev = p[k];
      }
      res[k] = `lệch tối đa ${maxOff.toFixed(1)} cm @${maxOffT} ms, nhảy tối đa ${maxJump.toFixed(1)} cm/40ms @${maxJumpT} ms`;
    }
    if (process.env.DUMP) for (const [t, p] of tr) console.log(t, p && p.Hand_R ? p.Hand_R.map((v) => v.toFixed(1)).join(',') : '-', '|', p && p.Hand_L ? p.Hand_L.map((v) => v.toFixed(1)).join(',') : '-');
    console.log(id, what, `${tr.length} mẫu`, 'R:', res.Hand_R, '| L:', res.Hand_L);
    await page.waitForTimeout(600);
  }
} finally { await browser.close(); await server.close(); }

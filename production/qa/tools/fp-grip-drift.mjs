// Đo độ lệch giữa khung cầm đã giải (anchor.matrixWorld * arm.frame) và cổ tay thật sau IK (arm.bone) lúc đứng yên.
// Chạy: [SIDE=attack|defend] node production/qa/tools/fp-grip-drift.mjs nova,mp7,...
import { createServer } from 'vite';
import { chromium } from 'playwright';
const guns = (process.argv[2] ?? 'ak47').split(',');
const side = process.env.SIDE ?? 'attack';
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  console.log('súng   tay  w      dPos(mm)  dRot(độ)');
  for (const id of guns) {
    await page.evaluate(async (id) => { const g = window.__game, me = g.player; const mod = await import('/src/game/character.ts'); const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time); }, id);
    await page.waitForTimeout(1800);
    const rows = await page.evaluate(async (id) => {
      const THREE = await import('/node_modules/.vite/deps/three.js');
      const h = window.__game.viewmodel.guns.get(id)?.glb?.hands;
      if (!h) return [{ err: 'no hands' }];
      return h.arms.filter((a) => a.frame).map((a) => {
        a.anchor.updateWorldMatrix(true, false); a.bone.updateWorldMatrix(true, false);
        const want = new THREE.Matrix4().multiplyMatrices(a.anchor.matrixWorld, a.frame);
        const p1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), s = new THREE.Vector3(), p2 = new THREE.Vector3(), q2 = new THREE.Quaternion();
        want.decompose(p1, q1, s); a.bone.matrixWorld.decompose(p2, q2, s);
        a.hand.root.updateWorldMatrix(true, false);
        const p3 = new THREE.Vector3(), q3 = new THREE.Quaternion(), s3 = new THREE.Vector3(); a.hand.root.matrixWorld.decompose(p3, q3, s3);
        const s1 = new THREE.Vector3(); want.decompose(new THREE.Vector3(), new THREE.Quaternion(), s1);
        const g = a.solved?.grip, cur = a.hand.j.map((f) => f.map((j) => j.quaternion.clone()));
        let pd = 0; if (g) { const flat = [...g.t, ...g.f.flat()]; }
        return { side: a.side, w: a.w, dp: p1.distanceTo(p2) * 1000, dr: q1.angleTo(q2) * 57.3, hp: p1.distanceTo(p3) * 1000, hr: q1.angleTo(q3) * 57.3, sc: s3.x.toFixed(3) + '/' + s1.x.toFixed(3) };
      });
    }, id);
    for (const r of rows) console.log(r.err ? `${id} ${r.err}` : `${id.padEnd(7)}${r.side}    ${r.w.toFixed(3)}  ${r.dp.toFixed(2).padStart(7)}  ${r.dr.toFixed(2).padStart(7)}  handRoot ${r.hp.toFixed(2)}mm ${r.hr.toFixed(2)}° scale ${r.sc}`);
  }
} finally { await browser.close(); await server.close(); }

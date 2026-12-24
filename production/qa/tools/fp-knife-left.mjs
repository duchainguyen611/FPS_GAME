// Đo tay trái lúc chém dao (chém nhẹ ×4, đâm nặng ×2), hệ camera viewmodel (cm). In quãng đường, khung bao, bước lớn nhất
// của cổ tay trái, % khung tay trái nằm trong màn hình; chụp ảnh nếu SHOT=<tiền tố>.
// Chạy từ gốc dự án (hoặc cwd = worktree cũ): node <đường dẫn>/fp-knife-left.mjs
import { chromium } from 'playwright';
import { createServer } from 'vite';
const side = process.env.SIDE ?? 'attack';
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((SIDE) => { localStorage.setItem('diem-nong-settings', JSON.stringify({ side: SIDE, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })); }, side);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => { const g = window.__game, me = g.player; me.yaw = 0; me.pitch = 0; me.switchTo('knife', g.time); });
  await page.waitForTimeout(1500);
  const seq = [0, 0, 0, 0, 1, 1];
  const r = await page.evaluate(async (seq) => {
    const g = window.__game, THREE = await import('/node_modules/.vite/deps/three.js');
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const v = new THREE.Vector3();
    const cam = g.vmCamera ?? g.viewmodel?.camera;
    const probe = () => {
      g.vmScene.updateMatrixWorld(true);
      let L = null; g.vmScene.traverse((o) => { if (!L && o.name === 'Hand_L' && shown(o)) L = o; });
      if (!L) return null;
      L.getWorldPosition(v);
      const p = v.clone().multiplyScalar(100).toArray();
      let on = null; if (cam) { const s = v.clone().project(cam); on = Math.abs(s.x) < 1 && Math.abs(s.y) < 1 && s.z < 1; }
      return { p, on };
    };
    const fr = []; let t0 = performance.now(), i = 0, next = 0;
    await new Promise((res) => {
      const f = (t) => {
        const el = t - t0;
        if (i < seq.length && el >= next) { g.viewmodel.knifeSwing(!!seq[i]); next = el + (seq[i] ? 900 : 500); i++; }
        fr.push({ t: el, q: probe() });
        if (el < next + 300 || i < seq.length) requestAnimationFrame(f); else res();
      };
      requestAnimationFrame(f);
    });
    return { fr, cam: !!cam };
  }, seq);
  const P = r.fr.filter((f) => f.q).map((f) => f.q.p);
  let path = 0, step = 0, acc = 0; const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  P.forEach((p, i) => { for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
    if (i) { const d = Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]); path += d; step = Math.max(step, d); }
    if (i && i < P.length - 1) acc = Math.max(acc, Math.hypot(P[i + 1][0] - 2 * p[0] + P[i - 1][0], P[i + 1][1] - 2 * p[1] + P[i - 1][1], P[i + 1][2] - 2 * p[2] + P[i - 1][2])); });
  const on = r.fr.filter((f) => f.q?.on).length;
  console.log(JSON.stringify({ frames: r.fr.length, found: P.length, cam: r.cam, pathCm: +path.toFixed(1), boxCm: mx.map((x, k) => +(x - mn[k]).toFixed(1)), maxStepCm: +step.toFixed(2), maxAccCm: +acc.toFixed(2), onScreenPct: +(100 * on / Math.max(1, r.fr.length)).toFixed(0) }));
  if (process.env.SHOT) {
    for (const heavy of [0, 1]) {
      await page.waitForTimeout(1000);
      await page.evaluate((h) => window.__game.viewmodel.knifeSwing(!!h), heavy);
      for (let n = 0; n < 4; n++) { await page.waitForTimeout(heavy ? 150 : 70); await page.screenshot({ path: `${process.env.SHOT}_${heavy ? 'stab' : 'slash'}_${n}.png` }); }
    }
  }
} finally { await browser.close(); await server.close(); }

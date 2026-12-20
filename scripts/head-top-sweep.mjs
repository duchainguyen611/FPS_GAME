// Quét đỉnh đầu (lưới vật liệu "skin", không tính mũ) của mọi mô hình GLB qua nhiều khung Idle/Walk/Run.
// Chạy: node scripts/head-top-sweep.mjs   (in bảng ra console; chạy 2 lần --defend để có cả thief_xam_tro)
import { createServer } from 'vite';
import { chromium } from 'playwright';

const SIDE = process.argv.includes('--defend') ? 'defend' : 'attack';
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  await page.addInitScript((side) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side, quality: 'low', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
  }, SIDE);
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(2000);
  const rows = await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js');
    const g = window.__game, out = [];
    g.paused = true;
    for (const c of g.chars) {
      if (c === g.player) continue;
      const m = g.models.get(c.id);
      if (!m?.body || !m.mixer) continue;
      const body = m.body;
      const clips = m.mixer._root === body ? [...m.clips.values()].map((x) => x.full) : [];
      const mixer = new THREE.AnimationMixer(body);
      const skins = [];
      body.traverse((o) => { if (o.isSkinnedMesh && /skin/.test(o.material?.name ?? '')) skins.push(o); });
      const name = [];
      body.traverse((o) => { if (o.isSkinnedMesh && !name.length) name.push(o.name); });
      const res = {};
      for (const clip of clips) {
        if (!/^(Idle|Walk|Run)_/.test(clip.name)) continue;
        mixer.stopAllAction();
        const a = mixer.clipAction(clip); a.play();
        let max = -1;
        for (const f of [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875]) {
          mixer.setTime(clip.duration * f);
          body.updateMatrixWorld(true);
          const inv = new THREE.Matrix4().copy(body.parent.matrixWorld).invert();
          const v = new THREE.Vector3();
          for (const sm of skins) {
            sm.skeleton.update();
            const pos = sm.geometry.attributes.position;
            for (let i = 0; i < pos.count; i++) { sm.getVertexPosition(i, v); v.applyMatrix4(sm.matrixWorld).applyMatrix4(inv); if (v.y > max) max = v.y; }
          }
        }
        res[clip.name] = +max.toFixed(3);
        a.stop();
      }
      out.push({ id: c.id, side: c.side, mesh: name[0], res });
    }
    return out;
  });
  for (const r of rows) {
    const vals = Object.values(r.res);
    const worst = Object.entries(r.res).sort((a, b) => b[1] - a[1])[0];
    console.log(r.mesh, 'max', Math.max(...vals), 'min', Math.min(...vals), 'cao nhất ở', worst?.[0], JSON.stringify(r.res));
  }
} finally {
  await browser.close();
  await server.close();
}

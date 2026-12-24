// Đo khối đầu (đỉnh, đáy, rộng) của 15 nhân vật Tử chiến trong game — chỉ đo, không đổi gì.
// Chạy: node scripts/head-measure15.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'now';
// --try=<vị trí>:<ngang>,<cao> thử tỉ lệ đầu riêng cho một người trong hàng (không đổi game)
const tryArg = process.argv.find((x) => x.startsWith('--try='))?.slice(6) ?? null;
const dir = `production/qa/evidence/lineup15/${label}`;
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
  const page = await browser.newPage({ viewport: { width: 1800, height: 800 } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
  });
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#tab-fun'); await page.click('#deathmatch');
  await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.models.size >= 14, null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  const rows = await page.evaluate(async () => {
    const g = window.__game;
    const THREE = await import('/node_modules/three/build/three.module.js');
    const v = new THREE.Vector3(); const out = [];
    for (const c of g.chars) {
      const m = g.models.get(c.id); if (!m?.root) { out.push(['no-model', c.id, c.outfit]); continue; }
      m.root.updateMatrixWorld(true);
      const bb = { y0: 9, y1: -9, w: 0 }; let head = null; let base = c.pos;
      m.root.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, pos = o.geometry.attributes.position;
        const hi = o.skeleton.bones.findIndex((b) => b.name === 'Head'); head = o.skeleton.bones[hi];
        const xs = [];
        for (let i = 0; i < pos.count; i++) {
          if (si.getX(i) !== hi || sw.getX(i) < 0.5) continue;
          v.fromBufferAttribute(pos, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld);
          bb.y0 = Math.min(bb.y0, v.y - base.y); bb.y1 = Math.max(bb.y1, v.y - base.y); xs.push(v);
          xs.push(v.clone());
        }
        if (xs.length) { const hp = new THREE.Vector3(); head.getWorldPosition(hp); bb.w = Math.max(bb.w, ...xs.map((p) => Math.hypot(p.x - hp.x, p.z - hp.z) * 2)); }
      });
      let sw = false; m.root.traverse((o) => { if (o.isMesh && [].concat(o.material).some((x) => x.name === 'sleeve_badge')) sw = true; });
      out.push([c.outfit + (sw ? '-dn' : '-cu') + '#' + c.id, +bb.y0.toFixed(3), +bb.y1.toFixed(3), +(bb.y1 - bb.y0).toFixed(3), +bb.w.toFixed(3), c.crouchAmt.toFixed(1)]);
    }
    return out;
  });
  console.log('file | đáy đầu | đỉnh đầu | cao | rộng tối đa (đường chéo) | ngồi');
  for (const r of rows.sort()) console.log(r.join(' | '));
} finally { await browser.close(); await server.close(); }

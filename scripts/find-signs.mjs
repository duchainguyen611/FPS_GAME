// Tìm biển tên đường và băng rôn trong map (theo vùng UV của ảnh biển hiệu 2048 × 2048) rồi ghi danh sách góc nhìn
// cho look-many.mjs: node scripts/find-signs.mjs <map> <views.json>
// Biển tên đường: hàng y 1664–1728; băng rôn: y 1408–1664, nửa phải (x ≥ 1024). Mỗi mặt chữ → một góc nhìn cách 4,5 m.
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [map, outFile] = process.argv.slice(2);
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  await page.waitForTimeout(1500);
  const found = await page.evaluate(async () => {
    const g = window.__game;
    const THREE = await import((await (await fetch('/src/game/meshes.ts')).text()).match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
    const out = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes.uv) return;
      const mats = [].concat(o.material);
      const ok = (m) => m.name === 'sign' || m.name === 'hue-shop';
      if (!mats.some(ok)) return;
      const geo = o.geometry, pos = geo.attributes.position, uv = geo.attributes.uv, idx = geo.index;
      const groups = geo.groups.length ? geo.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
      for (const gr of groups) {
        const mat = mats[gr.materialIndex ?? 0] ?? mats[0];
        if (!ok(mat)) continue;
        const flip = mat.name === 'hue-shop';   // ảnh biển Huế dựng bằng canvas: v = 1 − y
        for (let t = gr.start; t < gr.start + gr.count; t += 3) {
          const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
          const u = (uv.getX(i0) + uv.getX(i1) + uv.getX(i2)) / 3, v = (uv.getY(i0) + uv.getY(i1) + uv.getY(i2)) / 3;
          const y = (flip ? 1 - v : v) * 2048, x = u * 2048;
          const kind = y > 1664 && y < 1728 ? 'plate' : y > 1408 && y < 1664 && x > 1024 && !flip ? 'banner' : null;
          if (!kind) continue;
          a.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
          n.subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)).normalize();
          out.push({ kind, p: [(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3], n: [n.x, n.y, n.z] });
        }
      }
    });
    return out;
  });
  // gộp tam giác cùng mặt chữ (cách < 1 m với biển, < 5 m với băng rôn, cùng hướng)
  const faces = [];
  for (const f of found) {
    const lim = f.kind === 'plate' ? 1 : 5;
    const hit = faces.find((q) => q.kind === f.kind && Math.hypot(q.p[0] - f.p[0], q.p[1] - f.p[1], q.p[2] - f.p[2]) < lim && q.n[0] * f.n[0] + q.n[1] * f.n[1] + q.n[2] * f.n[2] > 0.9);
    if (hit) { hit.k++; for (let i = 0; i < 3; i++) hit.s[i] += f.p[i]; hit.p = hit.s.map((s) => s / hit.k); }
    else faces.push({ ...f, k: 1, s: [...f.p] });
  }
  const views = faces.map((q, i) => {
    const d = q.kind === 'plate' ? 4.5 : 10;
    return { name: `${map}_${q.kind}${i + 1}`, e: [q.p[0] + q.n[0] * d, q.p[1] - (q.kind === 'plate' ? 0.8 : 2.8), q.p[2] + q.n[2] * d], t: q.p };
  });
  writeFileSync(outFile, JSON.stringify(views, null, 1));
  console.log(views.map((v) => `${v.name} at ${v.t.map((x) => x.toFixed(1)).join(',')}`).join('\n'));
} finally { await browser.close(); await server.close(); }

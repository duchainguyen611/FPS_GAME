// Đo va chạm dụng cụ gỡ (kìm / bộ gỡ) với thân bom + nắp của tay gỡ góc nhìn thứ nhất, theo tiến độ p (không cần quay).
// Chạy: node production/qa/tools/defuse-overlap-probe.mjs → in số khung chạm, p và kích thước khối chạm.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', map: 'hue', voice: 'off', music: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
await page.click('#play'); await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
const res = await page.evaluate(async () => {
  const { OBB } = await import('/node_modules/three/examples/jsm/math/OBB.js');
  const vm = window.__game.viewmodel, out = {};
  const obbs = (root, skip) => { const r = []; root.traverse((o) => { if (!o.isMesh || !o.visible || skip?.has(o)) return; o.geometry.computeBoundingBox(); const b = new OBB().fromBox3(o.geometry.boundingBox); b.applyMatrix4(o.matrixWorld); const s = new (o.geometry.boundingBox.max.constructor)(); o.geometry.boundingBox.getSize(s); r.push([b, s.toArray().map((v) => +v.toFixed(3)).join('x')]); }); return r; };
  for (const kit of [false, true]) {
    const dur = kit ? 5 : 10, hits = [];
    let n = 0;
    for (let p = 0; p <= 1; p += 0.001) {
      vm.animateDefuse(kit, p, p * dur, dur, 'police');
      const r = vm.defuse; r.g.updateMatrixWorld(true);
      const skip = new Set(); for (const w of r.wires) { w.a.traverse((o) => skip.add(o)); w.b.traverse((o) => skip.add(o)); }
      const A = obbs(kit ? r.kit : r.pliers), B = obbs(r.body, skip);
      n++;
      for (const [a, an] of A) for (const [b, bn] of B) if (a.intersectsOBB(b)) hits.push(`${p.toFixed(3)} ${an}×${bn}`);
    }
    out[kit ? 'kit' : 'pliers'] = { samples: n, hits: hits.length, first: hits.slice(0, 12), last: hits.slice(-4) };
  }
  return out;
});
console.log(JSON.stringify(res, null, 1));
await browser.close(); await server.close();

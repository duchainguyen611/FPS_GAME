// Quét lỗ đạn lơ lửng trên cả map: bắn tia vào mọi hộp va chạm (từ ngoài vào, nhiều hướng), xem chỗ đạn dừng có nằm
// trên hình thật không (có mặt tam giác trong ±0,3 m dọc tia — tầm Effects.impact dời lỗ đạn ra mặt hình).
// So trước (không đối chiếu hình) / sau. Chạy: node scripts/float-hole-scan.mjs [map...]
// → production/qa/evidence/bullet-shape/float-scan-<map>.json (các hộp còn lơ lửng nhiều nhất)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const maps = process.argv.length > 2 ? process.argv.slice(2) : ['hue', 'sai_gon', 'ha_noi'];
const dir = 'production/qa/evidence/bullet-shape';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  for (const map of maps) {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running && !!window.__game.effects.surfaces, null, { timeout: 120000 });
    const res = await page.evaluate(async () => {
      const g = window.__game, grid = g.effects.surfaces;
      const col = await import('/src/world/collision.ts');
      const THREE = await import((await (await fetch('/src/game/meshes.ts')).text()).match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
      let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
      const check = (b, o, d, a, z, n) => grid.shapeHit(b, o, d, a, z, n);
      const P = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3();
      const floating = (o, d, t) => { P.set(o.x + d.x * (t - 0.3), o.y + d.y * (t - 0.3), o.z + d.z * (t - 0.3)); D.set(d.x, d.y, d.z); return grid.along(P, D, 0.36, N) === null; };
      const boxes = g.boxes.filter((b) => !b.noShot && b.kind !== 'boundary');
      const out = { boxes: boxes.length, shots: 0, before: 0, after: 0, worst: [] };
      const per = new Map();
      for (const b of boxes) {
        for (let i = 0; i < 16; i++) {
          // Điểm ngẫu nhiên trên một mặt bên / mặt trên / mặt đáy của hộp, bắn từ ngoài vào
          const f = Math.floor(rnd() * 6), u = rnd(), v = rnd();
          const t = { x: b.minX + (b.maxX - b.minX) * u, y: b.minY + (b.maxY - b.minY) * v, z: b.minZ + (b.maxZ - b.minZ) * rnd() };
          const nrm = [[-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1], [0, 1, 0], [0, -1, 0]][f];
          if (f === 0) t.x = b.minX; if (f === 1) t.x = b.maxX; if (f === 2) t.z = b.minZ; if (f === 3) t.z = b.maxZ; if (f === 4) t.y = b.maxY; if (f === 5) t.y = b.minY;
          if (f === 5 && b.minY < 0.2) continue;
          const dist = 3 + rnd() * 10;
          const o = { x: t.x + nrm[0] * dist + (rnd() - 0.5) * 4, y: Math.max(0.4, t.y + nrm[1] * dist + (rnd() - 0.5) * 3), z: t.z + nrm[2] * dist + (rnd() - 0.5) * 4 };
          let d = { x: t.x - o.x, y: t.y - o.y, z: t.z - o.z }; const L = Math.hypot(d.x, d.y, d.z); d = { x: d.x / L, y: d.y / L, z: d.z / L };
          // Chỉ xét phát mà vật đầu tiên chạm (theo hộp) đúng là hộp này
          const pre = col.traceBullet(g.boxes, o, d, L + 2, 2.5);
          if (pre.stopHit?.box !== b && !pre.layers.some((l) => l.box === b)) continue;
          out.shots++;
          if (pre.stopHit?.box === b && floating(o, d, pre.stopT)) out.before++;
          const tr = col.traceBullet(g.boxes, o, d, L + 40, 2.5, check);
          if (tr.stopHit?.box && floating(o, d, tr.stopT)) {
            out.after++;
            const k = tr.stopHit.box, e = per.get(k) ?? { n: 0, kind: k.kind, box: [k.minX, k.minY, k.minZ, k.maxX, k.maxY, k.maxZ].map((x) => +x.toFixed(2)), checked: col.shapeChecked(k), hasShape: grid.hasShapeIn(k) };
            e.n++; per.set(k, e);
          }
        }
      }
      // Thời gian một viên đạn (tia dài 60 m qua bản đồ) có / không đối chiếu hình
      const rays = [];
      for (let i = 0; i < 4000; i++) { const a = rnd() * 6.283, e = (rnd() - 0.6) * 0.5; rays.push([{ x: (rnd() - 0.5) * 100, y: 1.6, z: (rnd() - 0.5) * 100 }, { x: Math.cos(a) * Math.cos(e), y: Math.sin(e), z: Math.sin(a) * Math.cos(e) }]); }
      let t0 = performance.now(); for (const [o, d] of rays) col.traceBullet(g.boxes, o, d, 60, 2.5); const plain = performance.now() - t0;
      t0 = performance.now(); for (const [o, d] of rays) col.traceBullet(g.boxes, o, d, 60, 2.5, check); const withShape = performance.now() - t0;
      out.usPerShot = { plain: +(plain / 4 ).toFixed(2), withShape: +(withShape / 4).toFixed(2) };
      out.worst = [...per.values()].sort((a, b) => b.n - a.n).slice(0, 40);
      return out;
    });
    console.log(map, JSON.stringify({ boxes: res.boxes, shots: res.shots, before: res.before, after: res.after, usPerShot: res.usPerShot }));
    console.log('  worst:', res.worst.slice(0, 12).map((w) => `${w.kind}${w.checked ? '*' : ''}${w.hasShape ? '' : '?'} ${w.n} [${w.box}]`).join('\n         '));
    writeFileSync(`${dir}/float-scan-${map}.json`, JSON.stringify(res, null, 1));
    await page.close();
  }
} finally { await browser.close(); await server.close(); }

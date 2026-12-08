// Xuất bản đồ đang dựng trong game (kể cả map Huế dựng bằng code) ra một file .glb để mở trong Blender / công cụ khác.
// Chạy: node scripts/export-map-glb.mjs [--map=hue] [--q=high] [--out=exports/map_hue.glb] [--no-collision]
//
// Mở game trong trình duyệt (vite dev), vào trận ở bản đồ đã chọn, đợi ảnh (biển hiệu, hàng hóa, bề mặt) tải xong,
// rồi dùng GLTFExporter của three xuất:
//   - node "Visual": toàn bộ hình bản đồ đúng như trong trận (trừ bầu trời; phần đổ bóng / hiệu ứng viết bằng shader riêng
//     như sương, mặt nước động, vân bề mặt không xuất được, chỉ còn màu / ảnh gốc);
//   - node "Collision": mỗi hộp va chạm là một khối hộp tên `col_<loại>_<số>` (ẩn đi trong Blender nếu không cần).
// Toạ độ: 1 đơn vị = 1 m, trục Y hướng lên (chuẩn glTF).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const map = arg('map', 'hue');
const quality = arg('q', 'high');
const out = arg('out', `exports/map_${map}.glb`);
const collision = !process.argv.includes('--no-collision');

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
if (!browser) throw new Error('Không mở được trình duyệt (cài: npx playwright install chromium)');
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  await page.addInitScript(([m, q]) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: q, map: m, difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
  }, [map, quality]);
  await page.goto(base + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(4000);   // ảnh biển hiệu / hàng hóa / bề mặt tải xong

  const b64 = await page.evaluate(async (withCollision) => {
    const { GLTFExporter } = await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
    const g = window.__game;
    const root = g.mapRoot;
    // Bản sao không có bầu trời; giữ nguyên vật liệu / ảnh
    const visual = root.clone(true);
    visual.name = 'Visual';
    visual.traverse((o) => { if (o.name === 'sky') o.visible = false; });
    const group = new (visual.constructor)();   // Object3D / Group cùng bản three với game
    group.name = 'Map';
    group.add(visual);
    if (withCollision) {
      // Lấy lớp Mesh / vật liệu từ chính cảnh của game (cùng bản three, không nạp thêm bản khác)
      const anyMesh = visual.getObjectByProperty('type', 'Mesh');
      const Mesh = anyMesh.constructor;
      const col = new (visual.constructor)();
      col.name = 'Collision';
      const MatCtor = anyMesh.material.constructor;
      const mat = new MatCtor({ color: 0xff3355, transparent: true, opacity: 0.35 });
      mat.name = 'collision';
      g.map.boxes.forEach((b, i) => {
        if (b.kind === 'boundary') return;
        const w = b.maxX - b.minX, h = b.maxY - b.minY, d = b.maxZ - b.minZ;
        // Hộp 8 đỉnh, 12 tam giác
        const geo = anyMesh.geometry.clone();
        for (const k of Object.keys(geo.attributes)) geo.deleteAttribute(k);
        geo.setIndex(null); geo.clearGroups();
        const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2, z0 = -d / 2, z1 = d / 2;
        const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
        const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]];
        const pos = [];
        for (const t of f) for (const k of t) pos.push(...v[k]);
        const Attr = anyMesh.geometry.getAttribute('position').constructor;
        geo.setAttribute('position', new Attr(new Float32Array(pos), 3));
        geo.computeVertexNormals();
        const m = new Mesh(geo, mat);
        m.name = `col_${b.kind ?? 'solid'}_${i}`;
        m.position.set((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2);
        col.add(m);
      });
      group.add(col);
    }
    const res = await new GLTFExporter().parseAsync(group, { binary: true, onlyVisible: true, maxTextureSize: 2048 });
    const bytes = new Uint8Array(res);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }, collision);

  mkdirSync(dirname(out), { recursive: true });
  const buf = Buffer.from(b64, 'base64');
  writeFileSync(out, buf);
  console.log(`Đã xuất ${out} (${(buf.length / 1048576).toFixed(1)} MB)`);
} finally {
  await browser.close();
  await server.close();
}

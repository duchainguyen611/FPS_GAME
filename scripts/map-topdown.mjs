// Chụp bản đồ nhìn thẳng từ trên xuống (camera trực giao), để thiết kế / duyệt bố cục.
// Chạy: node scripts/map-topdown.mjs <nhãn> [--map=pho_cho] [--size=1600] [--boxes]
//   --boxes: vẽ đè hộp va chạm (màu theo độ cao mặt trên) và khu bom / điểm xuất phát lên ảnh.
// Ảnh ra: production/qa/evidence/map/<nhãn>/<map>_topdown.png (Bắc / −Z ở trên, +X sang phải).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const label = process.argv[2] ?? 'topdown';
const map = process.argv.find((a) => a.startsWith('--map='))?.slice(6) ?? 'pho_cho';
const size = Number(process.argv.find((a) => a.startsWith('--size='))?.slice(7) ?? 1600);
const boxes = process.argv.includes('--boxes');
const dir = `production/qa/evidence/map/${label}`;
mkdirSync(dir, { recursive: true });

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
if (!browser) throw new Error('Không mở được trình duyệt');
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.addInitScript((m) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'medium', map: m, voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
  }, map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps { display: none !important; }' });
  await page.waitForTimeout(2000);
  const info = await page.evaluate((drawBoxes) => {
    const g = window.__game, m = g.map;
    // Camera phối cảnh rất cao, góc rất hẹp: gần như trực giao (lệch < 1% ở mép)
    const half = m.size / 2, cx = m.origin + half, H = 3000;
    const cam = g.camera.clone();
    cam.fov = (2 * Math.atan(half / H) * 180) / Math.PI;
    cam.aspect = 1; cam.near = H - 60; cam.far = H + 60;
    cam.position.set(cx, H, cx);
    cam.up.set(0, 0, -1);
    cam.lookAt(cx, 0, cx);
    cam.updateProjectionMatrix();
    // Ẩn nhân vật, tay súng; tắt sương để thấy rõ
    for (const c of g.chars) { const md = g.models?.get?.(c.id); if (md) md.root.visible = false; }
    const fog = g.scene.fog; g.scene.fog = null;
    g.render = () => {};
    g.renderer.setPixelRatio(1);
    g.renderer.setSize(innerWidth, innerHeight, false);
    g.renderer.render(g.scene, cam);
    g.scene.fog = fog;
    // Lớp vẽ đè: hộp va chạm, khu bom, điểm xuất phát
    const ov = document.createElement('canvas');
    ov.width = ov.height = innerWidth;
    ov.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99;pointer-events:none';
    document.body.appendChild(ov);
    const x2 = ov.getContext('2d'), s = innerWidth / m.size;
    const X = (x) => (x - m.origin) * s, Z = (z) => (z - m.origin) * s;
    if (drawBoxes) {
      for (const b of m.boxes) {
        if (b.kind === 'boundary') continue;
        const t = Math.max(0, Math.min(1, (b.maxY + 2) / 8));
        x2.strokeStyle = `hsla(${240 - t * 240}, 90%, 50%, 0.8)`;
        x2.lineWidth = 1;
        x2.strokeRect(X(b.minX), Z(b.minZ), (b.maxX - b.minX) * s, (b.maxZ - b.minZ) * s);
      }
      for (const k of m.sites) {
        const r = m.bombsites[k];
        x2.strokeStyle = '#ff2020'; x2.lineWidth = 3;
        x2.strokeRect(X(r.minX), Z(r.minZ), (r.maxX - r.minX) * s, (r.maxZ - r.minZ) * s);
      }
      for (const [side, col] of [['attack', '#ffb020'], ['defend', '#20a0ff']]) for (const p of m.spawns[side]) {
        x2.fillStyle = col; x2.beginPath(); x2.arc(X(p.x), Z(p.z), 6, 0, 7); x2.fill();
      }
    }
    // Lưới toạ độ mỗi 20 m
    x2.font = '12px sans-serif'; x2.fillStyle = '#fff'; x2.strokeStyle = 'rgba(255,255,255,0.25)'; x2.lineWidth = 1;
    for (let v = Math.ceil(m.origin / 20) * 20; v <= m.origin + m.size; v += 20) {
      x2.beginPath(); x2.moveTo(X(v), 0); x2.lineTo(X(v), ov.height); x2.moveTo(0, Z(v)); x2.lineTo(ov.width, Z(v)); x2.stroke();
      x2.fillText(String(v), X(v) + 2, 12); x2.fillText(String(v), 2, Z(v) - 2);
    }
    return { origin: m.origin, size: m.size, boxes: m.boxes.length };
  }, boxes);
  await page.screenshot({ path: `${dir}/${map}_topdown${boxes ? '_boxes' : ''}.png` });
  console.log(JSON.stringify(info));
} finally {
  await browser.close();
  await server.close();
  if (errors.length) console.log(errors.join('\n'));
}

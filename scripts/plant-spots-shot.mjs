// Chụp từng khu bom nhìn từ trên xuống, vẽ chỗ đặt bom khuất (src/ai/tactics/hiddenPlant.ts):
//   chấm xanh dương: điểm lối vào của phe Thủ · ô màu: số điểm lối vào nhìn thấy người đặt bom (xanh lá = khuất, đỏ = lộ)
//   X trắng: điểm đặt mặc định cũ của bản đồ · vòng vàng: các chỗ khuất được chọn ngẫu nhiên trong đó.
// Chạy: node scripts/plant-spots-shot.mjs [--map=hue] → production/qa/evidence/plant-spots/<map>_<khu>.png
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const map = process.argv.find((a) => a.startsWith('--map='))?.slice(6) ?? 'hue';
const dir = 'production/qa/evidence/plant-spots';
mkdirSync(dir, { recursive: true });
const SIZE = 900;

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử trình duyệt khác */ }
}
if (!browser) throw new Error('Không mở được trình duyệt');
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.addInitScript((m) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'medium', map: m, voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
  }, map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps { display: none !important; }' });
  await page.waitForTimeout(1500);
  const sites = await page.evaluate(() => window.__game.map.sites);
  for (const site of sites) {
    await page.evaluate(async (site) => {
      const g = window.__game, m = g.map;
      const hp = await import('/src/ai/tactics/hiddenPlant.ts');
      const spots = hp.hiddenPlantFor(m, g.nav)[site] ?? [];
      const threats = hp.defenderApproaches(m, g.nav, site);
      const r = m.bombsites[site];
      const cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2;
      const half = Math.max(r.maxX - r.minX, r.maxZ - r.minZ) / 2 + 26, H = 3000;
      const cam = g.camera.clone();
      cam.fov = (2 * Math.atan(half / H) * 180) / Math.PI;
      cam.aspect = 1; cam.near = H - 80; cam.far = H + 80;
      cam.position.set(cx, H, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz); cam.updateProjectionMatrix();
      for (const c of g.chars) { const md = g.models?.get?.(c.id); if (md) md.root.visible = false; }
      const fog = g.scene.fog; g.scene.fog = null;
      g.render = () => {};
      g.renderer.setPixelRatio(1); g.renderer.setSize(innerWidth, innerHeight, false);
      g.renderer.render(g.scene, cam);
      g.scene.fog = fog;
      document.getElementById('ps-ov')?.remove();
      const ov = document.createElement('canvas');
      ov.id = 'ps-ov'; ov.width = ov.height = innerWidth;
      ov.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99;pointer-events:none';
      document.body.appendChild(ov);
      const x2 = ov.getContext('2d'), s = innerWidth / (half * 2);
      const X = (x) => (x - (cx - half)) * s, Z = (z) => (z - (cz - half)) * s;
      const maxSeen = Math.max(1, ...spots.map((p) => p.seen));
      for (const p of spots) {
        const t = Math.min(1, p.seen / maxSeen);
        x2.fillStyle = `hsla(${120 - t * 120}, 90%, 45%, 0.55)`;
        x2.fillRect(X(p.x - 0.5), Z(p.z - 0.5), s, s);
      }
      x2.strokeStyle = '#ff2020'; x2.lineWidth = 3;
      x2.strokeRect(X(r.minX), Z(r.minZ), (r.maxX - r.minX) * s, (r.maxZ - r.minZ) * s);
      for (const t of threats) { x2.fillStyle = '#1e90ff'; x2.beginPath(); x2.arc(X(t.x), Z(t.z), 5, 0, 7); x2.fill(); }
      x2.strokeStyle = '#fff'; x2.lineWidth = 3;
      for (const p of m.plantSpots[site]) { const a = X(p.x), b = Z(p.z); x2.beginPath(); x2.moveTo(a - 7, b - 7); x2.lineTo(a + 7, b + 7); x2.moveTo(a + 7, b - 7); x2.lineTo(a - 7, b + 7); x2.stroke(); }
      const best = spots[0]?.score ?? 0;
      x2.strokeStyle = '#ffd400'; x2.lineWidth = 3;
      for (const p of spots.filter((q) => q.score <= best + 0.5).slice(0, 3)) { x2.beginPath(); x2.arc(X(p.x), Z(p.z), 11, 0, 7); x2.stroke(); }
      x2.font = 'bold 20px sans-serif'; x2.fillStyle = '#fff'; x2.strokeStyle = '#000'; x2.lineWidth = 4;
      const label = `${m.id} · khu ${site} · Bắc ở trên`;
      x2.strokeText(label, 12, 28); x2.fillText(label, 12, 28);
    }, site);
    await page.screenshot({ path: `${dir}/${map}_${site}.png` });
  }
  console.log(`Đã chụp ${sites.length} khu → ${dir}/${map}_*.png`);
} finally {
  await browser.close();
  await server.close();
  if (errors.length) console.log(errors.join('\n'));
}

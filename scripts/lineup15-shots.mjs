// Ảnh xếp hàng toàn bộ nhân vật trận Tử chiến (15 người: 10 cảnh sát + 5 khủng bố) để so tỉ lệ.
// Chạy: node scripts/lineup15-shots.mjs [nhãn] → production/qa/evidence/lineup15/<nhãn>/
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
  for (const view of ['truoc', 'cheo']) {
    const data = await page.evaluate(async ([view, tryArg]) => {
      const g = window.__game;
      const THREE = await import('/node_modules/three/build/three.module.js');
      const list = [...g.chars].sort((a, b) => (a.outfit ?? '').localeCompare(b.outfit ?? '') || a.id - b.id);
      // Người chơi không có mô hình người thứ ba → dựng tạm một cái bằng chính lớp của game
      const { GlbCharacterModel } = await import('/src/game/glbCharacter.ts');
      const roots = list.map((c) => {
        let m = g.models.get(c.id);
        if (!m) { m = new GlbCharacterModel(c.id); m.update(c, 1, 0.016, g.time ?? 0); }
        return m.root;
      }).filter(Boolean);
      // Sân khấu riêng nền trơn (không có map che), đứng hàng ngang cách nhau 0,9 m
      const stage = new THREE.Scene();
      stage.background = new THREE.Color(0x24303f);
      stage.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2));
      const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 6, 8); stage.add(sun);
      if (tryArg) {
        const [i, rest] = tryArg.split(':'); const [w, h] = rest.split(',').map(Number);
        roots[+i]?.getObjectByName('Head')?.scale.set(w, h, w);
      }
      const parents = roots.map((r) => r.parent);
      roots.forEach((r, i) => { stage.add(r); r.visible = true; r.position.set((i - (roots.length - 1) / 2) * 0.9, 0, 0); r.rotation.set(0, Math.PI, 0); r.updateMatrixWorld(true); });
      const cam = new THREE.PerspectiveCamera(30, 1800 / 800, 0.05, 400);
      const yaw = view === 'truoc' ? 0 : 0.5;
      cam.position.set(Math.sin(yaw) * 13, 1.0, Math.cos(yaw) * 13);
      cam.lookAt(0, 0.95, 0);
      cam.layers.enableAll();
      g.renderer.render(stage, cam);
      const out = g.renderer.domElement.toDataURL('image/png');
      roots.forEach((r, i) => parents[i]?.add(r));
      return out;
    }, [view, tryArg]);
    writeFileSync(`${dir}/${view}.png`, Buffer.from(data.split(',')[1], 'base64'));
  }
  console.log('Đã chụp vào', dir);
} finally {
  await browser?.close();
  await server.close();
}

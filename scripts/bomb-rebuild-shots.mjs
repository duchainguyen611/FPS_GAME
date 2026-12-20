// Chụp so sánh quả bom dựng lại (bom_v2.glb) với bản gốc: cận cảnh 3 góc, bom vừa đặt trong map (2 khoảng cách),
// bom rơi trên đất đầu vòng, ba lô bom trên lưng nhân vật.
// Chạy: node scripts/bomb-rebuild-shots.mjs <before|after> <on|off> → production/qa/evidence/bomb-rebuild/<tag>/
// off ghi localStorage 'diem-nong-bomb-v2' = 'off' để tải bom.glb gốc (cờ ở src/game/assets.ts).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [tag = 'after', v2 = 'on'] = process.argv.slice(2);
const dir = `production/qa/evidence/bomb-rebuild/${tag}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
  await page.addInitScript((v2) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' }));
    localStorage.setItem('diem-nong-bomb-v2', v2);
  }, v2);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running && window.__game.bomb.state === 'dropped', null, { timeout: 60000 });
  await page.waitForTimeout(1500);

  // Cận cảnh mô hình (cùng ánh sáng cho cả hai bản)
  const shots = await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js');
    const { RoomEnvironment } = await import('/node_modules/three/examples/jsm/environments/RoomEnvironment.js');
    const { weaponModel } = await import('/src/game/assets.ts');
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(1400, 900, false); r.setClearColor(0x6b6f75); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    const sc = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.6;
    sc.add(new THREE.HemisphereLight(0xffffff, 0x555048, 0.8));
    const k = new THREE.DirectionalLight(0xffffff, 2.4); k.position.set(-1, 1.4, 0.8); sc.add(k);
    const m = weaponModel('bom'); sc.add(m);
    const cam = new THREE.PerspectiveCamera(30, 1400 / 900, 0.01, 20);
    const out = [];
    for (const [x, y, z] of [[0.38, 0.42, 0.5], [0, 0.62, 0.05], [-0.45, 0.2, -0.3]]) {
      cam.position.set(x, y, z); cam.lookAt(0, 0.045, 0); r.render(sc, cam); out.push(r.domElement.toDataURL('image/png'));
    }
    return out;
  });
  for (const [i, n] of ['close_34', 'close_top', 'close_back'].entries()) writeFileSync(`${dir}/${n}.png`, Buffer.from(shots[i].split(',')[1], 'base64'));

  // Bom rơi trên đất đầu vòng: đưa người chơi lùi 1,6 m nhìn xuống bom
  const look = async (dist, pitch, name) => {
    await page.evaluate(([dist, pitch]) => {
      const g = window.__game, p = g.player, b = g.bomb.pos;
      p.pos.set(b.x, p.pos.y, b.z + dist); p.yaw = 0; p.pitch = pitch;
    }, [dist, pitch]);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${dir}/${name}.png` });
  };
  await look(2.4, -0.5, 'ground_dropped');
  // Bom đã đặt (presentPlant): đặt ngay chỗ bom rơi, nhìn từ gần và xa
  await page.evaluate(() => {
    const g = window.__game, p = g.player;
    for (const it of g.ground.items ?? []) if (it.w.def.kind === 'bomb' && it.mesh) it.mesh.visible = false;
    g.presentPlant({ yaw: 0.5 }, g.bomb.pos.clone(), 'A');
  });
  await look(0.9, -0.95, 'planted_near');
  await look(2.6, -0.5, 'planted_far');
  // Ba lô bom trên lưng một bot cùng phe
  const ok = await page.evaluate(() => {
    const g = window.__game, p = g.player;
    const b = g.chars.find((c) => c !== p && c.team === p.team && c.alive);
    if (!b) return false;
    p.pos.set(b.pos.x, p.pos.y, b.pos.z + 1.3); p.yaw = 0; p.pitch = -0.25;
    b.hasBomb = true; b.yaw = 0;
    return true;
  });
  if (ok) { await page.waitForTimeout(900); await page.screenshot({ path: `${dir}/backpack.png` }); }
  await page.close();
} finally { await browser?.close(); await server.close(); }
console.log('xong', dir);

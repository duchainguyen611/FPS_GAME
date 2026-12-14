// Chụp icon cửa hàng (colorIconUrl, chụp từ mô hình đã sơn) cạnh mô hình 3D nhìn nghiêng để so: phải giống nhau.
// Chạy: node scripts/gun-paint-shots.mjs → production/qa/evidence/gun-paint/guns.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/gun-paint';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.waitForTimeout(2000);
  const html = await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js');
    const { weaponModel, weaponFile } = await import('/src/game/assets.ts');
    const { GUN_PAINT } = await import('/src/game/gunPaint.ts');
    const { colorIconUrl } = await import('/src/game/weaponIcons.ts');
    const { WEAPONS } = await import('/src/game/weapons.ts');
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.setSize(420, 150, false); r.setClearColor(0, 0); r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x555048, 1.6));
    const k = new THREE.DirectionalLight(0xffffff, 2.2); k.position.set(-1, 1.2, 0.6); sc.add(k);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
    let cells = '';
    for (const id of Object.keys(WEAPONS).filter((w) => GUN_PAINT[weaponFile(w)])) {
      const o = weaponModel(id);
      let img = '';
      if (o) {
        sc.add(o); o.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(o, true), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
        const half = Math.max(s.z / 2, (s.y / 2) * 2.8) * 1.08;
        cam.left = -half; cam.right = half; cam.top = half / 2.8; cam.bottom = -half / 2.8;
        cam.position.set(c.x - 10, c.y + 1.5, c.z); cam.lookAt(c); cam.updateProjectionMatrix();
        r.render(sc, cam); img = r.domElement.toDataURL(); sc.remove(o);
      }
      cells += `<div class="c"><b>${WEAPONS[id].name}</b><div class="i"><img src="${colorIconUrl(id)}"></div><img src="${img}"></div>`;
    }
    return cells;
  });
  await page.setContent(`<style>body{background:#1d1f24;margin:8px;font:13px sans-serif;color:#ddd;display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
    .c{background:#2a2c33;padding:4px;display:grid;grid-template-columns:1fr 1.4fr;align-items:center;gap:4px}.c b{grid-column:1/3}
    .i img{max-width:100%;max-height:60px}.c img{width:100%}</style>${html}`);
  await page.screenshot({ path: `${dir}/guns.png`, fullPage: true });
} finally { await browser.close(); await server.close(); }

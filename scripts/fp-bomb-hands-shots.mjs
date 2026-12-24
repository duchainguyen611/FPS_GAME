// Ảnh tay cầm bom góc nhìn thứ nhất: node scripts/fp-bomb-hands-shots.mjs <nhãn> [attack|defend] [list]
// → production/qa/evidence/fp-bomb-hands/<nhãn>/  (chạy từ gốc repo)
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const label = process.argv[2] ?? 'moi';
const side = process.argv[3] ?? 'attack';
const only = (process.argv[4] ?? 'cam,dat,go,nem').split(',');
const P = `production/qa/evidence/fp-bomb-hands/${label}`;
mkdirSync(P, { recursive: true });
// hmr tắt: agent khác sửa mã giữa chừng thì trang không tự tải lại
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const errs = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); if (m.text().startsWith('DBG')) console.log(m.text()); });
  await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 })), side);
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(async () => {
    const g = window.__game;
    g.updateActions = () => {};
    g.bots.length = 0;
    const { newWeapon } = await import('/src/game/character.ts');
    window.__bomb = newWeapon('bom');
    window.__pinFn = null;
    const loop = () => { try { window.__pinFn?.(g); } catch (e) { console.error(String(e)); } requestAnimationFrame(loop); };
    loop();
  });
  const shoot = async (name) => { await page.waitForTimeout(300); await page.screenshot({ path: `${P}/${name}.png` }); console.log('chụp', name); };
  const pct = (f) => String(Math.round(f * 100)).padStart(2, '0');
  await page.evaluate(() => { const p = window.__game.player; p.slots.bomb = window.__bomb; p.current = 'bomb'; p.pitch = -0.15; });
  await page.waitForTimeout(800);
  const pin = (kind, f, kit) => page.evaluate(([kind, f, kit]) => {
    window.__pinFn = (g) => { const p = g.player; const d = kind === 'plant' ? 3 : kit ? 5 : 10; p.kit = kit; g.viewmodel.bombThrow = -1; p.current = kind === 'plant' ? 'bomb' : 'knife'; p.action = { kind, start: g.time - d * f, end: g.time + d * (1 - f) }; p.vel.x = p.vel.z = 0; };
  }, [kind, f, kit]);
  if (only.includes('cam')) {
    await page.evaluate(() => { window.__pinFn = (g) => { g.player.action = null; g.player.current = 'bomb'; g.player.vel.x = g.player.vel.z = 0; g.viewmodel.bombThrow = -1; }; });
    await shoot('cam');
  }
  if (only.includes('dat')) for (const f of [0.08, 0.2, 0.3, 0.5, 0.75, 0.93, 0.99]) { await pin('plant', f, false); await shoot(`dat_${pct(f)}`); }
  if (only.includes('go')) for (const kit of [false, true]) for (const f of [0.04, 0.12, 0.3, 0.5, 0.7, 0.98]) { await pin('defuse', f, kit); await shoot(`go_${kit ? 'bo' : 'kim'}_${pct(f)}`); }
  // 'nhip': khung sát nhau trong một nhịp gõ phím và một lần cắt dây; 'huy': huỷ đặt / gỡ giữa chừng (giữa lúc tay về)
  if (only.includes('nhip')) {
    for (const [n, f] of [['ren', 0.537], ['an', 0.574], ['nha', 0.592]]) { await pin('plant', f, false); await shoot(`go_phim_${n}`); }
    for (const [n, f] of [['an', 0.49], ['vat', 0.559], ['vat2', 0.61]]) { await pin('defuse', f, true); await shoot(`bo_${n}`); }
    for (const [n, f] of [['do', 0.30], ['bop', 0.358], ['dut', 0.366], ['giat', 0.38]]) { await pin('defuse', f, false); await shoot(`cat_${n}`); }
  }
  if (only.includes('huy')) for (const kind of ['plant', 'defuse']) {
    await pin(kind, 0.5, false); await page.waitForTimeout(500);
    await page.evaluate((kind) => { window.__pinFn = (g) => { const p = g.player; p.action = null; p.current = kind === 'plant' ? 'bomb' : 'knife'; p.vel.x = p.vel.z = 0; }; }, kind);
    await page.waitForTimeout(90); await page.screenshot({ path: `${P}/huy_${kind}_90ms.png` });
    await page.waitForTimeout(400); await page.screenshot({ path: `${P}/huy_${kind}_490ms.png` }); console.log('chụp huỷ', kind);
  }
  if (only.includes('nem')) for (const f of [0.2, 0.45, 0.7]) {
    await page.evaluate((f) => { window.__pinFn = (g) => { const p = g.player; p.action = null; p.current = 'bomb'; p.vel.x = p.vel.z = 0; g.viewmodel.bombThrow = f; }; }, f);
    await shoot(`nem_${pct(f)}`);
  }
  // 'ben': nhìn ngang / từ dưới (camera phụ trong hệ camera tay súng, vẽ thẳng không hậu kỳ) để soi ngón chạm vật
  if (only.includes('ben')) {
    const side = async (name, t) => {
      // phải, trái, trên xuống, trước nhìn lại
      const views = [[0.55, -0.12, t[2] + 0.02], [-0.5, -0.12, t[2] + 0.02], [t[0] + 0.02, t[1] + 0.5, t[2] + 0.06], [t[0], t[1] + 0.04, t[2] - 0.6]];
      const urls = await page.evaluate(async ([views, t]) => {
        const THREE = await import('/node_modules/.vite/deps/three.js');
        const g = window.__game, r = g.renderer, cam = g.vmCamera;
        cam.updateMatrixWorld(true);
        const size = r.getSize(new THREE.Vector2());
        return views.map((v) => {
          const c = new THREE.PerspectiveCamera(32, size.x / size.y, 0.005, 10);
          c.position.copy(cam.localToWorld(new THREE.Vector3(...v)));
          c.up.set(0, 1, 0).transformDirection(cam.matrixWorld);
          if (Math.abs(v[1] - t[1]) > 0.3) c.up.set(0, 0, -1).transformDirection(cam.matrixWorld);   // nhìn từ trên: phía trước lên trên ảnh
          c.lookAt(cam.localToWorld(new THREE.Vector3(...t)));
          c.updateMatrixWorld(true);
          r.setRenderTarget(null);
          r.setClearColor(0x000000, 1);
          r.clear(true, true, true);   // trình vẽ của game không tự xoá (autoClear tắt) → xoá tay giữa các góc nhìn
          r.render(g.vmScene, c);
          return r.domElement.toDataURL('image/png');
        });
      }, [views, t]);
      const { writeFileSync } = await import('node:fs');
      urls.forEach((u, i) => writeFileSync(`${P}/ben_${name}_${i}.png`, Buffer.from(u.split(',')[1], 'base64')));
      console.log('chụp ngang', name);
    };
    await page.evaluate(() => { window.__pinFn = (g) => { g.player.action = null; g.player.current = 'bomb'; g.player.vel.x = g.player.vel.z = 0; g.viewmodel.bombThrow = -1; }; });
    await page.waitForTimeout(400); await side('cam', [0.06, -0.21, -0.52]);
    await pin('plant', 0.5, false); await page.waitForTimeout(400); await side('dat50', [0.0, -0.24, -0.64]);
    await pin('plant', 0.1, false); await page.waitForTimeout(400); await side('dat10', [0.03, -0.23, -0.58]);
    await pin('defuse', 0.3, false); await page.waitForTimeout(400); await side('kim30', [0.0, -0.24, -0.62]);
    await pin('defuse', 0.5, true); await page.waitForTimeout(400); await side('bo50', [0.05, -0.24, -0.6]);
  }
  console.log('lỗi console', errs.length, JSON.stringify(errs.slice(0, 5)));
} finally { await browser.close(); await server.close(); }

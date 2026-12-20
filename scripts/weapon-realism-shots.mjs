// Chụp so sánh bản nâng cấp chân thực của một khẩu súng: góc nhìn thứ nhất cả hai phe (đứng yên + đang kiểm súng)
// và cận cảnh mô hình người thứ ba (nghiêng + 3/4) dưới cùng một ánh sáng.
// Chạy: node scripts/weapon-realism-shots.mjs <before|after> [súng=ak47] [v2=on|off]
// → production/qa/evidence/weapon-realism-<súng>/<before|after>/
// v2=off ghi localStorage 'diem-nong-gun-v2' = 'off' để tải mô hình gốc (cờ ở assets.ts).
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [tag = 'after', gun = 'ak47', v2 = 'on'] = process.argv.slice(2);
const dir = `production/qa/evidence/weapon-realism-${gun}/${tag}`;
mkdirSync(dir, { recursive: true });
// Lựu đạn: tên file luu_no ↔ mã vũ khí luuNo
// SUPP_OFF=1: chụp trạng thái đã tháo giảm thanh (usp_s, m4a1s)
const suppOff = process.env.SUPP_OFF === '1';
const id = { luu_no: 'luuNo', luu_chop: 'luuChop', luu_khoi: 'luuKhoi', luu_chay: 'luuChay', luu_moi: 'luuMoi' }[gun] ?? gun;
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  for (const side of ['attack', 'defend']) {
    const team = side === 'attack' ? 'thief' : 'police';
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.addInitScript(({ side, v2 }) => {
      localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' }));
      localStorage.setItem('diem-nong-gun-v2', v2);
    }, { side, v2 });
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    await page.evaluate(async (gun) => {
      const g = window.__game, me = g.player;
      const mod = await import('/src/game/character.ts');
      const w = mod.newWeapon(gun.id); if (gun.off) w.suppressorOff = true; me.slots[w.def.slot] = w;
      me.switchTo(w.def.slot, g.time);
    }, { id, off: suppOff });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${dir}/fp_${team}_idle.png` });
    await page.evaluate(() => window.__game.viewmodel.inspect());
    await page.waitForTimeout(1100);
    await page.screenshot({ path: `${dir}/fp_${team}_inspect.png` });
    // Bắn: vài phát liên tiếp, chụp giữa clip Fire
    await page.waitForTimeout(1800);
    await page.evaluate(() => window.__game.viewmodel.onShot());
    await page.waitForTimeout(70);
    await page.screenshot({ path: `${dir}/fp_${team}_fire.png` });
    // Nạp đạn: chụp ở 25 %, 50 %, 75 % thời gian nạp (băng đạn có xuyên tay không)
    await page.waitForTimeout(600);
    const rt = await page.evaluate(() => { const g = window.__game, me = g.player; if (!(me.weapon.def.mag > 0)) return 0.4; me.weapon.mag = 5; me.startReload(g.time); return me.weapon.def.reloadTime; });
    let prev = 0;
    for (const f of [0.25, 0.5, 0.75]) {
      await page.waitForTimeout((f * rt - prev) * 1000); prev = f * rt;
      await page.screenshot({ path: `${dir}/fp_${team}_reload_${Math.round(f * 100)}.png` });
    }
    await page.waitForTimeout((rt - prev) * 1000 + 600);
    // FOV 60 / 110 và vị trí tay súng (giữa, phải, gần): game không có chế độ cầm tay trái
    if (side === 'attack') for (const [n, st] of [['fov60', { fov: 60 }], ['fov110', { fov: 110 }], ['vm_center_near', { vmX: 'center', vmZ: 'near' }], ['vm_right_near', { vmX: 'right', vmZ: 'near' }]]) {
      await page.evaluate((st) => { const g = window.__game; Object.assign(g.settings, st); g.camera.fov = g.settings.fov; g.camera.updateProjectionMatrix(); g.applySettings?.(g.settings); }, st);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${dir}/fp_${team}_${n}.png` });
      await page.evaluate(() => window.__game.viewmodel.inspect());
      await page.waitForTimeout(1100);
      await page.screenshot({ path: `${dir}/fp_${team}_${n}_inspect.png` });
      await page.waitForTimeout(1700);
    }
    if (side === 'attack') {
      // Cận cảnh mô hình người thứ ba (đã sơn), nền xám trung tính, môi trường phòng để thấy kim loại / độ nhám
      const url = await page.evaluate(async (gun) => {
        const THREE = await import('/node_modules/.vite/deps/three.js');
        const { RoomEnvironment } = await import('/node_modules/three/examples/jsm/environments/RoomEnvironment.js');
        const { weaponModel, showSuppressor } = await import('/src/game/assets.ts');
        const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        r.setSize(1400, 900, false); r.setClearColor(0x6b6f75); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
        const sc = new THREE.Scene();
        const pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.6;
        sc.add(new THREE.HemisphereLight(0xffffff, 0x555048, 0.8));
        const k = new THREE.DirectionalLight(0xffffff, 2.4); k.position.set(-1, 1.4, 0.8); sc.add(k);
        const m = weaponModel(gun.id); if (gun.off) showSuppressor(m, gun.id, true); sc.add(m);
        const cam = new THREE.PerspectiveCamera(30, 1400 / 900, 0.01, 20);
        const shots = [];
        for (const [x, y, z, h] of [[1.15, 0.12, 0.12, 600], [0.75, 0.35, 0.85, 700], [0.42, 0.1, 0.5, 900]]) {
          r.setSize(1400, h, false); cam.aspect = 1400 / h; cam.updateProjectionMatrix();
          cam.position.set(x, y, z); cam.lookAt(0, -0.02, z === 0.55 ? 0.3 : 0.12);
          r.render(sc, cam); shots.push(r.domElement.toDataURL('image/png'));
        }
        return shots;
      }, { id, off: suppOff });
      const icon = await page.evaluate(async (gun) => (await import('/src/game/weaponIcons.ts')).colorIconUrl(gun), id);
      if (icon) { const { writeFileSync } = await import('node:fs'); writeFileSync(`${dir}/shop_icon.png`, Buffer.from(icon.split(',')[1], 'base64')); }
      for (const [i, n] of ['tp_side', 'tp_34', 'tp_close_handguard'].entries()) {
        const { writeFileSync } = await import('node:fs');
        writeFileSync(`${dir}/${n}.png`, Buffer.from(url[i].split(',')[1], 'base64'));
      }
    }
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
console.log('xong', dir);

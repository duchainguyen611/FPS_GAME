// Soi tay 5 ngón góc nhìn thứ nhất trong game, nhiều vũ khí một lượt (chế độ tập bắn, không bot nên không bị bắn chết).
// Súng: đứng yên, đang bắn, sau bắn, kiểm súng, nạp đạn, rút súng. Lựu: đứng yên, rút chốt, giữ chốt, ném.
// Mỗi trạng thái: ảnh màn hình game + 4 camera phụ trong hệ camera góc nhìn thứ nhất (a phải, b dưới-trái, c trái, d cận tay phải).
// Chạy: [SIDE=attack|defend] node production/qa/tools/fp-hands-ingame.mjs <súng,súng,…|luu_no,…>
// → production/qa/evidence/fp-hands-ingame/<thief|police>/<súng>/<trạng thái>[_a|_b|_c|_d].png
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const guns = (process.argv[2] ?? 'glock18').split(',');
const side = process.env.SIDE ?? 'attack';
const team = side === 'attack' ? 'thief' : 'police';
// HANDS=off: tay khối cũ (localStorage 'diem-nong-fp-hands' = 'off') để so trước/sau, ảnh vào thư mục <phe>-off
const hands = process.env.HANDS ?? 'on';
// PATCH=1: thử cách sửa lỗi tay rời súng ngay trong trang (xem fp-hands-weights.mjs), ảnh vào thư mục <phe>-patch
const patch = !!process.env.PATCH;
const root = `production/qa/evidence/fp-hands-ingame/${team}${hands === 'off' ? '-off' : ''}${patch ? '-patch' : ''}`;
// Tắt HMR và theo dõi file: agent khác sửa mã giữa chừng không làm trang tải lại
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['msedge', undefined, 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const camel = (s) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('console.error', m.text()); });
  await page.addInitScript(({ side, hands }) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' }));
    if (hands === 'off') localStorage.setItem('diem-nong-fp-hands', 'off');
  }, { side, hands });
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate(async ({ side }) => {
    const g = window.__game;
    g.startPractice('hue', 0, side);
    for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden');
    const THREE = await import('/node_modules/.vite/deps/three.js');
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(700, 700, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    r.setClearColor(0x5a5e66);
    const cam = new THREE.PerspectiveCamera(34, 1, 0.01, 20);
    // Ba góc nhìn vào giữa hai bàn tay đang hiện, hướng tính trong hệ camera góc nhìn thứ nhất (nhìn −Z):
    // a ngang bên phải, b từ dưới-trái, c ngang bên trái. Mặt phẳng gần cắt bỏ phần cánh tay chắn sát camera.
    const DIST = 0.55;
    const views = [[1, 0.15, 0.1], [-0.35, -1, 0.2], [-1, 0.15, -0.1]];
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    // Vá thử FpHands.update: trả quaternion FK khi mixer không ghi lại xương (giá trị clip không đổi so với khung trước)
    window.__patch = (key) => {
      const r = g.viewmodel.guns.get(key)?.glb;
      if (!r?.hands || r.hands.__patched) return;
      const H = r.hands, st = new Map(), run = H.update.bind(H);
      const bones = () => H.arms.flatMap((a) => [a.upper, a.lower, a.bone]);
      H.update = (s) => {
        for (const b of bones()) {
          let e = st.get(b);
          if (!e) { e = { fk: b.quaternion.clone(), ik: new THREE.Quaternion(NaN, NaN, NaN, NaN) }; st.set(b, e); }
          if (b.quaternion.equals(e.ik)) b.quaternion.copy(e.fk); else e.fk.copy(b.quaternion);
        }
        run(s);
        for (const b of bones()) st.get(b).ik.copy(b.quaternion);
      };
      H.__patched = true;
    };
    window.__side = () => {
      const vc = g.vmCamera; vc.updateMatrixWorld(true); g.vmScene.updateMatrixWorld(true);
      const hands = [];
      let right = null;
      g.vmScene.traverse((o) => { if ((o.name === 'Hand_R' || o.name === 'Hand_L') && shown(o)) { const p = o.getWorldPosition(new THREE.Vector3()); hands.push(p.clone()); if (o.name === 'Hand_R') right = p; } });
      const focus = hands.length ? hands.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / hands.length) : vc.localToWorld(new THREE.Vector3(0.08, -0.17, -0.38));
      // d: cận cảnh bàn tay phải từ bên phải (ngón trỏ trên cò), nhìn vào điểm trước cổ tay 6 cm theo hướng nhìn
      const near = right ? right.clone().add(new THREE.Vector3(0, 0.02, -0.06).transformDirection(vc.matrixWorld).multiplyScalar(0.07)) : focus;
      return [...views.map((d) => [d, focus, DIST]), [[1, 0.12, 0.05], near, 0.3]].map(([d, at, dist]) => {
        const dir = new THREE.Vector3(...d).normalize().transformDirection(vc.matrixWorld);
        cam.position.copy(at).addScaledVector(dir, dist);
        cam.near = dist - (dist > 0.4 ? 0.2 : 0.12); cam.updateProjectionMatrix();
        cam.up.copy(new THREE.Vector3(0, 1, 0).transformDirection(vc.matrixWorld));
        cam.lookAt(at);
        r.render(g.vmScene, cam); return r.domElement.toDataURL('image/png');
      });
    };
    // Chụp camera phụ đúng các mốc thời gian (ms tính từ lúc gọi) ngay trong trang, không trễ vì chụp màn hình
    window.__seq = async (times) => {
      const out = [], t0 = performance.now();
      for (const t of times) { await new Promise((res) => setTimeout(res, Math.max(0, t - (performance.now() - t0)))); out.push(window.__side()); }
      return out;
    };
  }, { side });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  for (const gun of guns) {
    const dir = `${root}/${gun}`;
    mkdirSync(dir, { recursive: true });
    const save = (n, shots) => shots.forEach((d, i) => writeFileSync(`${dir}/${n}_${'abcd'[i]}.png`, Buffer.from(d.split(',')[1], 'base64')));
    const snap = async (n) => {
      save(n, await page.evaluate(() => window.__side()));
      await page.screenshot({ path: `${dir}/${n}.png` });
    };
    const seq = async (names, times) => (await page.evaluate((t) => window.__seq(t), times)).forEach((s, i) => save(names[i], s));
    try {
      const nade = gun.startsWith('luu');
      const id = nade ? camel(gun) : gun;
      await page.evaluate(() => { const g = window.__game; g.player.switchTo('knife', g.time); });
      await page.waitForTimeout(500);
      const info = await page.evaluate(async ({ id, nade }) => {
        const g = window.__game, me = g.player;
        if (nade) { me.grenades = [id]; me.refreshGrenadeSlot(id); me.switchTo('grenade', g.time); return { slot: 'grenade' }; }
        const mod = await import('/src/game/character.ts');
        const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
        window.__fireT = 0;
        window.__fire = (on) => { clearInterval(window.__fireT); if (on) { const ms = 60000 / w.def.rpm; g.viewmodel.onShot(); window.__fireT = setInterval(() => g.viewmodel.onShot(), ms); } };
        return { slot: w.def.slot, rt: w.def.reloadTime, shell: !!w.def.shellReload, cap: w.def.mag };
      }, { id, nade });
      if (patch) { await page.waitForTimeout(300); await page.evaluate(({ id }) => window.__patch(id), { id }); }
      await page.waitForTimeout(2500);
      await snap('idle');
      if (nade) {
        // Giữ chuột trái như người chơi: game tự rút chốt (PIN_TIME 0,28 s), giữ dáng sẵn sàng, thả chuột thì game ném thật
        await page.evaluate(() => { window.__game.input.mouseLeft = true; });
        await seq(['pin_10', 'pin_25'], [100, 250]);
        await page.waitForTimeout(600);
        await snap('pin_hold');
        await page.screenshot({ path: `${dir}/pinG_hold.png` });
        await page.evaluate(() => { window.__game.input.mouseLeft = false; });
        await seq(['throw_08', 'throw_20', 'throw_35', 'throw_55'], [80, 200, 350, 550]);
        await page.waitForTimeout(1200);
      } else {
        await page.evaluate(() => window.__fire(true));
        await page.waitForTimeout(260);
        await snap('fire');
        await page.evaluate(() => window.__fire(false));
        await page.waitForTimeout(500);
        await snap('fire_after');
        await page.evaluate(() => window.__game.viewmodel.inspect());
        await seq(['inspect_500', 'inspect_1300', 'inspect_2300'], [500, 1300, 2300]);
        await page.waitForTimeout(800);
        // Màn hình người chơi lúc kiểm súng lần hai (0,8 s và 2,0 s: giữa hai đoạn clip giữ yên tay)
        await page.evaluate(() => window.__game.viewmodel.inspect());
        const i0 = Date.now();
        for (const ms of [800, 2000]) { await page.waitForTimeout(Math.max(0, ms - (Date.now() - i0))); await page.screenshot({ path: `${dir}/inspectG_${ms}.png` }); }
        await page.waitForTimeout(1200);
        // Nạp: súng săn nạp từng viên (0,3 s mở + reloadTime mỗi viên), bắt đầu từ 5 viên trong băng (còn thiếu cap−5)
        const fill = await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = Math.max(0, Math.min(5, me.weapon.def.mag - 3)); me.startReload(g.time); return me.weapon.def.mag - me.weapon.mag; });
        const total = info.shell ? 0.3 + fill * info.rt : info.rt;
        await seq(['reload_25', 'reload_50', 'reload_75'], [0.25, 0.5, 0.75].map((f) => f * total * 1000));
        await page.waitForTimeout(total * 250 + 900);
        // Màn hình người chơi lúc nạp lần hai (chụp màn hình nên mốc thời gian lệch vài chục ms)
        await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = Math.max(0, Math.min(5, me.weapon.def.mag - 3)); me.startReload(g.time); });
        const r0 = Date.now();
        for (const f of [0.25, 0.5, 0.75]) { await page.waitForTimeout(Math.max(0, f * total * 1000 - (Date.now() - r0))); await page.screenshot({ path: `${dir}/reloadG_${Math.round(f * 100)}.png` }); }
        await page.waitForTimeout(total * 250 + 900);
        await page.evaluate(() => { const g = window.__game, me = g.player; me.switchTo('knife', g.time); });
        await page.waitForTimeout(900);
        await page.evaluate(({ slot }) => { const g = window.__game, me = g.player; me.switchTo(slot, g.time); }, info);
        await seq(['draw_15', 'draw_35'], [150, 350]);
        await page.waitForTimeout(800);
      }
      console.log('ok', gun);
    } catch (e) { console.log('lỗi', gun, e.message); }
  }
  await page.close();
} finally { await browser.close(); await server.close(); }
console.log('xong', root);

// Đo trọng số bám súng (a.w) của từng tay + clip đang chạy suốt lúc nạp đạn trong game, mỗi 40 ms.
// Chạy: node production/qa/tools/fp-hands-weights.mjs <súng> [reload|inspect|fire|pin (lựu: giữ chuột 1,5 s rồi thả)]
// (cột Rfk/Lfk không dùng được: mixer.update(0) không ghi lại xương khi giá trị clip không đổi)
import { createServer } from 'vite';
import { chromium } from 'playwright';
const id = process.argv[2] ?? 'glock18', what = process.argv[3] ?? 'reload';
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate(() => { const g = window.__game; g.startPractice('hue', 0, 'attack'); document.getElementById('menu')?.classList.add('hidden'); });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await page.evaluate(async ({ id }) => {
    const g = window.__game, me = g.player;
    const mod = await import('/src/game/character.ts');
    if (id.startsWith('luu')) { const gid = id.replace(/_([a-z])/g, (_, c) => c.toUpperCase()); me.grenades = [gid]; me.refreshGrenadeSlot(gid); me.switchTo('grenade', g.time); return; }
    const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
  }, { id });
  await page.waitForTimeout(2200);
  const rows = await page.evaluate(async ({ id, what, patch }) => {
    const g = window.__game, me = g.player;
    if (what === 'reload') { me.weapon.mag = 5; me.startReload(g.time); }
    else if (what === 'pin') { g.input.mouseLeft = true; setTimeout(() => { g.input.mouseLeft = false; }, 1500); }
    else if (what === 'fire') { g.viewmodel.onShot(); window.__fireT = setInterval(() => g.viewmodel.onShot(), 60000 / me.weapon.def.rpm); setTimeout(() => clearInterval(window.__fireT), 1500); }
    else g.viewmodel.inspect();
    const r = g.viewmodel.guns.get(id.startsWith('luu') ? id.replace(/_([a-z])/g, (_, c) => c.toUpperCase()) : id)?.glb;
    const THREE = await import('/node_modules/.vite/deps/three.js');
    // Cổ tay theo clip (FK): chạy lại mixer tại thời điểm hiện tại (khung sau game tự tính lại FK + IK), đo cách mốc ref (cm)
    const fk = () => {
      if (!r?.hands) return '';
      r.mixer.update(0);
      return r.hands.arms.map((a) => {
        a.upper.position.copy(a.orig); a.upper.updateMatrixWorld(true); a.anchor.updateWorldMatrix(true, false);
        const p = a.bone.getWorldPosition(new THREE.Vector3()).applyMatrix4(a.anchor.matrixWorld.clone().invert());
        return a.ref ? `${a.side}fk:${(p.distanceTo(a.ref) * 100).toFixed(1)}cm` : `${a.side}fk:-`;
      }).join(' ');
    };
    // PATCH=1: thử cách sửa ngay trong trang (không đụng mã nguồn) — mixer của three.js bỏ qua ghi xương khi giá trị clip
    // không đổi, nên trước mỗi update tay: xương vẫn giữ đúng quaternion IK khung trước → trả lại quaternion FK đã nhớ.
    if (patch && r?.hands) {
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
    }
    const out = [], t0 = performance.now();
    while (performance.now() - t0 < 2600) {
      const arms = r?.hands?.arms ?? [];
      out.push([Math.round(performance.now() - t0), r?.oneName ?? '-', r?.one ? r.one.time.toFixed(2) : '-', arms.map((a) => `${a.side}:${a.w.toFixed(2)}`).join(' '), fk()]);
      await new Promise((res) => setTimeout(res, 40));
    }
    return out;
  }, { id, what, patch: !!process.env.PATCH });
  for (const row of rows) console.log(row.join('  '));
} finally { await browser.close(); await server.close(); }

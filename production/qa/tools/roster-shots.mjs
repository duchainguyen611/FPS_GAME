// Chụp 16 nhân vật (roster.ts) + chân dung cận mặt. node production/qa/tools/roster-shots.mjs [thư mục ra] [all|raw]
// raw: chụp thẳng 15 file .glb gốc (để kiểm kê); mặc định: chụp qua characterModel như trong game.
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const out = process.argv[2] ?? 'production/qa/evidence/roster16', raw = process.argv[3] === 'raw';
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 700 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('police_') || m.text().startsWith('thief_')) console.log('console', m.text()); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  const files = ['police_dn_1_v15', 'police_dn_2_v15', 'police_dn_3_v15', 'police_dn_4_v15', 'police_dn_5_v15', 'police_canh_sat_khu_vuc', 'police_co_dong', 'police_dac_nhiem', 'police_hinh_su', 'police_tuan_tra', 'thief_khan_ran', 'thief_ao_chong_nang', 'thief_xam_tro', 'thief_so_mi_hoa', 'thief_hoodie'];
  const sets = raw ? [['raw_a', files.slice(0, 8)], ['raw_b', files.slice(8)]] : [['police', [0, 1, 2, 3, 4, 5, 6, 7]], ['thief', [0, 1, 2, 3, 4, 5, 6, 7]]];
  for (const [name, list] of sets) for (const view of ['front', 'back', 'side', 'face']) {
    await page.evaluate(async ({ name, list, view, raw }) => {
      const g = window.__game;
      const A = await import('/src/game/assets.ts');
      const THREE = await import('/node_modules/.vite/deps/three.js');
      g.render = () => {};
      document.querySelectorAll('body > *:not(#game)').forEach((e) => { e.style.display = 'none'; });
      const sc = new THREE.Scene();
      sc.background = new THREE.Color(0x9ab0c0);
      sc.add(new THREE.HemisphereLight(0xffffff, 0x666655, 1.6));
      const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 6, 8 * (view === 'back' ? -1 : 1)); sc.add(d);
      const gap = view === 'face' ? 0.62 : 1.05;
      for (let i = 0; i < list.length; i++) {
        let m;
        if (raw) {
          const { GLTFLoader } = await import('/node_modules/.vite/deps/three_examples_jsm_loaders_GLTFLoader__js.js');
          const r = await new GLTFLoader().loadAsync('/assets/characters/' + list[i] + '.glb');
          m = { scene: r.scene, animations: A.characterModel('thief', 0).animations };
          const mats = new Set(); let lines = [];
          r.scene.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; lines.push(`${o.name}:${o.material.name}${o.material.map ? '*' : ''} n${o.geometry.attributes.position.count} y${b.min.y.toFixed(2)}..${b.max.y.toFixed(2)}`); } });
          console.info(list[i] + ' | ' + lines.join(' | '));
        } else {
          // Đúng đường dựng nhân vật trong game (bàn tay 5 ngón, súng trên tay); số lớn để không trúng chỗ đã chia trong trận
          const { GlbCharacterModel } = await import('/src/game/glbCharacter.ts');
          const { Character, newWeapon } = await import('/src/game/character.ts');
          const c = new Character('', 'blue', false, 0);
          c.prepareRound(name === 'police' ? 'defend' : 'attack', false);
          c.slots.primary = newWeapon(name === 'police' ? 'm4a4' : 'ak47'); c.switchTo('primary', -10);
          c.yaw = view === 'side' ? Math.PI * 0.6 : Math.PI; c.pos.set((i - (list.length - 1) / 2) * gap, 0, 0); c.prevPos.copy(c.pos);
          const model = new GlbCharacterModel(8000 + list[i]);
          sc.add(model.root);
          for (let k = 0; k < 20; k++) model.update(c, 1, 0.05, k * 0.05);
          continue;
        }
        m.scene.position.set((i - (list.length - 1) / 2) * gap, 0, 0);
        sc.add(m.scene);
        const mixer = new THREE.AnimationMixer(m.scene);
        const idle = m.animations.find((a) => a.name === 'Idle_Pistol') ?? m.animations[0];
        mixer.clipAction(idle).play(); mixer.update(0.1);
      }
      const cam = new THREE.PerspectiveCamera(view === 'face' ? 12 : 24, innerWidth / innerHeight, 0.1, 100);
      const y = view === 'face' ? 1.55 : 1.0;
      cam.position.set(0, y + 0.1, view === 'back' ? -7.5 : 9 * (view === 'face' ? 0.98 : 0.83)); cam.lookAt(0, y, 0);
      g.renderer.setSize(innerWidth, innerHeight, false);
      g.renderer.setRenderTarget(null);
      g.renderer.render(sc, cam);
    }, { name, list, view, raw });
    await page.screenshot({ path: `${out}/${name}_${view}.png` });
  }
  if (!raw) {   // chân dung đúng như thanh điểm
    await page.evaluate(async () => {
      const P = await import('/src/game/portraits.ts');
      const box = document.createElement('div');
      box.id = 'pt'; box.style.cssText = 'position:fixed;inset:0;background:#24303a;display:grid;grid-template-columns:repeat(8,170px);gap:16px;padding:24px;z-index:99999';
      for (const o of ['police', 'thief']) for (let i = 0; i < 8; i++) { const im = new Image(); im.src = P.portraitUrl(o, 8000 + i); im.width = 170; box.append(im); }
      document.body.append(box);
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/chan_dung.png` });
  }
} finally { await browser.close(); await server.close(); }

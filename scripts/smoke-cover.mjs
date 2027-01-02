/**
 * Khói che kín tới đâu: đặt tấm ô vuông đen trắng sau khói, đảo màu rồi so hai ảnh (tổng sáng không đổi nên ánh loá không làm sai) → phần trăm ánh sáng lọt qua theo khoảng lệch tâm (m), cao ngang mắt,
 * và so với vùng luật chơi coi là bị che (`smokeBlocks`). Dùng: SHOT_URL=http://localhost:5199/ node scripts/smoke-cover.mjs [low|high]
 */
import { chromium } from 'playwright';
const quality = process.argv[2] ?? 'low', base = process.env.SHOT_URL ?? 'http://localhost:5199/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử trình duyệt khác */ } }
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript((quality) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', map: 'hue', quality, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), quality);
await page.goto(base + 'play/', { timeout: 60000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 40000 });
const rows = await page.evaluate(async () => {
  const g = window.__game, THREE = await import('/node_modules/.vite/deps/three.js'); g.startPractice('hue', 0, 'defend'); await new Promise((r) => setTimeout(r, 2000));
  let now = performance.now(); performance.now = () => now; window.requestAnimationFrame = () => 0; g.adaptResolution = () => {}; await new Promise((r) => setTimeout(r, 100));
  const step = () => { now += 1000 / 60; g.frame(now); }, me = g.player, D = 9, y0 = 60, V = THREE.Vector3;
  // Dựng giữa trời, xa mọi vật: mắt cao 1,6 m so với chân khói
  const hold = () => { me.pos.set(0, y0, 0); me.vel?.set?.(0, 0, 0); me.yaw = 0; me.pitch = 0; me.health = 100; };
  g.scene.fog.near = 1e4; g.scene.fog.far = 2e4;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.ShaderMaterial({ side: 2, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 v; uniform float k; void main() { gl_FragColor = vec4(vec3(mod(floor(v.x + 100.5) + floor(v.y + 100.5) + k, 2.0) * 0.6), 1.0); }' })); wall.position.set(0, y0, -D - 5); g.scene.add(wall);
  const cv = document.createElement('canvas'); cv.width = 960; cv.height = 540; const cx = cv.getContext('2d', { willReadFrequently: true });
  const lum = (xs) => { cx.drawImage(g.renderer.domElement, 0, 0, 960, 540); return xs.map((x) => { const d = cx.getImageData(Math.round(x) - 2, 268, 5, 5).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] / 255) ** 2.2; return s / 25; }); };
  const offs = [0, 1, 2, 2.5, 3, 3.3, 3.6, 4], out = [];
  for (const seed of [1, 2, 3]) {
    g.grenades.clear(); hold(); step(); step();
    const t0 = g.time; g.grenades.spawnSmoke(new V(0, y0 + 0.05, -D), t0);
    for (const t of [0.6, 1.2, 4, 10, 15.4, 16.4, 17.2]) {
      while (g.time - t0 < t) { hold(); step(); }
      g.camera.updateMatrixWorld(true);
      const px = offs.map((o) => { const v = new V(o, y0 + 1.6, -D).project(g.camera); return (v.x * 0.5 + 0.5) * 960; });
      const shot = (c) => { wall.material.uniforms.k.value = c; g.effects.gas.mesh.visible = true; hold(); const n = now; now += 0.001; g.frame(now); now = n + 0.001; return lum(px); };
      const w = shot(0), b = shot(1); g.effects.gas.mesh.visible = false; hold(); now += 0.001; g.frame(now); const w0 = lum(px); wall.material.uniforms.k.value = 0; now += 0.001; g.frame(now); const w1 = lum(px); g.effects.gas.mesh.visible = true;
      const rule = offs.map((o) => { const e = g.camera.position, k = 40; return g.grenades.smokeBlocks({ x: e.x, y: e.y, z: e.z }, { x: e.x + o / D * k, y: e.y, z: e.z - k }, g.time); });
      out.push([seed, t, offs.map((o, i) => `${o}m ${Math.max(0, Math.round(100 * Math.abs(w[i] - b[i]) / Math.max(1e-3, Math.abs(w1[i] - w0[i]))))}%${rule[i] ? '' : '*'}`).join('  ')]);
    }
  }
  return out;
});
console.log('Phần trăm nhìn lọt qua khói (dấu * = luật chơi không tính là bị che)');
for (const [s, t, l] of rows) console.log(`mẫu ${s}  ${String(t).padStart(4)} s  ${l}`);
await browser.close();

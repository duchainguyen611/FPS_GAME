// Màu và độ sáng của một map, cùng góc, trước / sau hoặc nhiều phương án trong một lần mở (khoảng 40 giây mỗi map, chạy tối đa 2 map một lúc).
//   node scripts/map-look.mjs <map> <thư mục ảnh>          map: hue ha_noi sai_gon da_nang sa_pa co_lang khe_vong
//   VARS='{"tên":"js dùng g, gfx (graphics.ts), m0 (số ban đầu), grade (uniform chỉnh màu)"}'   Q=low   KHE=0 bỏ phần đếm khe   CU=1 dùng zFight.ts của HEAD
// In: sáng trung bình, phần tối / gần đen / rất sáng, độ tươi; và số cạnh chung bị lệch 2–8 mm (khe hở thành vạch sáng dưới đất, xem zFight.ts).
import { createServer } from 'vite'; import { chromium } from 'playwright'; import { execSync } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs';
const [map, dir] = process.argv.slice(2), T0 = Date.now(), log = (...a) => console.log(map, ((Date.now() - T0) / 1000).toFixed(0) + 's', ...a); mkdirSync(dir, { recursive: true });
const s = await createServer({ cacheDir: 'node_modules/.vite-do', plugins: process.env.CU ? [{ name: 'cu', enforce: 'pre', load: (id) => (id.split('?')[0].endsWith('src/world/zFight.ts') ? execSync('git show HEAD:src/world/zFight.ts').toString() : null) }] : [], server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await s.listen();
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-gpu-vsync'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => log('LỖI', e.message));
await p.addInitScript(([m, q]) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', map: m, quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), [map, process.env.Q ?? 'high']);
await p.goto(s.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 90000 }); await p.waitForFunction(() => !!window.__game, null, { polling: 250, timeout: 90000 });
await p.addStyleTag({ content: '#hud, #crosshair, #fps, .overlay { display: none !important; }' });
const fun = { sa_pa: 'teamdeathmatch', co_lang: 'infection', khe_vong: 'vucda' }[map];
if (fun) { await p.click('#tab-fun'); await p.click('#' + fun); await p.click('#dm-start'); } else await p.evaluate(() => document.getElementById('play').click());
await p.waitForFunction(() => window.__game.running, null, { polling: 250, timeout: 90000 }); await p.waitForTimeout(4000); log('vào trận', await p.evaluate(() => window.__game.map.id));
await p.evaluate(() => { const g = window.__game; window.requestAnimationFrame = () => 0; g.adaptResolution = () => {}; g.vmScene.visible = false; for (const c of g.chars) if (c.mesh) c.mesh.visible = false;
  window.__look = ([x, y, z, yaw, pitch], r) => { if (g.renderer.getPixelRatio() !== r) { g.renderer.setPixelRatio(r); g.resize(); } const q = g.player; q.pos.set(x, y, z); q.prevPos?.copy(q.pos); q.vel?.set?.(0, 0, 0); q.yaw = yaw; q.pitch = pitch; g.render(1, 1 / 60); }; });
if (process.env.KHE !== '0') log('khe hở:', await p.evaluate(() => {   // cạnh chung của hai tam giác cùng vật liệu, cùng hướng mà lệch nhau 2–8 mm
  const g = window.__game, out = {}; g.scene.updateMatrixWorld(true); let n = 0;
  g.scene.traverse((o) => { const P = o.geometry?.attributes?.position; if (!o.isMesh || !P || o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.far || P.count > 4e5) return; for (let v = o; v; v = v.parent) if (!v.visible) return;
    const e = o.matrixWorld.elements, I = o.geometry.index, c = I ? I.count : P.count, W = new Float64Array(P.count * 3), E = new Map();
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); for (let k = 0; k < 3; k++) W[i * 3 + k] = e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]; }
    for (let t = 0; t + 2 < c; t += 3) { const q = [0, 1, 2].map((k) => (I ? I.getX(t + k) : t + k) * 3), [a, b, d] = q, u = [0, 1, 2].map((k) => W[b + k] - W[a + k]), v = [0, 1, 2].map((k) => W[d + k] - W[a + k]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N); if (l < 0.01) continue; const ax = [0, 1, 2].find((k) => Math.abs(N[k]) / l > 0.999); if (ax === undefined) continue;
      for (let k = 0; k < 3; k++) { const f = (i) => [0, 1, 2].filter((h) => h !== ax).map((h) => Math.round(W[i + h] * 100)).join(), A = f(q[k]), B = f(q[(k + 1) % 3]), key = `${ax}${N[ax] > 0}|${A < B ? A + '|' + B : B + '|' + A}|${Math.round(W[a + ax])}`, L = E.get(key); if (L) L.push(W[a + ax]); else E.set(key, [W[a + ax]]); } }
    for (const [k, L] of E) { const z = Math.max(...L) - Math.min(...L); if (z > 0.002 && z < 0.008) { n++; const m = `${o.name}${k[0] === '1' ? (k.startsWith('1true') ? ' nền' : ' trần') : ' tường'}`; out[m] = (out[m] ?? 0) + 1; } } });
  return n + ' ' + JSON.stringify(out); }));
const views = await p.evaluate(() => { const g = window.__game, m = g.map, out = [], ray = (x, y, z, yaw) => { let d = 0; while (d < 45 && g.nav.heightsAt(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d).some((h) => Math.abs(h - y) < 1.5)) d += 1; return d; };
  const at = [m.spawns.attack[0], m.spawns.defend[0], ...Object.values(m.sites ?? {}).map((q) => ({ x: ((q.minX ?? q.x) + (q.maxX ?? q.x)) / 2, z: ((q.minZ ?? q.z) + (q.maxZ ?? q.z)) / 2 }))].filter((q) => Number.isFinite(q?.x));
  for (const q of at.slice(0, 4)) { const hs = g.nav.heightsAt(q.x, q.z), y = q.y ?? (hs.length ? Math.max(...hs) : 0), yaws = Array.from({ length: 12 }, (_, i) => i * Math.PI / 6).sort((a, b) => ray(q.x, y, q.z, b) - ray(q.x, y, q.z, a)); out.push([q.x, y, q.z, yaws[0], -0.04]); } return out; });
for (const [name, js] of Object.entries(JSON.parse(process.env.VARS ?? '{"nay":""}'))) {
  await p.evaluate(async (js) => { const g = window.__game, gfx = await import('/src/game/graphics.ts'); window.__m0 ??= { sun: g.sun.intensity, hemi: g.hemi.intensity, env: g.scene.environmentIntensity, exp: g.renderer.toneMappingExposure }; const m0 = window.__m0; if (js) new Function('g', 'gfx', 'm0', 'grade', js)(g, gfx, m0, Object.values(g).find((v) => v?.grade?.uniforms)?.grade.uniforms); }, js);
  const r = await p.evaluate(() => { const g = window.__game, nav = g.nav, m = g.map, gl = g.renderer.getContext(), s = m.spawns.attack[0], F = nav.distanceField(s.x, s.z, s.y); let n = 0, dark = 0, blk = 0, sum = 0, hot = 0, sat = 0; const px = new Uint8Array(320 * 180 * 4);
    for (let x = m.origin + 3; x < m.origin + m.size; x += 13) for (let z = m.origin + 3; z < m.origin + m.size; z += 13) for (const y of nav.heightsAt(x, z)) { if (!nav.isFree(x, z, y) || !Number.isFinite(nav.distanceAt(F, x, z, y))) continue;
      for (let k = 0; k < 4; k++) { window.__look([x, y, z, k * Math.PI / 2 + 0.5, -0.12], 0.25); gl.readPixels(0, 0, 320, 180, gl.RGBA, gl.UNSIGNED_BYTE, px); let d = 0, b = 0, h = 0; for (let i = 0; i < px.length; i += 4) { const R = px[i], G = px[i + 1], B = px[i + 2], l = R * 0.2126 + G * 0.7152 + B * 0.0722; sum += l; if (l < 48) d++; if (l < 26) b++; if (l > 200) h++; const M = Math.max(R, G, B); sat += M ? (M - Math.min(R, G, B)) / M : 0; } n++; dark += d; blk += b; hot += h; } }
    const c = n * 57600; return `${n} góc: sáng TB ${(sum / c).toFixed(0)}, tối ${(dark / c * 100).toFixed(1)} %, gần đen ${(blk / c * 100).toFixed(1)} %, rất sáng ${(hot / c * 100).toFixed(1)} %, độ tươi ${(sat / c * 100).toFixed(0)}`; });
  log(name, r);
  for (const [i, v] of views.entries()) { const u = await p.evaluate((v) => { for (let i = 0; i < 8; i++) window.__look(v, 1); return window.__game.renderer.domElement.toDataURL('image/jpeg', 0.9); }, v); writeFileSync(`${dir}/${map}_${i}_${name}.jpg`, Buffer.from(u.split(',')[1], 'base64')); }
}
await b.close(); await s.close(); process.exit();

// Dò chỗ tối đen trên bản đồ: đứng ở các điểm đi lại được (lưới 6 m), nhìn 4 hướng, vẽ bằng đúng đường vẽ mức Cao ở khung nhỏ 320 × 180 rồi
// đếm phần khung hình gần đen. In các góc nhìn tệ nhất (cách nhau ≥ 7 m hoặc khác hướng), chụp ảnh đủ nét để xem bằng mắt.
// Chạy: node scripts/dark-spots.mjs <map> <thư mục ảnh> [số ảnh = 8]      AT='[[x,y,z,yaw,pitch],…]': vẫn đo cả map nhưng chụp đúng các góc này (so trước / sau)
// Chạy từng map một, mỗi map ~1 phút; máy đang bận thì lâu hơn.
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [map, dir, count = '8'] = process.argv.slice(2), T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
mkdirSync(dir, { recursive: true });
const server = await createServer({ cacheDir: 'node_modules/.vite-do', server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-gpu-vsync'] }); break; } catch { /* thử trình duyệt tiếp theo */ } }
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => log('LỖI', e.message));
  await page.addInitScript(([map, q]) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', quality: q, map, difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 })), [map, process.env.Q ?? 'high']);
  // Chờ theo đồng hồ (polling), không theo khung hình: lúc game nạp quái và biểu tượng súng thì trang không vẽ khung nào
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => !!window.__game, null, { polling: 250, timeout: 90000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps, .overlay { display: none !important; }' });
  await page.evaluate(() => document.getElementById('play').click());
  await page.waitForFunction(() => window.__game.running, null, { polling: 250, timeout: 90000 });
  await page.waitForTimeout(4000);
  log('vào trận', map);
  await page.evaluate(() => {
    const g = window.__game;
    window.requestAnimationFrame = () => 0;   // dừng game, từ đây tự gọi vẽ
    g.adaptResolution = () => {};
    g.vmScene.visible = false;
    for (const c of g.characters ?? g.chars ?? []) if (c.mesh) c.mesh.visible = false;
    window.__look = ([x, y, z, yaw, pitch], ratio) => {
      if (g.renderer.getPixelRatio() !== ratio) { g.renderer.setPixelRatio(ratio); g.resize(); }
      const p = g.player; p.pos.set(x, y, z); p.prevPos?.copy(p.pos); p.vel?.set?.(0, 0, 0); p.yaw = yaw; p.pitch = pitch;
      g.render(1, 1 / 60);
    };
  });
  // VARS='{"tên":"js dùng g và gfx (graphics.ts)"}': đo và chụp lần lượt từng phương án ánh sáng trong một lần mở game, không sửa mã
  const vars = Object.entries(JSON.parse(process.env.VARS ?? '{"":""}'));
  for (const [name, js] of vars) {
    if (js) await page.evaluate(async (js) => new Function('g', 'gfx', js)(window.__game, await import('/src/game/graphics.ts')), js);
    let views = await page.evaluate((count) => {
      const g = window.__game, nav = g.nav, m = g.map, gl = g.renderer.getContext(), out = [];
      const s = m.spawns.attack[0], field = nav.distanceField(s.x, s.z, s.y), t0 = performance.now();
      let n = 0, sum = 0;
      for (let x = m.origin + 3; x < m.origin + m.size; x += 6) for (let z = m.origin + 3; z < m.origin + m.size; z += 6) {
        for (const y of nav.heightsAt(x, z)) {
          if (!nav.isFree(x, z, y) || !Number.isFinite(nav.distanceAt(field, x, z, y))) continue;
          n++;
          for (let k = 0; k < 4; k++) {
            const v = [x, y, z, k * Math.PI / 2 + 0.5, 0.12];
            window.__look(v, 0.25);
            const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
            gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
            let dark = 0, black = 0, tot = 0;
            for (let i = 0; i < px.length; i += 4) { const l = px[i] * 0.2126 + px[i + 1] * 0.7152 + px[i + 2] * 0.0722; tot += l; if (l < 48) dark++; if (l < 26) black++; }
            const c = w * h; sum += tot / c;
            out.push({ v, dark: dark / c, black: black / c, mean: tot / c });
          }
        }
      }
      const score = (o) => o.dark + o.black;
      out.sort((a, b) => score(b) - score(a));
      const pick = [];
      for (const o of out) { if (pick.length >= count) break; if (!pick.some((p) => Math.hypot(p.v[0] - o.v[0], p.v[2] - o.v[2]) < 9)) pick.push(o); }
      const pc = (f) => Math.round(1000 * out.filter(f).length / out.length) / 10;
      window.__sum = `${n} chỗ đứng, ${out.length} góc nhìn, sáng TB ${(sum / out.length).toFixed(0)}/255; góc có hơn 1/3 khung tối: ${pc((o) => o.dark > 0.33)} %, hơn 1/2: ${pc((o) => o.dark > 0.5)} %, hơn 1/5 khung gần đen: ${pc((o) => o.black > 0.2)} % (${((performance.now() - t0) / 1000).toFixed(0)} giây)`;
      return pick;
    }, Number(count));
    log(map, name, await page.evaluate(() => window.__sum));
    log('  ánh sáng:', await page.evaluate(() => { const g = window.__game, f = (v) => +v.toFixed(3); return `trời ${f(g.hemi.intensity)}, môi trường ${f(g.scene.environmentIntensity)}, nắng ${f(g.sun.intensity)}, phơi sáng ${f(g.renderer.toneMappingExposure)}, mức ${g.settings?.quality}`; }));
    if (process.env.AT) views = JSON.parse(process.env.AT).map((v) => ({ v }));
    for (const [i, o] of views.entries()) {
      const url = await page.evaluate((v) => { window.__look(v, 1); window.__look(v, 1); return window.__game.renderer.domElement.toDataURL('image/jpeg', 0.88); }, o.v);
      (await import('node:fs')).writeFileSync(`${dir}/${map}${name && '_' + name}_${i}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
      if (o.dark !== undefined) log(`#${i}`, JSON.stringify(o.v.map((q) => +q.toFixed(2))), `tối ${Math.round(o.dark * 100)} %, gần đen ${Math.round(o.black * 100)} %`);
    }
  }
} finally { await browser.close(); await server.close(); }
process.exit(0);

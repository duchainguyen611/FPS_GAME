// Chụp ảnh đồ họa ở các vị trí cố định + đo thời gian vẽ mỗi khung, để so trước / sau khi nâng cấp đồ họa.
// Chạy: node scripts/gfx-shots.mjs <nhãn> [--map=hue] [--q=medium,high,ultra] [--surf=off] [--refl=off] [--only=hue_] [--twice] [--around]
// Ra: production/qa/evidence/gfx/<nhãn>/<map>_<mức>_<vị trí>.png và bảng thời gian vẽ (in ra + timing.json).
//
// Vị trí lấy từ dữ liệu bản đồ (khu xuất phát, tâm khu bom) nên chạy lại luôn ra đúng chỗ cũ. Ảnh chụp trong
// thời gian mua đồ đầu vòng (mọi người đứng yên), HUD ẩn. Thời gian vẽ: gọi vẽ 90 khung liền, đợi card vẽ xong
// từng khung (đọc 1 điểm ảnh) → đo cả CPU lẫn GPU, không bị giới hạn bởi tần số quét màn hình.
// Máy đang bận việc khác thì số đo dao động: so trước / sau nên chạy cả hai trong cùng một lúc.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'truoc';
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);   // chỉ chụp chỗ có tên bắt đầu bằng
const map = process.argv.find((a) => a.startsWith('--map='))?.slice(6) ?? 'hue';
const qualities = (process.argv.find((a) => a.startsWith('--q='))?.slice(4) ?? 'medium,high,ultra').split(',');
// --surf=off: tắt ảnh bề mặt (bước 2) để đo chênh lệch trong cùng một lần chạy
const surfOff = process.argv.includes('--surf=off');
// --refl=off: tắt phản chiếu thật trên mặt nước (đo chênh lệch)
const reflOff = process.argv.includes('--refl=off');
// --lights=off: tắt đèn điểm của mô hình (đèn lồng .glb) để đo chênh lệch
const lightsOff = process.argv.includes('--lights=off');
// --twice: chỗ chụp cờ chụp hai ảnh cách nhau 0,6 s (xem cờ có bay theo gió)
const twice = process.argv.includes('--twice');
// --around: chụp 2 lá cờ tường đầu từ nhiều góc
const around = process.argv.includes('--around');
const evalJs = process.argv.find((a) => a.startsWith('--eval='))?.slice(7);
const dir = `production/qa/evidence/gfx/${label}`;
mkdirSync(dir, { recursive: true });

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-gpu-vsync'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
if (!browser) throw new Error('Không mở được trình duyệt (cài: npx playwright install chromium)');
const errors = [];
const timing = {};
try {
  let gpu = '';
  for (const q of qualities) {
    // Mỗi mức đồ họa một trang mới, mức đặt sẵn trong Cài đặt (giống người chơi chỉnh rồi vào trận).
    // (Dùng chung một trang và "Về màn hình chính" giữa các mức thì lần vào trận thứ ba không bắt đầu:
    //  ảnh Cực cao trước 2026-12-07 là ảnh menu, số đo Cực cao cũ không dùng được.)
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    // --ls=khoá=giá trị[,khoá=giá trị]: ghi thêm localStorage trước khi tải (vd cờ bản v2 của map để so trước / sau)
    await page.addInitScript((kv) => { for (const [k, v] of kv) localStorage.setItem(k, v); }, (process.argv.find((a) => a.startsWith('--ls='))?.slice(5) ?? '').split(',').filter(Boolean).map((p) => p.split('=')));
    await page.addInitScript(([m, q]) => {
      localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: q, map: m, difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
    }, [map, q]);
    await page.goto(url, { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
    await page.addStyleTag({ content: '#hud, #crosshair, #fps { display: none !important; }' });
    if (!gpu) { gpu = await page.evaluate(() => window.__game.gpuName()); console.log('Card đồ họa:', gpu); }
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    if (reflOff) await page.evaluate(() => { window.__game.water.forceOff = true; });
    // --eval=<js>: chạy thêm trong trang trước khi chụp (dò lỗi: tắt từng bước hậu kỳ…), biến g = window.__game
    if (evalJs) await page.evaluate((js) => { const g = window.__game; new Function('g', js)(g); }, evalJs);
    if (lightsOff) await page.evaluate(() => { window.__game.scene.traverse((o) => { if (o.isPointLight) o.visible = false; }); });
    if (surfOff) await page.evaluate(() => { const g = window.__game; g.detailRemoved = true; g.applySettings(); });
    await page.waitForTimeout(2500);   // ảnh bề mặt tải xong, shader biên dịch xong
    const spots = await page.evaluate((around) => {
      const g = window.__game, m = g.map;
      const P = (p) => ({ x: p.x, y: p.y ?? 0, z: p.z });
      const out = [
        { name: 'xuatphat_cong', at: P(m.spawns.attack[0]), look: P(m.siteCenters[m.sites[0]]) },
        { name: 'xuatphat_thu', at: P(m.spawns.defend[0]), look: P(m.siteCenters[m.sites[m.sites.length - 1]]) },
      ];
      for (const s of m.sites) out.push({ name: 'khu_' + s, at: P(m.siteCenters[s]), look: P(m.spawns.attack[0]) });
      // Bóng của chính mình (mô hình ở lớp chỉ camera đổ bóng thấy, game.ts SELF_LAYER): đứng chỗ xuất phát nhìn xuống đất
      // trước mặt / sau lưng / hai bên — mặt trời ở hướng nào thì một trong các ảnh có bóng
      {
        const s0 = P(m.spawns.attack[0]);
        for (const [k, dx, dz] of [['bac', 0, -1], ['nam', 0, 1], ['dong', 1, 0], ['tay', -1, 0]])
          out.push({ name: 'bong_minh_' + k, at: s0, look: { x: s0.x + dx * 2, y: s0.y - 3.5, z: s0.z + dz * 2 }, back: 0 });
      }
      // Huế v4 (world/hue/layout.ts): back 0 = đứng đúng chỗ (trong hầm / trên hiên không lùi được)
      if (m.id === 'hue') out.push(
        { name: 'hue_ho_sen', at: { x: -9, y: 0, z: -6 }, look: { x: -9, y: 0.5, z: -20 }, back: 0 },
        { name: 'hue_binh_phong', at: { x: -9, y: 0, z: -29.5 }, look: { x: -9, y: 1.5, z: -42 }, back: 0 },
        { name: 'hue_cong_ngo', at: { x: -6, y: 0, z: 38 }, look: { x: -9, y: 2, z: 28 }, back: 0 },
        { name: 'hue_duong_giua', at: { x: -9, y: 0, z: 12 }, look: { x: -9, y: 1, z: 0 }, back: 0 },
        { name: 'hue_cho_mai', at: { x: -25, y: 0, z: 27 }, look: { x: -45, y: 1, z: 25 }, back: 0 },
        { name: 'hue_sap_cao', at: { x: -48, y: 0, z: 26 }, look: { x: -60, y: 0.5, z: 33 }, back: 0 },
        { name: 'hue_san_dien', at: { x: 30, y: 2, z: 20 }, look: { x: 55, y: 3, z: 20 }, back: 0 },
        { name: 'hue_hien_cao', at: { x: 14, y: 2, z: 8 }, look: { x: 14, y: 2, z: -18 }, back: 0 },
        { name: 'hue_bac_nhay', at: { x: 24, y: 2, z: 33.7 }, look: { x: 18, y: 0, z: 34 }, back: 0 },
        { name: 'hue_duong_hao', at: { x: 40, y: 0, z: -58 }, look: { x: 56, y: 0, z: -40 }, back: 0 },
        { name: 'hue_ham_tren', at: { x: -59, y: 0, z: -50 }, look: { x: -59, y: 1, z: -30 }, back: 0 },
        { name: 'hue_dai_noi', at: { x: 12, y: 0, z: 40 }, look: { x: 18, y: 2, z: 52 }, back: 0 },
        { name: 'hue_them', at: { x: 52.5, y: 0, z: 50 }, look: { x: 52, y: 2, z: 32 }, back: 0 },
        { name: 'hue_pho_co', at: { x: -60, y: 0, z: -58 }, look: { x: -36, y: 1.6, z: -58 }, back: 0 },
        { name: 'hue_ngoai_bac', at: { x: -9, y: 0, z: -58 }, look: { x: -9, y: 30, z: -200 }, back: 0 },
      );
      // Sài Gòn: kênh (ô nước x 24–40, z −4–4 và 12–20; x 24–56, z −56–−52), mái chợ khu B
      if (m.id === 'sai_gon') out.push(
        { name: 'kenh_bac', at: { x: 20, y: 1.8, z: 8 }, look: { x: 34, y: 0, z: 0 }, back: 0 },
        { name: 'kenh_nam', at: { x: 22, y: 1.8, z: -48 }, look: { x: 40, y: 0, z: -54 }, back: 0 },
        // Đứng sát lan can giữa hai kênh nhìn xuống nước (bóng mình dưới nước), đầu kênh phía đông
        { name: 'kenh_sat', at: { x: 32, y: 0, z: 4.6 }, look: { x: 32, y: -3, z: 2.6 }, back: 0 },
        { name: 'kenh_dong', at: { x: 46, y: 0, z: 0 }, look: { x: 24, y: 0, z: 0 }, back: 0 },
        { name: 'cho_B_trong', at: { x: -42, y: 1.2, z: -36 }, look: { x: -42, y: 1.2, z: -48 }, back: 0 },
        { name: 'cho_B_loi', at: { x: -46, y: 0, z: -18 }, look: { x: -42, y: 1.2, z: -40 }, back: 0 },
      );
      // Hà Nội: hồ có đảo + cầu giữa bản đồ (ô hồ x 32–52, z −4–16)
      if (m.id === 'ha_noi') out.push(
        { name: 'ho_bac', at: { x: 42, y: 0, z: -8 }, look: { x: 42, y: 0, z: 6 } },
        { name: 'ho_tay', at: { x: 28, y: 0, z: 6 }, look: { x: 44, y: 0, z: 6 } },
        // Lội trong hồ nhìn xuống nước (bóng mình dưới nước)
        { name: 'ho_loi', at: { x: 35, y: -0.65, z: -2 }, look: { x: 37, y: -3.6, z: -1 }, back: 0 },
        { name: 'ho_loi_chan', at: { x: 35, y: -0.65, z: -2 }, look: { x: 35.3, y: -30, z: -1.9 }, back: 0 },
      );
      // Đà Nẵng: nhìn từ trên xuống lòng thúng chai (kênh, bến cá) và đợt thang phía tây khu A (sân Tháp Chăm)
      if (m.id === 'da_nang') out.push(
        { name: 'dn_thung_kenh', at: { x: -32, y: 3.2, z: 3.6 }, look: { x: -32, y: 1.9, z: 0.5 }, back: 0, fly: true },
        { name: 'dn_thung_benca', at: { x: -20, y: 3.2, z: 73.4 }, look: { x: -20, y: 1.9, z: 70.3 }, back: 0, fly: true },
        { name: 'dn_thang_tay_A', at: { x: 45, y: 4, z: -29 }, look: { x: 37, y: 5.5, z: -39 }, back: 0 },
        { name: 'dn_cot_co_A', at: { x: 22, y: 4, z: -54 }, look: { x: 34, y: 10, z: -56 }, back: 0 },
        // lan can đá dọc hông ba đợt thang khu A (world/dnStairs.ts DN_A_RAILS): từ phố, và từ đỉnh thang tây nhìn xuống
        { name: 'dn_lancan_tay', at: { x: 44.5, y: 4, z: -33 }, look: { x: 39, y: 5.5, z: -39 }, back: 0 },
        { name: 'dn_lancan_tay_tren', at: { x: 38.5, y: 7, z: -43.5 }, look: { x: 41.5, y: 4, z: -34 }, back: 0 },
        { name: 'dn_lancan_A', at: { x: 59, y: 4, z: -32 }, look: { x: 65, y: 6, z: -36 }, back: 0 },
      );
      // Map có cờ tách từ mô hình (Đà Nẵng): đứng dưới đường nhìn lên vài lá cờ (cột chéo mặt tiền, ghe, cột cao)
      if (m.flags?.length) {
        const fl = m.flags, up = (f) => Math.abs(f.axis[1]) >= 0.95;
        const pick = [fl.filter((f) => !up(f))[0], fl.filter((f) => !up(f))[20], fl.filter((f) => !up(f))[45], fl.find((f) => up(f) && f.h < 1), fl.find((f) => up(f) && f.h > 1)];
        pick.filter(Boolean).forEach((f, k) => {
          const [tx, ty, tz] = f.top;
          // cột chéo: lùi ra phía đường (ngược chiều cột cắm vào tường); cột đứng: đứng chếch ngang lá cờ
          let dx = -f.axis[0], dz = -f.axis[2];
          if (up(f)) { dx = -f.fly[2]; dz = f.fly[0]; }
          // đứng lơ lửng ngang tầm lá cờ (mắt ~1,6 m trên chân), chếch sang bên hướng bay để thấy cả cột lẫn lá cờ
          const d = Math.hypot(dx, dz) || 1, r = up(f) && f.h > 1 ? 7 : 4;
          const sx = up(f) ? 0 : f.fly[0] * 1.5, sz = up(f) ? 0 : f.fly[2] * 1.5;
          const eye = ty - f.h * 0.5 - 1.6;
          out.push({ name: `co_${k}`, at: { x: tx + (dx / d) * r + sx, y: eye, z: tz + (dz / d) * r + sz }, look: { x: tx + sx * 0.5, y: eye, z: tz + sz * 0.5 }, back: 0, fly: true });
        });
      }
      // Cờ cắm tường (Hà Nội, Sài Gòn, Huế — world/wallFlags.ts): đứng dưới phố cách tường 5 m, chếch sang bên, nhìn lên
      // lá cờ. Huế: cả map quay quanh gốc (nhóm hue_map) → đổi toạ độ theo nhóm cờ
      g.scene.traverse((o) => {
        if (o.name !== 'wall-flags') return;
        o.updateWorldMatrix(true, false);
        const w = (x, y, z) => { const v = o.localToWorld(new o.position.constructor(x, y, z)); return { x: v.x, y: v.y, z: v.z }; };
        o.userData.spots.forEach((f, k) => {
          const a = (f.yaw * Math.PI) / 180, ox = Math.sin(a), oz = Math.cos(a), ax = oz, az = -ox;
          const feet = f.y - 4.2;
          out.push({ name: `tuong_${k}`, at: w(f.x + ox * 5 + ax * 2, feet, f.z + oz * 5 + az * 2), look: w(f.x + ox * 1, f.y + 0.9, f.z + oz * 1), back: 0, fly: true });
          // --around: thêm góc trái, phải, sát dưới, ngang tầm cờ (2 lá đầu)
          if (around && k < 2) {
            const L = w(f.x + ox * 1, f.y + 0.6, f.z + oz * 1);
            out.push(
              { name: `tuong_${k}_trai`, at: w(f.x + ox * 3 - ax * 4, feet + 1, f.z + oz * 3 - az * 4), look: L, back: 0, fly: true },
              { name: `tuong_${k}_phai`, at: w(f.x + ox * 3 + ax * 4, feet + 1, f.z + oz * 3 + az * 4), look: L, back: 0, fly: true },
              { name: `tuong_${k}_duoi`, at: w(f.x + ox * 1.5, feet, f.z + oz * 1.5), look: L, back: 0, fly: true },
              { name: `tuong_${k}_ngang`, at: w(f.x + ox * 2.5 + ax * 1.5, f.y - 1.6 + 0.4, f.z + oz * 2.5 + az * 1.5), look: L, back: 0, fly: true },
            );
          }
        });
      });
      return out;
    }, around);
    const rows = [];
    for (const s of spots.filter((x) => !only || x.name.startsWith(only))) {
      await page.evaluate((s) => {
        const g = window.__game, p = g.player;
        // Lùi 4 m về phía sau hướng nhìn để thấy cả khung cảnh
        const dx = s.look.x - s.at.x, dz = s.look.z - s.at.z, d = Math.hypot(dx, dz) || 1;
        const back = s.back ?? 4;
        p.pos.set(s.at.x - (dx / d) * back, s.at.y, s.at.z - (dz / d) * back);
        p.vel?.set?.(0, 0, 0);
        p.yaw = Math.atan2(-dx, -dz);
        p.pitch = Math.atan2((s.look.y ?? 0) - s.at.y, d) * 0.8 - 0.04;
        g.match.timeLeft = Math.max(g.match.timeLeft, 10);   // giữ thời gian đứng yên đầu vòng
      }, s);
      await page.waitForTimeout(400);
      const ms = await page.evaluate((s) => {
        const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4);
        // fly: chỗ đứng lơ lửng (chụp cận vật trên cao) — trọng lực đã kéo xuống trong lúc chờ: đặt lại
        if (s.fly) { const p = g.player; p.pos.set(s.at.x, s.at.y, s.at.z); p.prevPos.copy(p.pos); p.vel?.set?.(0, 0, 0); }
        const frame = (i) => { g.render(1, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
        for (let i = 0; i < 20; i++) frame(i);         // làm nóng
        // 3 lượt × 40 khung, lấy lượt nhanh nhất: bớt nhiễu do máy đang bận việc khác
        let best = Infinity;
        for (let k = 0; k < 3; k++) {
          const t0 = performance.now();
          for (let i = 0; i < 40; i++) frame(i);
          best = Math.min(best, (performance.now() - t0) / 40);
        }
        if (s.fly) { const p = g.player; p.pos.set(s.at.x, s.at.y, s.at.z); p.prevPos.copy(p.pos); p.vel?.set?.(0, 0, 0); g.render(1, 1 / 60); }
        return best;
      }, s);
      await page.screenshot({ path: `${dir}/${map}_${q}_${s.name}.png` });
      // --twice: chụp thêm một ảnh sau 0,6 s (so hai ảnh: lá cờ có bay không)
      if (twice && s.fly) {
        await page.evaluate((s) => new Promise((ok) => setTimeout(() => { const g = window.__game, p = g.player; p.pos.set(s.at.x, s.at.y, s.at.z); p.prevPos.copy(p.pos); p.vel?.set?.(0, 0, 0); g.render(1, 1 / 60); ok(); }, 600)), s);
        await page.screenshot({ path: `${dir}/${map}_${q}_${s.name}_b.png` });
      }
      rows.push({ spot: s.name, ms: +ms.toFixed(2) });
    }
    const info = await page.evaluate(() => { const g = window.__game; return { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, fx: g.postfx.describe(), canvas: `${g.renderer.domElement.width}×${g.renderer.domElement.height}` }; });
    timing[q] = { rows, ...info };
    console.log(`\n[${q}] ${info.canvas}, ${info.fx}, ${info.calls} lệnh vẽ, ${info.tris} tam giác`);
    for (const r of rows) console.log(`  ${r.spot.padEnd(16)} ${String(r.ms).padStart(6)} ms/khung  (~${Math.round(1000 / r.ms)} FPS)`);
    await page.close();
  }
  writeFileSync(`${dir}/timing.json`, JSON.stringify({ map, gpu, timing }, null, 2));
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) console.log('\nLỗi trong trang:\n' + errors.join('\n'));

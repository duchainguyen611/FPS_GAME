// Chụp ảnh đồ họa ở các vị trí cố định + đo thời gian vẽ mỗi khung, để so trước / sau khi nâng cấp đồ họa.
// Chạy: node scripts/gfx-shots.mjs <nhãn> [--map=hue] [--q=medium,high,ultra] [--surf=off] [--refl=off] [--only=hue_]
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
    if (surfOff) await page.evaluate(() => { const g = window.__game; g.detailRemoved = true; g.applySettings(); });
    await page.waitForTimeout(2500);   // ảnh bề mặt tải xong, shader biên dịch xong
    const spots = await page.evaluate(() => {
      const g = window.__game, m = g.map;
      const P = (p) => ({ x: p.x, y: p.y ?? 0, z: p.z });
      const out = [
        { name: 'xuatphat_cong', at: P(m.spawns.attack[0]), look: P(m.siteCenters[m.sites[0]]) },
        { name: 'xuatphat_thu', at: P(m.spawns.defend[0]), look: P(m.siteCenters[m.sites[m.sites.length - 1]]) },
      ];
      for (const s of m.sites) out.push({ name: 'khu_' + s, at: P(m.siteCenters[s]), look: P(m.spawns.attack[0]) });
      // Huế: đài phun nước giữa công viên (mặt nước, bước 3)
      if (m.id === 'hue') out.push({ name: 'dai_phun', at: { x: 3.2, y: 0, z: 3.2 }, look: { x: 0, y: 0, z: 0 } });
      // Huế (world/hue/layout.ts): back 0 = đứng đúng chỗ (trong hầm / trên hiên không lùi được)
      if (m.id === 'hue') out.push(
        { name: 'hue_san_dien', at: { x: -36, y: 2, z: -26 }, look: { x: -50, y: 2, z: -48 }, back: 0 },
        { name: 'hue_doc_hao', at: { x: -52, y: 0, z: 4 }, look: { x: -52, y: 2, z: -24 }, back: 0 },
        { name: 'hue_duong_hao', at: { x: -50, y: 0, z: 44 }, look: { x: -50, y: 0, z: 0 }, back: 0 },
        { name: 'hue_ham_thanh', at: { x: -43, y: 0, z: -5 }, look: { x: -43, y: 2, z: -22 }, back: 0 },
        { name: 'hue_hien_cao', at: { x: -27, y: 2, z: 2 }, look: { x: -40, y: 2, z: 2 }, back: 0 },
        { name: 'hue_hien_doc', at: { x: -38, y: 2, z: 1 }, look: { x: -38, y: 2, z: -18 }, back: 0 },
        { name: 'hue_hien_dau', at: { x: -38, y: 2, z: -18 }, look: { x: -28, y: 2, z: -18 }, back: 0 },
        { name: 'hue_binh_phong', at: { x: 0, y: 0, z: 30 }, look: { x: 0, y: 0, z: 8 }, back: 0 },
        { name: 'hue_ho_sen', at: { x: 0, y: 0, z: 3 }, look: { x: 0, y: 1.5, z: -24 }, back: 0 },
        { name: 'hue_ho_sen_cau', at: { x: 2.4, y: 1.8, z: -9 }, look: { x: 9, y: -1.2, z: -12 }, back: 0 },
        { name: 'hue_hao_nuoc', at: { x: -55, y: 0, z: 22 }, look: { x: -61, y: 0.3, z: 2 }, back: 0 },
        { name: 'hue_cong_ngo', at: { x: 0, y: 0, z: -24 }, look: { x: 0, y: 0, z: -56 }, back: 0 },
        { name: 'hue_ngu_dao', at: { x: 0, y: 0, z: 36 }, look: { x: 0, y: 0, z: 0 }, back: 0 },
        { name: 'hue_cho_mai', at: { x: 34, y: 0, z: -22 }, look: { x: 50, y: 0, z: -50 }, back: 0 },
        { name: 'hue_san_gieng', at: { x: 25, y: 0, z: -10 }, look: { x: 36, y: 0, z: -10 }, back: 0 },
        { name: 'hue_ham_duoi', at: { x: 43, y: 0, z: 39 }, look: { x: 43, y: 0, z: 16 }, back: 0 },
        { name: 'hue_ham_tren', at: { x: 43, y: 1.6, z: 11 }, look: { x: 43, y: 0, z: -14 }, back: 0 },
        { name: 'hue_cua_so_ham', at: { x: 42, y: 1.6, z: -6 }, look: { x: 30, y: 1.6, z: -6 }, back: 0 },
        { name: 'hue_dai_noi', at: { x: 0, y: 0, z: -70 }, look: { x: -30, y: 0, z: -64 }, back: 0 },
        // Cửa hàng (world/hue/frontage.ts): phố cổ, dãy chợ đông, phố bến sông
        { name: 'hue_pho_co', at: { x: -58, y: 0, z: 36 }, look: { x: -24, y: 1.6, z: 36 }, back: 0 },
        { name: 'hue_day_cho', at: { x: 54, y: 0, z: -12 }, look: { x: 59, y: 1.6, z: -40 }, back: 0 },
        { name: 'hue_pho_ben', at: { x: 22, y: 0, z: 37 }, look: { x: 44, y: 1.6, z: 37 }, back: 0 },
        // Nhìn ra di tích / công trình ngoài bản đồ (map_hue.glb): nam (sông Hương), bắc, đông, tây
        { name: 'hue_ngoai_nam', at: { x: 0, y: 0, z: 46 }, look: { x: 0, y: 30, z: 160 }, back: 0 },
        { name: 'hue_ngoai_bac', at: { x: 0, y: 0, z: -66 }, look: { x: 0, y: 30, z: -200 }, back: 0 },
        { name: 'hue_ngoai_dong', at: { x: 56, y: 0, z: 37 }, look: { x: 200, y: 30, z: 80 }, back: 0 },
        { name: 'hue_ngoai_tay', at: { x: -58, y: 0, z: 36 }, look: { x: -200, y: 30, z: 80 }, back: 0 },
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
      return out;
    });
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
      const ms = await page.evaluate(() => {
        const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4);
        const frame = (i) => { g.render(1, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
        for (let i = 0; i < 20; i++) frame(i);         // làm nóng
        // 3 lượt × 40 khung, lấy lượt nhanh nhất: bớt nhiễu do máy đang bận việc khác
        let best = Infinity;
        for (let k = 0; k < 3; k++) {
          const t0 = performance.now();
          for (let i = 0; i < 40; i++) frame(i);
          best = Math.min(best, (performance.now() - t0) / 40);
        }
        return best;
      });
      await page.screenshot({ path: `${dir}/${map}_${q}_${s.name}.png` });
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

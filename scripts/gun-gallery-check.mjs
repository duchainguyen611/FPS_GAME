/** Màn "Bộ sưu tập" ở sảnh. Hai phần, chạy song song được:
 *  node scripts/gun-gallery-check.mjs anh [rộng=1920] [cao=1080]   chụp các khẩu khác loại, đo chữ của MỌI món (đè nhau, bị cắt, tràn), thử lọc, tìm, phím, xoay, phóng to
 *  node scripts/gun-gallery-check.mjs khung                        mở trang có màn hình chờ thật, bấm chuột thật đổi khẩu và đổi màn, ghi khung chậm nhất
 *  Ảnh vào production/qa/evidence/bo-suu-tap (đổi bằng THU_MUC). Đặt SHOT_URL để dùng máy chủ đang chạy. */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const part = process.argv[2] ?? 'anh', W = +(process.argv[3] ?? 1920), H = +(process.argv[4] ?? 1080), dir = process.env.THU_MUC ?? 'production/qa/evidence/bo-suu-tap';
const SHOTS = (process.env.KHAU ?? 'ak47 awp xm1014 gatling kriss_dual dual_berettas m4a1s barrett m240_tesla forge_cannon forge_flame deagle p90 dao luuNo').split(' ');
mkdirSync(dir, { recursive: true });
let base = process.env.SHOT_URL, server;
if (!base) { server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' }); await server.listen(); base = server.resolvedUrls.local[0]; }
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
p.setDefaultTimeout(90000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
p.on('pageerror', (e) => ok(false, `lỗi trang: ${e.message}`));
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && /WebGL|THREE|Bộ sưu tập/.test(m.text()) && !/X3595|TextureSource|toNonIndexed/.test(m.text())) ok(false, `${m.type()}: ${m.text().slice(0, 300)}`); });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await p.goto(`${base}play/${part === 'khung' ? '?taihet' : ''}`, { waitUntil: 'load', timeout: 300000 });
await p.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hidden'), null, { timeout: 300000 });
await p.evaluate(() => document.fonts.ready);

/** Mọi dòng chữ đang thấy trong màn, và chỗ đè, cắt, tràn. */
const scan = () => p.evaluate(() => {
  const root = document.getElementById('guns'), cx = document.createElement('canvas').getContext('2d'), lines = [], bad = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), r = document.createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement;
    if (!n.data.trim() || !e.getClientRects().length || e.closest('.bst-list')) continue;
    const cs = getComputedStyle(e);
    r.selectNodeContents(n);
    cx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    for (const c of r.getClientRects()) {
      const m = cx.measureText(n.data), y = c.top + (c.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
      const k = { s: n.data.trim(), l: c.left, r: c.right, t: y - m.actualBoundingBoxAscent, b: y + m.actualBoundingBoxDescent };
      for (let a = e; a && a !== root.parentElement; a = a.parentElement) {
        const q = a.getBoundingClientRect(), ac = getComputedStyle(a);
        if (ac.overflowX !== 'visible' && (k.l < q.left - 0.5 || k.r > q.right + 0.5 || k.t < q.top - 0.5 || k.b > q.bottom + 0.5)) bad.push(`bị cắt: "${k.s}"`);
      }
      const box = e.closest('.bst-dmg-row b, .bst-dmg-row > span, .bst-dmg-head > *, .bst-facts > div, .bst-rows > div, .bst-bars > div, .bst-main, button')?.getBoundingClientRect();
      if (box && (k.l < box.left - 0.5 || k.r > box.right + 0.5)) bad.push(`tràn ô: "${k.s}" ${(k.r - box.right).toFixed(0)} px`);
      if (k.b > innerHeight - 30) bad.push(`xuống quá thấp: "${k.s}"`);
      lines.push(k);
    }
  }
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const a = lines[i], c = lines[j];
    if (Math.min(a.r, c.r) - Math.max(a.l, c.l) > 1 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 0) bad.push(`đè nhau: "${a.s}" × "${c.s}"`);
  }
  const data = root.querySelector('.bst-data');
  if (data.scrollHeight > data.clientHeight + 1) bad.push(`cột phải dài quá ${data.scrollHeight - data.clientHeight} px`);
  const hint = root.querySelector('.bst-hint').getBoundingClientRect(), head = root.querySelector('.bst-traits').getBoundingClientRect();
  return { n: lines.length, bad, free: Math.round(hint.top - head.bottom) };
});
/** Ảnh súng trên canvas: phần khung có súng (khác màu nền ở góc) và súng có chạm mép không. */
const gun = () => p.evaluate(() => {
  const cv = document.querySelector('.bst-stage'), c = document.createElement('canvas'), w = c.width = 240, h = c.height = Math.round((240 * cv.height) / cv.width), g = c.getContext('2d');
  g.drawImage(cv, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, L = (x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  let x0 = w, x1 = -1, y0 = h, y1 = -1, lum = 0, n = 0;
  for (let y = 1; y < h; y++) for (let x = 1; x < w; x++) {
    const a = L(x, y), e = Math.max(...[L(x - 1, y), L(x, y - 1)].flatMap((q) => q.map((v, i) => Math.abs(v - a[i]))));
    if (e > 14) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); lum += (a[0] + a[1] + a[2]) / 3; n++; }
  }
  return { w: cv.width, h: cv.height, box: [x0 / w, x1 / w, y0 / h, y1 / h].map((v) => +v.toFixed(2)), lum: Math.round(lum / Math.max(1, n)), n };
});
const card = (id) => p.locator(`.bst-list button[data-gun="${id}"]`);

if (part === 'anh') {
  await p.click('#open-guns');
  await p.waitForSelector('.bst-list button');
  const ids = await p.$$eval('.bst-list button', (q) => q.map((e) => e.dataset.gun));
  const guns = await p.evaluate(async () => { const { WEAPONS } = await import('/src/game/weapons.ts'); return Object.values(WEAPONS).filter((d) => d.slot === 'primary' || d.slot === 'secondary').map((d) => d.id); });
  ok(guns.every((g) => ids.includes(g)), `danh sách có đủ ${guns.length} khẩu súng (${ids.length} món)`);
  ok(await p.$$eval('.bst-list img', (q) => q.length) === ids.length, 'món nào cũng có hình');
  const wrong = [], blank = []; let least = 1e9, tight = '';
  for (const id of ids) {
    await p.evaluate((g) => document.querySelector(`.bst-list button[data-gun="${g}"]`).click(), id);
    const keep = SHOTS.includes(id);
    await p.waitForTimeout(keep ? 750 : 620);
    const r = await scan(), v = await gun();
    if (r.bad.length) wrong.push(`${id}: ${[...new Set(r.bad)].slice(0, 5).join('; ')}`);
    if (r.free < least) { least = r.free; tight = id; }
    if (v.n < 60 || v.lum < 22 || v.box[0] < 0.02 || v.box[1] > 0.98 || v.box[2] < 0.02 || v.box[3] > 0.98) blank.push(`${id} ${JSON.stringify(v)}`);
    if (keep) await p.screenshot({ path: `${dir}/${id}_${W}.jpg`, quality: 90, type: 'jpeg' });
  }
  ok(!wrong.length, `chữ của ${ids.length} món ở ${W}×${H}${wrong.length ? '\n       ' + wrong.join('\n       ') : ': không đè, không cắt, không tràn'}`);
  ok(!blank.length, `hình 3D của ${ids.length} món${blank.length ? '\n       ' + blank.join('\n       ') : ': đều hiện, không đen, không chạm mép'}`);
  console.log(`     chỗ trống cho súng ít nhất ${least} px (${tight}); canvas ${JSON.stringify(await gun())}`);

  // Phím, tìm, lọc, xoay, phóng to
  const name = () => p.textContent('.bst-name'), pic = () => p.evaluate(() => { const cv = document.querySelector('.bst-stage'), c = document.createElement('canvas'); c.width = 64; c.height = 32; c.getContext('2d').drawImage(cv, 0, 0, 64, 32); return c.toDataURL(); });
  await card('ak47').click(); const first = await name();
  await p.keyboard.press('ArrowDown'); const second = await name();
  await p.keyboard.press('ArrowUp');
  ok(second !== first && await name() === first, `phím xuống / lên: ${first} → ${second} → ${await name()}`);
  // Danh sách không bao giờ dừng ở chỗ cắt ngang một hàng: lăn chuột từng nấc tới cuối rồi về, và phím xuống qua hết 62 món
  const cut = () => p.evaluate(() => { const l = document.querySelector('.bst-list'), q = l.getBoundingClientRect(); return [...l.querySelectorAll('h3, button')].filter((e) => { const r = e.getBoundingClientRect(); return r.height && r.bottom > q.top + 0.6 && r.top < q.bottom - 0.6 && (r.top < q.top - 0.6 || r.bottom > q.bottom + 0.6); }).map((e) => e.textContent); });
  const torn = await cut(), lb = await p.locator('.bst-list').boundingBox(), stops = new Set(), hid = [];
  await p.mouse.move(lb.x + 100, lb.y + lb.height / 2);
  for (const step of [100, 100, 100, 260, 700, 1100, 2000, 3000, -100, -430, -5000]) { await p.mouse.wheel(0, step); await p.waitForTimeout(420); torn.push(...await cut()); stops.add(await p.evaluate(() => document.querySelector('.bst-list').scrollTop)); if (step === 260) await p.screenshot({ path: `${dir}/danh_sach_cuon_${W}.jpg`, quality: 90, type: 'jpeg' }); }
  for (let i = 1; i < ids.length; i++) {
    await p.keyboard.press('ArrowDown');
    if (i % 6 && i < ids.length - 1) continue;
    await p.waitForTimeout(300); torn.push(...await cut());
    if (!await p.evaluate(() => { const r = document.querySelector('.bst-list .on').getBoundingClientRect(), q = document.querySelector('.bst-list').getBoundingClientRect(); return r.top >= q.top - 0.6 && r.bottom <= q.bottom + 0.6; })) hid.push(ids[i]);
  }
  ok(!torn.length && stops.size > 5, `danh sách cao ${lb.height} px, lăn dừng ở ${stops.size} chỗ khác nhau, ${torn.length ? 'có hàng bị cắt: ' + [...new Set(torn)].join(', ') : 'không hàng nào bị cắt'}`);
  ok(!hid.length && await p.evaluate(() => document.querySelector('.bst-list .on').dataset.gun) === ids.at(-1), `phím xuống qua hết danh sách, khẩu đang chọn luôn nằm trọn trong khung${hid.length ? ': khuất ' + hid : ''}`);
  const last = await name(); await p.click('.bst-find input'); await p.keyboard.type('than cong');
  ok(await p.$$eval('.bst-list button', (q) => q.filter((e) => e.offsetParent).length) === 1, 'gõ không dấu "than cong" ra đúng một khẩu');
  await p.keyboard.press('ArrowDown'); ok(await name() === last, 'đang gõ ô tìm thì phím xuống không đổi súng');
  await p.keyboard.press('Enter'); ok(await name() === 'Thần Công', 'Enter lấy khẩu tìm thấy');
  await p.click('.bst-tabs button[data-tab="3"]');
  ok(await p.$$eval('.bst-list button', (q) => q.filter((e) => e.offsetParent).length) === 8, 'lọc súng ngắm còn 8 khẩu');
  await p.screenshot({ path: `${dir}/loc_sung_ngam_${W}.jpg`, quality: 90, type: 'jpeg' });
  await p.click('.bst-tabs button[data-tab="3"]'); await card('m4a4').click(); await p.waitForTimeout(700);
  const box = await p.locator('.bst-stage').boundingBox(), mx = box.x + box.width / 2, my = box.y + box.height / 2, home = await pic();
  await p.mouse.move(mx, my); await p.mouse.down(); for (let i = 1; i <= 12; i++) await p.mouse.move(mx - i * 22, my + i * 5); await p.waitForTimeout(120); await p.mouse.up(); await p.waitForTimeout(200);
  const turned = await pic(); await p.waitForTimeout(500); ok(turned !== home && turned === await pic(), 'kéo thì xoay, dừng tay rồi thả thì đứng yên');
  await p.screenshot({ path: `${dir}/xoay_${W}.jpg`, quality: 90, type: 'jpeg' });
  await p.mouse.move(mx + box.width * 0.2, my); for (let i = 0; i < 6; i++) await p.mouse.wheel(0, -100); await p.waitForTimeout(200);
  ok(await pic() !== turned, 'lăn chuột thì phóng to'); await p.screenshot({ path: `${dir}/phong_to_${W}.jpg`, quality: 90, type: 'jpeg' });
  await p.mouse.dblclick(mx, my); await p.waitForTimeout(900); ok(await pic() === home, 'bấm đúp thì về đúng góc đầu');
  // Đứng yên không vẽ gì; rời màn thì trả bộ đệm
  const idle = await p.evaluate(async () => { const r = window.__game.renderer; let n = 0; const was = r.render; r.render = function (...a) { n++; return was.apply(this, a); }; await new Promise((q) => setTimeout(q, 600)); r.render = was; return n; });
  ok(idle === 0, `đứng yên 0,6 giây: ${idle} lượt vẽ`);
  const tex = () => p.evaluate(() => window.__game.renderer.info.memory.textures), open = await tex();
  await p.click('#tab-fun'); await p.waitForTimeout(300);
  ok(await tex() < open && await p.evaluate(() => document.querySelector('.bst-stage').width) === 1, `rời màn: ảnh trên card ${open} → ${await tex()}`);
  await p.click('#open-guns'); await p.waitForTimeout(700); ok((await gun()).n > 60, 'quay lại thì hiện lại súng');
  // Bắn thử vào thẳng Luyện aim với khẩu đang xem
  await card('famas').click(); await p.click('.bst-try');
  await p.waitForFunction(() => window.__game.running, null, { timeout: 60000 }); await p.waitForTimeout(800);
  ok(await p.evaluate(() => window.__game.player.weapon.def.id) === 'famas', 'BẮN THỬ vào Luyện aim, cầm đúng khẩu đang xem');
  await p.screenshot({ path: `${dir}/ban_thu_${W}.jpg`, quality: 90, type: 'jpeg' });
} else {
  await p.evaluate(() => { window.__f = []; let t = performance.now(); const go = () => { const n = performance.now(); window.__f.push([n, n - t]); t = n; requestAnimationFrame(go); }; requestAnimationFrame(go); });
  const programs = () => p.evaluate(() => window.__game.renderer.info.programs.length);
  const worst = async (act, wait = 700) => { await p.waitForTimeout(250); const at = await p.evaluate(() => performance.now()); await act(); await p.waitForTimeout(wait); return p.evaluate((t0) => Math.max(...window.__f.filter(([t]) => t > t0).map(([, d]) => d)), at); };
  // Thời gian thật của mã (không tính lúc máy bận việc khác): bấm chọn và vẽ một khung súng
  await p.evaluate(() => { const g = window.__game, was = g.lobbyPaint; window.__p = []; g.lobbyPaint = () => { const t = performance.now(); was(); window.__p.push(performance.now() - t); }; });
  const start = await programs();
  console.log(`     đứng yên ở sảnh 1,5 giây: khung chậm nhất ${(await worst(async () => {}, 1500)).toFixed(1)} ms`);
  const tabs = []; for (const id of ['#open-guns', '#tab-fun', '#open-guns', '#open-online', '#open-guns']) tabs.push([id, await worst(() => p.click(id))]);
  ok(tabs.every(([, v]) => v < 50), `đổi màn, khung chậm nhất: ${tabs.map(([n, v]) => `${n} ${v.toFixed(0)}`).join(', ')} ms`);
  // Xen kẽ một lượt không bấm gì sau mỗi hai lượt bấm: máy đang bận thì cả hai cùng xấu, chỉ phần chênh mới là của màn này
  const ids = await p.$$eval('.bst-list button', (q) => q.map((e) => e.dataset.gun)), out = [], idle = [];
  await p.evaluate(() => { window.__p.length = 0; });
  for (const [i, id] of ids.entries()) { await card(id).scrollIntoViewIfNeeded(); out.push([id, await worst(() => card(id).click(), 420)]); if (i % 2) idle.push(await worst(async () => {}, 460)); }
  const paint = await p.evaluate(() => Math.max(...window.__p)), slow = out.filter(([, v]) => v >= 50), many = (q) => q.filter((v) => v >= 50).length, mid = (q) => [...q].sort((x, y) => x - y)[q.length >> 1].toFixed(0);
  ok(!slow.length, `bấm chuột thật đổi ${out.length} món: khung chậm nhất giữa bảng ${mid(out.map(([, v]) => v))} ms, cao nhất ${Math.max(...out.map(([, v]) => v)).toFixed(0)} ms${slow.length ? `; quá 50 ms: ${slow.map(([n, v]) => `${n} ${v.toFixed(0)}`).join(', ')}` : ''}`);
  console.log(`     đối chứng ${idle.length} lượt không bấm gì: giữa bảng ${mid(idle)} ms, cao nhất ${Math.max(...idle).toFixed(0)} ms, ${many(idle)} lượt quá 50 ms; lượt vẽ súng lâu nhất ${paint.toFixed(1)} ms`);
  const box = await p.locator('.bst-stage').boundingBox(), mx = box.x + box.width / 2, my = box.y + box.height / 2;
  const turn = await worst(async () => { await p.mouse.move(mx, my); await p.mouse.down(); for (let i = 1; i <= 60; i++) { await p.mouse.move(mx + 260 * Math.sin(i / 8), my + 60 * Math.sin(i / 5)); await p.waitForTimeout(12); } await p.mouse.up(); }, 300);
  ok(turn < 50, `kéo xoay liên tục: khung chậm nhất ${turn.toFixed(0)} ms`);
  const end = await programs(); ok(end === start, `shader phải biên dịch thêm sau màn hình chờ: ${end - start}`);
}
console.log(fails ? `CÒN ${fails} LỖI` : 'XONG, không lỗi');
await b.close(); await server?.close();
process.exit(fails ? 1 : 0);

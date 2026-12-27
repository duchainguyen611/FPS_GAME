// Kiểm bảng chọn trong trận Vực Đá / Đại Dịch: có con trỏ khi mở, mất khi đóng, bấm được bằng chuột và phím, phím số không lọt ra ngoài đổi súng. URL=… node scripts/shop-cursor-check.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:5318/', dir = 'production/qa/evidence/shop-con-tro'; mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
const modes = (process.argv[2] ?? 'vucda,infection').split(',');
for (const mode of modes) {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.setDefaultTimeout(60000);
  p.on('pageerror', (e) => ok(false, e.message));
  p.on('console', (m) => { if (/khóa chuột/.test(m.text())) console.log('   ·', m.text()); });
  await p.addInitScript(() => { const o = Element.prototype.requestPointerLock; Element.prototype.requestPointerLock = function (x) { const r = o.call(this, x); r?.catch((e) => console.log('khóa chuột bị từ chối', JSON.stringify(x), e.name, e.message, navigator.userActivation.isActive)); return r; }; });
  await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0, showFps: 'on' })));
  await p.goto(url + 'play/'); await p.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hidden'));
  await p.click('#tab-fun'); await p.evaluate((m) => document.getElementById(m).click(), mode);
  ok(!(await p.isVisible('#fps')), 'sảnh: không có bảng FPS'); await p.keyboard.press('F3');
  ok(!(await p.isVisible('#fps')), 'sảnh: bấm F3 không hiện');
  await p.waitForTimeout(500); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running); await p.waitForTimeout(1500);
  ok(await p.isVisible('#fps'), 'trong trận: có bảng FPS');
  ok(!(await p.evaluate(() => document.getElementById('vcursor').checkVisibility())), 'trong trận, chưa mở bảng: không có con trỏ');
  const st = () => p.evaluate(() => { const g = window.__game, h = g.vucHud?.panel ? g.vucHud : g.infHud, r = document.elementFromPoint(800, 450); return { lock: g.input.locked, paused: g.paused, panel: h?.panel ?? null, tab: h?.tab, cur: !!document.getElementById('vcursor')?.checkVisibility(), px: document.getElementById('vcursor').style.transform, yaw: +g.player.yaw.toFixed(2), slot: g.player.current, phase: g.vuc?.phase ?? g.inf?.rules.phase, real: getComputedStyle(r).cursor, under: r.tagName }; });
  console.log(mode, 'vừa vào', JSON.stringify(await st()));
  await p.keyboard.press('KeyB'); await p.waitForTimeout(300);
  let s = await st(); console.log('  mở B', JSON.stringify(s)); ok(!!s.panel && s.lock && s.cur, `${mode}: mở shop có con trỏ`);
  await p.screenshot({ path: `${dir}/${mode}_shop.png` });
  await p.mouse.move(700, 400); await p.mouse.move(640, 380); await p.waitForTimeout(200); s = await st(); console.log('  rê', JSON.stringify(s));
  await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(300); s = await st(); console.log('  bấm chuột', JSON.stringify(s)); ok(s.tab >= 0 && s.slot === 'primary', `chuột bấm được nhóm súng (${s.tab})`); await p.keyboard.press('KeyB'); await p.waitForTimeout(200);
  await p.keyboard.press('Digit2'); await p.waitForTimeout(200); s = await st(); ok(s.tab === 1 && s.slot === 'primary', 'phím 2 mở nhóm 2'); await p.keyboard.press('KeyB'); await p.waitForTimeout(200); ok((await st()).tab === -1, 'B lùi về danh sách nhóm'); await p.keyboard.press('KeyB'); await p.waitForTimeout(200); s = await st(); ok(!s.panel && !s.cur, 'đóng bảng: hết con trỏ');
  await p.evaluate(() => { const g = window.__game; (g.vuc ? g.vucHud : g.infHud).close(); document.exitPointerLock(); }); await p.waitForTimeout(400);
  console.log('  nhả chuột', JSON.stringify(await st()));
  if (mode === 'vucda') {
    await p.evaluate(() => { const g = window.__game; g.input.lock(); g.setPaused(false); g.vuc.setPhase('rest', 20); }); await p.waitForTimeout(400);
    const a = await st(); console.log('  giờ nghỉ', JSON.stringify(a)); await p.screenshot({ path: `${dir}/${mode}_nang_cap.png` });
    ok(a.cur, 'bảng nâng cấp có con trỏ');
    await p.keyboard.press('KeyE'); await p.waitForTimeout(200); ok((await st()).panel === 'shop', 'E: sang kho súng');
    await p.keyboard.press('KeyE'); await p.waitForTimeout(200); ok((await st()).panel === 'up', 'E: về nâng cấp');
    await p.keyboard.down('Digit2'); await p.waitForTimeout(500); await p.keyboard.down('Digit2'); await p.waitForTimeout(300); s = await st(); await p.keyboard.up('Digit2'); await p.waitForTimeout(100); /* giữ lì phím: vẫn chỉ là một lần chọn */
    ok(a.panel === 'up' && !s.panel && s.slot === 'primary', `phím 2 chọn nâng cấp, súng giữ nguyên (${s.slot})`);
    await p.keyboard.press('Digit2'); await p.waitForTimeout(200); ok((await st()).slot === 'secondary', 'đóng bảng rồi bấm 2: đổi sang súng lục');
    await p.keyboard.press('KeyB'); await p.waitForTimeout(200); await p.keyboard.press('KeyR'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => { const g = window.__game; return !g.vucHud.panel && (g.vuc.slot(g.player).ready || g.vuc.phase !== 'rest'); }), 'R: sẵn sàng');
  }
  await p.close();
}
await b.close(); process.exit(bad ? 1 : 0);

/**
 * Dò ô HUD góc nhìn thứ nhất đè lên nhau ở nhiều cỡ màn hình, với nội dung nhiều nhất (radio 5 dòng, chat mở, tin hạ gục, gợi ý).
 *   URL=http://localhost:5317/ node scripts/hud-overlap.mjs [vuc,bom,vua,doi,tu,dich]  → in các cặp đè nhau, ảnh ở production/qa/evidence/hud-overlap/
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const dir = process.env.OUT ?? 'production/qa/evidence/hud-overlap'; mkdirSync(dir, { recursive: true });
const want = (process.argv[2] ?? 'vuc,bom').split(','), SIZES = [[1024, 600], [1280, 720], [1366, 768], [1920, 1080]];
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
let total = 0;
const overlaps = () => {
  const sel = ['#radar', '#zone-name', '#radio', '#chat-log', '#chat-row', '#chat-hint', '#vitals', '#ammo', '#emblem', '#kcards .kc', '#weaponbox', '#money-box', '#buy-hint', '#killfeed', '#viewers', '#spectate', '#hint', '#progress', '#dmgreport', '#topbar', '#timer-box', '#center-msg', '#mvp', '#fps', '#tdm-info', '#gg-hud .gg-race', '#gg-hud .gg-level', '#gg-hud .gg-event', '.inf-note', '.inf-count', '.inf-me > div', '.inf-line > div', '.inf-paw > div', '.inf-rage > div', '.vd-top', '.vd-team', '.vd-bag', '.vd-use', '.vd-note', '.vd-tip', '.vd-down', '.vd-panel', '.vd-board', '.vd-marks > div'];
  const text = new Set(['#spectate', '#center-msg', '#zone-name', '#chat-log', '#radio', '#chat-hint']);
  const box = [];
  for (const s of sel) for (const e of document.querySelectorAll(s)) {
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    let r = e.getBoundingClientRect();
    if (text.has(s)) { const kids = [...e.children].filter((k) => +getComputedStyle(k).opacity > 0.05 && k.getBoundingClientRect().bottom > r.top); if (s === '#radio' || s === '#chat-log') { if (!kids.length) continue; const q = kids.map((k) => k.getBoundingClientRect()); r = { left: Math.min(...q.map((v) => v.left)), right: Math.max(...q.map((v) => v.right)), top: Math.max(r.top, Math.min(...q.map((v) => v.top))), bottom: Math.max(...q.map((v) => v.bottom)) }; r.width = r.right - r.left; r.height = r.bottom - r.top; } else {   // chữ căn giữa trong khối rộng cả màn: chỉ lấy đúng phần có chữ
        const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), q = []; for (let n; (n = w.nextNode());) { const g = document.createRange(); g.selectNodeContents(n); q.push(...g.getClientRects()); }
        if (!q.length) continue; r = { left: Math.min(...q.map((v) => v.left)), right: Math.max(...q.map((v) => v.right)), top: Math.min(...q.map((v) => v.top)), bottom: Math.max(...q.map((v) => v.bottom)) }; r.width = r.right - r.left; r.height = r.bottom - r.top;
      } }
    // Minimap: tính theo vòng tròn nhìn thấy (93 % ô, xem hudSkin.css), rìa ô trong suốt không tính; Vượt ải vòng ở mép ô
    const round = s === '#radar'; if (round && !document.body.classList.contains('vuc')) { const k = r.width * .035; r = { left: r.left + k, right: r.right - k, top: r.top + k, bottom: r.bottom - k, width: r.width - 2 * k, height: r.height - 2 * k }; }
    if (r.width < 3 || r.height < 3) continue;
    box.push({ s, r, el: e, round }); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) box.at(-1).out = true;
  }
  /** Ô chữ nhật B nằm ngoài vòng tròn A. */
  const apart = (A, B) => { if (!A.round) return false; const R = A.r.width / 2, x = A.r.left + R, y = A.r.top + R; return Math.hypot(x - Math.max(B.r.left, Math.min(B.r.right, x)), y - Math.max(B.r.top, Math.min(B.r.bottom, y))) >= R; };
  const bad = box.filter((v) => v.out).map((v) => `${v.s} ra ngoài`);
  for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) { const A = box[i], B = box[j]; if (A.s === B.s || A.el.contains(B.el) || B.el.contains(A.el)) continue; const w = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left), h = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top); if (w > 2 && h > 2 && !apart(A, B) && !apart(B, A)) bad.push(`${A.s} × ${B.s} (${w.toFixed(0)}×${h.toFixed(0)})`); }
  return [...new Set(bad)];
};
const TAB = { vuc: '#vucda', vua: '#gungame', doi: '#teamdeathmatch', tu: '#deathmatch', dich: '#infection' };
for (const mode of want) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(100000); p.on('pageerror', (e) => console.log('LỖI', e.stack?.slice(0, 300)));
  await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
  await p.goto(process.env.URL + 'play/'); await p.waitForFunction(() => !!window.__game);
  if (TAB[mode]) { await p.click('#tab-fun'); await p.click(TAB[mode]); await p.click('#dm-start'); } else await p.click('#play');
  await p.waitForFunction(() => window.__game.running); await p.waitForTimeout(1200);
  await p.evaluate(() => { const g = window.__game; g.paused = false; g.input.locked = true; setInterval(() => { if (g.vuc) for (const c of g.chars) g.vuc.slot(c).guard = g.time + 9; }, 50); });
  const fill = (open) => p.evaluate((open) => {
    const g = window.__game, H = g.hud, c = g.chars; H.clearFeed();
    for (const t of ['Cần thêm người ở khu A, địch đông lắm!', 'Ném lựu nổ!', 'Tôi muốn mua khẩu AK-47 này!', 'Có địch ở phía sau lưng chúng ta', 'Đã rõ']) H.radio(c[1].name, t);
    for (let i = 0; i < 5; i++) H.kill(c[i % 4], c[(i + 1) % 5], 'ak47', true, i === 1, c[2]);
    for (const t of ['cả đội giữ cửa nhé, đừng chạy lẻ', 'ok', 'có con đang trèo bên trái kìa', 'sang phải', 'cứu tôi với']) g.showChat(c[2], t, 'team');
    H.setViewers(2); if (g.chat) open ? g.chat.start() : g.chat.close();
  }, open);
  const look = async (name) => { for (const [w, h] of SIZES) { await p.setViewportSize({ width: w, height: h }); await fill(name.includes('chat')); await p.waitForTimeout(260); const r = await p.evaluate(overlaps); total += r.length; console.log(`${mode} ${name} ${w}×${h}:`, r.length ? r.join(' · ') : 'không đè'); if (w === 1280 || r.length && w === 1024) await p.screenshot({ path: `${dir}/${mode}_${name}_${w}.png` }); } };
  await look('thuong'); await look('chat'); await fill(false);
  if (mode === 'vuc') {
    const go = (f) => p.evaluate(f);
    await go(() => { const m = window.__game.vuc; m.jump(5, 'hac_long_dia_tam', 'boss'); m.boss.skipIntro(); }); await p.waitForTimeout(500);
    await go(() => { const g = window.__game, m = g.vuc, w = m.devices[0]; setInterval(() => { if (window.__stay) g.player.pos.set(w.x, 0, w.z - 0.9); }, 16); window.__stay = true; window.__vh = g.vucHud; g.vucHud.note('Hai người cần kéo gần cùng lúc', 'Giữ F ở hai tời', 60); g.vucHud.tips = ['Kéo hai tời gần cùng lúc để mở giáp ngực. Bắn đúng mặt trời đồng giữa ngực.']; g.vucHud.tipLeft = 0; });
    await look('boss_dung_toi'); await look('boss_chat');
    await go(() => { const g = window.__game, m = g.vuc, p = g.player; window.__stay = false; m.slot(p).state = 'down'; m.slot(p).bleed = 99; }); await look('guc');
    await go(() => { const g = window.__game, m = g.vuc; m.jump(3, 'mao', 'boss'); m.reward(); m.phase = 'gift'; m.until = m.time + 999; g.vucHud.open('up', m, g.player); }); await look('nang_cap');
    await go(() => { const g = window.__game; g.vucHud.close(); g.vucHud.open('shop', g.vuc, g.player); }); await look('kho');
    await go(() => window.__game.vucHud.close()); await p.keyboard.down('Tab'); await look('bang_diem'); await p.keyboard.up('Tab');
  }
  await p.close();
}
console.log('tổng chỗ đè:', total); await b.close();

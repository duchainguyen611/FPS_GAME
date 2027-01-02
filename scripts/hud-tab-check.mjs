/**
 * Chơi thật từng chế độ rồi soi HUD, thẻ và huy hiệu hạ gục, bảng Tab (người dùng duyệt 2026-12-30). Hạ địch bằng đường sát thương của game.
 *   node scripts/hud-tab-check.mjs [bom,tu,vua,doi,dich,vuc,aim] [1600x900]   → in Đạt/HỎNG, ảnh ở production/qa/evidence/hud-tab-2026-12-30/
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const OUT = process.env.OUT ?? 'production/qa/evidence/hud-tab-2026-12-30'; mkdirSync(OUT, { recursive: true });
const want = (process.argv[2] ?? 'bom,tu,vua,doi,dich,vuc,aim').split(','), [W, H] = (process.argv[3] ?? '1600x900').split('x').map(Number), tail = W === 1600 ? '' : `_${W}`;
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' }); await server.listen(); const URL0 = server.resolvedUrls.local[0];
const TAB = { vuc: '#vucda', vua: '#gungame', doi: '#teamdeathmatch', tu: '#deathmatch', dich: '#infection' }, SHOOT = ['bom', 'tu', 'vua', 'doi'];
let bad = 0;
const run = async (mode) => {
  const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }), out = [];
  const ok = (v, t) => { out.push(`  ${v ? 'Đạt ' : 'HỎNG'} ${t}`); if (!v) bad++; };
  try {
    const p = await b.newPage({ viewport: { width: W, height: H } }); p.setDefaultTimeout(90000);
    p.on('pageerror', (e) => ok(false, `lỗi trang: ${e.stack?.slice(0, 400)}`)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) out.push(`  console: ${m.text().slice(0, 200)}`); });
    await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
    await p.goto(URL0 + 'play/'); await p.waitForFunction(() => !!window.__game);
    if (TAB[mode]) { await p.click('#tab-fun'); await p.click(TAB[mode]); await p.click('#dm-start'); } else if (mode === 'aim') { await p.click('#open-aim'); await p.click('#aim .go'); } else await p.click('#play');
    await p.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
    const ev = (f, a) => p.evaluate(f, a), shot = (n) => p.screenshot({ path: `${OUT}/${mode}_${n}${tail}.png` }), wait = (ms) => p.waitForTimeout(ms);
    // Chỉ những cú hạ do script gọi mới tính, để số đếm chắc chắn
    await ev((mode) => {
      const g = window.__game, real = g.applyDamage.bind(g); g.paused = false; g.input.locked = true;
      if (mode === 'aim' || mode === 'vuc') return;
      g.applyDamage = (...a) => { if (window.__let) real(...a); };
      window.__hit = (att, vic, head) => { vic.isSpawnProtected = att.isSpawnProtected = () => false; vic.helmet = false; vic.armor = 0; window.__let = true; real(att, vic, att.weapon.def, 999, 1, head ? 'head' : 'chest', 9); window.__let = false; };
      window.__kill = (head) => { const q = g.player, v = g.chars.find((c) => c !== q && c.alive && (g.ffa || c.team !== q.team)); if (!v) return false; window.__hit(q, v, head); return true; };
      if (g.match.phase === 'freeze') g.match.timeLeft = 0.1;
    }, mode);
    const card = () => ev(() => { const t = document.querySelector('#kcards .kc:not(.out) text'); return t && document.querySelector('#kcards').offsetParent !== null ? Number(t.textContent) : 0; });
    const badge = () => ev(() => { const e = document.querySelector('#killbanner'); return e.classList.contains('show') && !e.classList.contains('off') ? [e.querySelector('.nb text')?.textContent ?? '★', e.querySelector('b').textContent, !!e.querySelector('i')] : null; });
    const seen = (sel) => ev((sel) => { const e = document.querySelector(sel); return !!e && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }); }, sel);
    if (mode === 'dich') { await wait(400); await ev(() => { window.__game.inf.rules.timeLeft = 0.05; }); await p.waitForFunction(() => window.__game.inf.rules.phase === 'active'); }
    if (SHOOT.includes(mode)) await p.waitForFunction(() => window.__game.match.phase === 'live');
    await wait(1500); await shot('1_hud');
    ok(!(await card()), 'chưa hạ ai: không có thẻ');
    if (SHOOT.includes(mode)) {
      const NAMES = ['', 'HẠ GỤC', 'HẠ ĐÔI', 'HẠ BA', 'HẠ BỐN', 'HẠ NĂM'], top = mode === 'bom' ? 5 : 11; let good = true, last = '';
      for (let n = 1; n <= top; n++) {
        const head = n % 2 === 0; await p.waitForFunction((h) => window.__kill(h), head, { polling: 100 }); await p.waitForFunction((n) => document.querySelector('#kcards .kc:not(.out) text')?.textContent === String(n), n, { timeout: 1500 }).catch(() => {});
        const c = await card(), k = await badge(), ace = mode === 'bom' && n === 5, title = ace ? 'ACE' : NAMES[n] ?? `CHUỖI ${n} MẠNG`, right = c === n && k?.[0] === (ace ? '★' : String(n)) && k[1] === title && k[2] === head;
        if (!right) { good = false; last = `mạng ${n}: thẻ ${c}, huy hiệu ${JSON.stringify(k)}`; }
        if ([1, 2, 5, 11].includes(n)) { await wait(320); await shot(`2_ha_${n}`); }
      }
      ok(good, `hạ 1 tới ${top}: thẻ và huy hiệu cùng số, đúng tên bậc, HEADSHOT đúng lúc${mode === 'bom' ? ', đủ 5 trong vòng là ACE' : ', không có ACE'} ${last}`);
      if (mode === 'bom') {
        await p.waitForFunction(() => window.__game.match.round === 2, null, { timeout: 20000 }); await wait(500);
        ok(await card() === 5, `sang vòng 2 còn sống: thẻ vẫn ${await card()}`);
        await ev(() => { window.__game.match.timeLeft = 0.1; }); await p.waitForFunction(() => window.__game.match.phase === 'live'); await ev(() => window.__kill(false)); await wait(300);
        const k = await badge(); ok(await card() === 6 && k?.[0] === '6' && k[1] === 'CHUỖI 6 MẠNG', `hạ tiếp ở vòng 2: thẻ ${await card()}, huy hiệu ${JSON.stringify(k)}`);
      }
      await wait(2700); ok(await badge() === null && !(await ev(() => document.querySelector('#killbanner').childElementCount)), 'huy hiệu tự tắt');
    }
    if (mode === 'vuc') {   // lá chắn từ ấn: số cạnh máu và đoạn xanh nối sau máu
      const read = () => ev(() => { const s = document.querySelector('.vital.sh'), k = (e) => e.getBoundingClientRect(), m = k(document.querySelector('.meter')), now = k(document.querySelector('.meter .now')), sh = k(document.querySelector('.meter .sh')), q = k(s); return { on: s.checkVisibility(), text: s.textContent.trim(), hp: +((now.width) / m.width).toFixed(2), sh: +(sh.width / m.width).toFixed(2), join: Math.abs(sh.left - now.right) < 2, free: !s.checkVisibility() || q.left > k(document.querySelector('#hp')).right + 4 && q.right <= k(document.querySelector('#vitals')).right }; });
      const none = await read(); ok(!none.on && none.sh === 0, `không có lá chắn: ${JSON.stringify(none)}`);
      for (const [hp, sh] of [[120, 60], [70, 40], [120, 285]]) { await ev(([hp, sh]) => { const g = window.__game, m = g.vuc, s = m.slot(g.player); g.player.health = hp; s.shield = { hp: 0, until: 0 }; m.gifts.shield(s, 'ward', sh, 1e5); }, [hp, sh]); await wait(900); const r = await read(), all = Math.max(120, hp + sh); ok(r.on && r.text === String(sh) && Math.abs(r.hp - hp / all) < 0.02 && Math.abs(r.sh - sh / all) < 0.02 && r.join && r.free, `máu ${hp}, lá chắn ${sh}: ${JSON.stringify(r)}`); await shot(`2_la_chan_${sh}`); }
    }
    // Bảng Tab
    if (mode !== 'aim') {
      await ev(() => window.__game.chars.forEach((c, i) => { if (window.__game.vuc) return; c.deaths += window.__game.match?.deathmatch || window.__game.inf ? (i * 5) % 7 : i % 2; c.damageDealt += 60 + (i * 137) % 900; c.assists += i % 3; }));
      await p.keyboard.down('Tab'); await p.waitForFunction(() => { const e = document.querySelector('.tabb:not(.hidden)'); return e && +getComputedStyle(e).opacity === 1; }, null, { timeout: 4000 }).catch(() => ok(false, 'giữ Tab: bảng không hiện')); await wait(250); await shot('3_tab');
      const t = await ev(() => { const e = document.querySelector('.tabb:not(.hidden)'), r = e?.getBoundingClientRect(); return e && { thay: e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && +getComputedStyle(e).opacity === 1, rows: e.querySelectorAll('.br[data-id]').length, n: window.__game.chars.length, in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, box: [r.left, r.top, r.right, r.bottom].map(Math.round), me: e.querySelectorAll('.br.me').length, imgs: [...e.querySelectorAll('img')].filter((i) => !i.naturalWidth).length }; });
      ok(!!t && t.thay && t.rows === t.n && t.in && t.me === 1 && !t.imgs, `giữ Tab: ${JSON.stringify(t)}`);
      if (await ev(() => !!document.querySelector('.tabb .dg'))) {   // chữ "Trang bị" giữa hình súng; chữ, số, thanh sát thương thẳng lề phải và cách cột "% đầu"
        const a = await ev(() => { const B = document.querySelector('.tabb:not(.hidden)'), tx = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }, mid = (r) => (r.left + r.right) / 2, eq = B.querySelector('.th .eq'), th = B.querySelector('.th .dh'), dh = tx(th), all = [...B.querySelectorAll('.br[data-id] .dg')], d = all.filter((e) => Math.abs(tx(e).right - dh.right) < 200);
          return { sung: eq ? Math.max(...[...B.querySelectorAll('.gr .g')].map((g) => Math.abs(mid(g.getBoundingClientRect()) - mid(tx(eq))))) : 0, hang: d.length, sau: th.nextElementSibling ? tx(th.nextElementSibling).left - dh.right : 99, le: Math.max(...d.flatMap((e) => [tx(e).right, e.querySelector('u').getBoundingClientRect().right].map((v) => Math.abs(v - dh.right)))), cach: Math.min(dh.left - tx(B.querySelector('.th .dh').previousElementSibling).right, ...d.map((e) => e.querySelector('u').getBoundingClientRect().right - e.querySelector('u').getBoundingClientRect().width - tx(e.previousElementSibling).right)) }; });
        ok(a.sung < 1.5 && a.le < 1.5 && a.cach > 20 && a.sau > 20, `canh cột: ${JSON.stringify(a)}`);
      }
      ok(!(await seen('#weaponbox')) && !(await seen('#killfeed')), 'giữ Tab: cột vũ khí, tin hạ gục cất đi');
      if (SHOOT.includes(mode)) {   // xếp hạng đổi thì hàng trượt, không dựng lại
        const keep = await ev(() => { const g = window.__game, c = g.chars.filter((x) => x.team === g.player.team || g.ffa).at(-1), el = document.querySelector(`.tabb .br[data-id="${c.id}"]`); el.__cu = true; c.kills += 40; if (g.gunGame) c.gg.level = 7; return c.id; }); await wait(400);
        ok(await ev((id) => { const e = document.querySelector(`.tabb .br[data-id="${id}"]`); return !!e.__cu && [...e.parentElement.querySelectorAll('.br[data-id]')].indexOf(e) === 0; }, keep), 'người vừa vượt lên đứng đầu cột, giữ nguyên phần tử');
      }
      await p.keyboard.up('Tab'); await wait(120); ok(!(await seen('.tabb')) && !(await ev(() => document.body.classList.contains('tab-on'))), 'thả Tab: bảng tắt ngay');
    } else { await p.keyboard.down('Tab'); await wait(200); ok(!(await seen('.tabb')), 'Khởi động không có bảng Tab'); await p.keyboard.up('Tab'); }
    if (SHOOT.includes(mode)) {
      await ev(() => { const g = window.__game, f = g.chars.find((c) => c !== g.player && c.alive && (g.ffa || c.team !== g.player.team)); window.__hit(f, g.player, false); }); await wait(500);
      ok(await card() === 0, 'chết: thẻ mất'); await shot('4_chet');
      if (mode !== 'bom') { await p.waitForFunction(() => window.__game.player.alive, null, { timeout: 15000 }); await ev(() => window.__kill(true)); await wait(300); ok(await card() === 1, `sống lại hạ 1: thẻ ${await card()}`); }
    } else ok(!(await ev(() => document.querySelector('#killbanner').classList.contains('show'))), 'không có huy hiệu của chế độ bắn người');
  } catch (e) { ok(false, String(e).slice(0, 500)); }
  await b.close(); console.log(`${mode}\n${out.join('\n')}`);
};
// Ba trình duyệt một lúc, chung một máy chủ
const q = [...want]; await Promise.all([0, 1, 2].map(async () => { while (q.length) await run(q.shift()); }));
await server.close(); console.log(bad ? `CÒN ${bad} CHỖ HỎNG` : 'TẤT CẢ ĐẠT'); process.exit(bad ? 1 : 0);

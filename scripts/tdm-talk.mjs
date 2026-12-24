// Bot chat + bộ đàm ở Đấu đội, và luật bốc nhân vật theo chế độ. Mọi trận vào bằng nút thật ở sảnh.
// Chạy: node scripts/tdm-talk.mjs → ảnh ở production/qa/evidence/tdm/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/tdm';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['msedge', 'chrome', undefined]) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ }
}
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.setDefaultTimeout(180000);
page.on('pageerror', (e) => ok(false, `lỗi trang: ${e.message}`));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
const ev = (f, a) => page.evaluate(f, a);
await ev(() => {
  const g = window.__game;
  window.__radio = []; window.__chat = [];
  const r = g.teamRadio, c = g.showChat;
  g.teamRadio = function (who, en, ...a) { if (!this.ffa) window.__radio.push({ t: this.time, team: who.team, en, vi: a[2], human: who.human }); return r.call(this, who, en, ...a); };
  g.showChat = function (who, tx, sc, ...a) { window.__chat.push({ t: this.time, team: who.team, tx, sc, human: who.human }); return c.call(this, who, tx, sc, ...a); };
});
const started = () => page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
const me = () => ev(async () => { const { rosterOf } = await import('/src/game/roster.ts'); const g = window.__game, id = (c) => rosterOf(c.side === 'defend' ? 'police' : 'thief', c.id).id;
  return { me: id(g.player), side: g.player.side, mates: g.chars.filter((c) => c.team === g.player.team).map(id), foes: g.chars.filter((c) => c.team !== g.player.team).map(id) }; });
const quit = async () => { await ev(() => { document.exitPointerLock(); window.__game.quit(); }); await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => !!window.__game); };

// 1. Đấu đội
await page.click('#tab-fun'); await page.click('#teamdeathmatch');
ok(!(await page.isVisible('#fun-side')), 'Đấu đội: không có ô chọn phe');
await page.waitForTimeout(3000);
await page.screenshot({ path: `${dir}/10_sanh_dong_doi_cung_phe.png` });
await page.click('#dm-start'); await started();
let w = await me();
const kind = (a) => new Set(a.map((x) => x.slice(0, 2))).size;
ok(kind(w.mates) === 1 && kind(w.foes) === 1 && w.mates[0].slice(0, 2) !== w.foes[0].slice(0, 2) && w.mates.includes(w.me), `Đấu đội: bạn là ${w.me}, đồng đội ${w.mates}, địch ${w.foes}`);
await page.waitForFunction(() => window.__game.match.phase === 'live');
const t0 = await ev(() => window.__game.time);
await page.waitForTimeout(25000);
await page.screenshot({ path: `${dir}/11_radio_chat.png` });
// Gọi hỗ trợ bằng chat đội: có người đi tới thật
const help = await ev(() => { const g = window.__game, p = g.player; if (!p.alive) return 'chết'; g.humanChat(p, 'cứu tôi', 'team'); return g.bots.filter((b) => b.c.team === p.team && b.rally).length; });
ok(help === 'chết' || help > 0, `chat "cứu tôi": ${help} đồng đội tới`);
await page.waitForTimeout(8000);
// Tua nhanh phần còn lại của trận bằng nhịp thật
await ev(() => { const g = window.__game; for (let i = 0; i < 60 * 100; i++) g.tick(1 / 60); });
await page.waitForTimeout(2500);
const talk = await ev((t0) => { const g = window.__game, bot = (a) => a.filter((x) => !x.human); return { mins: (g.time - t0) / 60, radio: bot(window.__radio), chat: bot(window.__chat), dom: document.getElementById('radio').textContent }; }, t0);
const per = (a, team) => (a.filter((x) => x.team === team).length / talk.mins).toFixed(1);
ok(talk.radio.length > 0 && ['blue', 'orange'].every((t) => talk.radio.some((x) => x.team === t)), `bộ đàm: ${talk.radio.length} câu trong ${talk.mins.toFixed(1)} phút (mỗi phút: Xanh ${per(talk.radio, 'blue')}, Cam ${per(talk.radio, 'orange')})`);
ok(talk.chat.length > 0, `chat: ${talk.chat.length} câu (${(talk.chat.length / talk.mins).toFixed(1)}/phút)`);
const count = {}; for (const x of talk.radio) count[x.en] = (count[x.en] ?? 0) + 1;
console.log('Câu bộ đàm:', Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, n]) => `${n}× ${k}`).join(' | '));
console.log('Câu chat:', talk.chat.map((x) => `${x.sc}: ${x.tx}`).join(' | '));
const untr = await ev(async (l) => { const { radioVi } = await import('/src/ai/radioVi.ts'); return [...new Set(l.filter((x) => !x.vi && radioVi(x.en) === x.en).map((x) => x.en))]; }, talk.radio);
ok(untr.length === 0, `mọi câu bộ đàm có chữ tiếng Việt ${untr}`);

// 2. Tử chiến: chọn Khủng bố → là khủng bố; bot vẫn im bộ đàm
await quit();
await page.click('#tab-fun'); await page.click('#deathmatch'); await page.click('#fun-side button[data-v="attack"]');
await page.click('#dm-start'); await started();
ok((await me()).side === 'attack', `Tử chiến chọn Khủng bố: ${(await me()).me}`);
await ev(() => { const g = window.__game; g.__n = 0; const r = g.hud.radio; g.hud.radio = function (...a) { g.__n++; return r.apply(this, a); }; for (let i = 0; i < 60 * 40; i++) g.tick(1 / 60); });
ok(await ev(() => window.__game.__n) === 0, 'Tử chiến 40 giây: bot không nói bộ đàm (như cũ)');

console.log(fails ? `CÓ ${fails} MỤC HỎNG` : 'TẤT CẢ ĐẠT');
await browser.close(); await server.close();

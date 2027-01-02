// node tools/creature-voices/nghe_giong.mjs
// Dựng trang nghe mọi câu của 12 boss Vượt ải và quái Đại Dịch: production/qa/evidence/vuot-ai/giong-boss/nghe-giong.html, mở bằng cách bấm đúp. Trang phát thẳng các tệp
// trong public/assets/audio/creatures/noi, câu nào không có tệp thì ghi "Thiếu tệp".
import fs from 'node:fs'; import path from 'node:path'; import { createServer } from 'vite';
const root = path.resolve(import.meta.dirname, '../..'), read = (f) => JSON.parse(fs.readFileSync(path.join(root, 'src/game/vucDa/data', f), 'utf8'));
const old = read('thoai.json'), more = read('thoai_chieu.json'), MAIN = ['Ra mắt', 'Sang hình thái 2', 'Sang hình thái 3', 'Gục'], NOI = 'creatures/noi/';
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' }), { RADIO, HORDE_LINES, OPENING } = await vite.ssrLoadModule('/src/game/infection/talk.ts'), { hordeLine } = await vite.ssrLoadModule('/src/audio/monster.ts'); await vite.close();
const pairs = Object.values(RADIO).flat(), viOf = (en) => (pairs.find(([e]) => e === en) ?? pairs.filter(([e]) => e.includes('{n}')).map(([e, v]) => [e, v, en.match(/\d+/)?.[0]]).find(([e, , n]) => e.replace('{n}', n) === en)?.map((x, i, a) => (i === 1 ? x.replace('{n}', a[2]) : x)))?.[1] ?? '';
const data = [{ name: 'Đại Dịch', lines: [{ f: 'announcer_v2/' + OPENING.file, when: 'Mở màn', en: OPENING.en, vi: OPENING.vi }, ...HORDE_LINES.map((en) => ({ f: 'creatures/' + hordeLine(en), when: 'Bộ đàm quái vật', en, vi: viOf(en) }))] }, ...read('zodiac.json').bosses.map((z) => {
  const SAY = { X: 'Đòn quật gần', Y: 'Ném quặng', shut: 'Giáp khép lại', kill: 'Hạ được một người', hurt: 'Trúng điểm yếu', mad: 'Hoá điên', call: 'Gọi quái con' }, name = (c) => { if (SAY[c]) return SAY[c]; const p = z.phases['ABCDEF'.indexOf(c) % 3]; return `Chiêu ${c < 'D' ? p.attack : p.secondary.name}`; };
  return { name: z.name, lines: [...old[z.id].map(([en, vi], i) => ({ f: `${NOI}${z.id}_${i}`, when: MAIN[i], en, vi })), ...Object.entries(more[z.id]).flatMap(([c, l]) => l.map(([en, vi], i) => ({ f: `${NOI}${z.id}_${c}${i + 1}`, when: name(c), en, vi })))] };
})];
const html = `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nghe giọng boss và quái vật</title>
<style>
:root{--nen:#14171a;--the:#1c2125;--vien:#2e353b;--chu:#e6e3dc;--mo:#9aa3a8;--nhan:#e8874a}
*{box-sizing:border-box}body{margin:0;background:var(--nen);color:var(--chu);font:16px/1.5 "Segoe UI",system-ui,sans-serif}main{max-width:940px;margin:0 auto;padding:28px 20px 80px}
h1{font-size:28px;line-height:1.2;margin:0 0 6px}h2{font-size:20px;margin:0}p{margin:0;color:var(--mo);max-width:68ch}
.thanh{position:sticky;top:0;background:var(--nen);border-bottom:1px solid var(--vien);padding:12px 0;margin:16px 0 8px;display:flex;flex-wrap:wrap;gap:10px 20px;align-items:center}
label{display:inline-flex;gap:8px;align-items:center}input{width:150px;accent-color:var(--nhan)}section{margin-top:30px}.dau{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-bottom:10px}
button{font:inherit;color:var(--chu);background:#283036;border:1px solid var(--vien);border-radius:6px;padding:6px 14px;cursor:pointer}button:hover{border-color:var(--nhan)}button:focus-visible{outline:2px solid var(--nhan);outline-offset:2px}
.cau{display:grid;grid-template-columns:30px 82px 210px 1fr;gap:14px;align-items:center;background:var(--the);border:1px solid var(--vien);border-radius:8px;padding:9px 14px;margin-bottom:6px}
.nghe{background:var(--nhan);border-color:var(--nhan);color:#1a1008;font-weight:600}.dang{background:var(--chu);border-color:var(--chu)}button:disabled{background:none;border-color:var(--vien);color:var(--mo);font-weight:400;cursor:default;padding:6px 4px}
.mo{color:var(--mo);font-size:14px}@media(max-width:700px){.cau{grid-template-columns:30px 82px 1fr}.cau .loi{grid-column:1/4}}
</style></head><body><main><h1>Nghe giọng boss và quái vật</h1><p>Mọi câu của Đại Dịch và 12 boss Vượt ải, cắt từ bản ghi của bạn. Câu nào không ưng thì ghi lại tên boss và số thứ tự.</p>
<div class="thanh"><button id="dung">Dừng</button><label>Âm lượng <input type="range" id="to" min="0" max="100" value="91"></label><span id="dem" class="mo"></span></div><div id="ds"></div></main><script>
const DATA = ${JSON.stringify(data)}, DIR = '../../../../../public/assets/audio/', $ = (i) => document.getElementById(i), rows = [];
let now = null, run = 0;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
function stop() { run++; if (now) now.pause(); now = null; document.querySelectorAll('.dang').forEach((b) => b.classList.remove('dang')); }
const play = (r) => new Promise((ok) => { const a = now = new Audio(DIR + r.f + '.wav'); a.volume = $('to').value / 100; r.b.classList.add('dang'); const end = () => { r.b.classList.remove('dang'); ok(); }; a.onended = a.onerror = end; a.play().catch(end); });
function look(r) { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => { r.ok = true; r.b.disabled = false; r.b.textContent = 'Nghe'; count(); }; a.src = DIR + r.f + '.wav?' + Date.now(); }
const count = () => { const k = rows.filter((r) => r.ok).length; $('dem').textContent = k + '/' + rows.length + ' câu nghe được'; };
function line(l, i) { const e = el('div', 'cau'), b = el('button', 'nghe', 'Thiếu tệp'), t = el('div', 'loi'), r = { ...l, b, ok: false }; b.disabled = true; b.dataset.f = l.f; b.onclick = () => { const on = b.classList.contains('dang'); stop(); if (!on) play(r); }; t.append(el('div', '', l.en), el('div', 'mo', l.vi)); e.append(el('div', 'mo', String(i + 1)), b, el('div', 'mo', l.when), t); rows.push(r); look(r); return [e, r]; }
for (const z of DATA) {
  const s = el('section'), h = el('div', 'dau'), all = el('button', '', 'Nghe lần lượt'), made = z.lines.map(line);
  all.onclick = async () => { const on = all.classList.contains('dang'); stop(); if (on) return; const id = run; all.classList.add('dang'); for (const [, r] of made) { if (!r.ok) continue; await play(r); if (id !== run) return; await new Promise((k) => setTimeout(k, 500)); if (id !== run) return; } all.classList.remove('dang'); };
  h.append(el('h2', '', z.name), all); s.append(h, ...made.map((m) => m[0])); $('ds').append(s);
}
$('dung').onclick = stop; $('to').oninput = () => { if (now) now.volume = $('to').value / 100; }; count();
</script></body></html>`;
const out = path.join(root, 'production/qa/evidence/vuot-ai/giong-boss'); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'nghe-giong.html'), html); console.log(path.join(out, 'nghe-giong.html'));

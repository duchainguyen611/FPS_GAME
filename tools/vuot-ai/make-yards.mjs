/**
 * Sinh src/world/kheVong/yards.json (8 sân mới của Vượt ải) từ Maps/<id>/layout.json của gói KheVong_23.zip đã giải nén.
 * Toạ độ gói: tâm sân ở (0, 0), y về bắc. Toạ độ sân trong game: gốc ở góc trái cửa vào, y đi sâu vào sân.
 * Dùng: node tools/vuot-ai/make-yards.mjs <thư mục Maps>
 */
import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2]; if (!dir) throw new Error('thiếu thư mục Maps');
/** Khe mỏ thứ hai (x = −110) và thứ ba (x = 110); mỗi sân cách sân sau 10 m hành lang. */
const GORGES = [{ cx: -110, from: 48, list: ['ty_rat', 'suu', 'dan', 'mao'] }, { cx: 110, from: 50, list: ['ngo', 'mui', 'tuat', 'dau'] }];
const NAMES = { ty_rat: 'Hầm Mộ Đá', suu: 'Lò Trên Mây', dan: 'Rừng Trúc Đỏ', mao: 'Hồ Trăng', ngo: 'Trường Đua Lửa', mui: 'Mỏ Băng', tuat: 'Trạm Sét', dau: 'Sân Mặt Trời' };
const LINK = 10, STONE = 2, GROUND = 0;
const r2 = (v) => Math.round(v * 100) / 100;
let id = 6;
const rooms = GORGES.flatMap((g) => {
  let offset = g.from;
  return g.list.map((boss, i) => {
    const l = JSON.parse(fs.readFileSync(path.join(dir, boss, 'layout.json'), 'utf8')), [W, D] = l.sizeM, X = (v) => r2(v + W / 2), Y = (v) => r2(v + D / 2), mesh = [];
    const row = (name, x, y, w, d, top, color, thick, kind) => mesh.push([name, r2(x), r2(y), r2(w), r2(d), top, color, thick, kind, 0]);
    row('ground', W / 2, D / 2, W, D, 0, GROUND, 0.45, 'floor');
    // Chỗ gói vẽ không có sàn: góc sân thành ụ đá, hồ và lạch ở giữa thành bể nước bờ đá thấp
    if (boss !== 'dau') {
      const has = new Set(l.floorTiles2mXY.map((p) => p.join())), rows = [];
      for (let y = 1; y < D; y += 2) { const runs = []; let s = -1; for (let x = 1; x <= W + 1; x += 2) { const gap = x < W && !has.has(`${x - W / 2},${y - D / 2}`); if (gap && s < 0) s = x - 1; else if (!gap && s >= 0) { runs.push([s, x - 1]); s = -1; } } rows.push(runs); }
      const open = new Map();
      const close = (k, y1) => { const [x0, x1, y0] = open.get(k); open.delete(k); const rock = boss !== 'mao' && boss !== 'mui'; if (rock && l.points.some((q) => /^E[1-4]$/.test(q.id) && Y(q.xy[1]) + 2 > y0 && Y(q.xy[1]) - 2 < y1)) return; row(rock ? 'rock' : 'pool', (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, rock ? 3 : 0.5, STONE, rock ? 3 : 0.5, 'solid'); };
      rows.forEach((runs, j) => { const keys = new Set(runs.map((q) => q.join())); for (const k of [...open.keys()]) if (!keys.has(k)) close(k, j * 2); for (const [a, b] of runs) if (!open.has(`${a},${b}`)) open.set(`${a},${b}`, [a, b, j * 2]); });
      for (const k of [...open.keys()]) close(k, D);
    }
    for (const s of l.solids) if (Y(s.xy[1]) > 0) row(s.label, X(s.xy[0]), Y(s.xy[1]), s.size[0], s.size[1], s.size[2], STONE, s.size[2], 'solid');
    for (const x of [0.15, W - 0.15]) row('edge', x, D / 2, 0.3, D, 1.3, STONE, 1.3, 'solid');
    for (const y of [0, D]) for (const s of [-1, 1]) row('wall', W / 2 + s * (W / 4 + 2), y, W / 2 - 4, 0.35, 2, STONE, 2, 'solid');
    if (i + 1 < g.list.length) row('link', W / 2, D + LINK / 2, 8, LINK, 0, 1, 0.45, 'floor');
    const at = (k) => { const p = l.points.find((q) => q.id === k); return [X(p.xy[0]), Y(p.xy[1])]; }, markers = [];
    for (let k = 1; k <= 5; k++) markers.push(['P', ...at(`P${k}`), 0]);
    markers.push(['OUT', W / 2, D - 1, 0]);
    // Hang quái khoét ở vách bên, cùng độ sâu y với cửa quái E của gói
    for (const [k, x] of [['E1', 3], ['E3', 3], ['E2', W - 3], ['E4', W - 3]]) markers.push(['E', x, at(k)[1], 0]);
    markers.push(['B', ...at('B'), 0]);
    const out = { id: id++, name: NAMES[boss], boss, cx: g.cx, width: W, depth: D, offset, mesh, markers }; offset += D + LINK; return out;
  });
});
fs.writeFileSync('src/world/kheVong/yards.json', `{ "rooms": [\n${rooms.map((r) => { const { mesh, markers, ...o } = r; return `{ ${JSON.stringify(o).slice(1, -1)},\n  "mesh": [\n    ${mesh.map((m) => JSON.stringify(m)).join(',\n    ')}\n  ],\n  "markers": ${JSON.stringify(markers)} }`; }).join(',\n')}\n] }\n`);
for (const r of rooms) console.log(r.id, r.boss, r.name, r.width, r.depth, 'offset', r.offset, r.mesh.filter((m) => m[0] === 'rock' || m[0] === 'pool').map((m) => m.slice(0, 5).join()).join(' '));

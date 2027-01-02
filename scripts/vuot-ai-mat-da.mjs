/**
 * Đo độ cao đá thật dọc đường vào sân của boss Vượt ải rồi ghi src/game/vucDa/films/rockData.ts (phim ra mắt đặt bàn chân theo bảng này).
 * Sửa địa hình Khe Vọng thì chạy lại: node scripts/vuot-ai-mat-da.mjs, rồi soát bằng node scripts/vuot-ai-xuong.mjs <boss> chan
 */
import { writeFileSync } from 'node:fs';
import { BOSSES, goTo, openMatch } from './lib/vuot-ai-tran.mjs';
import { prepare } from './lib/vuot-ai-soi-vuong.mjs';
/** Ô đo theo toạ độ sân: [x đầu, x cuối, y đầu, y cuối, bước (m)]. Ô trước được ưu tiên. */
const AREAS = {
  than: [[-4, 15.5, 23.5, 26.5, 0.5], [-38, -3, 20, 30, 1]],
  suu: [[40, 62, 50, 59, 0.5]],
  dan: [[-9, 15, 52, 60, 0.5]],
  ngo: [[66, 77, 14, 42, 1], [70, 130, 14, 68, 2]],
  tuat: [[-14, 20, 49.5, 55.5, 0.5], [-38, -13, 48, 74, 1]],
  thiet_giac: [[-17, 1, 9, 23, 0.5], [-20, -9, -4, 9, 0.5], [-32, -12, -24, -4, 1]],
};
const { p, server, browser } = await openMatch({ tag: 'xuong' }); await prepare(p); const out = [];
for (const k of Object.keys(AREAS)) {
  await goTo(p, k);
  const rows = await p.evaluate(async ([k, n, areas]) => {
    const g = window.__game, m = g.vuc, L = await import('/src/world/kheVong/layout.ts'); window.__clock.hold(); m.jump(n, k, 'boss'); for (let i = 0; i < 8; i++) window.__clock.step(16.7);
    const X = areas.flatMap((a) => [a[0], a[1]]), Y = areas.flatMap((a) => [a[2], a[3]]), mid = L.toWorld(m.stage, (Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2), w = window.__world(g.vucStage.visuals.boss?.root ?? null, mid.x, mid.z, 60);
    const high = (x, y) => { const q = L.toWorld(m.stage, x, y); let top = 110; for (let n = 0; n < 12; n++) { const c = window.__cross(w, { x: q.x, y: top, z: q.z }, { x: q.x + 0.001, y: -2, z: q.z + 0.001 }); if (!c) break; const at = top + c.k * (-2 - top); if (!/cay|glow|-do-/.test(c.name)) return at; top = at - 0.01; } return -9; };
    const r = areas.map(([x0, x1, y0, y1, s]) => { const rows = []; for (let y = y0; y <= y1 + 1e-6; y += s) { let row = ''; for (let x = x0; x <= x1 + 1e-6; x += s) row += (Math.round(high(x, y) * 10) + 90).toString(36).padStart(2, '0'); rows.push(row); } return { x: x0, y: y0, s, rows }; });
    window.__clock.free(); return r;
  }, [k, BOSSES.indexOf(k) + 1, AREAS[k]]);
  out.push(`  ${k}: [${rows.map((a) => `{ x: ${a.x}, y: ${a.y}, s: ${a.s}, rows: [\n${a.rows.map((r) => `    '${r}',`).join('\n')}\n  ] }`).join(', ')}],`); console.log(k, 'xong');
}
writeFileSync('src/game/vucDa/films/rockData.ts', `// Sinh bằng scripts/vuot-ai-mat-da.mjs, không sửa tay. Độ cao đá thật dọc đường vào sân: mỗi ô hai chữ số hệ 36 = cao × 10 + 90.\nimport type { Patch } from './rock';\nexport const ROCKS = {\n${out.join('\n')}\n} satisfies Record<string, Patch[]>;\n`);
await browser.close(); await server.close(); process.exit(0);

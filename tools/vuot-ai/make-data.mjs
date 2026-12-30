/**
 * Chép dữ liệu gói KheVong_23.zip (đã giải nén) thành src/game/vucDa/data/{zodiac,enemies,rewards}.json, và tạo khung
 * bosses/<id>.body.ts, species/<id>.body.ts nếu chưa có (không ghi đè file đã có).
 * Dùng: node tools/vuot-ai/make-data.mjs <thư mục gói>
 */
import fs from 'node:fs';
import path from 'node:path';
const src = process.argv[2]; if (!src) throw new Error('thiếu thư mục gói');
const read = (f) => JSON.parse(fs.readFileSync(path.join(src, f), 'utf8')), out = 'src/game/vucDa/data', save = (f, v) => fs.writeFileSync(`${out}/${f}.json`, JSON.stringify(v, null, 1) + '\n');
const rename = (v) => JSON.parse(JSON.stringify(v).replaceAll('Khe Vọng', 'Vượt Ải'));
const z = read('zodiac.json'), e = read('enemies.json'), r = read('rewards.json');
save('zodiac', rename({ ...z, bosses: undefined, list: undefined, thresholds: z.thresholds, safety: z.safety, bosses: (Array.isArray(z.bosses) ? z.bosses : Object.values(z.bosses)).map(({ look, myth, breakAnimation, ...b }) => b) }));
save('enemies', rename(e)); save('rewards', { version: r.version, baseHP: r.baseHP, perSeal: r.perSeal });   // 74 ấn được chọn nằm ở an.json, viết tay
const make = (f, s) => { if (!fs.existsSync(f)) { fs.writeFileSync(f, s); console.log('tạo', f); } };
for (const [id, list] of Object.entries(e.families)) {
  const h = { N1: [0.9, 0.42], N2: [1, 0.42], V1: [2.1, 0.55], V2: [2.3, 0.7], E: [3.1, 0.9] };
  make(`src/game/vucDa/species/${id}.body.ts`, `import type { MobBody } from '../zodiac';\n\n/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong ${id}.ts. */\nexport const BODIES: Record<string, MobBody> = {\n${list.map((m) => { const [y, w] = h[m.role]; return `  /** ${m.name}. Vùng ngắt: ${m.counter} */\n  ${m.speciesId}: { height: ${y}, radius: ${w},${m.flight ? ' fly: 1.4,' : ''} parts: [['body', ${-w}, 0, ${-w}, ${w}, ${(y * 0.72).toFixed(2)}, ${w}], ['head', ${-w * 0.5}, ${(y * 0.72).toFixed(2)}, ${-w}, ${w * 0.5}, ${y}, ${(w * 0.4).toFixed(2)}]], cut: [${-w * 0.4}, ${(y * 0.4).toFixed(2)}, ${-w - 0.1}, ${w * 0.4}, ${(y * 0.7).toFixed(2)}, ${(-w * 0.4).toFixed(2)}] },`; }).join('\n')}\n};\n`);
}
const locks = { ty_rat: [2, ['k1', 'k2']], suu: [2, ['k1']], dan: [2, ['k1']], hac_long_dia_tam: [2, ['k1', 'k2']], mui: [2, ['k1']], dau: [2, ['k1']], thiet_giac: [0, ['k1']] };
for (const b of (Array.isArray(z.bosses) ? z.bosses : Object.values(z.bosses))) {
  const L = locks[b.id], phase = (i) => { const y = [4.6, 6.4, 6.6][i]; return `    // Pha ${i + 1}: điểm yếu là ${b.phases[i].weakSpot}\n    { height: ${y}, parts: [['head', -0.9, ${(y * 0.62).toFixed(1)}, -3, 0.9, ${y}, -1], ['body', -1.6, ${(y * 0.25).toFixed(1)}, -1.6, 1.6, ${(y * 0.8).toFixed(1)}, 1.8], ['legs', -1.5, 0, -1.5, 1.5, ${(y * 0.25).toFixed(1)}, 1.6]], weak: [[-0.6, ${(y * 0.4).toFixed(1)}, -1.9, 0.6, ${(y * 0.62).toFixed(1)}, -1.5]]${L && L[0] === i ? `, locks: { ${L[1].map((k, j) => `${k}: [[${j ? 0.7 : -1.3}, ${(y * 0.45).toFixed(1)}, -1.9, ${j ? 1.3 : -0.7}, ${(y * 0.55).toFixed(1)}, -1.5]]`).join(', ')} }` : ''} },`; };
  make(`src/game/vucDa/bosses/${b.id}.body.ts`, `import type { BossBody } from '../zodiac';\n\n/** Vùng trúng đạn của ${b.name}; phải khớp hình trong ${b.id}.ts. */\nexport const BODY: BossBody = {\n  solid: 1.6,\n  phases: [\n${[0, 1, 2].map(phase).join('\n')}\n  ],\n};\n`);
}

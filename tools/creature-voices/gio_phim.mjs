// Xuất giờ từng động tác của 24 phim (12 phim xuất hiện, 12 phim chết) ra giây thật, cho bộ dựng tiếng động tieng_phim.py.
//   node tools/creature-voices/gio_phim.mjs <tệp .json ra>
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const out = process.argv[2], s = await createServer({ configFile: false, root: '.', logLevel: 'error', cacheDir: 'node_modules/.vite-gio-phim', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } });
const load = (f) => s.ssrLoadModule('/src/game/vucDa/' + f);
const { realOf } = await load('entrance.ts'), { filmScore } = await load('filmSound.ts'), { BOSS_IDS } = await load('zodiac.ts'), marks = {};
for (const [k, f] of Object.entries({ ty_rat: 'ty_rat_phim', suu: 'suu_vao', dan: 'dan_phim', mao: 'mao_phim', hac_long_dia_tam: 'hac_long_phim', ti_snake: 'ti_snake_duong', ngo: 'ngo_phim', mui: 'mui_phim', dau: 'dau_phim', tuat: 'tuat_duong', thiet_giac: 'thiet_giac_vao' })) {
  const m = await load(`bosses/${f}.ts`); marks[k] = Object.fromEntries(Object.entries(m).filter(([n, v]) => n === n.toUpperCase() && typeof v !== 'function'));
}
const films = Object.fromEntries(BOSS_IDS.flatMap((k) => [k, `chet_${k}`]).map((id) => [id, filmScore(id)]));
const clock = Object.fromEntries(BOSS_IDS.map((k) => [k, Array.from({ length: 231 }, (_, i) => [i / 20 - 4, realOf(k, i / 20 - 4)])]));
writeFileSync(out, JSON.stringify({ films, marks, clock }, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
console.log(Object.entries(films).map(([id, f]) => `${id} ${f.secs.toFixed(2)}s ${f.cues.length}`).join(' | ')); await s.close();

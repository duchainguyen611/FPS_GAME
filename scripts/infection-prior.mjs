// Gộp kinh nghiệm các chuỗi học trong file kết quả của infection-sim (INF_LEARN=1) thành bản luyện sẵn src/game/infection/tacticsPrior.ts.
// Chạy: node scripts/infection-prior.mjs <kết quả.json>
import { readFileSync, writeFileSync } from 'node:fs';
const { matches } = JSON.parse(readFileSync(process.argv[2], 'utf8')), last = new Map();
for (const m of matches) if (m.store && (last.get(m.page)?.rounds ?? -1) < m.store.rounds) last.set(m.page, m.store);
const stores = [...last.values()], WEIGHT = 30, KEEP = 3, TRIAL = 20;
const sum = (key) => { const o = {}; for (const s of stores) for (const [k, [n, v]] of Object.entries(s[key])) { const a = (o[k] ??= [0, 0]); a[0] += n; a[1] += v; } return o; };
const fit = (o, cap) => Object.fromEntries(Object.entries(o).map(([k, [n, v]]) => { const f = Math.min(1, cap / n); return [k, [+(n * f).toFixed(1), +(v * f).toFixed(2)]]; }));
const arms = Object.fromEntries(Object.entries(sum('arms')).filter(([k]) => !k.includes(':new'))), invented = { human: {}, zombie: {} };
let serial = 0;
for (const side of ['human', 'zombie']) {
  const all = stores.flatMap((s) => Object.entries(s.invented[side]).map(([id, plan]) => { const e = s.arms[`${side}:early:${id}`] ?? [0, 0], l = s.arms[`${side}:late:${id}`] ?? [0, 0]; return { plan, e, l, n: e[0] + l[0], v: (e[1] + l[1]) / Math.max(1, e[0] + l[0]) }; }))
    .filter((x) => x.n >= TRIAL).sort((a, b) => b.v - a.v).slice(0, KEEP);
  for (const x of all) { const id = `new${++serial}`; invented[side][id] = x.plan; arms[`${side}:early:${id}`] = x.e; arms[`${side}:late:${id}`] = x.l; }
}
const rounds = stores.reduce((a, s) => a + s.rounds, 0);
const store = { v: 1, rounds, arms: fit(arms, WEIGHT), invented, serial, areas: fit(sum('areas'), 3000), classes: fit(sum('classes'), 60) };
writeFileSync('src/game/infection/tacticsPrior.ts', `/**
 * Kinh nghiệm luyện sẵn cho bot Đại Dịch, sinh bằng scripts/infection-prior.mjs từ ${rounds} vòng bot đấu bot (${stores.length} chuỗi học).
 * Máy người chơi học tiếp từ đây. Không sửa tay.
 */
import type { TacticStore } from './tactics';

export const INFECTION_PRIOR: TacticStore = ${JSON.stringify(store, null, 1).replace(/\[\s+([-\d.]+),\s+([-\d.]+)\s+\]/g, '[$1, $2]')};
`);
console.log(`${stores.length} chuỗi, ${rounds} vòng`);
for (const [k, [n, v]] of Object.entries(sum('arms')).filter(([k]) => !k.includes(':new')).sort()) console.log(k.padEnd(24), String(Math.round(n)).padStart(4), (v / n).toFixed(3));
console.log(JSON.stringify(invented));

// Phần chạy của vuc-da-sim.mjs: <mức> <seed,seed,…>, mỗi trận in một dòng JSON.
import { Bench } from '../tests/vucDa/host.ts';
import { points } from '../src/game/vucDa/rules.ts';
import { PACE } from '../src/game/vucDa/config.ts';
// Thử nhịp khác mà không sửa file: PACE='{"intervalS":3}' node scripts/vuc-da-sim.mjs thuong 48
const [tier, seeds] = process.argv.slice(2);
if (process.env.PACE) Object.assign(PACE[tier], JSON.parse(process.env.PACE));
/** Một đợt / boss quá chừng này giây là trận kẹt: dừng và ghi lại cảnh để sửa. */
const STUCK = 420;
for (const seed of seeds.split(',').map(Number)) {
  const b = new Bench(tier, seed), m = b.mode;
  let key = '', at = 0, stuck = '';
  b.run(3600, () => {
    const k = `${m.stage}${m.phase}${m.wave}${m.attempt}`;
    if (k !== key) { key = k; at = b.time; }
    if (b.time - at > STUCK) stuck = `${k} quái ${m.mobs.list.map((o) => `${o.kind}@${o.x.toFixed(1)},${o.y.toFixed(1)},${o.z.toFixed(1)}/${o.state}`).join(';')} chờ ${m.enemies} máy ${m.machines.map((o) => o.kind + o.state + o.x.toFixed(0) + ',' + o.z.toFixed(0))} giữ ${m.hold} xe ${JSON.stringify(m.cart)} bot ${b.chars.map((c) => `${c.name}@${c.pos.x.toFixed(1)},${c.pos.y.toFixed(1)},${c.pos.z.toFixed(1)}:${m.slot(c).state}:${m.slot(c).task}`).join(';')}`;
    return m.phase === 'over' || !!stuck;
  });
  const s = m.stats, wipes = {};
  for (const e of b.events) if (e.ev?.k === 'state' && (e.ev.p === 'retry' || e.ev.p === 'defeat')) { const k = `ải ${e.ev.s}${e.ev.boss ? ' boss' : ''}`; wipes[k] = (wipes[k] || 0) + 1; }
  console.log(JSON.stringify({ seed, stuck, won: m.won, first: m.won && s.retries === 0, stage: m.stage, at: m.waveDef?.id, boss: m.boss?.kind ?? '', min: +(b.time / 60).toFixed(1), retries: s.retries, base: s.base, downs: s.downs, hits: s.hits, wipes, rescues: s.rescues, rush: s.rush, pillar: s.pillar, discharge: s.discharge, cabinet: s.cabinet, winch: s.winch, miss: s.winchMiss, skipped: s.skipped, falls: s.falls, dry: s.dry, mobStuck: s.mobStuck, botStuck: s.botStuck, points: [...m.slots.values()].map((x) => points(x.score)), times: s.times, logs: s.logs }));
}

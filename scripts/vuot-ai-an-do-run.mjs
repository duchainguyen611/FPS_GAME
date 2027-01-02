// Phần chạy của vuot-ai-an-do.mjs: <số seed> <mốc hoặc mã> <phần thứ mấy> <số phần>, mỗi trận in một dòng JSON.
import { Bench } from '../tests/vucDa/host.ts';
import { GIFTS } from '../src/game/vucDa/an.ts';
import { RULES } from '../src/game/vucDa/config.ts';
const [n, what, j, jobs] = process.argv.slice(2), FLOOR = { bac: 4, vang: 7, kim: 10 };
RULES.foe.mobHp = RULES.foe.bossHp = RULES.foe.dmg = 0;   // sức địch không tăng theo ấn: so thẳng tác dụng
const pick = Object.values(GIFTS).filter((g) => !what || g.tier === what || what.split(',').includes(g.id)), floors = [...new Set(pick.map((g) => FLOOR[g.tier]))];
const list = [...floors.map((floor) => ({ id: '', tier: '', floor })), ...pick.map((g) => ({ id: g.id, tier: g.tier, floor: FLOOR[g.tier] }))].flatMap((q) => Array.from({ length: +n }, (_, s) => ({ ...q, seed: 901 + s })));
for (const q of list.filter((_, i) => i % +jobs === +j)) {
  const b = new Bench('thuong', q.seed, { dt: 1 / 30, standIn: true }), m = b.mode, need = q.id && ['incense', 'time_seal', 'twin_seal'].includes(q.id) ? ['firecracker', 'med_beacon'] : [];
  for (const c of b.chars) { const s = m.slot(c); s.took = q.id ? [...need, q.id] : []; for (const id of s.took) { m.gifts.taken(s, id); if (GIFTS[id].set === 'forge') s.gun.relic = true; } }
  if (q.id === 'piggy' || q.id === 'dragon_grow') for (const c of b.chars) m.slot(c).g[q.id].n = q.id === 'piggy' ? 3 : 1;   // giữa chừng quãng dùng
  m.jump(q.floor); if (q.id === 'piggy' || q.id === 'dragon_grow') for (const c of b.chars) m.slot(c).g[q.id].n = q.id === 'piggy' ? 3 : 1;
  const t0 = b.time; let took = 0; const fx = m.onFx; m.onFx = (e) => { if (e.k === 'took') took += e.dmg; fx(e); };
  // Ai gục thì đứng dậy ngay với đầy máu và được đếm: trận nào cũng đánh tới hết nên thời gian so được với nhau
  let downs = 0; const step = b.step.bind(b); b.step = () => { step(); for (const c of b.chars) if (m.slot(c).state !== 'up') { downs++; m.raise(c, 999, c.id); m.slot(c).guard = 0; } };
  const down = m['down'].bind(m); m['down'] = (c, src) => { down(c, src); downs++; m.raise(c, 999, c.id); m.slot(c).guard = m.time + 1; };   // gục giữa nhịp: không để cả đội cùng gục mà tính thua
  b.run(900, () => m.phase === 'hint' || m.phase === 'slain' || m.phase === 'over' || m.phase === 'defeat');
  console.log(JSON.stringify({ ...q, secs: b.time - t0, took, downs, won: m.phase === 'slain' || m.phase === 'hint' ? 1 : 0 }));
}

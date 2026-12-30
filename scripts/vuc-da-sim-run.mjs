// Phần chạy của vuc-da-sim.mjs: <mức> <seed,seed,…> <chế độ>, mỗi tầng (hoặc mỗi lượt) in một dòng JSON.
//   ca-luot: leo trọn 12 tầng · tu-10: vào thẳng Ải 10 với đủ món rồi leo tới hết (tu-9-9: dừng sau Ải 9) · tung-tang: mỗi tầng một trận riêng, đủ 12 boss · boss: chỉ đánh boss · <tên boss>: chỉ tầng của boss đó
import { Bench } from '../tests/vucDa/host.ts';
import { points } from '../src/game/vucDa/rules.ts';
import { BOTS, RULES, TIERS } from '../src/game/vucDa/config.ts';
import { BOSS_IDS } from '../src/game/vucDa/zodiac.ts';
import { BOT } from '../src/game/vucDa/bots.ts';
const [tier, seeds, what = 'tung-tang', onlyBoss = ''] = process.argv.slice(2);
// Thử độ khó mà không sửa file: SET='hp=1.1,dmg=1.6,mob=1.5,pace=0.7' đè hệ số của bậc đang chạy; NGUOI=1: một người đứng yên (trường hợp xấu nhất);
// một bot đóng vai người thật nên giáp phải do nó ra tay, DONG_VAI=0 thì cả đội là bot thường
for (const [k, v] of (process.env.SET ?? '').split(',').filter(Boolean).map((q) => q.split('='))) TIERS[tier][k] = +v;
// FOE='hit=0.05,dmg=0.06': đè cách địch mạnh lên theo sức đội (RULES.foe)
for (const [k, v] of (process.env.FOE ?? '').split(',').filter(Boolean).map((q) => q.split('='))) RULES.foe[k] = +v;
// SUC='mui:dmg=0.8;tuat:dmg=1.2,bossHp=1.1': đè sức địch riêng của từng ải (RULES.tune)
for (const [k, l] of (process.env.SUC ?? '').split(';').filter(Boolean).map((q) => q.split(':'))) RULES.tune[k] = Object.fromEntries(l.split(',').map((q) => q.split('=')).map(([a, v]) => [a, +v]));
// SUNG='ak47,rpk,m240_tesla,gatling,m240b': súng của năm bot theo thứ tự Sơn (đóng vai người), Bình, Khải, Duy, Hải
(process.env.SUNG ?? '').split(',').filter(Boolean).forEach((g, i) => { BOTS[i].gun = g; });
// BOTSET='pace=5.45,strafe.least=0': đè số của bot (BOT ở bots.ts)
for (const [k, v] of (process.env.BOTSET ?? '').split(',').filter(Boolean).map((q) => q.split('='))) { const p = k.split('.'), last = p.pop(); p.reduce((o, i) => o[i], BOT)[last] = +v; }
/** Một hiệp / boss quá chừng này giây là trận kẹt: dừng và ghi lại cảnh để sửa. */
const STUCK = +(process.env.KET ?? 420), DT = 1 / 30;
function play(seed, floor, kind, to, skip = 0, last = 12) {
  const b = new Bench(tier, seed, { dt: DT, humans: +(process.env.NGUOI ?? 0), standIn: process.env.DONG_VAI !== '0' }), m = b.mode;
  if (kind) m.jump(floor, kind, to);
  // Vào thẳng ải `skip` với đủ món như đã leo từ đầu: nhận thưởng của từng ải trước đó
  if (skip) { for (let f = 1; f < skip; f++) { m.floor = f; m.run.seals = f; m.reward(); m.takeGifts(); } m.jump(skip); }
  let key = '', at = 0, stuck = '';
  const t0 = performance.now(), start = m.floor;
  b.run(6000, () => {
    const k = `${m.floor}${m.phase}${m.wave}`;
    if (k !== key) { key = k; at = b.time; }
    if (b.time - at > STUCK) stuck = `${m.kind} ${m.phase}${m.wave + 1} quái ${m.mobs.list.map((o) => `${o.kind}@${o.x.toFixed(1)},${o.y.toFixed(1)},${o.z.toFixed(1)}/${o.state}`).join(';')} chờ ${m.enemies} máy ${m.devices.filter((d) => d.state !== 'off').map((d) => `${d.tag}:${d.look}:${d.state}@${d.x.toFixed(1)},${d.z.toFixed(1)}`)} việc ${JSON.stringify(m.task)} boss ${m.boss ? `${m.boss.state} pha ${m.boss.phase} máu ${m.boss.hp | 0} câu ${m.boss.puzzle.def.id ?? ''} bước ${m.boss.puzzle.s.step}` : ''} bot ${b.chars.map((c) => `${c.name}@${c.pos.x.toFixed(1)},${c.pos.y.toFixed(1)},${c.pos.z.toFixed(1)}:${m.slot(c).state}:${m.slot(c).task}`).join(';')}`;
    return m.phase === 'over' || !!stuck || m.floor > last || (!!kind && (m.phase === 'hint' || (m.phase === 'slain' && m.won)));
  });
  const s = m.stats, won = kind ? m.phase === 'hint' || (m.won && m.phase === 'slain') : m.floor > last || m.ended === 'cleared';
  console.log(JSON.stringify({ seed, kind: kind ?? 'lượt', floor: m.floor, from: start, won, stuck, at: `${m.kind}/${m.phase}${m.wave + 1}`, boss: m.boss ? { p: m.boss.phase, hp: +(m.boss.hp / m.boss.max || 0).toFixed(2) } : null, min: +(b.time / 60).toFixed(1), downs: s.downs, hits: s.hits, opened: s.opened, misses: s.misses, used: s.used, rescues: s.rescues, falls: s.falls, dry: s.dry, mobStuck: s.mobStuck, botStuck: s.botStuck, skipped: s.skipped, cuts: s.cuts, crates: s.crates, points: b.chars.map((c) => points(m.slot(c).score)), times: s.times, logs: s.logs.slice(0, 40), ms: Math.round(performance.now() - t0) }));
}
for (const seed of seeds.split(',').map(Number)) {
  if (what === 'ca-luot') { play(seed); continue; }
  if (what.startsWith('tu-')) { play(seed, 0, undefined, undefined, ...what.split('-').slice(1).map(Number)); continue; }
  const list = BOSS_IDS.filter((k) => (!onlyBoss && !BOSS_IDS.includes(what)) || k === onlyBoss || k === what);
  // Mỗi seed đặt boss vào một tầng khác nhau để số đo trải đủ 12 tầng
  for (const k of list) play(seed * 100 + BOSS_IDS.indexOf(k), 1 + ((seed * 5 + BOSS_IDS.indexOf(k) * 7) % 12), k, what === 'boss' ? 'boss' : 'prep');
}

// Đo độ khó khi có người làm việc riêng đều tay (design/gdd/vuot-ai-viec-rieng.md), không cần trình duyệt. Mỗi seed đánh đủ các ải theo từng cách:
//   tat: tắt việc riêng · bot: có việc riêng, người chơi giả chỉ bắn · nguoi: người chơi giả làm việc riêng ngay khi hết nghỉ
// Dùng: node scripts/vuc-da-side-sim.mjs [số seed] [seed đầu] [boss,boss | tat-ca] [file json ra] [mức] [cách,cách]
// 36 seed × 12 ải × 2 cách khoảng một phút. Gộp nhiều lần chạy: GOP=a.json,b.json node scripts/vuc-da-side-sim.mjs 0. Thử số khác: SIDE='can.blow.hurt=0.4,can.rest=36'
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
const [n = '20', from = '1', only = 'tat-ca', out = '', tier = 'thuong', arms = 'tat,nguoi'] = process.argv.slice(2);
const rows = (process.env.GOP ?? '').split(',').filter(Boolean).flatMap((f) => JSON.parse(readFileSync(f, 'utf8')));
if (+n) {
  const outDir = join(tmpdir(), 'vuc-da-side-sim'), file = `sim-${process.pid}.mjs`, jobs = Math.min(+n, 6, Math.max(1, Math.floor(availableParallelism() / 2)));
  await build({ configFile: false, publicDir: false, logLevel: 'error', build: { ssr: 'scripts/vuc-da-side-sim-run.mjs', outDir, emptyOutDir: false, minify: false, target: 'node22', rollupOptions: { output: { entryFileNames: file } } }, ssr: { noExternal: true } });
  await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise((done, bad) => {
    const seeds = Array.from({ length: +n }, (_, i) => +from + i).filter((_, i) => i % jobs === j), p = spawn(process.execPath, ['--no-warnings', join(outDir, file), tier, seeds.join(','), arms, only], { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = '';
    p.stdout.on('data', (d) => { buf += d; });
    p.on('close', (code) => { if (code) return bad(new Error(`tiến trình ${j} lỗi ${code}`)); for (const l of buf.split('\n')) if (l.startsWith('{')) rows.push(JSON.parse(l)); done(); });
  })));
  if (out) writeFileSync(out, JSON.stringify(rows));
}
const lose = (r) => (r.end === 'defeat' || r.end === 'over' ? 1 : 0), mean = (l, f) => l.reduce((s, r) => s + f(r), 0) / Math.max(1, l.length), se = (l, f) => { const m = mean(l, f); return l.length < 2 ? Infinity : Math.sqrt(l.reduce((s, r) => s + (f(r) - m) ** 2, 0) / (l.length - 1) / l.length); };
/** Hiệu từng cặp cùng seed, cùng ải (a[i] với b[i]) và nửa khoảng tin cậy 95%; dấu * khi khoảng này không chứa 0. */
const diff = (a, b, f, d = 1, k = 1) => { const pair = a.map((r, i) => f(b[i]) - f(r)), v = mean(pair, (x) => x) * k, e = 1.96 * se(pair, (x) => x) * k; return `${v > 0 ? '+' : ''}${v.toFixed(d)}±${e.toFixed(d)}${Math.abs(v) > e ? '*' : ' '}`; };
const list = [...new Set(rows.map((r) => r.floor))].sort((a, b) => a - b), other = arms.split(',').filter((a) => a !== 'tat');
for (const arm of other) {
  console.log(`\n${tier}: ${arm} so với tắt việc riêng (hiệu từng cặp cùng seed ± 95%; * là ngoài sai số)`);
  console.log(['ải', 'sân', 'boss', 'số lượt', 'thua% tắt/có', 'hiệu', 'gục tắt/có', 'hiệu', 'máu mất tắt/có', 'hiệu %', 'giây tắt/có', 'hiệu', 'xong/ải', 'hỏng', 'phần hại'].join(' | '));
  for (const f of [...list, 0]) {
    const base0 = new Map(rows.filter((r) => r.arm === 'tat' && (!f || r.floor === f)).map((r) => [r.seed, r])), b = rows.filter((r) => r.arm === arm && base0.has(r.seed)), a = b.map((r) => base0.get(r.seed));
    if (!b.length) continue;
    const L = (r) => r.lost, base = mean(a, L);
    console.log([f || 'cả', f ? b[0].yard : '', f ? b[0].kind : '', `${b.length}`, `${(mean(a, lose) * 100).toFixed(0)}/${(mean(b, lose) * 100).toFixed(0)}`, diff(a, b, lose, 0, 100), `${mean(a, (r) => r.downs).toFixed(1)}/${mean(b, (r) => r.downs).toFixed(1)}`, diff(a, b, (r) => r.downs), `${base.toFixed(0)}/${mean(b, L).toFixed(0)}`, diff(a, b, L, 0, 100 / base), `${mean(a, (r) => r.t).toFixed(0)}/${mean(b, (r) => r.t).toFixed(0)}`, diff(a, b, (r) => r.t, 0), mean(b, (r) => r.done).toFixed(1), mean(b, (r) => r.fail).toFixed(1), mean(b, (r) => r.side).toFixed(1)].join(' | '));
  }
}
const slow = rows.filter((r) => r.t > 890); if (slow.length) console.log('Trận quá 15 phút:', slow.map((r) => `${r.kind}#${r.seed}/${r.arm}`).join(' '));
if (rows.length) console.log(`${rows.length} trận, ${(mean(rows, (r) => r.ms ?? 0) / 1000).toFixed(2)} giây máy mỗi trận, bot kẹt ${mean(rows, (r) => r.stuck).toFixed(2)}`);

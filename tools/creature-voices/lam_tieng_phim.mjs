// Dựng lại toàn bộ tiếng động phim Vượt ải: lấy giờ động tác → dựng .wav → nén .ogg → ghi giờ đã dựng cho phép thử so.
//   node tools/creature-voices/lam_tieng_phim.mjs <thư mục bản thu .raw> [các phim]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [raw, ...rest] = process.argv.slice(2), only = rest.flatMap((v) => v.split(',')), T = 'tools/creature-voices/', W = '.scratch/phim-wav', gio = '.scratch/gio.json', stamp = 'tests/vucDa/phim_tieng.json';
const run = (cmd, args) => new Promise((ok, no) => spawn(cmd, args, { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error(`${cmd} ${args[0]}: ${c}`)) : ok())));
mkdirSync(W, { recursive: true }); await run('node', [T + 'gio_phim.mjs', gio]);
const g = JSON.parse(readFileSync(gio, 'utf8')), ids = only.length ? only : Object.keys(g.films);
if (existsSync(T + 'duong_phim.json')) { g.path = JSON.parse(readFileSync(T + 'duong_phim.json', 'utf8')); writeFileSync(gio, JSON.stringify(g)); }
await Promise.all([0, 1, 2, 3].map((i) => ids.filter((_, j) => j % 4 === i)).filter((l) => l.length).map((l) => run('python', ['-I', T + 'tieng_phim.py', raw, gio, W, l.join(',')])));
if (!only.length) { mkdirSync('public/assets/audio/creatures/buoc', { recursive: true }); await run('python', ['-I', '-X', 'utf8', T + 'tieng_phim.py', raw, gio, 'public/assets/audio/creatures/buoc', 'buoc']); }   // bước chân trong trận
await run('node', [T + 'nen_ogg.mjs', W, 'public/assets/audio/creatures/phim', ...ids]);
const old = existsSync(stamp) ? JSON.parse(readFileSync(stamp, 'utf8')) : {}; for (const id of ids) old[id] = [g.films[id].secs, ...g.films[id].cues.map((c) => c.note + c.at.toFixed(2))].join(' ');
writeFileSync(stamp, JSON.stringify(old, null, 1) + '\n');

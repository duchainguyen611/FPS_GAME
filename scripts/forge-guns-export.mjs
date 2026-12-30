// Xuất lại súng lò rèn bằng Blender (hai khẩu một lúc cho nhẹ máy) rồi thu gọn. Cần biến BLENDER nếu Blender không ở D:/Blender/blender.exe.
// node scripts/forge-guns-export.mjs [mã súng…]
import { spawn } from 'node:child_process';
const want = process.argv.slice(2), ids = want.length ? want : ['forge_crossbow', 'forge_cannon', 'forge_flame', 'forge_drum', 'forge_ray'];
const run = (cmd, args, keep) => new Promise((ok, no) => { const p = spawn(cmd, args); let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d)); p.on('close', (c) => { const l = o.split(/\r?\n/).filter((x) => keep.test(x)); if (l.length) console.log(l.join('\n')); c ? no(new Error(`${cmd} lỗi ${c}`)) : ok(); }); });
const queue = [...ids];
await Promise.all([0, 1].map(async () => { for (let id; (id = queue.shift());) await run(process.env.BLENDER ?? 'D:/Blender/blender.exe', ['--background', '--python-exit-code', '1', '--python', 'tools/weapon-rebuild/new_gun.py', '--', 'public/assets', id], /^GUN|Error|line \d+/); }));
await run(process.execPath, ['tools/weapon-rebuild/shrink.mjs', ...ids.flatMap((id) => [`public/assets/weapons/${id}.glb`, `public/assets/fp/guns/${id}.glb`])], /./);

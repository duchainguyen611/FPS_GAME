// Dò chỗ vật đâm vào nhau ở map Đà Nẵng: biển bị che, cột điện chạm nhà, lá cờ chạm nhà.
//   node --max-old-space-size=6144 scripts/dn-clash-check.mjs [--glb=public/assets/map/map_da_nang.glb] [--json=src/world/maps/daNang.json] [-v]
// Mặc định đọc bản đã nhập (map_da_nang.glb, toạ độ game) và lá cờ trong daNang.json → in số chỗ còn lỗi.
// Chỉ đo, không sửa (sửa ở scripts/import-mesh-map.mjs).
import { readFileSync } from 'node:fs';
import { glbTris } from './lib/glbTris.mjs';
import { TriGrid, signShifts, poleNudges, flagFixes } from './lib/dnFix.mjs';
import { flagFrame } from '../src/world/meshFlags.ts';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const glb = arg('glb', 'public/assets/map/map_da_nang.glb');
const json = JSON.parse(readFileSync(arg('json', 'src/world/maps/daNang.json'), 'utf8'));
const verbose = process.argv.includes('-v');
const tris = glbTris(glb).filter((t) => !/water|flag/i.test(t.mat));
// Bản gộp không còn tên node: cột điện nhận theo vật liệu thân cột (pole_concrete) — chỉ dùng cho bản gốc có tên node
const grid = new TriGrid(tris);
const { fixes, deep } = signShifts(tris, grid);
console.log(`biển: ${fixes.length} tấm có vật nhô ra đè lên (cần đẩy ra), ${deep.length} tấm bị che sâu`);
if (verbose) for (const f of fixes) console.log('  ', f.c.map((v) => v.toFixed(2)).join(','), 'đẩy', f.shift.toFixed(3));
const poles = poleNudges(tris, /\/PowerPole_\d+$/, grid);
console.log(`cột điện: ${poles.length} cột chạm nhà` + (poles.length ? ': ' + poles.map((p) => `${p.path.split('/').pop()}${p.d ? ' → ' + p.d.join(',') : ' (không dời được)'}`).join('; ') : ''));
const flags = flagFixes(json.flags, tris, flagFrame, grid);
console.log(`cờ: ${flags.length}/${json.flags.length} lá chạm nhà` + (verbose ? '\n' + flags.map((r) => `   #${r.i} ${r.hits} tg ${r.ok ? `→ hướng ${r.dir}${r.shift ? ` dời ${r.shift} m` : ''}` : 'không dời được → bỏ'}`).join('\n') : ''));

// Thay ảnh texture thứ <i> trong GLB bằng file PNG mới, ghi ra file MỚI. node replace_image.mjs <vào.glb> <ra.glb> <ảnh.png> [i=0]
import { readFileSync, writeFileSync } from 'node:fs';
const [inp, out, png, idx = '0'] = process.argv.slice(2);
if (!inp || !out || inp === out) throw new Error('cần <vào> <ra> khác nhau');
const b = readFileSync(inp), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl)), bin = b.slice(28 + jl);
const views = j.bufferViews.map((v) => bin.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
views[j.images[+idx].bufferView] = readFileSync(png);
const parts = []; let off = 0;
j.bufferViews.forEach((v, i) => { const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; } v.byteOffset = off; v.byteLength = views[i].length; parts.push(views[i]); off += views[i].length; });
let BB = Buffer.concat(parts); BB = Buffer.concat([BB, Buffer.alloc((4 - (BB.length % 4)) % 4)]); j.buffers = [{ byteLength: BB.length }];
let JS = Buffer.from(JSON.stringify(j)); JS = Buffer.concat([JS, Buffer.alloc((4 - (JS.length % 4)) % 4, 0x20)]);
const H = Buffer.alloc(12); H.writeUInt32LE(0x46546c67, 0); H.writeUInt32LE(2, 4); H.writeUInt32LE(28 + JS.length + BB.length, 8);
const c = (len, t) => { const x = Buffer.alloc(8); x.writeUInt32LE(len, 0); x.writeUInt32LE(t, 4); return x; };
writeFileSync(out, Buffer.concat([H, c(JS.length, 0x4e4f534a), JS, c(BB.length, 0x004e4942), BB]));
console.log(out, 'byte', 28 + JS.length + BB.length);

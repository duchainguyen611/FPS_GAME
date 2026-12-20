// Chỉnh clip Reload của AK47 góc nhìn thứ nhất: hạ băng đạn (kênh Magazine.translation) trong một khoảng của clip
// để nắm tay trái ôm phần dưới băng, không chồng lên băng. Độ dài clip, số khung giữ nguyên; chỉ sửa số trong
// accessor của kênh đó (accessor không dùng chung với clip khác — script kiểm trước khi sửa).
// Chạy lại sau transplant.mjs (transplant chép clip từ file gốc nên sẽ mất chỉnh sửa này):
//   node tools/weapon-rebuild/fix_ak_reload.mjs public/assets/fp/police/ak47_v2.glb [dy=-0.025] [t0=0.10] [t1=0.40]
// t0/t1: phần trăm độ dài clip; dy: mét theo trục Y của node cha băng đạn (âm = xuống). Có vùng chuyển 0,06 s hai đầu.
// Ghi dấu vào animations[Reload].extras.fixAkReload nên chạy lại không cộng dồn. KHÔNG dùng cho file gốc.
import { readFileSync, writeFileSync } from 'node:fs';

const [file, dyArg, t0Arg, t1Arg] = process.argv.slice(2);
if (!file || !/_v2\.glb$/.test(file)) { console.error('Chỉ sửa file *_v2.glb'); process.exit(1); }
const DY = dyArg ? +dyArg : -0.025, P0 = t0Arg ? +t0Arg : 0.1, P1 = t1Arg ? +t1Arg : 0.4, RAMP = 0.06;

const buf = readFileSync(file);
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
const binHead = 20 + jsonLen;
const binLen = buf.readUInt32LE(binHead);
const bin = Buffer.from(buf.slice(binHead + 8, binHead + 8 + binLen));

const anim = json.animations.find((a) => a.name === 'Reload');
if (!anim) throw new Error('không có clip Reload');
if (anim.extras?.fixAkReload !== undefined) { console.log('đã chỉnh trước đó:', JSON.stringify(anim.extras.fixAkReload), '→ bỏ qua'); process.exit(0); }
const ch = anim.channels.find((c) => json.nodes[c.target.node].name === 'Magazine' && c.target.path === 'translation');
if (!ch) throw new Error('không có kênh Magazine.translation');
const smp = anim.samplers[ch.sampler];
const shared = json.animations.some((a) => a.samplers.some((s) => s !== smp && s.output === smp.output));
if (shared) throw new Error('accessor dùng chung với clip khác — không sửa tại chỗ');
const view = (i) => { const a = json.accessors[i], v = json.bufferViews[a.bufferView]; if (v.byteStride) throw new Error('stride'); return { a, off: (v.byteOffset ?? 0) + (a.byteOffset ?? 0) }; };
const tin = view(smp.input), tout = view(smp.output);
const n = tin.a.count, dur = bin.readFloatLE(tin.off + (n - 1) * 4);
const T0 = P0 * dur, T1 = P1 * dur;
const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
let changed = 0;
for (let i = 0; i < n; i++) {
  const t = bin.readFloatLE(tin.off + i * 4);
  const w = Math.min(smooth((t - (T0 - RAMP)) / RAMP), smooth(((T1 + RAMP) - t) / RAMP));
  if (w <= 0) continue;
  const o = tout.off + (i * 3 + 1) * 4;
  bin.writeFloatLE(bin.readFloatLE(o) + DY * w, o);
  changed++;
}
anim.extras = { ...(anim.extras ?? {}), fixAkReload: { dy: DY, from: P0, to: P1 } };
let js = Buffer.from(JSON.stringify(json), 'utf8');
js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const out = Buffer.alloc(12 + 8 + js.length + 8 + bin.length);
out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
out.writeUInt32LE(js.length, 12); out.writeUInt32LE(0x4e4f534a, 16); js.copy(out, 20);
out.writeUInt32LE(bin.length, 20 + js.length); out.writeUInt32LE(0x004e4942, 24 + js.length); bin.copy(out, 28 + js.length);
writeFileSync(file, out);
console.log(`${file}: Reload ${dur.toFixed(2)} s, hạ băng ${DY} m từ ${T0.toFixed(2)} đến ${T1.toFixed(2)} s, sửa ${changed}/${n} khung`);

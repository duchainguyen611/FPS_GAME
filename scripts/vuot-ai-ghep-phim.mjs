/**
 * Ghép 12 phim xuất hiện của boss Vượt ải thành một video, theo thứ tự ải (người dùng 2027-01-02). Hình giữ nguyên, không nén lại;
 * bỏ đoạn cuối mỗi phim đã về màn hình chơi, tiếng hạ êm ở chỗ nối.
 *   node scripts/vuot-ai-ghep-phim.mjs [tệp ra]      mặc định: production/qa/evidence/vuot-ai/phim-ra-mat/12-boss-xuat-hien.mp4
 *   TIENG=thư_mục node scripts/vuot-ai-ghep-phim.mjs  phim nào có tiếng thu riêng ở đó (quay-phim với cùng TIENG) thì dùng nó thay cho tiếng trong phim
 */
import { chromium } from 'playwright'; import { createServer } from 'node:http'; import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { BOSSES } from './lib/vuot-ai-tran.mjs';
const dir = 'production/qa/evidence/vuot-ai/phim-ra-mat', out = process.argv[2] ?? `${dir}/12-boss-xuat-hien.mp4`, FPS = 60, FADE = 0.12, TAIL = 31;
/** Các hộp con của một đoạn mp4. */
const boxes = (b, at = 0, end = b.length) => { const l = {}; while (at + 8 <= end) { const n = b.readUInt32BE(at), t = b.toString('latin1', at + 4, at + 8); (l[t] ??= []).push(b.subarray(at + 8, at + n)); at += n; } return l; };
const dig = (b, ...path) => path.reduce((x, t) => boxes(x)[t][0], b);
/** Khung hình của một phim do vuot-ai-quay-phim.mjs đóng gói: một đường hình, các khung nằm liền nhau. */
function film(id) {
  const file = readFileSync(`${dir}/${id}.mp4`), trak = boxes(boxes(file).moov[0]).trak[0], stbl = dig(trak, 'mdia', 'minf', 'stbl'), t = boxes(stbl), entry = t.stsd[0].subarray(8), key = new Set();
  if (t.stco[0].readUInt32BE(4) !== 1) throw new Error(`${id}: không phải tệp do công cụ quay phim tạo`);
  for (let i = 0; i < t.stss[0].readUInt32BE(4); i++) key.add(t.stss[0].readUInt32BE(8 + i * 4) - 1);
  let at = t.stco[0].readUInt32BE(8); const list = Array.from({ length: t.stsz[0].readUInt32BE(8) }, (_, i) => { const n = t.stsz[0].readUInt32BE(12 + i * 4), d = file.subarray(at, at + n); at += n; return { d, key: key.has(i) }; });
  return { id, file, list, entry };
}
const films = BOSSES.map(film); if (films.some((f) => !f.entry.equals(films[0].entry))) throw new Error('các phim nén khác kiểu nhau, không nối thẳng được');
const server = createServer((q, r) => { const f = films.find((v) => q.url === `/${v.id}.mp4`); if (q.url.endsWith('.f32')) { r.end(readFileSync(process.env.TIENG + q.url)); return; } if (q.url === '/') { r.setHeader('content-type', 'text/html'); r.end('<p>'); } else if (!f) { r.writeHead(404); r.end(); } else { const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? 'bytes=0-'), a = +m[1], b = m[2] ? +m[2] : f.file.length - 1; r.writeHead(206, { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'content-length': b - a + 1, 'content-range': `bytes ${a}-${b}/${f.file.length}` }); r.end(f.file.subarray(a, b + 1)); } }).listen(0);
const browser = await chromium.launch({ channel: 'chrome', headless: true }), p = await browser.newPage(); p.setDefaultTimeout(300000); await p.goto(`http://localhost:${server.address().port}/`);
// Công cụ quay thu dư nửa giây sau khi hết phim (đã về màn hình chơi); bỏ thêm một khung cho chắc
for (const f of films) f.keep = f.list.length - TAIL;
const clean = process.env.TIENG ? Object.fromEntries(readdirSync(process.env.TIENG).filter((v) => v.endsWith('.f32')).map((v) => [v.split('.')[0], [v, +v.split('.')[1]]])) : {}; if (process.env.TIENG) console.log(`tiếng thu riêng: ${Object.keys(clean).join(', ') || 'không có'}; phim khác giữ tiếng của chính nó`);
const starts = []; let total = 0; for (const f of films) { starts.push(total); total += f.keep; }
const sound = await p.evaluate(async ([l, secs, fps, fade]) => { const R = 48000, N = Math.round(secs * R), L = new Float32Array(N), Q = new Float32Array(N);
  const plain = async ([f, rate]) => { const d = new Float32Array(await (await fetch(`/${f}`)).arrayBuffer()), n = d.length / 2, o = new OfflineAudioContext(2, Math.round((n / rate) * R), R), b = o.createBuffer(2, n, rate), s = o.createBufferSource(); for (const c of [0, 1]) { const q = b.getChannelData(c); for (let i = 0; i < n; i++) q[i] = d[i * 2 + c]; } s.buffer = b; s.connect(o.destination); s.start(); return o.startRendering(); };
  for (const [id, at, n, own] of l) { const a = own ? await plain(own) : await new OfflineAudioContext(2, R, R).decodeAudioData(await (await fetch(`/${id}.mp4`)).arrayBuffer()), from = Math.round((at / fps) * R), len = Math.round((n / fps) * R), F = Math.round(fade * R); for (const [c, o] of [[0, L], [1, Q]]) { const d = a.getChannelData(c); for (let i = 0; i < len && i < d.length; i++) o[from + i] = d[i] * Math.min(1, i / 240, (len - i) / F); } }
  const list = []; let desc = '', fault = ''; const b64 = (u) => { let s = ''; for (let q = 0; q < u.length; q += 8192) s += String.fromCharCode(...u.subarray(q, q + 8192)); return btoa(s); };
  const ae = new AudioEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); list.push(b64(d)); if (m?.decoderConfig?.description) desc = b64(new Uint8Array(m.decoderConfig.description)); }, error: (e) => { fault = String(e); } }); ae.configure({ codec: 'mp4a.40.2', sampleRate: R, numberOfChannels: 2, bitrate: 192000 });
  for (let i = 0; i < N; i += 1024) { const n = Math.min(1024, N - i), d = new Float32Array(n * 2); for (let j = 0; j < n; j++) { d[j * 2] = L[i + j]; d[j * 2 + 1] = Q[i + j]; } const a = new AudioData({ format: 'f32', sampleRate: R, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i * 1e6) / R), data: d }); ae.encode(a); a.close(); } await ae.flush(); return { list, desc, fault, rate: R }; }, [films.map((f, i) => [f.id, starts[i], f.keep, clean[f.id]]), total / FPS, FPS, FADE]);
await browser.close(); server.close(); if (sound.fault) throw new Error(sound.fault);
writeFileSync(out, mp4(films.flatMap((f) => f.list.slice(0, f.keep)), sound.list.map((s) => Buffer.from(s, 'base64')), films[0].entry, Buffer.from(sound.desc, 'base64'), sound.rate));
films.forEach((f, i) => console.log(`${(starts[i] / FPS).toFixed(2).padStart(7)} giây  ${f.id}  ${(f.keep / FPS).toFixed(2)} giây, bỏ ${((f.list.length - f.keep) / FPS).toFixed(2)}`)); console.log(`${out}: ${(readFileSync(out).length / 1e6).toFixed(0)} MB, ${(total / FPS).toFixed(1)} giây`); process.exit(0);

/** Đóng gói mp4, hình và tiếng xen nhau từng giây để máy nào cũng phát mượt; mục lục ở đầu tệp. */
function mp4(v, a, entryV, desc, rate) {
  const u = (n, ...l) => { const b = Buffer.alloc(n * l.length); l.forEach((x, i) => b.writeUIntBE(x, i * n, n)); return b; }, z = (n) => Buffer.alloc(n), box = (t, ...c) => { const d = Buffer.concat(c); return Buffer.concat([u(4, d.length + 8), Buffer.from(t, 'latin1'), d]); }, full = (t, f, ...c) => box(t, u(4, f), ...c), tag = (t, ...c) => { const x = Buffer.concat(c); return Buffer.concat([u(1, t, x.length), x]); };
  const SCALE = 60000, MV = 1000, each = SCALE / FPS, secs = Math.ceil(v.length / FPS), W = entryV.readUInt16BE(32), H = entryV.readUInt16BE(34), unity = Buffer.concat([u(4, 0x10000), z(12), u(4, 0x10000), z(12), u(4, 0x40000000)]), cut = (l, per) => Array.from({ length: secs }, (_, i) => l.slice(Math.round(i * per), i === secs - 1 ? l.length : Math.round((i + 1) * per))).filter((c) => c.length), cv = cut(v.map((x) => x.d), FPS), ca = cut(a, rate / 1024);
  const entryA = box('mp4a', z(6), u(2, 1), z(8), u(2, 2, 16, 0, 0), u(4, rate * 65536), full('esds', 0, tag(3, u(2, 2), u(1, 0), tag(4, u(1, 0x40, 0x15), z(3), u(4, 192000, 192000), tag(5, desc)), tag(6, u(1, 2)))));
  const trak = (id, video, chunks, entry, scale, delta, at, keys) => { const list = chunks.flat(), len = list.length * delta; return box('trak', full('tkhd', 7, u(4, 0, 0, id, 0, Math.round((len / scale) * MV)), z(8), u(2, 0, 0, video ? 0 : 0x100, 0), unity, u(4, video ? W * 65536 : 0, video ? H * 65536 : 0)), box('mdia', full('mdhd', 0, u(4, 0, 0, scale, len), u(2, 0x55c4, 0)), full('hdlr', 0, z(4), Buffer.from(video ? 'vide' : 'soun'), z(12), Buffer.from('x\0')), box('minf', video ? full('vmhd', 1, z(8)) : full('smhd', 0, z(4)), box('dinf', full('dref', 0, u(4, 1), full('url ', 1))), box('stbl', full('stsd', 0, u(4, 1), entry), full('stts', 0, u(4, 1, list.length, delta)), ...(keys ? [full('stss', 0, u(4, keys.length, ...keys))] : []), full('stsc', 0, u(4, chunks.length), ...chunks.map((c, i) => u(4, i + 1, c.length, 1))), full('stsz', 0, u(4, 0, list.length), ...list.map((x) => u(4, x.length))), full('stco', 0, u(4, at.length, ...at)))))); };
  const size = (c) => c.reduce((s, x) => s + x.length, 0), order = Array.from({ length: Math.max(cv.length, ca.length) }, (_, i) => [cv[i] ?? [], ca[i] ?? []]), keys = v.flatMap((x, i) => (x.key ? [i + 1] : []));
  const moov = (base) => { const pv = [], pa = []; let at = base; for (const [i, [x, y]] of order.entries()) { if (cv[i]) pv.push(at); at += size(x); if (ca[i]) pa.push(at); at += size(y); } return box('moov', full('mvhd', 0, u(4, 0, 0, MV, Math.round(((v.length * each) / SCALE) * MV), 0x10000), u(2, 0x100), z(10), unity, z(24), u(4, 3)), trak(1, true, cv, entryV, SCALE, each, pv, keys), trak(2, false, ca, entryA, rate, 1024, pa)); };
  const top = box('ftyp', Buffer.from('isom'), u(4, 512), Buffer.from('isomiso2avc1mp41')), body = order.flat(2);
  return Buffer.concat([top, moov(top.length + moov(0).length + 8), box('mdat', ...body)]);
}

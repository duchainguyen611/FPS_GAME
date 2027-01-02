// Thu giọng bộ đàm cho game, để chơi không cần mạng vẫn có tiếng nói:
//   node tools/radio-voice/doc_bo_dam.mjs <thư mục tạm> [giọng,giọng…]      đọc các mẩu còn thiếu (chạy lại thì làm tiếp)
//   node tools/radio-voice/doc_bo_dam.mjs <thư mục tạm> --gop               gộp thành public/assets/audio/voice/*.bin
// Câu lấy từ src/audio/spokenLines.ts. Giọng: mô hình mở Kokoro-82M (Apache 2.0) chạy ngay trong Chrome, không cài gì; chỉ lúc thu mới cần mạng để tải mô hình.
// Mỗi tệp .bin: 4 byte độ dài mục lục, mục lục JSON { câu: [vị trí, dài] }, rồi các tệp .ogg (Opus, một kênh) nối nhau.
import { createHash } from 'node:crypto'; import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
/** Sáu giọng đồng đội (đội năm người không ai trùng giọng) và một giọng dẫn trận: [tên mô hình, tốc độ]. */
const MATES = { m1: ['am_michael', 1.14], m2: ['am_fenrir', 1.14], m3: ['am_puck', 1.14], m4: ['bm_fable', 1.14], m5: ['bm_lewis', 1.14], m6: ['am_onyx', 1.14] }, REFEREE = { tt: ['bm_george', 1] };
const [tmp, arg = ''] = process.argv.slice(2), OUT = 'public/assets/audio/voice', req = createRequire(import.meta.url);
/** Chữ máy hay đọc sai thì viết lại cho máy. */
const spell = (t) => t.replace(/SMGs/g, 'S M Gs').replace(/SMG/g, 'S M G').replace(/AWP/g, 'A W P').replace(/^(One|Two|Three|Four|Five) (pushing|at)$/, '$1 $2,').replace(/ (at|to|from|holding)$/, ' $1,').replace(/^(Check|Watch)$/, '$1,');
const { createServer } = await import(pathToFileURL(req.resolve('vite').replace(/index\.cjs$/, 'dist/node/index.js')).href);
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { partsOf } = await vite.ssrLoadModule('/src/audio/spokenLines.ts'), P = Object.fromEntries(['doi', 'dich', 'boss', 'trong_tai'].map((k) => [k, partsOf(k)])); await vite.close();
const file = (v, t) => `${tmp}/${v}/${createHash('sha1').update(t).digest('hex').slice(0, 16)}.ogg`;
if (arg === '--gop') {
  mkdirSync(OUT, { recursive: true }); let total = 0;
  const pack = (name, v, list) => {
    const at = {}, body = []; let n = 0; for (const t of list) { const b = readFileSync(file(v, t)); at[t] = [n, b.length]; n += b.length; body.push(b); }
    const head = Buffer.from(JSON.stringify(at)), len = Buffer.alloc(4); len.writeUInt32LE(head.length); const all = Buffer.concat([len, head, ...body]); writeFileSync(`${OUT}/${name}.bin`, all); total += all.length; console.log(name, list.length, 'mẩu', (all.length / 1e6).toFixed(2), 'MB');
  };
  const only = process.argv[4]; for (const v of Object.keys(MATES)) if (!only || only.split(',').includes(v)) for (const k of ['doi', 'dich', 'boss']) pack(`${k}_${v}`, v, P[k]);
  if (!only || only.includes('tt')) pack('trong_tai', 'tt', P.trong_tai); console.log('tổng', (total / 1e6).toFixed(1), 'MB'); process.exit(0);
}
const CRC = Uint32Array.from({ length: 256 }, (_, i) => { let r = i << 24; for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; return r >>> 0; });
/** Một trang Ogg: các gói, mốc mẫu ở cuối trang, cờ (2 đầu, 4 cuối). */
function page(packets, granule, seq, flags) {
  const lace = packets.flatMap((p) => { const l = []; let n = p.length; while (n >= 255) { l.push(255); n -= 255; } l.push(n); return l; }), h = Buffer.alloc(27 + lace.length);
  h.write('OggS', 0); h[5] = flags; h.writeBigInt64LE(BigInt(granule), 6); h.writeUInt32LE(0x564f, 14); h.writeUInt32LE(seq, 18); h[26] = lace.length; lace.forEach((v, i) => { h[27 + i] = v; });
  const b = Buffer.concat([h, ...packets]); let c = 0; for (const v of b) c = ((c << 8) ^ CRC[((c >>> 24) ^ v) & 255]) >>> 0; b.writeUInt32LE(c, 22); return b;
}
const voices = { ...MATES, ...REFEREE }, jobs = [];
for (const v of arg ? arg.split(',') : Object.keys(voices)) { mkdirSync(`${tmp}/${v}`, { recursive: true }); for (const t of v === 'tt' ? P.trong_tai : [...P.doi, ...P.dich, ...P.boss]) if (!existsSync(file(v, t))) jobs.push([v, t]); }
console.log('còn', jobs.length, 'mẩu'); if (!jobs.length) process.exit(0);
const c = await chromium.launchPersistentContext(`${tmp}/hoso_${arg.replace(/\W/g, '_')}`, { channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=d3d11'] }), p = c.pages()[0] ?? await c.newPage();
await p.route('http://localhost:59992/', (r) => r.fulfill({ contentType: 'text/html', body: '<title>đọc</title>' })); await p.goto('http://localhost:59992/');
await p.evaluate(async () => {
  const { KokoroTTS } = await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js'); window.tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'webgpu' });
  window.read = async (text, voice, speed) => {
    const a = await window.tts.generate(text, { voice, speed }), R = a.sampling_rate; let x = a.audio, top = 0; for (const v of x) top = Math.max(top, Math.abs(v));
    // Cắt lặng hai đầu, lọc ù dưới 90 Hz, cân độ to theo phần có tiếng, không bẻ đỉnh nên không rè
    const win = Math.round(R * 0.01), loud = []; for (let i = 0; i + win <= x.length; i += win) { let e = 0; for (let k = 0; k < win; k++) e += x[i + k] ** 2; loud.push(Math.sqrt(e / win)); }
    const on = loud.map((v) => v > top * 0.02), i0 = Math.max(0, on.indexOf(true) - 2), i1 = Math.min(loud.length, on.lastIndexOf(true) + 6); x = x.slice(i0 * win, i1 * win);
    const k = Math.exp(-2 * Math.PI * 90 / R); let px = 0, py = 0; x = x.map((v) => { py = k * (py + v - px); px = v; return py; });
    const act = loud.slice(i0, i1).filter((v) => v > top * 0.05), rms = Math.sqrt(act.reduce((s, v) => s + v * v, 0) / Math.max(1, act.length)); top = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const g = Math.min(0.16 / rms, 0.95 / top), f = Math.round(R * 0.006); x = x.map((v, i) => v * g * Math.min(1, i / f, (x.length - 1 - i) / f));
    const F = R / 50, chunks = []; let head = null;
    const b64 = (u) => btoa(String.fromCharCode(...u)), enc = new AudioEncoder({ output: (q, m) => { const d = m?.decoderConfig?.description; if (d) head = b64(new Uint8Array(d.buffer ?? d, d.byteOffset ?? 0, d.byteLength)); const u = new Uint8Array(q.byteLength); q.copyTo(u); chunks.push(b64(u)); }, error: (e) => { throw e; } });
    enc.configure({ codec: 'opus', sampleRate: R, numberOfChannels: 1, bitrate: 28000, opus: { application: 'voip', frameDuration: 20000, signal: 'voice' } });
    for (let i = 0; i < x.length + F; i += F) { const d = new Float32Array(F); d.set(x.subarray(i, Math.min(x.length, i + F))); const q = new AudioData({ format: 'f32', sampleRate: R, numberOfFrames: F, numberOfChannels: 1, timestamp: Math.round(i / R * 1e6), data: d }); enc.encode(q); q.close(); }
    await enc.flush(); enc.close(); return { head, chunks, N: Math.round(x.length * 48000 / R) };
  };
});
let done = 0; const t0 = Date.now();
for (const [v, t] of jobs) {
  const [voice, speed] = voices[v], r = await p.evaluate((a) => window.read(...a), [spell(t), voice, speed]), head = Buffer.from(r.head, 'base64'), skip = head.readUInt16LE(10), vendor = Buffer.from('FPS_GAME');
  const tags = Buffer.concat([Buffer.from('OpusTags'), Buffer.from([vendor.length, 0, 0, 0]), vendor, Buffer.alloc(4)]), pk = r.chunks.map((q) => Buffer.from(q, 'base64')), pages = [page([head], 0, 0, 2), page([tags], 0, 1, 0)];
  for (let i = 0; i < pk.length; i += 50) { const last = i + 50 >= pk.length; pages.push(page(pk.slice(i, i + 50), last ? Math.min(pk.length * 960, r.N + skip) : (i + 50) * 960, pages.length, last ? 4 : 0)); }
  writeFileSync(file(v, t), Buffer.concat(pages));
  if (++done % 100 === 0) console.log(done, '/', jobs.length, ((Date.now() - t0) / done).toFixed(0), 'ms một mẩu');
}
await c.close(); console.log('xong', done);

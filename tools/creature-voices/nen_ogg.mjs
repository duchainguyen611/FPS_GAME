// Nén các dải tiếng phim .wav (48 kHz, hai kênh, 16 bit) thành .ogg (Opus) bằng bộ nén có sẵn trong Chrome: nhẹ hơn .wav khoảng 14 lần, không phải cài gì.
//   node tools/creature-voices/nen_ogg.mjs <thư mục .wav> <thư mục ra> [các tên]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
const [src, out, ...only] = process.argv.slice(2), RATE = 48000, BITS = 112000;
const names = readdirSync(src).filter((f) => f.endsWith('.wav')).map((f) => f.slice(0, -4)).filter((n) => !only.length || only.includes(n));
const CRC = Uint32Array.from({ length: 256 }, (_, i) => { let r = i << 24; for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; return r >>> 0; });
/** Một trang Ogg: các gói, mốc mẫu ở cuối trang, cờ (2 đầu, 4 cuối). */
function page(packets, granule, seq, flags) {
  const lace = packets.flatMap((p) => { const l = []; let n = p.length; while (n >= 255) { l.push(255); n -= 255; } l.push(n); return l; }), h = Buffer.alloc(27 + lace.length);
  h.write('OggS', 0); h[5] = flags; h.writeBigInt64LE(BigInt(granule), 6); h.writeUInt32LE(0x564e, 14); h.writeUInt32LE(seq, 18); h[26] = lace.length; lace.forEach((v, i) => { h[27 + i] = v; });
  const b = Buffer.concat([h, ...packets]); let c = 0; for (const v of b) c = ((c << 8) ^ CRC[((c >>> 24) ^ v) & 255]) >>> 0; b.writeUInt32LE(c, 22); return b;
}
const srv = createServer((q, r) => { const n = decodeURIComponent(q.url.slice(1)); if (names.includes(n)) r.end(readFileSync(`${src}/${n}.wav`).subarray(44)); else { r.setHeader('content-type', 'text/html'); r.end('<html></html>'); } }).listen(0);
const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage(); await p.goto(`http://localhost:${srv.address().port}/`); let total = 0;
for (const n of names) {
  const r = await p.evaluate(async ({ n, RATE, BITS }) => {
    const x = new Int16Array(await (await fetch('/' + n)).arrayBuffer()), N = x.length / 2, chunks = [], F = 960; let head = null;
    const enc = new AudioEncoder({ output: (c, m) => { if (m?.decoderConfig?.description) { const d = m.decoderConfig.description; head = [...new Uint8Array(d.buffer ?? d, d.byteOffset ?? 0, d.byteLength)]; } const u = new Uint8Array(c.byteLength); c.copyTo(u); chunks.push(btoa(String.fromCharCode(...u))); }, error: (e) => { throw e; } });
    enc.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 2, bitrate: BITS, opus: { application: 'audio', frameDuration: 20000, signal: 'music' } });
    for (let i = 0; i < N + F; i += F) { const d = new Int16Array(F * 2); d.set(x.subarray(i * 2, Math.min(x.length, (i + F) * 2))); const a = new AudioData({ format: 's16', sampleRate: RATE, numberOfFrames: F, numberOfChannels: 2, timestamp: Math.round(i / RATE * 1e6), data: d }); enc.encode(a); a.close(); }
    await enc.flush(); enc.close(); return { head, chunks, N };
  }, { n, RATE, BITS });
  const head = Buffer.from(r.head), skip = head.readUInt16LE(10), vendor = Buffer.from('FPS_GAME'), tags = Buffer.concat([Buffer.from('OpusTags'), Buffer.from([vendor.length, 0, 0, 0]), vendor, Buffer.alloc(4)]), pk = r.chunks.map((c) => Buffer.from(c, 'base64')), pages = [page([head], 0, 0, 2), page([tags], 0, 1, 0)];
  for (let i = 0; i < pk.length; i += 50) { const last = i + 50 >= pk.length; pages.push(page(pk.slice(i, i + 50), last ? Math.min((i + 50) * 960, r.N + skip) : (i + 50) * 960, pages.length, last ? 4 : 0)); }
  const o = Buffer.concat(pages); writeFileSync(`${out}/${n}.ogg`, o); total += o.length;
}
console.log(`${names.length} dải, ${(total / 1e6).toFixed(1)} MB`); await b.close(); srv.close();

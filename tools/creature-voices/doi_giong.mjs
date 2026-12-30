// node tools/creature-voices/doi_giong.mjs <thư mục mô hình> <giọng mẫu> <thư mục ra> <file nói…>
// Đổi giọng các câu do doc_thoai.mjs đọc sang giọng mẫu, giữ nguyên lời và nhịp. Dùng mô hình mở Chatterbox (Resemble AI, giấy phép MIT) chạy ngay trong
// Chrome, không cài gì. Thư mục mô hình có bốn tệp tải từ https://huggingface.co/onnx-community/chatterbox-ONNX/tree/main/onnx (khoảng 1,1 GB):
// speech_encoder.onnx, speech_encoder.onnx_data, conditional_decoder.onnx, conditional_decoder.onnx_data. Khoảng 10 giây một câu; câu có sẵn thì bỏ qua.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
import { chromium } from 'playwright';
const [dir, sample, out, ...all] = process.argv.slice(2), files = all.filter((f) => !fs.existsSync(path.join(out, path.basename(f))));
/** Nâng cao độ mẫu lên (make_talk.py hạ lại) và lặp cho đủ dài: mô hình quen giọng người thường, mẫu trầm quá hoặc ngắn quá thì ra tiếng bẩn. */
const RAISE = 1.3, REPEAT = 5, RATE = 24000;
fs.mkdirSync(out, { recursive: true });
const own = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' };   // cho phép tính nhiều luồng
const server = http.createServer((q, r) => {
  const name = path.basename(new URL(q.url, 'http://x').pathname), file = path.join(dir, name);
  if (name && !fs.existsSync(file)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { ...own, 'content-type': name ? 'application/octet-stream' : 'text/html' });
  if (name) fs.createReadStream(file).pipe(r); else r.end('<title>đổi giọng</title>');
}).listen(0);
await new Promise((done) => server.on('listening', done));
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage(); page.setDefaultTimeout(0);
await page.goto(`http://localhost:${server.address().port}/`);
await page.evaluate(async (rate) => {
  const lib = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/', ort = await import(lib + 'ort.wasm.min.mjs'); ort.env.wasm.wasmPaths = lib; ort.env.wasm.numThreads = 6;
  const get = (f) => fetch('/' + f).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b));
  const load = async (n) => ort.InferenceSession.create(await get(n), { externalData: [{ path: n + '_data', data: await get(n + '_data') }] });
  const wave = async (b64, speed, times) => {
    const b = await new OfflineAudioContext(1, 1, rate).decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer), c = new OfflineAudioContext(1, Math.ceil(b.length / speed), rate), s = c.createBufferSource();
    s.buffer = b; s.playbackRate.value = speed; s.connect(c.destination); s.start(); let x = (await c.startRendering()).getChannelData(0);
    if (times > 1) { let i = 0, j = x.length; while (Math.abs(x[i]) < 0.01) i++; while (Math.abs(x[j - 1]) < 0.01) j--; x = x.slice(i, j); }
    const y = new Float32Array(Math.max(rate, x.length * times)); for (let k = 0; k < times; k++) y.set(x, k * x.length); return y;
  };
  let enc = await load('speech_encoder.onnx'), dec, voice; const said = [];
  const encode = async (x) => { const o = await enc.run({ audio_values: new ort.Tensor('float32', x, [1, x.length]) }); return enc.outputNames.map((k) => o[k]); };
  window.learn = async (b64, speed, times) => { voice = await encode(await wave(b64, speed, times)); };
  window.hear = async (b64) => said.push((await encode(await wave(b64, 1, 1)))[1].data);
  window.swap = async () => { await enc.release(); enc = null; dec = await load('conditional_decoder.onnx'); };
  window.speak = async (i) => {
    const [, lead, print, look] = voice, t = new BigInt64Array(lead.data.length + said[i].length); t.set(lead.data); t.set(said[i], lead.data.length);
    const o = await dec.run({ speech_tokens: new ort.Tensor('int64', t, [1, t.length]), speaker_embeddings: print, speaker_features: look }), w = o[dec.outputNames[0]].data, q = new Uint8Array(Int16Array.from(w, (v) => Math.max(-1, Math.min(1, v)) * 32767).buffer);
    let r = ''; for (let k = 0; k < q.length; k += 8192) r += String.fromCharCode(...q.subarray(k, k + 8192)); return btoa(r);
  };
}, RATE);
const b64 = (f) => fs.readFileSync(f).toString('base64');
await page.evaluate(([s, r, n]) => window.learn(s, r, n), [b64(sample), RAISE, REPEAT]);
for (const f of files) await page.evaluate((s) => window.hear(s), b64(f));
await page.evaluate(() => window.swap());
for (const [i, f] of files.entries()) {
  const pcm = Buffer.from(await page.evaluate((k) => window.speak(k), i), 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(path.join(out, path.basename(f)), Buffer.concat([h, pcm])); console.log(path.basename(f), (pcm.length / 2 / RATE).toFixed(2), 'giây');
}
await browser.close(); server.close();

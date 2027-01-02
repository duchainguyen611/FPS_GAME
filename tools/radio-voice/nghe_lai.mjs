// Nghe lại các mẩu đã thu bằng máy nhận giọng Whisper (MIT, chạy trong Chrome) rồi so chữ: in ra mẩu nào máy nghe khác câu gốc.
//   node tools/radio-voice/nghe_lai.mjs <tệp .bin …> [--tu=0] [--moi=1]     tu: bắt đầu từ mẩu thứ mấy; moi: cách mấy mẩu nghe một
import { readFileSync } from 'node:fs'; import { chromium } from 'playwright';
const A = process.argv.slice(2), files = A.filter((a) => !a.startsWith('--')), opt = (k, d) => Number(A.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d), tu = opt('tu', 0), moi = opt('moi', 1);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=d3d11'] }), p = await b.newPage();
await p.route('http://localhost:59993/', (r) => r.fulfill({ contentType: 'text/html', body: '<title>nghe</title>' })); await p.goto('http://localhost:59993/');
await p.evaluate(async () => { const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1'); window.asr = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en', { device: 'webgpu', dtype: 'fp32' }); });
const NUM = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 17: 'seventeen', 42: 'fortytwo' }, norm = (t) => t.toLowerCase().replace(/\d+/g, (n) => NUM[n] ?? n).replace(/[^a-z]/g, '');
const dist = (a, c) => { const d = Array.from({ length: c.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let q = d[0]; d[0] = i; for (let j = 1; j <= c.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, q + (a[i - 1] !== c[j - 1])); q = t; } } return d[c.length]; };
let n = 0, off = 0, secs = 0;
for (const f of files) {
  const all = readFileSync(f), h = all.readUInt32LE(0), at = JSON.parse(all.subarray(4, 4 + h)), base = 4 + h;
  for (const [i, [t, [o, l]]] of Object.entries(at).entries()) {
    if (i < tu || (i - tu) % moi) continue;
    const r = await p.evaluate(async (s) => { const x = (await new OfflineAudioContext(1, 1, 16000).decodeAudioData(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer)).getChannelData(0), y = new Float32Array(Math.max(x.length + 9600, 24000)); y.set(x, 4800); let m = 0, e = 0; for (const v of x) { m = Math.max(m, Math.abs(v)); e += v * v; } return { t: (await window.asr(y)).text.trim(), d: x.length / 16000, m, e: Math.sqrt(e / x.length) }; }, all.subarray(base + o, base + o + l).toString('base64'));
    const a = norm(t), c = norm(r.t), bad = dist(a, c) / Math.max(1, a.length); n++; secs += r.d; if (bad > 0.25 || r.d < 0.2 || r.m > 0.999) { off++; console.log(`${t}  ⇒  ${r.t}   ${r.d.toFixed(2)} s, đỉnh ${r.m.toFixed(2)}`); }
  }
}
console.log(`${files.length} tệp, nghe ${n} mẩu (${secs.toFixed(0)} giây), khác chữ ${off}`); await b.close();

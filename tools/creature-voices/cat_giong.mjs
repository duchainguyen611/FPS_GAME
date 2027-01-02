// Giọng boss Vượt ải và quái Đại Dịch đọc sẵn từng đoạn dài ở một trang đọc chữ (người dùng 2026-12-30: "thuần voice mới, không rè").
// node tools/creature-voices/cat_giong.mjs soan <thư mục>              ghi doan-1.txt … và trang dan-loi.html có nút chép từng đoạn
// node tools/creature-voices/cat_giong.mjs cat <thư mục mp3> <thư mục ra> <thư mục lời>
//   Trang tạo giọng giới hạn số chữ nên một boss có thể nằm ở nhiều tệp: "khi 1.mp3", "khi 2.mp3" được ghép lại theo số rồi mới nghe.
//   Whisper (chạy trong Chrome trên máy, không gửi tiếng đi đâu) ghi ra từng chữ kèm giờ, cất ở <thư mục lời>/<tệp>.json; khớp với lời đã soạn để biết tệp nào là
//   đoạn nào và câu nào bắt đầu ở đâu, cắt ở chỗ lặng nhất giữa hai câu. Chỉ cắt và cân độ to, không thêm hiệu ứng nào.
// Mỗi boss một đoạn, đủ mọi câu của boss đó (người dùng 2027-01-01). Đặt CHI=daidich thì cả ba việc chỉ làm lời quái Đại Dịch.
// node tools/creature-voices/cat_giong.mjs vao <thư mục đã cắt>        chép vào public/assets/audio và ghi độ dài từng câu boss ở src/game/vucDa/data/giong_dai.json
import fs from 'node:fs'; import path from 'node:path'; import { rolldown } from 'rolldown';
const root = path.resolve(import.meta.dirname, '../..'), [mode, dir, out, heard] = process.argv.slice(2), RATE = 24000, ONLY = process.env.CHI ?? '', LOUD = 0.24, TOP = 0.93, PAUSE = 0.45, KEEP = 0.3;
const id = path.join(root, 'cau.ts'), code = "export { BOSS_IDS } from '/src/game/vucDa/zodiac.ts'; export { LINES, TAUNTS, bossLine, tauntLine } from '/src/game/vucDa/lines.ts'; export { BOSSES } from '/src/game/vucDa/config.ts'; export { newRun } from '/src/game/vucDa/run.ts'; export { HORDE_LINES, OPENING } from '/src/game/infection/talk.ts'; export { hordeLine } from '/src/audio/monster.ts';";
const pack = await rolldown({ input: id, cwd: root, plugins: [{ name: 'cau', resolveId: (i) => (i === id ? id : i.startsWith('/src/') ? path.join(root, i) : null), load: (i) => (i === id ? code : null) }] });
const G = await import('data:text/javascript;base64,' + Buffer.from((await pack.generate({ format: 'esm' })).output[0].code).toString('base64')); await pack.close();
/** Mọi câu của từng boss, theo thứ tự BOSS_IDS. */
const bosses = G.BOSS_IDS.map((k) => [...G.LINES[k].map(([en], i) => ({ f: G.bossLine(k, i), en })), ...Object.entries(G.TAUNTS[k]).flatMap(([c, l]) => l.map(([en], i) => ({ f: G.tauntLine(k, c, i), en })))]);
const horde = [{ f: G.OPENING.file, en: G.OPENING.en }, ...G.HORDE_LINES.map((en) => ({ f: G.hordeLine(en), en }))];
/** Các đoạn để đọc, boss xếp theo thứ tự ải; NAMES: tên từng đoạn trên trang chép lời. */
const order = G.newRun(1).order;
export const PARTS = ONLY === 'daidich' ? [horde] : order.map((k) => bosses[G.BOSS_IDS.indexOf(k)]);
/** Trên trang chép lời gọi boss bằng tên con vật cho dễ nhận (người dùng 2027-01-01). */
const PET = { ty_rat: 'Chuột', suu: 'Trâu', dan: 'Hổ', mao: 'Mèo', hac_long_dia_tam: 'Rồng', ti_snake: 'Rắn', ngo: 'Ngựa', mui: 'Dê', than: 'Khỉ', dau: 'Gà', tuat: 'Chó', thiet_giac: 'Lợn' };
const NAMES = ONLY === 'daidich' ? ['Quái Đại Dịch'] : order.map((k) => PET[k]), NOTES = ONLY ? [''] : order.map((k, i) => `Ải ${i + 1} · ${G.BOSSES[k].name} · `);

const words = (t) => t.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean), NUM = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 10000: 'ten' };
/** Hai chữ nghe giống nhau tới đâu, 0…1. */
function like(a, b) { if (a === b) return 1; const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const q = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } } return 1 - d[b.length] / Math.max(a.length, b.length); }
/** Rút quãng nghỉ giữa câu dài hơn PAUSE giây xuống còn KEEP giây, chỉ bỏ phần lặng nên giọng giữ nguyên. */
export function tighten(y) {
  const h = 240, peak = y.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9), on = Array.from({ length: Math.floor(y.length / h) }, (_, i) => { let s = 0; for (let k = i * h; k < (i + 1) * h; k++) s += y[k] * y[k]; return Math.sqrt(s / h) > peak * 0.02; }), keep = []; let from = 0;
  for (let i = on.indexOf(true); i >= 0 && i < on.lastIndexOf(true); i++) if (!on[i]) { let j = i; while (!on[j]) j++; if ((j - i) * h > PAUSE * RATE) { keep.push([from, i * h + (KEEP / 2) * RATE]); from = j * h - (KEEP / 2) * RATE; } i = j; }
  keep.push([from, y.length]); const X = 240, out = new Float32Array(keep.reduce((s, [a, b]) => s + b - a, 0) - X * (keep.length - 1)); let at = 0;
  keep.forEach(([a, b], n) => { for (let k = a; k < b; k++) { const q = k - a, e = b - k, g = Math.min(n ? q / X : 1, n < keep.length - 1 ? e / X : 1, 1); out[at + q] += y[k] * g; } at += b - a - X; }); return out;
}
/** Bỏ phần im và hơi thở nhỏ (dưới 5% độ to) ở hai đầu câu, chừa 0,12 giây trước và 0,3 giây sau để không mất phụ âm nhẹ: chừa nhiều hơn thì chữ radio hiện trước tiếng. */
export function trim(y) {
  const h = 480, env = Array.from({ length: Math.floor(y.length / h) }, (_, i) => { let s = 0; for (let k = i * h; k < (i + 1) * h; k++) s += y[k] * y[k]; return Math.sqrt(s / h); }), top = Math.max(...env) * 0.05;
  return y.slice(Math.max(0, Math.round(env.findIndex((v) => v > top) * h - 0.12 * RATE)), Math.min(y.length, Math.round((env.findLastIndex((v) => v > top) + 1) * h + 0.3 * RATE)));
}
/** Nâng lên độ to `g` lần; chỗ nào quá TOP thì hạ êm trong khoảng vài phần nghìn giây chứ không cắt đỉnh, vì cắt đỉnh là rè. */
export function raise(y, g) {
  const L = 120, need = Float32Array.from(y, (v) => Math.min(1, TOP / Math.max(1e-9, Math.abs(v * g)))), low = new Float32Array(y.length); for (let k = 0; k < y.length; k++) { let m = 1; for (let q = Math.max(0, k - L); q <= Math.min(y.length - 1, k + L); q++) if (need[q] < m) m = need[q]; low[k] = m; }
  let hold = 1; for (let k = 0; k < low.length; k++) { hold = Math.min(low[k], hold + (1 - hold) / (0.08 * RATE)); low[k] = hold; }
  let sum = 0; const out = new Float32Array(y.length); for (let k = -L; k < y.length; k++) { sum += low[Math.min(y.length - 1, k + L)] ?? 1; if (k > L) sum -= low[k - L - 1]; if (k >= 0) out[k] = y[k] * g * (sum / (Math.min(k, L) + L + 1)); } return out;
}
/** Tệp WAV 16 bit một kênh. */
function pack16(y) { const h = Buffer.alloc(44 + y.length * 2); h.write('RIFF', 0); h.writeUInt32LE(36 + y.length * 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(y.length * 2, 40); for (let k = 0; k < y.length; k++) h.writeInt16LE(Math.round(Math.max(-1, Math.min(1, y[k])) * 32767), 44 + k * 2); return h; }
/** Khớp chữ máy nghe được với lời đã soạn. Trả về mỗi câu: giờ bắt đầu, giờ hết và phần chữ nghe ra đúng. */
export function follow(lines, said) {
  const want = lines.flatMap((l, i) => words(l).map((w) => ({ w, i }))), got = said.flatMap(([t, a, b]) => words(t).map((w) => ({ w: NUM[w] ?? w, a, b }))), n = want.length, m = got.length, D = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
  for (let i = 1; i <= n; i++) D[i][0] = -i * 0.5; for (let j = 1; j <= m; j++) D[0][j] = -j * 0.5;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.max(D[i - 1][j - 1] + 2 * like(want[i - 1].w, got[j - 1].w) - 1, D[i - 1][j] - 0.5, D[i][j - 1] - 0.5);
  const res = lines.map((l) => ({ from: NaN, to: NaN, hit: 0, n: words(l).length, heard: [] }));
  for (let i = n, j = m; i > 0 && j > 0;) { const k = like(want[i - 1].w, got[j - 1].w); if (Math.abs(D[i][j] - (D[i - 1][j - 1] + 2 * k - 1)) < 1e-4) { const r = res[want[i - 1].i], g = got[j - 1]; if (Number.isNaN(r.to)) { r.to = g.b ?? g.a + 0.4; r.last = g.a; } r.from = g.a; r.first = g.b ?? g.a + 0.3; r.hit += k; r.heard.unshift(g.w); i--; j--; } else if (Math.abs(D[i][j] - (D[i - 1][j] - 0.5)) < 1e-4) i--; else j--; }
  return { lines: res, score: D[n][m] / n };
}
if (mode === 'soan') {
  fs.mkdirSync(dir, { recursive: true }); const texts = PARTS.map((p) => p.map((l) => l.en).join('\n\n')); texts.forEach((t, i) => fs.writeFileSync(path.join(dir, `doan-${i + 1}.txt`), t));
  fs.writeFileSync(path.join(dir, 'dan-loi.html'), fs.readFileSync(path.join(import.meta.dirname, 'dan_loi.html'), 'utf8').replace('/*ĐOẠN*/', () => JSON.stringify(texts.map((t, i) => ({ t, n: PARTS[i].length, ten: NAMES[i], phu: NOTES[i] })))));
  console.log(texts.map((t, i) => `${NAMES[i]}: ${PARTS[i].length} câu, ${t.length} ký tự`).join('\n'));
} else if (mode === 'cat') {
  const { chromium } = await import('playwright'), http = await import('node:http'), own = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless', 'content-type': 'text/html' };
  const sv = http.createServer((q, r) => { r.writeHead(200, own); r.end('<title>cắt giọng</title>'); }).listen(0); await new Promise((d) => sv.on('listening', d));
  const br = await chromium.launch({ channel: 'chrome' }); fs.mkdirSync(heard, { recursive: true });
  const listen = (page, b64, times = true) => page.evaluate(async ([s, times]) => {
    if (!window.asr) { const m = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1'); m.env.backends.onnx.wasm.numThreads = 2; window.asr = await m.pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en_timestamped', { dtype: 'q8', device: 'wasm' }); }
    const d = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer); if (!times) { const x = new Float32Array(d.length + 9600); x.set(d.getChannelData(0), 4800); return (await window.asr(x)).text; }
    return (await window.asr(d.getChannelData(0), { return_timestamps: 'word', chunk_length_s: 29, stride_length_s: 5 })).chunks.map((c) => [c.text.trim(), ...c.timestamp]);
  }, [b64, times]);
  const read = async (page, b64) => { const b = Buffer.from(await page.evaluate(async ([s, rate]) => { const d = await new OfflineAudioContext(1, 1, rate).decodeAudioData(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer), u = new Uint8Array(d.getChannelData(0).slice().buffer); let r = ''; for (let k = 0; k < u.length; k += 8192) r += String.fromCharCode(...u.subarray(k, k + 8192)); return btoa(r); }, [b64, RATE]), 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
  const left = new Set(PARTS.keys()), sheet = [];
  const sets = new Map(); for (const f of fs.readdirSync(dir).filter((f) => /\.(mp3|wav|m4a|ogg)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }))) { const n = f.replace(/\.\w+$/, '').replace(/\s+\d+$/, ''); sets.set(n, [...(sets.get(n) ?? []), f]); }
  const wait = [...sets.keys()], cut = async (file) => {
    const page = await br.newPage(); page.setDefaultTimeout(0); await page.goto(`http://localhost:${sv.address().port}/`);
    const halves = []; for (const f of sets.get(file)) halves.push(await read(page, fs.readFileSync(path.join(dir, f)).toString('base64')));
    const x = new Float32Array(halves.reduce((n, h) => n + h.length, 0) + RATE * (halves.length - 1)); { let at = 0; for (const h of halves) { x.set(h, at); at += h.length + RATE; } }   // giữa hai nửa chừa 1 giây lặng
    const note = path.join(heard, file + '.json'); if (!fs.existsSync(note)) fs.writeFileSync(note, JSON.stringify(await listen(page, Buffer.from(pack16(x)).toString('base64'))));
    const said = JSON.parse(fs.readFileSync(note, 'utf8')), tries = PARTS.map((p, i) => ({ i, ...follow(p.map((l) => l.en), said) })).sort((a, b) => b.score - a.score), best = tries[0]; if (best.score < 0.3) { console.log(`${file}: không phải lời đang cần, bỏ qua (${best.score.toFixed(2)})`); await page.close(); return; }
    const part = PARTS[best.i], L = best.lines; left.delete(best.i);
    const H = 120, env = Float32Array.from({ length: Math.floor(x.length / H) }, (_, i) => { let q = 0; for (let k = Math.max(0, i * H - 120); k < Math.min(x.length, i * H + 240); k++) q += x[k] * x[k]; return Math.sqrt(q / 360); });
    /** Chỗ cắt giữa câu `p` và câu `q`: máy ghi giờ hết chữ thường sớm hơn thật, nên tìm quãng lặng dài nhất từ giữa chữ cuối tới giữa chữ đầu câu sau; cắt sát trước chỗ câu sau cất tiếng để giữ đuôi vang của câu trước. */
    const quiet = (p, q, wide = 0) => {
      const a = Math.max(0, Math.round(((p.last + 0.3 * Math.min(0.5, p.to - p.last) - wide) * RATE) / H)), b = Math.max(a + 8, Math.round(((q.from + Math.min(0.35, 0.6 * (q.first - q.from)) + wide * 1.5) * RATE) / H)), part = env.subarray(a, b), top = Math.max(...env.subarray(Math.max(0, a - 200), b + 200)), all = [];
      for (const th of [0.02, 0.04, 0.08, 0.14]) for (let i = 0; i < part.length; i++) if (part[i] < top * th) { let j = i; while (j < part.length && part[j] < top * th) j++; const secs = ((j - i) * H) / RATE, far = Math.max(0, (p.to * RATE) / H - (a + j), a + i - (q.from * RATE) / H) * (H / RATE), t = ((a + j) * H) / RATE - Math.min(0.03, secs / 2); if (secs >= 0.06 && all.every((o) => Math.abs(o.t - t) > 0.12)) all.push({ v: secs - 0.4 * far, t }); i = j; }
      if (!all.length) { let k = 0; part.forEach((v, i) => { if (v < part[k]) k = i; }); all.push({ v: 0, t: ((a + k) * H) / RATE }); } return all.sort((m, n) => n.v - m.v).map((o) => o.t);
    };
    // Nghe lại từng câu đã cắt; câu nào không khớp lời thì thử các quãng lặng khác quanh hai đầu, chọn chỗ cả hai câu cùng khớp nhất
    const save = note.replace(/json$/, 'cat.json'), clean = (t) => t.toLowerCase().replace(/\b2\b/g, 'two').replace(/\b3\b/g, 'three').replace(/[^a-z0-9]/g, ''); let cuts;
    if (fs.existsSync(save)) cuts = JSON.parse(fs.readFileSync(save, 'utf8'));
    else {
      const memo = note.replace(/json$/, 'nghe.json'), seen = new Map(fs.existsSync(memo) ? JSON.parse(fs.readFileSync(memo, 'utf8')) : []), good = async (i, a, b) => { const k = `${i}:${a.toFixed(2)}:${b.toFixed(2)}`; if (!seen.has(k)) { const y = x.slice(Math.round(a * RATE), Math.round(b * RATE)); seen.set(k, y.length < 2400 ? 0 : like(clean(await listen(page, Buffer.from(pack16(y)).toString('base64'), false)), clean(part[i].en))); fs.writeFileSync(memo, JSON.stringify([...seen])); } return seen.get(k); };
      const n = L.length; for (const [i, q] of L.entries()) if (Number.isNaN(q.from)) throw new Error('không nghe ra câu ' + part[i].f); cuts = [Math.max(0, L[0].from - 0.3), ...L.slice(1).map((q, i) => quiet(L[i], q)[0]), x.length / RATE];
      for (let i = 1; i < n; i++) { const now = (await good(i - 1, cuts[i - 1], cuts[i])) + (await good(i, cuts[i], cuts[i + 1])); if (now > 1.85) continue; let best = now; const was = cuts[i]; for (const t of quiet(L[i - 1], L[i], 0.7).filter((t) => t > cuts[i - 1] + 0.4 && t < cuts[i + 1] - 0.4 && Math.abs(t - was) > 0.1).slice(0, 5)) { const v = (await good(i - 1, cuts[i - 1], t)) + (await good(i, t, cuts[i + 1])); if (v > best + 0.08) { best = v; cuts[i] = t; } } if (cuts[i] !== was) console.log(`  dời chỗ cắt trước ${part[i].f}: ${was.toFixed(2)} → ${cuts[i].toFixed(2)} giây, khớp ${now.toFixed(2)} → ${best.toFixed(2)}`); }
      fs.writeFileSync(save, JSON.stringify(cuts));
    }
    // Chỗ cắt rơi vào giữa tiếng: dời tới cuối quãng lặng thật (từ 0,25 giây) ngay trước hoặc ngay sau nó, để không mất đầu chữ, không dính đuôi câu trước
    cuts = cuts.map((t, i) => {
      if (!i || i === L.length) return t; const c = Math.round((t * RATE) / H), W = RATE / H, top = Math.max(...env.subarray(Math.max(0, c - W), c + W)), low = (k) => env[k] < top * 0.04; if (low(c) && low(c - 4)) return t;
      for (let k = c; k > c - 0.35 * W; k--) if (low(k)) { let j = k; while (j > 0 && low(j)) j--; if (k - j > 0.25 * W) return (k * H) / RATE - 0.03; }
      for (let k = c; k < c + 0.7 * W; k++) if (low(k)) { let j = k; while (j < env.length && low(j)) j++; if (j - k > 0.25 * W) return (j * H) / RATE - 0.03; k = j; } return t;
    });
    L.forEach((r, i) => {
      const f = part[i].f, ok = r.hit / r.n, from = cuts[i], to = cuts[i + 1];
      let y = x.slice(Math.round(from * RATE), Math.round(to * RATE)); const peak = y.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9); let a = 0, b = y.length; while (Math.abs(y[a]) < peak * 0.02) a++; while (Math.abs(y[b - 1]) < peak * 0.008) b--; y = tighten(trim(y.slice(Math.max(0, a - 480), Math.min(y.length, b + 480))));
      const w = Math.round(0.35 * RATE); let s = 0, top = 1e-9; for (let k = 0; k < y.length; k++) { s += y[k] * y[k]; if (k >= w) s -= y[k - w] * y[k - w]; top = Math.max(top, s / w); }
      const z = raise(y, Math.min(LOUD / Math.sqrt(top), (2.2 * TOP) / peak)), o = path.join(out, f + '.wav'); for (let k = 0; k < z.length; k++) z[k] *= Math.min(1, k / 240, (z.length - k) / 1440);
      fs.mkdirSync(path.dirname(o), { recursive: true }); fs.writeFileSync(o, pack16(z)); sheet.push({ f, en: part[i].en, ok, heard: r.heard.join(' '), to, secs: y.length / RATE, loud: Math.max(...Array.from({ length: Math.ceil(z.length / 1200) }, (_, i) => { let q = 0, e = Math.min(z.length, i * 1200 + w); for (let k = i * 1200; k < e; k++) q += z[k] * z[k]; return Math.sqrt(q / w); })), file, at: from });
    });
    console.log(`${file}: ${NAMES[best.i]}, khớp ${best.score.toFixed(2)} (đoạn khác ${tries[1]?.score.toFixed(2) ?? '-'}), ${L.length} câu`); await page.close();
  };
  await Promise.all([0, 1].map(async () => { while (wait.length) await cut(wait.shift()); }));   // mở nhiều trang hơn thì hết bộ nhớ
  fs.writeFileSync(path.join(out, 'bang.json'), JSON.stringify(sheet, null, 1)); const odd = sheet.filter((r) => r.ok < 0.8);
  console.log(`${sheet.length} câu; còn thiếu: ${[...left].map((i) => NAMES[i]).join(', ') || 'không'}; cần soát ${odd.length}`); for (const r of odd) console.log(`  ${r.f}: "${r.en}" nghe ra "${r.heard}"`);
  await br.close(); sv.close();
} else if (mode === 'vao') {
  const audio = path.join(root, 'public/assets/audio'), all = PARTS.flat().filter((l) => fs.existsSync(path.join(dir, l.f + '.wav'))), lost = PARTS.flat().length - all.length; if (lost) console.log(`còn ${lost} câu chưa có tệp, giữ như cũ`);   // ren được boss nào đưa vào boss đó
  const file = path.join(root, 'src/game/vucDa/data/giong_dai.json'), secs = JSON.parse(fs.readFileSync(file, 'utf8')); for (const { f } of all) { const b = fs.readFileSync(path.join(dir, f + '.wav')); fs.writeFileSync(path.join(audio, f === G.OPENING.file ? 'announcer_v2' : 'creatures', f + '.wav'), b); if (/^noi\/(?!quai_)/.test(f)) secs[f.slice(4)] = Math.round((b.length - 44) / 2 / RATE * 100) / 100; }
  fs.writeFileSync(file, '{\n' + bosses.map((p) => '  ' + p.filter((l) => secs[l.f.slice(4)]).map((l) => `"${l.f.slice(4)}": ${secs[l.f.slice(4)]}`).join(', ')).join(',\n') + '\n}\n'); console.log(`đã chép ${all.length} câu`);
}

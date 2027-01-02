/**
 * Xưởng phim Vượt ải: mở game sẵn một lần rồi chụp phim ra mắt của từng boss trong vài giây, sửa mã xong chụp lại được ngay (khỏi mở lại game mất 40 giây).
 *   node scripts/vuot-ai-xuong.mjs mo [số trang]          mở xưởng và để chạy nền (mặc định 3 trang dùng chung một trình duyệt)
 *   node scripts/vuot-ai-xuong.mjs <boss> [số khung] [từ:tới | noi] [may=…] [cot=4] [ra=tên]
 *        chụp rải đều thành một ảnh .scratch/anh-<boss>[-tên].jpg. Từ, tới là GIỜ PHIM (âm là đoạn mở màn); noi: đúng lúc boss đứng nói; bỏ trống: cả phim
 *        may=x,y,cao,nhìnx,nhìny,nhìncao,góc   đặt máy tay theo toạ độ sân để soi; may=theo:ngang,trước,cao,góc   máy bám thân boss
 *        luc=5.16,5.4   chụp đúng các giờ phim này
 *   node scripts/vuot-ai-xuong.mjs <boss> vuong            soi thân có xuyên vật, có bị vật che máy không
 *   node scripts/vuot-ai-xuong.mjs <boss> chan [den=4.6] [bang]  đo bàn chân hở mặt đá, cầu bao nhiêu mét; bang: in cả bảng từng 0,1 giây
 *        soi=tail1      cắt sát quanh một khúc xương, đúng cỡ màn hình, để soi chỗ nháy
 *   node scripts/vuot-ai-xuong.mjs <boss> giat [den=-2]       tìm khung thân hoặc máy quay giật, từ lúc sắp nói (hoặc giờ phim `den`) tới sau khi vào trận
 *   node scripts/vuot-ai-xuong.mjs <boss> thu              kiểm kiểu và chạy các phép thử của riêng boss này (xếp hàng, mỗi lúc một lượt)
 * Tệp riêng của boss (bosses/<boss>*.ts, films/<boss>*.ts) được nạp lại ở mỗi lượt. Sửa tệp dùng chung thì xưởng tự mở lại game, lượt đó lâu hơn.
 */
import { execFile } from 'node:child_process'; import { createHash } from 'node:crypto'; import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'; import { createServer as web } from 'node:http'; import { join } from 'node:path';
const PORT = 5599, root = 'src/game/vucDa', [what, ...rest] = process.argv.slice(2);
if (what !== 'mo') {
  const job = { k: what, n: 24 }; for (const a of rest) { if (['vuong', 'thu', 'chan', 'bang', 'giat', 'nen'].includes(a)) job[a] = true; else if (a.startsWith('den=')) job.den = +a.slice(4); else if (a === 'noi') job.noi = true; else if (/^\d+$/.test(a)) job.n = +a; else if (a.startsWith('may=')) job.may = a.slice(4); else if (a.startsWith('luc=')) job.luc = a.slice(4).split(',').map(Number); else if (a.startsWith('cot=')) job.cot = +a.slice(4); else if (a.startsWith('ra=')) job.ra = a.slice(3); else if (a.startsWith('soi=')) job.soi = a.slice(4); else if (/^-?[\d.]+:-?[\d.]+$/.test(a)) [job.from, job.to] = a.split(':').map(Number); else { console.log('không hiểu', a); process.exit(2); } }
  // Xưởng đang mở lại thì đợi, khỏi bắt người gọi thử lại
  let r; for (const t = Date.now(); ;) { r = await fetch(`http://127.0.0.1:${PORT}/`, { method: 'POST', body: JSON.stringify(job), signal: AbortSignal.timeout(400000) }).catch((e) => ({ text: async () => `Xưởng chưa mở hoặc hỏng: ${e.cause?.code ?? e.message}`, ok: false, gone: /ECONN|socket/i.test(`${e.cause?.code} ${e.cause?.message}`) })); if (!r.gone || Date.now() - t > 150000) break; await new Promise((d) => setTimeout(d, 3000)); }
  console.log(await r.text()); process.exit(r.ok ? 0 : 1);
}
const { chromium } = await import('playwright'), { BOSSES, goTo, openMatch } = await import('./lib/vuot-ai-tran.mjs'), { check, prepare } = await import('./lib/vuot-ai-soi-vuong.mjs'), { feet, ground } = await import('./lib/vuot-ai-soi-chan.mjs'), { jerks } = await import('./lib/vuot-ai-soi-giat.mjs');
const own = (f, k) => new RegExp(`^${k}([._].*)?\\.ts$`).test(f), dirs = ['bosses', 'films'], all = () => dirs.flatMap((d) => readdirSync(join(root, d)).map((f) => [d, f]));
const stamp = (k) => { const h = createHash('md5'); for (const [d, f] of all()) if (own(f, k)) h.update(readFileSync(join(root, d, f))); return h.digest('hex').slice(0, 8); };
/** Giờ sửa muộn nhất của mã dùng chung (không tính tệp riêng của từng boss). */
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const common = () => Math.max(...walk(root).filter((f) => { const [, d, n] = /vucDa[\\/](?:(bosses|films)[\\/])?(.*)$/.exec(f); return !(d && BOSSES.some((k) => own(n, k))) || /khung\.ts$/.test(n); }).map((f) => statSync(f).mtimeMs));
/** Gắn số phiên bản cho các tệp riêng mà một tệp riêng nạp tiếp, để cả nhóm cùng mới. */
const fresh = { name: 'phien-ban', enforce: 'pre', transform(code, id) {
  const m = /vucDa[\\/](?:bosses|films)[\\/]([^?\\/]+)\.ts\?(?:.*&)?v=(\w+)/.exec(id); if (!m) return; const k = BOSSES.find((b) => own(`${m[1]}.ts`, b)); if (!k) return;
  return code.replace(/(from\s+['"])(\.[^'"]*\/)(\w+(?:\.\w+)?)(['"])/g, (w, a, dir, name, q) => (own(`${name}.ts`, k) ? `${a}${dir}${name}.ts?v=${m[2]}${q}` : w));
} };
let server, browser; const pages = [], queue = [], t0 = Date.now(), log = (m) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${m}`);
async function open(o) {
  await o.p?.context().close().catch(() => {}); o.at = Date.now(); for (const e of Object.values(server?.environments ?? {})) e.moduleGraph?.invalidateAll(); /* không theo dõi tệp nên phải tự bỏ bản cũ đang nhớ */ o.have = {}; o.stage = null; const r = await openMatch({ tag: 'xuong', server, browser, plugins: [fresh] }); server = r.server; browser = r.browser; o.p = r.p; o.faults = r.faults; await prepare(r.p);
  o.cdp = await r.p.context().newCDPSession(r.p); await o.lab?.close().catch(() => {}); o.lab = await browser.newPage(); await o.lab.goto(server.resolvedUrls.local[0] + 'version.json').catch(() => {});
  await r.p.evaluate(() => { const g = window.__game, R = g.renderer, draw = R.render.bind(R); R.render = (...a) => { if (!window.__dark) draw(...a); }; document.head.append(Object.assign(document.createElement('style'), { textContent: '#pause { display: none !important }' })); });
}
/** Nạp mã mới của boss `k` vào trang đang mở. */
async function swap(o, k) {
  const v = stamp(k); if (o.have[k] === v) return; for (const d of dirs) await server.transformRequest(`/src/game/vucDa/${d}/${k}.ts?v=${v}`);   // sai cú pháp thì báo rõ ở đây
  await o.p.evaluate(async ([k, v]) => {
    const at = '/src/game/vucDa/', [F, B, all, cut, { muotBoss }] = await Promise.all([import(`${at}films/${k}.ts?v=${v}`), import(`${at}bosses/${k}.ts?v=${v}`), import(`${at}films/index.ts`), import(`${at}cutscene.ts`), import(`${at}bosses/muot.ts`)]), vis = window.__game.vucStage.visuals;
    all.FILMS[k] = F.film; cut.SCENES[k] = cut.entrance(k); const w = B.view(); muotBoss(w.root); if (vis.bosses[k].wagon) w.wagon = vis.bosses[k].wagon; vis.bosses[k].root.removeFromParent(); vis.bosses[k] = w; w.root.position.y = -300; vis.cast(k, F.film); if (vis.boss && vis.lastBoss === k) { vis.boss = null; vis.bossKey = ''; }
  }, [k, v]); o.have[k] = v;
}
async function shoot(o, job) {
  const { p } = o, k = job.k, floor = BOSSES.indexOf(k) + 1, began = Date.now(); if (floor < 1) throw new Error(`không có boss ${k}: ${BOSSES.join(', ')}`);
  if (common() > o.at) { log('mã dùng chung đổi, mở lại game'); await open(o); return shoot(o, job); }
  await swap(o, k); o.faults.length = 0;
  if (job.vuong) { const s = await check(p, k); o.stage = null; return `${s}${o.faults.length ? `\nLỖI: ${[...new Set(o.faults)].slice(0, 3).join(' | ')}` : ''}`; }
  if (job.nen) { const s = await ground(p, k, job.from ?? -4, job.den ?? 3); o.stage = null; return s; }
  if (job.giat) { const s = await jerks(p, k, job.den); o.stage = null; return s; }
  if (job.chan) { const s = await feet(p, k, job.den, job.bang); o.stage = null; return `${s}${o.faults.length ? `\nLỖI: ${[...new Set(o.faults)].slice(0, 3).join(' | ')}` : ''}`; }
  if (o.stage !== k) { await goTo(p, k); o.stage = k; }
  const spots = await p.evaluate(async ([k, n, job]) => {
    const E = window.__E, g = window.__game, { toWorld } = await import('/src/world/kheVong/layout.ts'), { INTRO } = await import('/src/game/vucDa/zodiac.ts'); window.__clock.hold(); window.__ear.fake(); await window.__clock.rest(60); document.getElementById('radio')?.replaceChildren(); g.vuc.jump(n, k, 'boss');
    const S = window.__stage ??= { camera: g.vucStage.camera.bind(g.vucStage) }, V = g.camera.position.constructor; g.vucStage.camera = S.camera;
    if (job.may) { const at = job.may.startsWith('theo:') ? null : job.may.split(',').map(Number), by = at ? null : job.may.slice(5).split(',').map(Number), c = g.camera; g.vucStage.camera = () => { S.camera(); let e, f, a; if (at) { const u = toWorld(g.vuc.stage, at[0], at[1]), w = toWorld(g.vuc.stage, at[3], at[4]); e = new V(u.x, at[2], u.z); f = new V(w.x, at[5], w.z); a = at[6]; } else { const q = g.vucStage.visuals.boss.root, s = Math.sin(q.rotation.y), d = Math.cos(q.rotation.y); e = new V(q.position.x + d * by[0] - s * by[1], q.position.y + by[2], q.position.z - s * by[0] - d * by[1]); f = new V(q.position.x, q.position.y + 2.6, q.position.z); a = by[3] ?? 45; } c.position.copy(e); c.up.set(0, 1, 0); c.lookAt(f); c.fov = a; c.updateProjectionMatrix(); return true; }; }
    const stand = E.standAt(k), hush = E.hushAt(k), A = E.realAt(k, stand), B = E.hushed(k), real = (t) => (t <= stand ? E.realAt(k, t) : t < hush ? A + ((t - stand) / (hush - stand)) * (B - A) : B + t - hush);
    const from = job.noi ? A : real(job.from ?? E.openAt(k)), to = job.noi ? B : real(Math.min(INTRO, job.to ?? INTRO)), L = Math.max(1, job.n - 1);
    return Array.from({ length: job.luc?.length ?? job.n }, (_, i) => { const s = Math.max(1, Math.round((job.luc ? real(job.luc[i]) : from + ((to - from) * i) / L) * 60)), t = E.filmTime(k, s / 60), f = E.facing(k, t); return [s, `${t.toFixed(2)}${f >= 0 && f < 1 ? ` · nói ${Math.round(f * 100)}%` : ''}`]; });
  }, [k, floor, job]);
  const frames = [], names = [], spotted = []; let done = 0;
  for (const [s, name] of spots) {
    const n = Math.max(0, s - done); if (n || !frames.length) await p.evaluate((n) => { window.__dark = true; for (let i = 0; i < n; i++) { if (i >= n - 4) window.__dark = false; window.__clock.step(1000 / 60); } window.__dark = false; }, n); done = Math.max(done, s);
    frames.push((await o.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92, optimizeForSpeed: true })).data); names.push(name);
    if (job.soi) spotted.push(await p.evaluate((n) => { const g = window.__game, o = g.vucStage.visuals.boss.root.getObjectByName(n); if (!o) return [0.5, 0.5]; const v = o.getWorldPosition(new g.camera.position.constructor()).project(g.camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; }, job.soi));
  }
  await p.evaluate(() => { window.__ear.free(); window.__clock.free(); });
  const jpg = await o.lab.evaluate(async ([l, names, C, spotted]) => { const W = Math.round(1920 / C), H = Math.round((W * 9) / 16), c = document.createElement('canvas'); c.width = W * C; c.height = Math.ceil(l.length / C) * H; const g = c.getContext('2d'); g.font = 'bold 20px sans-serif'; for (let i = 0; i < l.length; i++) { const m = new Image(); m.src = 'data:image/jpeg;base64,' + l[i]; await m.decode(); const x = (i % C) * W, y = Math.floor(i / C) * H; if (spotted.length) { const X = Math.max(0, Math.min(m.width - W, spotted[i][0] * m.width - W / 2)), Y = Math.max(0, Math.min(m.height - H, spotted[i][1] * m.height - H / 2)); g.drawImage(m, X, Y, W, H, x, y, W, H); } else g.drawImage(m, x, y, W, H); g.fillStyle = '#000a'; g.fillRect(x, y, g.measureText(names[i]).width + 12, 26); g.fillStyle = '#ff0'; g.fillText(names[i], x + 6, y + 20); } return c.toDataURL('image/jpeg', 0.87).split(',')[1]; }, [frames, names, job.cot ?? 4, spotted]);
  const file = `.scratch/anh-${k}${job.ra ? `-${job.ra}` : ''}.jpg`; writeFileSync(file, Buffer.from(jpg, 'base64'));
  return `${file}: ${frames.length} khung, số vàng là giờ phim (${((Date.now() - began) / 1000).toFixed(1)} giây)${o.faults.length ? `\nLỖI: ${[...new Set(o.faults)].slice(0, 3).join(' | ')}` : ''}`;
}
/** Kiểm kiểu và phép thử của riêng một boss. Lỗi kiểu ở tệp của người khác chỉ đếm, không kể ra. */
const run = (file, args) => new Promise((done) => { execFile(process.execPath, [file, ...args], { maxBuffer: 1 << 26, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } }, (e, out, err) => done({ ok: !e, out: `${out}\n${err}` })); });
async function exam({ k }) {
  const vitest = 'node_modules/vitest/vitest.mjs', mine = { ti_snake: 'tiSnake' }[k] ?? k, has = readdirSync('tests/vucDa').includes(`${mine}.test.ts`), test = (...a) => run(vitest, ['run', '--reporter=dot', '--maxWorkers=1', ...a]);
  const only = ['-t', `(^|[^a-z_])${k}([^a-z_]|$)`], [types, a, ...b] = await Promise.all([run('node_modules/typescript/bin/tsc', ['--noEmit', '-p', '.']), has ? test(`tests/vucDa/${mine}.test.ts`) : { ok: true, out: 'không có tệp thử riêng' },
    ...[['bosses', 'bossTalk'], ['filmSound', 'bossReuse'], ['bossRoom']].map((l) => test(...l.map((f) => `tests/vucDa/${f}.test.ts`), ...only))]);
  const wrong = types.out.split('\n').filter((l) => /error TS/.test(l)), own1 = wrong.filter((l) => own(/([^\\/(]+)\(/.exec(l)?.[1] ?? '', k) || l.includes(mine)), brief = (r) => (r.ok ? (r.out.match(/Tests\s.*/)?.[0] ?? r.out).trim() : r.out.split('\n').filter((l) => /FAIL|Error:|❯ tests|Tests\s|^\s*[-+] /.test(l)).slice(0, 40).join('\n'));
  return `Kiểu: ${own1.length ? own1.slice(0, 15).join('\n') : 'sạch'}${wrong.length > own1.length ? ` (còn ${wrong.length - own1.length} lỗi ở tệp người khác, bỏ qua)` : ''}\nThử riêng ${mine}: ${brief(a)}\nThử chung: ${b.map(brief).join(' · ')}`;
}
const exams = []; let busy = 0; function examNext() { while (busy < 1 && exams.length) { const j = exams.shift(); busy++; const t = Date.now(); exam(j.job).then((out) => j.done(true, `${out}\n(${((Date.now() - t) / 1000).toFixed(0)} giây)`), (e) => j.done(false, String(e))).finally(() => { busy--; log(`thử ${j.job.k} xong`); examNext(); }); } }
async function serve(o) { for (;;) { const at = queue.findIndex((j) => j.job.k === o.stage), j = queue.splice(Math.max(0, at), 1)[0]; if (!j) { await new Promise((d) => { o.wake = d; }); continue; } const t = Date.now(); let out, ok = true; try { if (await o.p.evaluate(() => { window.__clock.free(); return ['defeat', 'victory', 'over'].includes(window.__game.vuc.phase); })) { log(`trang ${o.no}: trận đã hết, mở lại`); await open(o); } let bell; try { out = await Promise.race([shoot(o, j.job), new Promise((_, no) => { bell = setTimeout(() => no(new Error('quá 150 giây chưa xong: trang được mở lại, xem mã có lặp vô tận hay lỗi mỗi khung không')), 150000); })]); } catch (e) { if (/quá 150/.test(e.message)) await open(o); throw e; } finally { clearTimeout(bell); } } catch (e) { ok = false; out = `LỖI: ${String(e.message ?? e).replace(/\x1b\[\d+m/g, '').slice(0, 1200)}`; await o.p.evaluate(() => { window.__dark = false; window.__ear.free(); window.__clock.free(); }).catch(() => open(o)); o.stage = null; } await o.p.evaluate(() => window.__clock.hold()).catch(() => {}); /* rảnh thì dừng giờ: trận không tự thua, máy đỡ nóng */ log(`trang ${o.no}: ${j.job.k} ${((Date.now() - t) / 1000).toFixed(1)}s, chờ ${((t - j.at) / 1000).toFixed(1)}s, còn ${queue.length}`); j.done(ok, out); } }
const count = Number(rest[0] ?? 3); for (let i = 0; i < count; i++) { const o = { no: i + 1 }; pages.push(o); await open(o); log(`trang ${i + 1} sẵn sàng`); void serve(o);
  if (!i) web((q, r) => { let body = ''; q.on('data', (c) => { body += c; }); q.on('end', () => { let job; try { job = JSON.parse(body); } catch { r.statusCode = 400; r.end('sai'); return; } const j = { job, at: Date.now(), done: (ok, out) => { r.statusCode = ok ? 200 : 500; r.end(out); } }; if (job.thu) { exams.push(j); examNext(); return; } queue.push(j); for (const v of pages) { v.wake?.(); v.wake = null; } }); }).listen(PORT, '127.0.0.1'); }

// Chạy game thật, nghe xem dải tiếng của phim có bám đúng giờ phim không, và trực thăng chỉ kêu ở phim mở màn và lúc tới lưu game.
//   node scripts/vuot-ai-tieng-chay.mjs [boss,boss]
const { openMatch, BOSSES, goTo } = await import('./lib/vuot-ai-tran.mjs'), { p, server, browser, faults } = await openMatch({ tag: 'xuong' }), list = process.argv[2]?.split(',') ?? ['than', 'tuat', 'dau']; let bad = 0;
const say = (ok, m) => { if (!ok) bad++; console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} ${m}`); };
/** Mỗi 0,1 giây ghi: phim nào, giờ nào, dải nào đang phát tới giây mấy, có tiếng trực thăng không. */
const watch = (secs) => p.evaluate(async (secs) => { const S = window.__game.vucStage, m = window.__game.vuc, E = window.__E, out = [], t0 = performance.now(); while (performance.now() - t0 < secs * 1000) { const b = m.boss, id = S.film?.id ?? null, want = id && b && id === b.kind ? E.introSecs(b.kind) - Math.max(0, b.until - m.time) : S.film?.t ?? 0; out.push([id, +want.toFixed(2), S.reel?.id ?? null, S.reel ? +S.reel.s.at().toFixed(2) : 0, !!S.blades, !!S.lift]); await new Promise((d) => setTimeout(d, 100)); } return out; }, secs);
const noisy = (l) => l.filter((r) => r[4] || r[5]).length, drift = (l) => Math.max(0, ...l.filter((r) => r[0] && r[2] === r[0]).slice(3).map((r) => Math.abs(r[1] - r[3])));
// Phim mở màn: có tiếng trực thăng; cắt ngang phim để sang boss thì cánh quạt phải tắt
await p.evaluate(async () => { const m = window.__game.vuc, { opening } = await import('/src/game/vucDa/opening.ts'); m.phase = 'prep'; m.openEnd = m.time + opening(m.openN).secs - 1; }); await p.waitForTimeout(300);
const film = await watch(3), rot = film.filter((r) => r[0] === 'mo_dau' && r[4]).length; say(rot > film.length * 0.9, `phim mở màn: có tiếng trực thăng ${rot}/${film.length} lần xem`);
for (const k of list) {
  const n = BOSSES.indexOf(k) + 1; await goTo(p, k); await p.evaluate(([k, n]) => { const g = window.__game.vuc; g.jump(n, k, 'boss'); }, [k, n]); await p.waitForTimeout(250);
  const a = await watch(6), on = a.filter((r) => r[2] === k).length; say(on > a.length * 0.9 && drift(a) < 0.16, `${k} xuất hiện: có tiếng ${on}/${a.length} lần xem, lệch nhiều nhất ${drift(a).toFixed(2)} giây`); say(!noisy(a), `${k} xuất hiện: không có trực thăng (${noisy(a)} lần nghe thấy)`);
  // Trong trận: boss chạy theo người thì nghe từng bước nện (người dùng 2027-01-02); lúc chiếu phim thì bước chân nằm sẵn trong dải tiếng
  const { stepFiles } = await p.evaluate(async (k) => ({ stepFiles: (await import('/src/game/vucDa/steps.ts')).stepFiles(k) }), k);
  if (stepFiles.length) {
    const s = await p.evaluate(async () => { const g = window.__game, m = g.vuc, b = m.boss, A = g.vucStage.h.audio, was = A.tread, live = []; let called = 0; A.tread = function (...a) { called++; const n = A.heavyEnds.length; was.apply(A, a); if (A.heavyEnds.length > n || A.heavyEnds.at(-1) > A.ctx.currentTime + 0.5) live.push(a[2]); };
      b.until = m.time; let run = 0, px = b.x, pz = b.z; const t0 = performance.now(); while (performance.now() - t0 < 14000) { await new Promise((r) => setTimeout(r, 100)); const d = Math.hypot(b.x - px, b.z - pz); if (d > 0.15 && d < 2) run += 0.1; px = b.x; pz = b.z; } delete A.tread; return { called, live: live.length, run, lo: Math.min(...live), hi: Math.max(...live) }; });
    say(s.live > 2 && s.live >= s.called * 0.8, `${k} trong trận: chạy ${s.run.toFixed(1)} giây nghe ${s.live}/${s.called} bước, to ${s.lo.toFixed(2)} tới ${s.hi.toFixed(2)}`);
  }
  await p.evaluate(() => { const m = window.__game.vuc, b = m.boss; b.phase = 2; b.puzzle.load(2); b.state = 'recover'; b.action = ''; b.at = m.time; b.until = m.time + 9; }); await p.waitForTimeout(700);
  await p.evaluate(() => { const m = window.__game.vuc, b = m.boss; m.mobs.clear(); b.state = 'dead'; b.at = m.time; b.hp = 0; m.bossDown(); }); await p.waitForTimeout(200);
  const d = await watch(4), die = d.filter((r) => r[2] === `chet_${k}`).length; say(die > 30 && drift(d) < 0.16, `${k} chết: có tiếng ${die}/${d.length}, lệch nhiều nhất ${drift(d).toFixed(2)} giây`);
  if (k === 'hac_long_dia_tam') continue;
  // Xong phim chết: chọn ấn rồi trực thăng tới
  const up = await p.evaluate(async () => { const g = window.__game, t0 = performance.now(); while (performance.now() - t0 < 25000) { if (g.vucStage.lift) return { s: (performance.now() - t0) / 1000, phase: g.vuc.phase, t: g.vuc.ladder?.t }; await new Promise((d) => setTimeout(d, 100)); } return { s: -1, phase: g.vuc.phase, ladder: !!g.vuc.ladder }; });
  say(up.s >= 0, `${k}: trực thăng tới lưu game có tiếng (${JSON.stringify(up)})`); if (up.s < 0) continue;
  const gone = await p.evaluate(async () => { const g = window.__game, m = g.vuc, l = m.ladder, L = await import('/src/world/kheVong/layout.ts'), r = L.room(l.stage), me = g.me ?? g.player ?? m.host.chars[0], q = L.toWorld(l.stage, r.width / 2, r.depth + 1.5); for (const c of m.host.chars) { c.pos.x = q.x; c.pos.z = q.z; c.prevPos.copy(c.pos); } const t0 = performance.now(); while (g.vucStage.lift && performance.now() - t0 < 3000) await new Promise((d) => requestAnimationFrame(d)); return g.vucStage.lift ? -1 : performance.now() - t0; });
  say(gone >= 0 && gone < 300, `${k}: bước qua cổng thì trực thăng tắt sau ${gone.toFixed(0)} ms`);
}
if (faults.length) { bad++; console.log('LỖI TRANG', faults.slice(0, 3)); }
await browser.close(); await server.close(); process.exit(bad ? 1 : 0);

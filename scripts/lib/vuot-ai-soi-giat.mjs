/** Tìm khung hình mà thân boss hoặc máy quay giật: bước từng 1/60 giây từ lúc boss sắp nói tới sau khi vào trận. Dùng bởi vuot-ai-xuong.mjs (việc `giat`). */
import { BOSSES, goTo } from './vuot-ai-tran.mjs';
/** `from`: bắt đầu từ giờ phim này (bỏ trống: ngay trước lúc đứng nói); `after`: đo tiếp chừng này giây sau khi hết phim. */
export async function jerks(p, k, from, after = 1.2) {
  await goTo(p, k); await p.evaluate(() => { window.__dark = true; });
  const r = await p.evaluate(async ([k, n, from, after]) => {
    const g = window.__game, m = g.vuc, E = window.__E, V = g.camera.position.constructor; window.__clock.hold(); window.__ear.fake(); await window.__clock.rest(60); if (window.__stage) g.vucStage.camera = window.__stage.camera;
    m.jump(n, k, 'boss'); for (let i = 0; i < 70; i++) window.__clock.step(1000 / 60); m.jump(n, k, 'boss'); for (let i = 0; i < 3; i++) window.__clock.step(1000 / 60);
    const view = g.vucStage.visuals.boss, bones = [], seen = new Set(), rows = [], start = E.realAt(k, from ?? E.standAt(k) - 0.3); view.root.traverse((o) => { if (o.isBone && !seen.has(o.uuid) && bones.length < 140) { seen.add(o.uuid); bones.push(o); } });
    if (!bones.length) view.root.traverse((o) => { if ((o.isMesh || o.isGroup) && bones.length < 140) bones.push(o); });
    for (let f = 0; f < (E.introSecs(k) + after) * 60; f++) { window.__clock.step(1000 / 60); if (f / 60 < start) continue; view.root.updateMatrixWorld(true); const c = g.camera; c.updateMatrixWorld(true); const e = c.matrixWorld.elements;
      rows.push({ t: f / 60, T: g.vucStage.scene?.t ?? null, c: [e[12], e[13], e[14], -e[8] * 10, -e[9] * 10, -e[10] * 10, c.fov / 6], b: bones.map((o) => [o.matrixWorld.elements[12], o.matrixWorld.elements[13], o.matrixWorld.elements[14]]), vis: bones.map((o) => { let s = 1; for (let q = o; q && q !== view.root.parent; q = q.parent) { s *= q.scale.x; if (!q.visible) s = 0; } return s; }) }); }
    window.__ear.free(); window.__clock.free(); return { names: bones.map((o) => o.name || o.type), rows, hush: E.hushAt(k), stand: E.standAt(k) }; }, [k, BOSSES.indexOf(k) + 1, from, after]);
  await p.evaluate(() => { window.__dark = false; });
  const { names, rows } = r, acc = (a, b, c) => Math.hypot(...a.map((_, i) => c[i] - 2 * b[i] + a[i])), at = (q) => (q.T === null ? `trận` : q.T.toFixed(2)), out = [], mid = names.map(() => []), cam = [];
  for (let i = 1; i < rows.length - 1; i++) { cam.push(acc(rows[i - 1].c, rows[i].c, rows[i + 1].c)); names.forEach((_, j) => mid[j].push(Math.min(rows[i - 1].vis[j], rows[i].vis[j], rows[i + 1].vis[j]) < 0.3 ? 0 : acc(rows[i - 1].b[j], rows[i].b[j], rows[i + 1].b[j]))); }
  // Mỗi khung: khúc thân nào đổi vận tốc nhiều nhất, và bao nhiêu khúc cùng giật (cả thân cùng giật là nhảy chỗ, một tay giật là ra đòn)
  const body = cam.map((_, i) => { const l = mid.map((v, j) => [v[i], names[j]]).sort((a, b) => b[0] - a[0]); return { i, max: l[0][0], who: l.slice(0, 3).map((v) => v[1]).join(','), half: l[Math.floor(l.length / 2)][0] }; });
  const spots = (list, key, min) => { const l = []; for (const v of list) { if (v[key] < min) continue; const e = l.at(-1); if (e && v.i - e.to <= 3) { e.to = v.i; if (v[key] > e.v) { e.v = v[key]; e.who = v.who; } } else l.push({ i: v.i, to: v.i, v: v[key], who: v.who }); } return l; };
  for (const e of spots(body, 'half', 0.05)) out.push(`  cả thân nhảy ${e.v.toFixed(2)} m · giờ phim ${at(rows[e.i + 1])} (giây ${rows[e.i + 1].t.toFixed(2)}) · ${e.who}`);
  for (const e of spots(body, 'max', 0.35)) out.push(`  một khúc giật ${e.v.toFixed(2)} m · giờ phim ${at(rows[e.i + 1])} (giây ${rows[e.i + 1].t.toFixed(2)}) · ${e.who}`);
  for (const e of spots(cam.map((v, i) => ({ i, v, who: '' })), 'v', 0.12)) out.push(`  máy quay nhảy ${e.v.toFixed(2)} · giờ phim ${at(rows[e.i + 1])} (giây ${rows[e.i + 1].t.toFixed(2)})`);
  return `${k}: đứng nói ${r.stand.toFixed(2)}, nói xong ${r.hush.toFixed(2)}, hết phim 7.50\n${out.join('\n') || '  không giật'}`;
}

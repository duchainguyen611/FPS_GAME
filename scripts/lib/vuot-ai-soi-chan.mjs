/** Đo bàn chân boss cao hơn mặt đá, cầu, mái thật bên dưới bao nhiêu mét trong phim ra mắt. Dùng bởi vuot-ai-xuong.mjs (việc `chan`). */
import { BOSSES, goTo } from './vuot-ai-tran.mjs';
/** Đo boss `k` từ đầu phim tới giờ phim `end`, mỗi 0,1 giây. `full`: in cả bảng; không thì chỉ kể các khoảng cả bàn chân hở quá 0,5 m. */
export async function feet(p, k, end = 4.6, full = false) {
  await goTo(p, k); await p.evaluate(() => { window.__dark = true; });
  const rows = await p.evaluate(async ([k, n, end]) => {
    const g = window.__game, m = g.vuc, E = window.__E, V = g.camera.position.constructor, L = await import('/src/world/kheVong/layout.ts'); window.__clock.hold(); window.__ear.fake(); await window.__clock.rest(60); if (window.__stage) g.vucStage.camera = window.__stage.camera;
    m.jump(n, k, 'boss'); for (let i = 0; i < 70; i++) window.__clock.step(1000 / 60); m.jump(n, k, 'boss'); for (let i = 0; i < 3; i++) window.__clock.step(1000 / 60);
    const view = g.vucStage.visuals.boss, b = m.boss, w = window.__world(view.root, b.x, b.z, 52), feet = {}, rows = [], a = new V(), c = new V(), EN = ['haL', 'haR', 'foL', 'foR', 'aF', 'bF', 'cF', 'dF'], skins = []; view.root.traverse((o) => { if (o.isSkinnedMesh) skins.push(o); });
    for (const o of skins) { const S = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight, P = o.geometry.attributes.position, mt = Array.isArray(o.material) ? o.material[0] : o.material; if (mt.transparent || mt.depthWrite === false) continue;
      const who = o.skeleton.bones.map((x) => { for (let q = x; q; q = q.parent) if (EN.includes(q.name)) return q.name; return null; }); for (let i = 0; i < P.count; i++) { let q = 0, h = 0; for (let j = 0; j < 4; j++) if (W.getComponent(i, j) > h) { h = W.getComponent(i, j); q = S.getComponent(i, j); } if (who[q]) (feet[who[q]] ??= []).push([o, i]); } }
    // Chân là khối rời chứ không phải xương (Lợn): lấy các đỉnh thấp nhất của từng chân
    for (let n = 0; n < 4; n++) { const leg = view.root.getObjectByName(`chan${n}`), l = []; leg?.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.material.transparent) return; const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < -1.9) l.push([o, i]); }); if (l.length) feet[`chan${n}`] = l; }
    for (const f in feet) { const l = feet[f], e = Math.max(1, Math.floor(l.length / 160)); feet[f] = l.filter((_x, i) => i % e === 0); }
    for (let t = 0; t < E.introSecs(k); t += 0.1) { for (let i = 0; i < 6; i++) window.__clock.step(1000 / 60); const T = +(g.vucStage.scene?.t ?? -9).toFixed(2); if (T > end) break; view.root.updateMatrixWorld(true); const row = { T, f: {} };
      for (const f in feet) { let y = 1e9; for (const [o, i] of feet[f]) { a.fromBufferAttribute(o.geometry.attributes.position, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, a); a.applyMatrix4(o.matrixWorld); if (a.y < y) { y = a.y; c.copy(a); } } const x = window.__cross(w, { x: c.x, y: c.y + 2.5, z: c.z }, { x: c.x + 0.001, y: c.y - 9, z: c.z + 0.001 }), q = L.toRoom(m.stage, c.x, c.z); row.f[f] = [x ? +(x.k * 11.5 - 2.5).toFixed(1) : null, +q.x.toFixed(1), +q.y.toFixed(1), (x?.name ?? '').replace('khevong-', '').slice(0, 9)]; }
      rows.push(row); }
    window.__ear.free(); window.__clock.free(); return rows; }, [k, BOSSES.indexOf(k) + 1, end]);
  await p.evaluate(() => { window.__dark = false; }); if (rows.length < 5) throw new Error('phim không chạy, chưa đo được gì: gọi lại lần nữa');
  if (full) return `${k} (chân: hở m (ngang,dọc sân) vật bên dưới; "xa" = không có gì trong 9 m; số âm = lún)\n${rows.map((r) => `${r.T.toFixed(2).padStart(5)}  ${Object.entries(r.f).map(([f, v]) => `${f} ${v[0] === null ? 'xa' : v[0].toFixed(1)} (${v[1]},${v[2]}) ${v[3]}`).join('  ')}`).join('\n')}`;
  const names = Object.keys(rows[0].f), low = (r) => Math.min(...names.map((f) => r.f[f][0] ?? 99)), spans = (bad) => { const l = []; for (const r of rows) { const v = bad(r); if (v === null) continue; const e = l.at(-1); if (e && r.T - e.to < 0.2) { e.to = r.T; e.max = Math.max(e.max, v); } else l.push({ from: r.T, to: r.T, max: v }); } return l.map((e) => `${e.from}…${e.to}: ${e.max >= 99 ? 'xa' : e.max.toFixed(1)}`).join('; ') || 'không'; };
  return `${k}: khoảng hở quá 0,5 m, theo giờ phim (bay, nhảy thì hở là đúng; đứng, đi, chạy mà cả mọi chân cùng hở là sai)\n  cả mọi chân cùng hở: ${spans((r) => (low(r) > 0.5 ? low(r) : null))}\n${names.map((f) => `  ${f}: ${spans((r) => { const v = r.f[f][0] ?? 99; return v > 0.5 ? v : null; })}`).join('\n')}\n  lún quá 0,5 m: ${names.map((f) => { const l = spans((r) => { const v = r.f[f][0]; return v !== null && v < -0.5 ? -v : null; }); return l === 'không' ? '' : `${f} ${l}`; }).filter(Boolean).join(' | ') || 'không'}`;
}
/** Mặt đất thật (bỏ cây bụi) dọc đường boss đi, cao hơn sân bao nhiêu mét: mỗi 0,05 giây phim một dòng, dưới bốn chân (trước trái, trước phải, sau trái, sau phải) và dưới thân. */
export async function ground(p, k, from, end, fore = 1.36, hind = 2.28, half = 1.2) {
  await goTo(p, k); await p.evaluate(() => { window.__dark = true; });
  const rows = await p.evaluate(async ([k, n, from, end, fore, hind, half]) => {
    const g = window.__game, m = g.vuc, E = window.__E, L = await import('/src/world/kheVong/layout.ts'); window.__clock.hold(); window.__ear.fake(); await window.__clock.rest(60); m.jump(n, k, 'boss'); for (let i = 0; i < 70; i++) window.__clock.step(1000 / 60); m.jump(n, k, 'boss'); for (let i = 0; i < 3; i++) window.__clock.step(1000 / 60);
    const view = g.vucStage.visuals.boss, b = m.boss, w = window.__world(view.root, b.x, b.z, 52), rows = [];
    const under = (x, y, z) => { let top = y + 5; for (let j = 0; j < 6; j++) { const c = window.__cross(w, { x, y: top, z }, { x: x + 0.001, y: y - 12, z: z + 0.001 }); if (!c) return null; const h = top - c.k * (top - y + 12); if (!/cay|co-|la-/.test(c.name ?? '')) return +(h - b.y).toFixed(2); top = h - 0.02; } return null; };
    for (let t = 0, last = -9; t < E.introSecs(k); t += 1 / 60) { window.__clock.step(1000 / 60); const T = g.vucStage.scene?.t ?? -9; if (T > end) break; if (T < from || T - last < 0.0495) continue; last = T; const o = view.root.position, yaw = new o.constructor(0, 0, -1).applyQuaternion(view.root.quaternion), d = Math.hypot(yaw.x, yaw.z) || 1, fx = yaw.x / d, fz = yaw.z / d, q = L.toRoom(m.stage, o.x, o.z);
      const at = (along, e) => under(o.x + fx * along - fz * e, o.y, o.z + fz * along + fx * e); rows.push([+T.toFixed(2), +q.x.toFixed(1), +q.y.toFixed(1), +(o.y - b.y).toFixed(2), at(fore, -half), at(fore, half), at(-hind, -half), at(-hind, half), at(0, 0)]); }
    window.__ear.free(); window.__clock.free(); return rows; }, [k, BOSSES.indexOf(k) + 1, from, end, fore, hind, half]);
  await p.evaluate(() => { window.__dark = false; });
  return `${k}: giờ phim | ngang, dọc sân | gốc thân cao | đất dưới chân trước trái, trước phải, sau trái, sau phải, thân\n${rows.map((r) => `${r[0].toFixed(2).padStart(6)} | ${r[1]}, ${r[2]} | ${r[3]} | ${r.slice(4).map((v) => v ?? 'xa').join('  ')}`).join('\n')}`;
}

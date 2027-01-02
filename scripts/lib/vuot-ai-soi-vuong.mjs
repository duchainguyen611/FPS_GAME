/** Soi phim ra mắt xem thân boss có xuyên vật, có bị vật che máy quay không. Dùng bởi vuot-ai-phim-vuong.mjs và vuot-ai-xuong.mjs. */
import { BOSSES, goTo } from './vuot-ai-tran.mjs';
/** Cài các hàm soi vào trang, gọi một lần. */
export async function prepare(p) {
await p.evaluate(async () => {
  const g = window.__game, V = g.camera.position.constructor, { faceOf } = await import('/src/game/vucDa/talkCam.ts');
  /** Lưới ô 1 m chứa mọi tam giác đang vẽ quanh boss, trừ boss, người, súng, trời và thứ trong suốt. */
  window.__world = (boss, cx, cz, R) => {
    const cells = new Map(), tri = [], name = [], names = [], skip = new Set([boss, g.sky, g.viewmodel?.root, ...[...g.models.values()].map((v) => v.root)]), a = new V(), b = new V(), c = new V();
    const put = (i, k) => { const l = cells.get(k); if (l) l.push(i); else cells.set(k, [i]); };
    const add = (o, M) => {
      const G = o.geometry, P = G.attributes.position; if (!P || P.isInterleavedBufferAttribute && !P.data) return; const I = G.index, n = I ? I.count : P.count, id = names.push(o.userData.ten ?? `${o.name || o.parent?.name || o.parent?.parent?.name || '?'}`) - 1, from = G.drawRange.start, to = Math.min(n, from + G.drawRange.count);
      for (let i = from; i + 2 < to; i += 3) { const q = I ? [I.getX(i), I.getX(i + 1), I.getX(i + 2)] : [i, i + 1, i + 2]; a.fromBufferAttribute(P, q[0]).applyMatrix4(M); b.fromBufferAttribute(P, q[1]).applyMatrix4(M); c.fromBufferAttribute(P, q[2]).applyMatrix4(M);
        const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z), y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y); if (x1 < cx - R || x0 > cx + R || z1 < cz - R || z0 > cz + R || y1 < 0.25 || y0 > 40) continue;
        const t = tri.length / 9; tri.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); name.push(id);
        for (let x = Math.floor(Math.max(x0, cx - R)); x <= Math.min(x1, cx + R); x++) for (let z = Math.floor(Math.max(z0, cz - R)); z <= Math.min(z1, cz + R); z++) put(t, x * 4096 + z); }
    };
    const walk = (o) => { if (!o.visible || skip.has(o) || /^chieu-/.test(o.name)) return;   // đá, gai do chính chiêu của nó làm văng ra thì không tính
       if (o.isMesh && !o.isSkinnedMesh) { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m && !m.transparent && m.depthWrite !== false && m.visible !== false) { o.updateWorldMatrix(true, false); if (o.isInstancedMesh) { const M = o.matrixWorld.clone(); for (let i = 0; i < Math.min(o.count, 400); i++) { o.getMatrixAt(i, M); add(o, M.premultiply(o.matrixWorld)); } } else add(o, o.matrixWorld); } } for (const k of o.children) walk(k); };
    walk(g.scene); return { cells, tri, name, names };
  };
  /** Đoạn thẳng a→b cắt tam giác nào trước tiên; trả tên vật và chỗ cắt. */
  window.__cross = (w, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 0.45)), done = new Set(); let best = 2, who = -1;
    let last = NaN; for (let s = 0; s <= n; s++) { const key = Math.floor(a.x + (dx * s) / n) * 4096 + Math.floor(a.z + (dz * s) / n); if (key === last) continue; last = key; const l = w.cells.get(key); if (!l) continue;
      for (const t of l) { if (done.has(t)) continue; done.add(t); const T = w.tri, o = t * 9, e1x = T[o + 3] - T[o], e1y = T[o + 4] - T[o + 1], e1z = T[o + 5] - T[o + 2], e2x = T[o + 6] - T[o], e2y = T[o + 7] - T[o + 1], e2z = T[o + 8] - T[o + 2], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-9) continue;
        const f = 1 / det, tx = a.x - T[o], ty = a.y - T[o + 1], tz = a.z - T[o + 2], u = (tx * px + ty * py + tz * pz) * f; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * f; if (v < 0 || u + v > 1) continue; const h = (e2x * qx + e2y * qy + e2z * qz) * f; if (h > 0 && h < 1 && h < best) { best = h; who = t; } } }
    return who < 0 ? null : { name: w.names[w.name[who]], k: best };
  };
  /** Khoảng 260 điểm rải trên da boss, bỏ phần phát sáng và trong suốt. */
  window.__skin = (root) => { const l = []; root.traverse((o) => { if (!o.isMesh || !o.geometry?.attributes?.position) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.transparent || m.depthWrite === false) return; for (let q = o; q && q !== root.parent; q = q.parent) if (!q.visible) return; l.push(o); }); const all = l.reduce((s, o) => s + o.geometry.attributes.position.count, 0), every = Math.max(1, Math.floor(all / 260)), out = []; let n = 0;
    for (const o of l) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) if (n++ % every === 0) { const v = new V(); if (o.isSkinnedMesh) { v.fromBufferAttribute(P, i); o.applyBoneTransform(i, v); } else v.fromBufferAttribute(P, i); v.applyMatrix4(o.matrixWorld); if (o.matrixWorld.determinant() > 1e-9 || o.matrixWorld.determinant() < -1e-9) out.push(v); } } return out; };
  window.__faceOf = faceOf;
});
}
/** Chiếu phim của boss `k` ở nhịp 1/20 giây và trả bản tóm tắt. */
export async function check(p, k) {
  const out = [];
  const floor = BOSSES.indexOf(k) + 1; await goTo(p, k);
  const rows = await p.evaluate(async ([k, n]) => {
    const g = window.__game, m = g.vuc, E = window.__E, V = g.camera.position.constructor; window.__clock.hold(); window.__ear.fake(); await window.__clock.rest(60); if (window.__stage) g.vucStage.camera = window.__stage.camera; m.jump(n, k, 'boss'); for (let i = 0; i < 70; i++) window.__clock.step(1000 / 60); // trả máy quay của phim, đợi đồ của nhiệm vụ lặn hết rồi mới chép cảnh
    m.jump(n, k, 'boss'); for (let i = 0; i < 3; i++) window.__clock.step(1000 / 60);
    const view = g.vucStage.visuals.boss, b = m.boss, w = (window.__worlds ??= {})[k] ??= window.__world(view.root, b.x, b.z, 46), rows = [], secs = E.introSecs(k), mid = new V(), head = new V();
    for (let t = 0.05; t < secs - 0.05; t += 0.05) {
      for (let i = 0; i < 3; i++) window.__clock.step(1000 / 60); view.root.updateMatrixWorld(true); const pts = window.__skin(view.root), cut = {}, hide = {}; if (!pts.length) continue;
      mid.set(0, 0, 0); for (const v of pts) mid.add(v); mid.multiplyScalar(1 / pts.length); mid.y = Math.max(mid.y, 0.8); let c = 0, seen = 0, h = 0; const cam = g.camera; cam.updateMatrixWorld();
      for (const v of pts) { const e = v.clone().lerp(mid, 0.06), x = v.y < 0.35 ? null : window.__cross(w, mid, e); if (x) { c++; cut[x.name] = (cut[x.name] ?? 0) + 1; }
        head.copy(v).project(cam); if (head.z < 1 && Math.abs(head.x) < 1 && Math.abs(head.y) < 0.76) { seen++; const y = window.__cross(w, cam.position, v.clone().lerp(cam.position, 0.03)); if (y) { h++; hide[y.name] = (hide[y.name] ?? 0) + 1; } } }
      const top = (o) => Object.entries(o).sort((x, y) => y[1] - x[1])[0]?.[0] ?? ''; rows.push([+(g.vucStage.scene?.t ?? -9).toFixed(2), t, c / pts.length, top(cut), seen > 8 ? h / seen : 0, top(hide), seen / pts.length]);
    }
    window.__ear.free(); window.__clock.free(); return rows; }, [k, floor]);
  if (rows.length < 20 || rows.every((v) => v[0] === rows[0][0])) throw new Error('phim không chạy, chưa soi được gì: gọi lại lần nữa');
  const spans = (i, min) => { const out = []; for (const r of rows) { if (r[i] <= min) continue; const l = out.at(-1); if (l && r[1] - l.to < 0.16) { l.to = r[1]; l.end = r[0]; if (r[i] > l.max) { l.max = r[i]; l.name = r[i + 1]; } } else out.push({ from: r[1], to: r[1], film: r[0], end: r[0], max: r[i], name: r[i + 1] }); } return out.filter((l) => l.to - l.from > 0.08 || l.max > 0.15).map((l) => `giờ phim ${l.film.toFixed(1)}…${l.end.toFixed(1)}: ${(l.max * 100).toFixed(0)} % (${l.name})`).join('; ') || 'không'; };
  const empty = rows.filter((r) => r[6] < 0.03); out.push(`${k}\n  xuyên: ${spans(2, 0.02)}\n  bị che: ${spans(4, 0.25)}${empty.length ? `\n  không thấy boss trong khung: ${empty.length * 0.05 | 0}.${Math.round(empty.length * 0.5) % 10} giây, từ giờ phim ${empty[0][0].toFixed(1)} tới ${empty.at(-1)[0].toFixed(1)}` : ''}`);
  return out.join('\n');
}

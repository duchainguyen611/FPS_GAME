// Phân tích hình map Đà Nẵng để sửa chỗ vật đâm vào nhau (dùng chung cho scripts/import-mesh-map.mjs và các công cụ dò).
// Đầu vào: danh sách tam giác toạ độ thế giới { p: [ax,ay,az, bx,by,bz, cx,cy,cz], mat, path }.
// Hàm ở đây chỉ trả số đo / đề xuất dời; bộ nhập map quyết định áp dụng.

/** Ngưỡng của các phép sửa. */
export const DN_FIX = {
  sign: {
    /** Vật nằm trước mặt biển trong dải này (m) mà chồng lên tấm biển thì coi là che. */
    band: 0.25,
    /**
     * Vật nhô xa hơn band (sàn ban công cắt ngang biển): đưa biển ra treo ở mép trước vật đó nếu không quá chừng này
     * (m) và chỗ mới không vướng gì; xa hơn thì để nguyên (báo "che sâu").
     */
    maxPush: 1.0,
    /** Còn che sâu: dịch biển (cùng bảng nền) lên / xuống từng bước, tối đa (m). */
    vStep: 0.05, vMax: 0.6,
    /** Đẩy biển ra trước vật che thêm chừng này (m). */
    gap: 0.012,
    /** Bảng nền phía sau biển (vật liệu, sâu tối đa sau mặt biển, m) — dời cùng biển. */
    backMats: ['metal_grey'], back: 0.15,
  },
  pole: {
    /** Bước và quãng dời tối đa cột điện ra khỏi nhà (m). */
    step: 0.1, max: 2.0,
    /** Bỏ qua tam giác nằm thấp hơn chân cột + chừng này (mặt đường, vỉa hè). */
    ground: 0.3,
    /** Không xét va chạm với các nhóm này (dây điện, dây đèn, chính cột điện khác). */
    ignore: /\/(Electrical|Overhead_Cables|Lanterns_And_Flags)(\/|$)/,
    /** Không tính chạm với cây lá, dây điện (mềm, cột đứng giữa tán cây là bình thường). */
    ignoreMats: /^(leaves|palm_leaf|palm_trunk|bark|bougainvillea|coconut|cable)$/,
  },
  flag: {
    /** Lá cờ phồng ra hai bên mặt vải chừng này (m) khi gợn sóng; dài thêm ở mép bay. */
    puff: 0.15, tip: 0.05,
    /** Dời cột cờ cắm chéo ra khỏi tường từng bước (m), tối đa (cột rời tường chừng ấy). */
    step: 0.1, max: 0.9,
    /** Cột cờ đứng (cột cao): dời tối đa (m), thử 8 hướng. */
    uprightMax: 2.5,
    /**
     * Cột cờ: tam giác sát trục cột trong bán kính này là của chính cột (không tính là va chạm), cũng là vùng dời cột;
     * trục kéo dài lên trên đỉnh cờ `poleTop` m (núm đầu cột, cột buồm ghe nhô cao hơn mép cờ).
     */
    poleR: 0.15, poleTop: 0.5,
    /** Vật liệu không tính va chạm với lá cờ (dây treo lồng đèn: mảnh, cờ lướt qua không lộ). */
    ignoreMats: /^cable$/,
    poleMats: ['steel'],
  },
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vtx = (t, k) => [t.p[k * 3], t.p[k * 3 + 1], t.p[k * 3 + 2]];

/** Lưới 1 m theo x/z cho tam giác (bỏ tam giác rất lớn: mặt đất, nền). */
export class TriGrid {
  constructor(tris, cell = 1, maxSpan = 40) {
    this.cell = cell; this.map = new Map();
    tris.forEach((t, id) => {
      t.id ??= id;
      const p = t.p, x0 = Math.min(p[0], p[3], p[6]), x1 = Math.max(p[0], p[3], p[6]), z0 = Math.min(p[2], p[5], p[8]), z1 = Math.max(p[2], p[5], p[8]);
      if (x1 - x0 > maxSpan || z1 - z0 > maxSpan) return;
      for (let x = Math.floor(x0 / cell); x <= Math.floor(x1 / cell); x++) for (let z = Math.floor(z0 / cell); z <= Math.floor(z1 / cell); z++) {
        const k = x + ',' + z; let c = this.map.get(k); if (!c) this.map.set(k, c = []); c.push(t);
      }
    });
  }
  /** Tam giác có ô chạm hộp [x0,x1]×[z0,z1] (không trùng lặp). */
  near(x0, x1, z0, z1) {
    const out = new Set();
    for (let x = Math.floor(x0 / this.cell); x <= Math.floor(x1 / this.cell); x++) for (let z = Math.floor(z0 / this.cell); z <= Math.floor(z1 / this.cell); z++)
      for (const t of this.map.get(x + ',' + z) ?? []) out.add(t);
    return out;
  }
}

/** Tam giác chạm hộp xoay (tâm c, ba trục đơn vị ax, nửa cạnh h) — định lý trục tách. */
export function triHitsObb(t, c, ax, h) {
  const v = [0, 1, 2].map((k) => { const d = sub(vtx(t, k), c); return [dot(d, ax[0]), dot(d, ax[1]), dot(d, ax[2])]; });
  for (let k = 0; k < 3; k++) { const a = v[0][k], b = v[1][k], q = v[2][k]; if (Math.min(a, b, q) > h[k] || Math.max(a, b, q) < -h[k]) return false; }
  const e = [sub(v[1], v[0]), sub(v[2], v[1]), sub(v[0], v[2])];
  const n = cross(e[0], e[1]);
  const test = (axis) => {
    if (Math.abs(axis[0]) + Math.abs(axis[1]) + Math.abs(axis[2]) < 1e-12) return true;
    const p = v.map((q) => dot(q, axis)), r = h[0] * Math.abs(axis[0]) + h[1] * Math.abs(axis[1]) + h[2] * Math.abs(axis[2]);
    return !(Math.min(...p) > r || Math.max(...p) < -r);
  };
  if (!test(n)) return false;
  const E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const a of E) for (const ed of e) if (!test(cross(a, ed))) return false;
  return true;
}
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/** Khoảng cách điểm tới đoạn thẳng ab. */
function segDist(p, a, b) {
  const ab = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1)));
  return Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t, p[2] - a[2] - ab[2] * t);
}

// ───────────── Biển hiệu ─────────────
/** Gom tam giác vật liệu `signs` thành từng tấm (cùng mặt phẳng, chạm nhau). */
export function signBoards(tris) {
  const boards = [];
  for (const t of tris) {
    if (t.mat !== 'signs') continue;
    const n = norm(cross(sub(vtx(t, 1), vtx(t, 0)), sub(vtx(t, 2), vtx(t, 0))));
    if (Math.abs(n[1]) > 0.5) continue;
    const d = dot(n, vtx(t, 0));
    const lo = [0, 1, 2].map((k) => Math.min(t.p[k], t.p[k + 3], t.p[k + 6])), hi = [0, 1, 2].map((k) => Math.max(t.p[k], t.p[k + 3], t.p[k + 6]));
    const bd = boards.find((q) => dot(q.n, n) > 0.999 && Math.abs(q.d - d) < 0.005 && [0, 1, 2].every((k) => lo[k] <= q.hi[k] + 0.01 && hi[k] >= q.lo[k] - 0.01));
    if (bd) { bd.tris.push(t); for (let k = 0; k < 3; k++) { bd.lo[k] = Math.min(bd.lo[k], lo[k]); bd.hi[k] = Math.max(bd.hi[k], hi[k]); } }
    else boards.push({ n, d, lo, hi, tris: [t] });
  }
  return boards;
}

/**
 * Biển bị vật nhô ra trước mặt che (gờ tường, mép sàn sát mặt biển): đề xuất đẩy biển + bảng nền ra trước vật che.
 * Trả về [{ board, shift (m), move: { lo, hi, mats, d } }] và danh sách biển bị che quá dải band (không tự sửa).
 */
export function signShifts(tris, grid = new TriGrid(tris)) {
  const S = DN_FIX.sign, fixes = [], deep = [];
  const boards = signBoards(tris);
  for (const bd of boards) {
    const n = bd.n, hz = Math.hypot(n[0], n[2]), u = [-n[2] / hz, 0, n[0] / hz];
    const c = [0, 1, 2].map((k) => (bd.lo[k] + bd.hi[k]) / 2);
    const hw = (Math.abs(u[0]) * (bd.hi[0] - bd.lo[0]) + Math.abs(u[2]) * (bd.hi[2] - bd.lo[2])) / 2, hh = (bd.hi[1] - bd.lo[1]) / 2;
    const own = new Set(bd.tris);
    /**
     * Đo ở chỗ biển dịch lên / xuống dy: vật đè trong dải band trước mặt (need: nhô ra bao xa), vật nhô xa hơn maxPush
     * hoặc chỗ đẩy ra bị vướng (deep).
     */
    const measure = (dy) => {
      // Hộp phía trước mặt biển (dày band) — vật nào chạm hộp này là đang đè lên biển
      const box = { c: [c[0] + n[0] * S.band / 2, c[1] + dy, c[2] + n[2] * S.band / 2], ax: [u, [0, 1, 0], [n[0], 0, n[2]]], h: [hw * 0.97, hh * 0.92, S.band / 2 - 0.001] };
      let need = 0, deep = null;
      for (const t of grid.near(bd.lo[0] - 0.5, bd.hi[0] + 0.5, bd.lo[2] - 0.5, bd.hi[2] + 0.5)) {
        if (own.has(t) || t.mat === 'signs' || !triHitsObb(t, box.c, box.ax, box.h)) continue;
        const far = Math.max(...[0, 1, 2].map((k) => dot(sub(vtx(t, k), c), n)));
        if (far > S.maxPush) { deep ||= { mat: t.mat, path: t.path, far: +far.toFixed(3), p: t.p.map((v) => +v.toFixed(2)) }; continue; }
        need = Math.max(need, far);
      }
      if (need > S.band && !deep) {
        // đưa ra xa: chỗ mới (trước mặt biển đã đẩy) phải trống
        const sh = need + S.gap, nb = { c: [box.c[0] + n[0] * sh, box.c[1], box.c[2] + n[2] * sh], ax: box.ax, h: box.h };
        for (const t of grid.near(bd.lo[0] - 0.5 - sh, bd.hi[0] + 0.5 + sh, bd.lo[2] - 0.5 - sh, bd.hi[2] + 0.5 + sh)) {
          if (own.has(t) || t.mat === 'signs' || !triHitsObb(t, nb.c, nb.ax, nb.h)) continue;
          deep = { mat: t.mat, path: t.path, far: +need.toFixed(3), blockedAt: true }; break;
        }
      }
      return { need: deep ? 0 : need, deep };
    };
    let { need, deep: deepHit } = measure(0), dy = 0;
    // Che sâu (mái hầm, gờ góc nhà cắt ngang biển): thử dịch biển lên / xuống tới chỗ trống
    // (biển góc nhà: bảng nền hai mặt nối nhau ở góc — dịch dọc sẽ kéo méo bảng bên cạnh, không làm)
    const corner = boards.some((q) => q !== bd && Math.abs(dot(q.n, n)) < 0.1 && [0, 1, 2].every((k) => q.lo[k] <= bd.hi[k] + 0.3 && q.hi[k] >= bd.lo[k] - 0.3));
    if (deepHit && !corner) for (let k = 1; k * S.vStep <= S.vMax + 1e-9 && !dy; k++) for (const sg of [1, -1]) {
      const m = measure(sg * k * S.vStep);
      if (!m.deep) { dy = +(sg * k * S.vStep).toFixed(3); need = m.need; deepHit = null; break; }
    }
    if (need > 0 || dy) {
      const shift = need > 0 ? need + S.gap : 0, d = [n[0] * shift, dy, n[2] * shift];
      // Vùng dời: mặt biển + bảng nền ngay sau (vật liệu backMats), không lấn sang hộp cuốn cửa bên dưới
      const back = [n[0] * S.back, 0, n[2] * S.back];
      const pts = [bd.lo, bd.hi, sub(bd.lo, back), sub(bd.hi, back)];
      // (dọc mặt biển chỉ nới 5 mm: biển kề bên cách 2 cm, không được kéo theo mép biển bên cạnh)
      const pad = (k) => (k === 1 ? 0.03 : Math.abs(n[k]) > 0.5 ? 0.03 : 0.005);
      const lo = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])) - pad(k)), hi = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])) + pad(k));
      // về phía trước chỉ tới mặt biển (+1 mm: khung, gờ sát trước mặt biển đứng yên, biển vượt qua)
      for (let k of [0, 2]) { if (n[k] > 0.5) hi[k] = Math.max(bd.lo[k], bd.hi[k]) + 0.001; if (n[k] < -0.5) lo[k] = Math.min(bd.lo[k], bd.hi[k]) - 0.001; }
      fixes.push({ board: bd, c, shift, dy, move: { lo, hi, mats: ['signs', ...S.backMats], d } });
    } else if (deepHit) deep.push({ board: bd, c, by: deepHit });
  }
  return { fixes, deep };
}

/**
 * Biển chồng biển (hai tấm cùng mặt phẳng hoặc cách nhau ≤ 1 cm, khung đè lên nhau): hai lớp chữ giành nhau trên màn hình
 * → nhấp nháy. Trả về hộp bao tấm nhỏ hơn của mỗi cặp (bỏ tấm nhỏ, giữ tấm lớn).
 */
export function signDupes(tris) {
  const quads = [];
  for (const bd of signBoards(tris)) {
    const ax = Math.abs(bd.n[0]) > 0.5 ? 2 : 0;
    for (const t of bd.tris) {
      const r = [Math.min(t.p[ax], t.p[ax + 3], t.p[ax + 6]), Math.max(t.p[ax], t.p[ax + 3], t.p[ax + 6]), Math.min(t.p[1], t.p[4], t.p[7]), Math.max(t.p[1], t.p[4], t.p[7])];
      const d = dot(bd.n, vtx(t, 0));
      const q = quads.find((q) => q.n === bd.n && Math.abs(q.d - d) < 1e-3 && r.every((v, k) => Math.abs(v - q.r[k]) < 0.02));
      if (q) { q.tris.push(t); continue; }
      quads.push({ n: bd.n, ax, d, r, tris: [t] });
    }
  }
  const out = [];
  for (let i = 0; i < quads.length; i++) for (let j = i + 1; j < quads.length; j++) {
    const a = quads[i], b = quads[j];
    if (dot(a.n, b.n) < 0.999 || Math.abs(a.d - b.d) > 0.01) continue;
    const w = Math.min(a.r[1], b.r[1]) - Math.max(a.r[0], b.r[0]), h = Math.min(a.r[3], b.r[3]) - Math.max(a.r[2], b.r[2]);
    if (w <= 0.02 || h <= 0.02) continue;
    const small = (a.r[1] - a.r[0]) * (a.r[3] - a.r[2]) <= (b.r[1] - b.r[0]) * (b.r[3] - b.r[2]) ? a : b;
    const lo = [0, 1, 2].map((k) => Math.min(...small.tris.flatMap((t) => [t.p[k], t.p[k + 3], t.p[k + 6]])) - 0.005);
    const hi = [0, 1, 2].map((k) => Math.max(...small.tris.flatMap((t) => [t.p[k], t.p[k + 3], t.p[k + 6]])) + 0.005);
    out.push({ lo, hi, c: lo.map((v, k) => (v + hi[k]) / 2) });
  }
  return out;
}

// ───────────── Cột điện ─────────────
/** Tam giác của nhóm cột (theo path) gom thành từng khối liền (thân cột, xà, sứ) → hộp bao mỗi khối. */
function partBoxes(own) {
  const key = (x) => x.map((v) => Math.round(v * 1000)).join(',');
  const id = new Map(), P = [];
  const f = (a) => (P[a] === a ? a : (P[a] = f(P[a])));
  const tv = own.map((t) => [0, 1, 2].map((k) => { const s = key(vtx(t, k)); if (!id.has(s)) { id.set(s, P.length); P.push(P.length); } return id.get(s); }));
  for (const q of tv) { P[f(q[1])] = f(q[0]); P[f(q[2])] = f(q[0]); }
  const boxes = new Map();
  own.forEach((t, i) => { const r = f(tv[i][0]); let b = boxes.get(r); if (!b) boxes.set(r, b = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] });
    for (let k = 0; k < 9; k++) { b.lo[k % 3] = Math.min(b.lo[k % 3], t.p[k]); b.hi[k % 3] = Math.max(b.hi[k % 3], t.p[k]); } });
  return [...boxes.values()];
}

/**
 * Cột điện (node khớp poleRe) chạm nhà: dời ngang ra xa phía bị chạm từng bước tới khi hết chạm.
 * avoid: [{ lo, hi }] hộp không được lấn vào (lá cờ). Trả về [{ path, hits, d: [dx,0,dz] | null }].
 */
export function poleNudges(tris, poleRe, grid = new TriGrid(tris), avoid = []) {
  const P = DN_FIX.pole, byPole = new Map();
  for (const t of tris) if (poleRe.test(t.path)) { let a = byPole.get(t.path); if (!a) byPole.set(t.path, a = []); a.push(t); }
  const out = [];
  for (const [path, own] of byPole) {
    const parts = partBoxes(own);
    const base = Math.min(...parts.map((b) => b.lo[1]));
    const others = (dx, dz) => {
      const hits = [];
      for (const b of parts) {
        const c = [(b.lo[0] + b.hi[0]) / 2 + dx, (b.lo[1] + b.hi[1]) / 2, (b.lo[2] + b.hi[2]) / 2 + dz], h = [0, 1, 2].map((k) => (b.hi[k] - b.lo[k]) / 2 + 0.01);
        for (const t of grid.near(c[0] - h[0], c[0] + h[0], c[2] - h[2], c[2] + h[2])) {
          if (t.path === path || P.ignore.test(t.path) || /water|flag/i.test(t.mat) || P.ignoreMats.test(t.mat)) continue;
          if (Math.max(t.p[1], t.p[4], t.p[7]) < base + P.ground) continue;
          if (triHitsObb(t, c, AXES, h)) hits.push(t);
        }
        // vùng phải chừa (lá cờ bay): hộp bao chạm nhau là chạm
        for (const a of avoid) if ([0, 1, 2].every((k) => c[k] - h[k] < a.hi[k] && c[k] + h[k] > a.lo[k])) hits.push({ p: [...a.lo, ...a.hi, ...a.hi], mat: 'avoid', path: '' });
      }
      return hits;
    };
    const hits = others(0, 0);
    if (!hits.length) continue;
    // hướng dời: từ tâm các tam giác bị chạm về phía trục cột (mặt bằng)
    const pc = [0, 2].map((k) => own.reduce((s, t) => s + (t.p[k] + t.p[k + 3] + t.p[k + 6]) / 3, 0) / own.length);
    let vx = 0, vz = 0;
    for (const t of hits) { vx += pc[0] - (t.p[0] + t.p[3] + t.p[6]) / 3; vz += pc[1] - (t.p[2] + t.p[5] + t.p[8]) / 3; }
    const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l;
    // ưu tiên trục chính gần nhất (nhà ống thẳng hàng theo x / z)
    const dirs = [[vx, vz], Math.abs(vx) > Math.abs(vz) ? [Math.sign(vx), 0] : [0, Math.sign(vz)]];
    // rồi 8 hướng (cột kẹt giữa nhà và lá cờ / xe: đi chéo)
    for (let k = 0; k < 8; k++) dirs.push([+Math.cos((k * Math.PI) / 4).toFixed(6), +Math.sin((k * Math.PI) / 4).toFixed(6)]);
    let d = null;
    for (let s = P.step; s <= P.max + 1e-9 && !d; s += P.step) for (const [ex, ez] of dirs) if (!others(ex * s, ez * s).length) { d = [+(ex * s).toFixed(3), 0, +(ez * s).toFixed(3)]; break; }
    out.push({ path, hits: hits.length, d, mats: [...new Set(hits.map((t) => t.mat))] });
  }
  return out;
}

// ───────────── Cờ ─────────────
/** Hộp bao (thẳng trục) của lá cờ ở dáng nghỉ, phồng thêm puff — để cột điện dời không chắn đường cờ bay. */
export function flagBox(f, flagFrame) {
  const arr = (v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]);
  const fr = flagFrame(f), top = arr(fr.top), down = arr(fr.down), fly = arr(fr.fly), F = DN_FIX.flag;
  const pts = [top, top.map((v, k) => v + fly[k] * fr.w), top.map((v, k) => v + down[k] * fr.h), top.map((v, k) => v + fly[k] * fr.w + down[k] * fr.h)];
  return { lo: [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])) - F.puff), hi: [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])) + F.puff) };
}
/**
 * Lá cờ (dáng nghỉ do game tính — flagFrame) chạm nhà: thử hướng bay khác, rồi dời cột cắm chéo ra khỏi tường.
 * flagFrame(f) → { top, down, fly, h, w } (THREE.Vector3 hoặc mảng). Trả về [{ i, dir?, shift?, move?, ok }].
 */
export function flagFixes(flags, tris, flagFrame, grid = new TriGrid(tris)) {
  const F = DN_FIX.flag, out = [];
  const arr = (v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]);
  const blocked = (f, poleA, poleB) => {
    const fr = flagFrame(f), top = arr(fr.top), down = arr(fr.down), fly = arr(fr.fly), nr = norm(cross(fly, down));
    const c = [0, 1, 2].map((k) => top[k] + fly[k] * fr.w / 2 + down[k] * fr.h / 2);
    const h = [fr.w / 2 + F.tip, fr.h / 2, F.puff];
    const ax = [fly, down, nr];
    const r = Math.hypot(...h);
    let hit = 0;
    for (const t of grid.near(c[0] - r, c[0] + r, c[2] - r, c[2] + r)) {
      if (/water|flag/i.test(t.mat) || F.ignoreMats.test(t.mat)) continue;
      if ([0, 1, 2].every((k) => segDist(vtx(t, k), poleA, poleB) < F.poleR)) continue;   // chính cột cờ
      if (triHitsObb(t, c, ax, h)) hit++;
    }
    return hit;
  };
  /** Cột dời tới đoạn AB có đâm vào vật khác không (trừ chính nó ở chỗ cũ a0b0, trừ mặt đất quanh chân cột). */
  const poleBlocked = (A, B, a0, b0) => {
    const ax2 = norm(sub(B, A)), side = norm(cross(ax2, Math.abs(ax2[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), side2 = cross(ax2, side);
    const len = Math.hypot(...sub(B, A)), c = [0, 1, 2].map((k) => (A[k] + B[k]) / 2), r = len / 2 + 0.1;
    const footY = Math.min(A[1], B[1]) + 0.3;
    for (const t of grid.near(c[0] - r, c[0] + r, c[2] - r, c[2] + r)) {
      if (/water|flag/i.test(t.mat) || F.ignoreMats.test(t.mat)) continue;
      if ([0, 1, 2].every((k) => segDist(vtx(t, k), a0, b0) < F.poleR)) continue;
      if (Math.max(t.p[1], t.p[4], t.p[7]) < footY) continue;
      if (triHitsObb(t, c, [ax2, side, side2], [len / 2, 0.08, 0.08])) return true;
    }
    return false;
  };
  flags.forEach((f, i) => {
    const axis = f.axis, b0 = f.top, a = [b0[0] - axis[0] * F.poleTop, b0[1] - axis[1] * F.poleTop, b0[2] - axis[2] * F.poleTop], b = [b0[0] + axis[0] * (f.pole ?? 1), b0[1] + axis[1] * (f.pole ?? 1), b0[2] + axis[2] * (f.pole ?? 1)];
    const hit0 = blocked(f, a, b);
    if (!hit0) return;
    const diagonal = Math.abs(axis[1]) < 0.95;
    const dirs = [];
    if (diagonal) { const al = norm([f.fly[0], 0, f.fly[2]]); dirs.push(al, [-al[0], 0, -al[2]]); }
    else for (let k = 0; k < 8; k++) { const q = (k * Math.PI) / 4; dirs.push([Math.cos(q), 0, Math.sin(q)]); }
    const tryDirs = (g, A, B) => { for (const dir of dirs) if (!blocked({ ...g, dir }, A, B)) return dir; return null; };
    let dir = tryDirs(f, a, b), d = null;
    // Không bay hướng nào được: dời cả cột (cờ chéo: ra khỏi tường theo trục cột; cột đứng: 8 hướng) từng bước
    if (!dir) {
      const outs = diagonal ? [norm([-axis[0], 0, -axis[2]])] : dirs;
      const max = diagonal ? F.max : F.uprightMax;
      for (let s = F.step; s <= max + 1e-9 && !dir; s += F.step) for (const o of outs) {
        const mv = o.map((v) => v * s), A = [a[0] + mv[0], a[1], a[2] + mv[2]], B = [b[0] + mv[0], b[1], b[2] + mv[2]];
        if (poleBlocked(A, diagonal ? A.map((v, k) => v + (B[k] - v) * 0.7) : B, a, b)) continue;   // cột chéo: chân cột sát tường không tính
        dir = tryDirs({ ...f, top: [b0[0] + mv[0], b0[1], b0[2] + mv[2]] }, A, B);
        if (dir) { d = mv.map((v) => +v.toFixed(3)); break; }
      }
    }
    const res = { i, hits: hit0, ok: !!dir };
    // Kẹt trong góc nhà, dời không ra: bỏ hẳn lá cờ và cột (cột thuộc mesh nhà: bỏ tam giác sát trục cột)
    if (!dir) res.remove = { seg: [a, b], r: F.poleR, mats: F.poleMats };
    if (dir) {
      res.dir = dir.map((v) => +v.toFixed(3));
      if (d) {
        res.shift = +Math.hypot(d[0], d[2]).toFixed(2);
        res.move = { seg: [a, b], r: F.poleR, mats: F.poleMats, d };
        res.top = [b0[0] + d[0], b0[1], b0[2] + d[2]];
      }
    }
    out.push(res);
  });
  return out;
}

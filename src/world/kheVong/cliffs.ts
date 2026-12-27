import * as THREE from 'three';
import { Kit, type Layer } from '../saPa/kit';
import { carveCave } from './caves';
import { GORGES, holes, KV, nextRoom, overHole, toWorld, type Gorge } from './layout';
import { localCaves, type LocalCave } from './local';
import { BRONZE, IRON, kitMeshes, WOOD } from './parts';
import { RockMesh, TONE } from './rockMesh';
import { cliffMaterials } from './rockTextures';
import { karst, leafMesh, Leaves, SUN, terrain } from './scenery';
import type { Work } from './slice';
import { CONTOUR, CONTOUR_LEN, height, mix, n1, n2, n3, near, nearest, rnd, sm, type Seg } from './terrain';

/**
 * Vách đá mỏ Khe Vọng. Mặt đá là MỘT lưới kéo dọc đường viền khép kín của vùng chơi (terrain.ts): cột chạy dọc viền,
 * hàng chạy từ dưới mép sàn lên các bậc tầng khai thác, qua đỉnh rồi trùm lên sườn núi phía sau — kín theo cấu tạo.
 * Miệng hang là lỗ khoét trong lưới, nối đỉnh vào lòng hang (caves.ts). Đá chỉ lùi ra ngoài mặt tường vô hình.
 */

/** Khoảng cách cột (m), số hàng mỗi tầng (dày ở tầm mắt, thưa trên cao), số hàng trùm lên sườn núi. Từ hàng `HALF` trở lên chỉ còn cột chẵn. */
const CELL = 0.85, RISES = [5, 4, 3, 3, 3], BENCH_N = RISES.length, CAP = [0.14, 0.34, 0.62, 0.88, 1];
const START = RISES.map((_, q) => 2 + RISES.slice(0, q).reduce((t, r) => t + r + 1, 0)), TOP_ROW = START[4] + RISES[4], ROWS = TOP_ROW + 1 + CAP.length, HOLE_ROW = 1 + RISES[0], HALF = START[2];
/** Các hàng của lưới thô (đổ bóng, nhìn từ xa); nửa bề rộng lỗ khoét miệng hang. */
const COARSE = [0, 3, HOLE_ROW, START[1] - 1, START[1] + 3, START[2] - 1, START[2] + 2, START[3] - 1, START[3] + 2, START[4] - 1, TOP_ROW - 1, TOP_ROW, TOP_ROW + 2, ROWS - 1], HOLE = 3.4;
/** Độ cao các bậc tầng của từng sân (m, trên mặt sân), bề rộng lớn nhất của mặt bậc. Sân 5: bậc 8,5 m và 13,7 m đỡ hai hành lang gỗ của props.ts. */
const BENCH = [[3.3, 6.4, 9, 11.2], [3.2, 6.2, 9.3, 11.8], [3.4, 6.8, 10, 12.7], [3.3, 6.3, 10, 13.4], [3.6, 8.5, 13.7, 20],
  [3.4, 6.5, 9.4, 11.6], [3.3, 6.6, 9.8, 12.4], [3.5, 6.9, 10.2, 13], [3.3, 6.3, 9.4, 11.9], [3.2, 6.3, 9.1, 11.4], [3.5, 7, 10.3, 13.1], [3.4, 6.7, 10.4, 13.6], [3.5, 7.1, 10.8, 14.2]], TREAD = [0.9, 1.9, 1.5, 1.7, 0.9];
/** Bệ đá sau sàn dỡ than của rooms.ts (`trestles`): [ải, bên, y, nửa chiều dài]; đá lùi vào sau mặt sàn cao 5,1 m để không đâm qua toa. */
const LEDGES = [[1, 1, 8.3, 3.6], [2, -1, 32.2, 4.2], [2, 1, 32.2, 4.2], [4, -1, 40.6, 4.2], [4, 1, 53, 3.6]] as const, LEDGE_H = 4.95;
const ledgesOf = (g: Gorge) => LEDGES.filter(([s]) => g.rooms.some((r) => r.id === s)).map(([s, side, y, half]) => ({ side, z: toWorld(s, 0, y).z, half }));

/** Nhóm lưới của vách một khe: mỗi sân một nhóm, sân dài (sân 4: 100 m) chia đôi. */
interface Chunk { room: number; name: string; /** Nhóm nhận các đoạn viền có z từ đây trở lên; dưới nữa thuộc nhóm sau. */ until: number }
const chunksOf = (g: Gorge): Chunk[] => g.rooms.flatMap((r) => (r.depth > 80 ? [{ room: r.id, name: `khevong-da-${r.id}-dau`, until: toWorld(r.id, 0, r.depth / 2).z }, { room: r.id, name: `khevong-da-${r.id}-cuoi`, until: -1e9 }] : [{ room: r.id, name: `khevong-da-${r.id}`, until: -1e9 }]));

/**
 * Cột ở `x, z` lùi vào đá theo pháp tuyến (nx, nz) của đoạn viền. Quanh góc sân cột loe thêm theo (cx, cz), quanh góc cổng dồn theo (px, pz);
 * độ loe chỉ phụ thuộc độ cao nên mặt đá luôn là đồ thị trên mặt phẳng của đoạn viền: không gấp ngược, không lộ mặt lưng.
 */
interface Col { x: number; z: number; nx: number; nz: number; cx: number; cz: number; px: number; pz: number; fan: number; cc: number; gc: number; cl: number; span: number; on: number; even: boolean; rough: boolean; g: Seg; frame: number; bucket: number; s: number; lim: number; k: number; gate: number; corner: number; cave: number; slide: number; gully: number; ledge: number; blend: number }

/** Ở góc sân, đá loe ra bao xa tại độ cao `y` (hai mặt vách gặp nhau đúng chỗ đó); ở góc cổng, đá dồn vào bao xa. */
const fanOf = (y: number, corner: number, max: number) => Math.min(max, 0.16 + sm(1.9, 4, y) * (0.75 + (n1(y * 0.85, 60 + corner) - 0.5) * 0.8) + 0.34 * Math.max(0, y - 2.8));
const noseOf = (y: number, corner: number) => Math.min(4.3, Math.max(0, y - 6.5) * 2.3 * (0.75 + 0.5 * n1(y / 1.4, 160 + corner)));
/** Đi vào đá bao xa thì sắp chạm sân bên cạnh. */
const room = (at: (d: number) => readonly [number, number]) => { let lim = 1; while (lim < 20) { const [x, z] = at(lim); if (nearest(x, z).d <= lim * 0.93 - 0.2) break; lim += 0.5; } return lim; };

/** Các cột dọc đường viền; hai mép mỗi miệng hang và mọi góc đều rơi đúng vào cột chẵn. */
function* columns(gorge: Gorge, chunks: Chunk[]): Work<Col[]> {
  const out: Col[] = [], N = CONTOUR.length, LEDGE_AT = ledgesOf(gorge), CAVES = localCaves(gorge.id), chunkOf = (room: number, z: number) => chunks.findIndex((c) => c.room === room && z >= c.until);
  const cornerLim = CONTOUR.map((g, i) => { const p = CONTOUR[(i + N - 1) % N]; return room((d) => [g.ax + (g.nx + p.nx) * d, g.az + (g.nz + p.nz) * d]) - 1.2; });
  yield 'vách: góc'; let done = 0; const top0 = toWorld(gorge.rooms[0].id, 0, 0).z;   // hầm trước sân đầu: bậc đá theo sân đó
  for (const [frame, g] of CONTOUR.entries()) {
    const nf = (frame + 1) % N, prev = CONTOUR[(frame + N - 1) % N], next = CONTOUR[nf], span = g.kind === 'link' ? g.len / 2 : Math.min(12, g.len * 0.6);
    const hangs = g.kind === 'side' ? CAVES.filter((c) => c.stage === g.room && c.side === g.side).map((c) => (c.z - g.az) * g.dz).sort((p, q) => p - q) : [], cuts = [0, ...hangs.flatMap((a) => [a - HOLE, a + HOLE]), g.len];
    for (let q = 0; q + 1 < cuts.length; q++) {
      const lo = cuts[q], wide = cuts[q + 1] - lo, n = Math.max(2, 2 * Math.round(wide / CELL / 2));
      for (let i = 0; i < n; i++) {
        if (++done % 16 === 0) yield 'vách: cột';
        const a = lo + (wide * i) / n, b = g.len - a, near0 = a < b, turn = near0 ? g.c0 : g.c1, e = near0 ? prev : next, fan = turn > 0 ? sm(0, 1, 1 - Math.min(a, b) / 3) : 0, x = g.ax + g.dx * a, z = g.az + g.dz * a;
        const d0 = g.c0 < 0 ? a : 99, d1 = g.c1 < 0 ? b : 99, gate = Math.min(d0, d1), w = Math.max(0, 1 - gate / span), ge = d0 < d1 ? prev : next, px = ge.nx * w, pz = ge.nz * w;
        const lim = room((d) => [x + (g.nx + e.nx * fan) * d + px * Math.min(d, 4.3), z + (g.nz + e.nz * fan) * d + pz * Math.min(d, 4.3)]), cave = hangs.reduce((p, v) => (Math.abs(v - a) < Math.abs(p) ? v - a : p), 99);
        let ledge = 0; if (g.kind === 'side') for (const l of LEDGE_AT) if (l.side === g.side) ledge = Math.max(ledge, 1 - sm(l.half, l.half + 2.2, Math.abs(z - l.z)));
        const cc = near0 ? frame : nf;
        out.push({ x, z, nx: g.nx, nz: g.nz, cx: e.nx * fan, cz: e.nz * fan, px, pz, fan, cc, gc: d0 < d1 ? frame : nf, cl: cornerLim[cc], span, on: a === 0 ? g.c0 : 0, even: i % 2 === 0, rough: i % 4 === 0, g, frame, bucket: chunkOf(g.room, z), s: g.s + a, lim, k: Math.min(1, (lim - 1.3) / 5.6), gate, corner: Math.min(a, b), cave, slide: 0, gully: 0, ledge, blend: g.kind === 'link' && Math.max(g.az, g.az + g.dz * g.len) <= top0 ? (g.dz < 0 ? a : b) / g.len : 0 });
      }
    }
  }
  yield 'vách: cột';
  // Khe rãnh nước chảy, và mỗi vách bên một hai chỗ sạt lở (tránh hang, cổng, bệ toa than)
  for (const c of out) if (c.g.kind !== 'link') { const q = Math.floor(c.s / 12), at = (q + 0.2 + rnd(q, 71) * 0.6) * 12; if (rnd(q, 72) < 0.75) c.gully = Math.exp(-(((c.s - at) / 0.95) ** 2)) * sm(3.8, 5.5, Math.abs(c.cave)) * sm(3, 6, c.gate) * (1 - c.ledge); }
  CONTOUR.forEach((g, i) => {
    if (g.kind !== 'side') return;
    const ok = out.filter((c) => c.frame === i && c.corner > 6 && Math.abs(c.cave) > 7.6 && c.ledge === 0 && c.lim > 15 && LEDGE_AT.every((l) => Math.abs(l.z - c.z) > l.half + 5.5 || l.side !== g.side)).sort((a, b) => rnd(Math.round(a.s * 9), 73) - rnd(Math.round(b.s * 9), 73)), pick: Col[] = [];
    if (g.room !== 5) for (const c of ok) if (pick.length < Math.ceil(g.len / 60) && pick.every((p) => Math.abs(p.s - c.s) > 16)) pick.push(c);
    for (const c of out) if (c.frame === i) for (const p of pick) c.slide = Math.max(c.slide, 1 - sm(1.4, 5.2, Math.abs(c.s - p.s)));
  });
  return out;
}

/** Dựng lưới vách. Trả về bán kính đỉnh vách theo vị trí dọc viền (địa hình phía sau bắt đầu từ đó) và chỗ trồng cây, đặt đá. */
function* wall(gorge: Gorge, m: RockMesh, cols: Col[], leaves: Leaves): Work<{ rims: { c: LocalCave; path: number[]; col: Col }[]; rimAt: (s: number) => number }> {
  const CAVES = localCaves(gorge.id), hole = (x: number, z: number) => overHole(x + gorge.cx, z);   // khe, giếng dưới sàn
  const C = cols.length, id = new Int32Array(C * ROWS).fill(-1), rim = new Float32Array(C), coal = new Uint8Array(C * ROWS);
  const rise = (c: Col, i: number) => {
    const { x, z, k, slide, ledge } = c, pos = (D: number, fan: number, nose: number) => [x + c.nx * D + c.cx * fan + c.px * nose, z + c.nz * D + c.cz * fan + c.pz * nose] as const, big = c.g.room === 5 && c.g.kind !== 'link', nx = n2(x / 8, z / 8, 44), und = (n2(x / 17, z / 17, 31) * 2 - 1) * 1.25 + (n2(x / 6, z / 6, 32) * 2 - 1) * 0.4;
    const cw = 1 - sm(3.7, 8.5, Math.abs(c.cave)), at = (d: number) => { const [X, Z] = pos(d, d, Math.min(d, 4.3)); return height(X, Z, d) - c.gully * 1.1; };
    const base = BENCH[c.g.room - 1], after = BENCH[(nextRoom(c.g.room)?.id ?? c.g.room) - 1], b: number[] = [], w: number[] = [];
    let crest = at(4.4 * k);
    for (let q = 0; q < 4; q++) {
      const calm = big && c.g.kind === 'side' && (q === 1 || q === 2) ? 0.12 : 1;
      let y = Math.min(mix(base[q], after[q], c.blend) + und * (0.55 + q * 0.18) * calm, crest * [0.27, 0.5, 0.7, 0.86][q]);
      if (q === 0) y = mix(mix(y, 5.75, cw), LEDGE_H, ledge); else y = Math.max(y, b[q - 1] + (q === 1 ? 1.1 : 0.8));
      b.push(y); w.push((0.07 + TREAD[q] * (big && calm < 1 ? 0.85 : sm(0.36, 0.78, n2(x / 8 + q * 13, z / 8, 41 + q))) * (q === 0 ? 1 - cw * 0.7 : 1)) * k * (1 - slide));
    }
    w[0] = mix(w[0], 2.4, ledge); crest = Math.max(crest, b[3] + 0.6); b.push(crest); w.push(0.55 * k);
    const block = c.s / 3.1 + n2(x / 5, z / 5, 45) * 0.8, bi = Math.floor(block), tall = (y: number) => rnd(bi, Math.floor(y / 2.7 + rnd(bi, 47)), 48);
    let out = 0; const lim = c.lim - 1;
    // Giữ độ lùi trong khoảng không cắt sang mặt vách bên cạnh ở góc, không cắt vào lòng hang
    const fit = (D: number, y: number) => {
      if (c.on > 0) return fanOf(y, c.cc, c.cl); if (c.on < 0) return noseOf(y, c.gc);
      let v = Math.min(D, lim - 0.9 + 0.9 * Math.min(1, y / crest)); if (cw > 0) v = Math.min(v, mix(9, 1.1 + 0.3 * Math.max(0, y - 4.6), sm(0, 0.5, cw)));
      if (c.gate < c.span) { const n = noseOf(y, c.gc); v = Math.min(v, n + c.gate * mix(0.2, 0.92 * (1 - n / c.span), sm(6, 8.4, y))); }
      if (c.fan > 0) { const f = fanOf(y, c.cc, c.cl); v = Math.max(mix(v, f, c.fan * 0.9), c.fan * f - c.corner + 0.08); }
      return Math.max(c.gate < 1.5 ? 0 : 0.02, v);
    };
    const push = (j: number, D: number, y: number, soil: number, wet: number, jit: number, more = 0) => {
      const [X, Z] = pos(D, y > 0 ? fanOf(y, c.cc, c.cl) + more : 0, noseOf(y, c.gc)), t = jit * (n3(x * 0.6, y * 0.6, z * 0.6, 49) - 0.5) * 0.8 * sm(2.5, 4.5, c.corner) * sm(3.6, 6, Math.abs(c.cave)) * sm(1.6, 3.4, y) * (1 - sm(crest - 1.6, crest - 0.1, y));
      id[i * ROWS + j] = m.vert(X + c.g.dx * t, y, Z + c.g.dz * t, soil, wet); return D;
    };
    const face = (y: number, step: number, more = 0) => {
      const r = sm(1.9, 4, y), low = 0.05 + 0.4 * n2(c.s / 2.6, y / 1.6, 50);
      const layer = (y + und * 1.6) / 0.7, hard = rnd(Math.floor(layer), 51);
      const det = (1.9 * Math.max(0, n3(x / 8.5, y / 8, z / 8.5, 52) - 0.3) + tall(y) * 0.95 + hard * 0.5 + (n3(x * 0.95, y * 0.95, z * 0.95, 53) - 0.5) * 0.7 + (rnd(Math.round(c.s * 9), Math.round(y * 9), 59) - 0.5) * 0.3) * r * (1 - 0.65 * slide) * (1 - 0.7 * ledge * (step < 1 ? 1 : 0));
      const D = mix(low, 0.18, r) + 0.13 * Math.max(0, y - 1.5) + out + det + c.gully * (0.35 + y * 0.06) * r + slide * Math.max(0, y - 2.3) * 0.78;
      return fit(D * mix(1, k, r) + more, y);
    };
    // Chân vách: chìm dưới mặt sàn và thò vào dưới mép sàn; chỗ giáp miệng khe thì dựng thẳng để không che miệng khe
    const pit = hole(x - c.nx * 0.3, z - c.nz * 0.3) || hole(x - c.nx * 0.3 + c.g.dx * 0.6, z - c.nz * 0.3 + c.g.dz * 0.6) || hole(x - c.nx * 0.3 - c.g.dx * 0.6, z - c.nz * 0.3 - c.g.dz * 0.6);
    let last = 0, y0 = 0.03;
    push(0, pit ? 0.01 : -0.35, -0.55, 0.35, 0.4, 0); push(1, Math.min(0.45, face(0.03, 0)), 0.03, 0.3, 0.45, 0);
    for (let q = 0; q < BENCH_N; q++) {
      if (START[q] >= HALF && !c.even) return;
      const R = RISES[q];
      for (let r = 1; r <= R; r++) {
        // Vỉa than chạy theo tầng, dày mỏng và mất dần, ăn lõm vào vách
        const j = START[q] + r - 1, seam = slide < 0.35 && (q === 1 ? n2(x / 13, z / 13, 55) > 0.36 && (r === 2 || (r === 3 && nx > 0.5)) : q === 3 ? r === 2 && n2(x / 11, z / 11, 56) > 0.52 : big && q === 2 && r === 2 && n2(x / 10, z / 10, 57) > 0.42);
        const f = r / R, wave = r < R ? ((n2(c.s * 0.8, q * 7 + r, 54) - 0.5) * 0.34 + (q % 2 ? (n2(c.s * 0.31, q, 60) - 0.5) * 0.9 : 0)) * sm(1.5, 3, y0 + 1) : 0, y = mix(y0, b[q], f) + wave * Math.min(1, ((b[q] - y0) / R) * 1.05), high = sm(crest - 3.4, crest - 0.2, y);
        last = push(j, face(y, q, seam ? 0.22 * k : 0), y, Math.max(0.55 * high, slide * 0.42 * sm(2, 4, y)), Math.max(c.gully * 0.8, 0.35 * (1 - sm(0.2, 1.6, y))), 1);
        if (seam) coal[i * ROWS + j - 1] = 1;
      }
      out += w[q] / Math.max(0.4, k); y0 = b[q] + 0.04 + 0.05 * w[q];
      last = push(START[q] + R, fit(Math.min(lim, last + w[q]), y0), y0, q === 4 ? 0.7 : 0.28 + slide * 0.2, c.gully * 0.7 + 0.12, 1);
    }
    rim[i] = last;
    const fan = fanOf(y0, c.cc, c.cl), nose = noseOf(y0, c.gc), tight = c.g.kind === 'link' || c.on < 0, len = tight ? 4.93 - last : c.fan > 0 ? Math.min(8, c.cl + 1.9 - fan) : Math.max(1.2, Math.min(8, c.lim + 0.7 - last)), spot = (d: number) => pos(d, fan + d - last, mix(nose, 4.93, (d - last) / len)), [ex, ez] = spot(last), off = y0 - height(ex, ez, last);
    CAP.forEach((f, q) => {
      const d = last + len * f, [X, Z] = spot(d), lump = (n2(X / 1.9, Z / 1.9, 58) - 0.35) * 0.9;
      id[i * ROWS + TOP_ROW + 1 + q] = m.vert(X, height(X, Z, d) + off * (1 - f) ** 1.5 + (q === CAP.length - 1 ? -3.6 : q === CAP.length - 2 ? 0.05 : 0.18 + lump), Z, 0.82 + f * 0.2, c.gully * 0.4);
    });
  };
  for (let i = 0; i < C; i++) { rise(cols[i], i); if (i % 8 === 7) yield 'vách: nặn'; }
  const step = (i: number, ok: (c: Col) => boolean) => { let n = (i + 1) % C; while (!ok(cols[n])) n = (n + 1) % C; return n; };
  for (let i = 0; i < C; i++) if (!cols[i].even) rim[i] = (rim[i - 1] + rim[(i + 1) % C]) / 2;
  // Lỗ miệng hang
  const skip = new Uint8Array(C), mouths = CAVES.map((c) => {
    const find = (v: number) => cols.reduce((p, q, i) => { if (q.g.kind !== 'side' || q.g.room !== c.stage || q.g.side !== c.side) return p; const e = Math.abs((c.z - q.z) * q.g.dz + v); return e < p[1] ? [i, e] : p; }, [0, 99])[0], i0 = find(-HOLE), i1 = find(HOLE);
    for (let i = i0; i < i1; i++) skip[i] = 1; return { i0, i1, c };
  });
  const V = (i: number, j: number) => id[i * ROWS + j];
  yield 'vách: nặn';
  for (let i = 0; i < C; i++) {
    if (i % 40 === 39) yield 'vách: ghép mặt';
    const n = (i + 1) % C, c = cols[i], tone = (j: number) => (coal[i * ROWS + j] ? TONE.coal : TONE.rock);
    const band = (j: number, e: number, prev: number) => {   // vỉa than vát nhọn ở hai đầu
      const a = V(i, j), b = V(i, j + 1), p = V(e, j + 1), q = V(e, j), t = tone(j); if (!t) { m.quad(a, b, p, q, c.bucket, 0, c.frame); return; }
      if (!coal[prev * ROWS + j]) { m.tri(a, b, p, c.bucket, 0, c.frame); m.tri(a, p, q, c.bucket, t, c.frame); } else if (!coal[e * ROWS + j]) { m.tri(a, b, q, c.bucket, t, c.frame); m.tri(b, p, q, c.bucket, 0, c.frame); } else m.quad(a, b, p, q, c.bucket, t, c.frame);
    };
    for (let j = skip[i] ? HOLE_ROW : 0; j + 1 < HALF; j++) band(j, n, (i + C - 1) % C);
    if (c.even) {
      const e = (n + 1) % C, j = HALF - 1; m.tri(V(i, j), V(i, HALF), V(n, j), c.bucket, 0, c.frame); m.tri(V(n, j), V(i, HALF), V(e, HALF), c.bucket, 0, c.frame); m.tri(V(n, j), V(e, HALF), V(e, j), c.bucket, 0, c.frame);
      let p = (i + C - 1) % C; while (!cols[p].even) p = (p + C - 1) % C;
      for (let r = HALF; r + 1 < ROWS; r++) band(r, e, p);
    }
    if (c.rough) { const e = step(i, (q) => q.rough); for (let q = skip[i] ? COARSE.indexOf(HOLE_ROW) : 0; q + 1 < COARSE.length; q++) m.sheet(V(i, COARSE[q]), V(i, COARSE[q + 1]), V(e, COARSE[q + 1]), V(e, COARSE[q]), c.bucket, c.frame); }
  }
  const rims = mouths.map(({ i0, i1, c }) => {
    const path: number[] = []; for (let j = 0; j <= HOLE_ROW; j++) path.push(V(i0, j)); for (let i = i0 + 1; i < i1; i++) path.push(V(i, HOLE_ROW)); for (let j = HOLE_ROW; j >= 0; j--) path.push(V(i1, j));
    return { c, path, col: cols[i0] };
  });
  // Cây bụi, cỏ trên đỉnh và mặt bậc; đá tảng trên bậc và chỗ sạt
  yield 'vách: ghép mặt';
  const plant = (c: Col, i: number) => {
    if (c.even) for (let q = 0; q < 5; q++) {
      const [x, y, z] = m.at(V(i, TOP_ROW + q)), h = rnd(i, q, 81);
      if (h < 0.17) leaves.bush(x, y - 0.1, z, 0.45 + rnd(i, q, 82) ** 2 * 1.2, i * 7 + q); else if (h < 0.5) leaves.grass(x, y - 0.05, z, 0.5 + rnd(i, q, 83) * 0.5, i * 7 + q);
    }
    const lit = c.nx * SUN[0] + c.nz * SUN[2] < -0.1 ? 1 : 0.4;
    for (let q = 0; q < 4; q++) {
      const j = START[q] + RISES[q]; if (j >= HALF && !c.even) break;
      const a = m.at(V(i, j - 1)), b = m.at(V(i, j)), w = Math.hypot(a[0] - b[0], a[2] - b[2]), h = rnd(i, q, 84), f = 0.35 + rnd(i, q, 85) * 0.5, x = mix(a[0], b[0], f), y = mix(a[1], b[1], f), z = mix(a[2], b[2], f);
      if (w > 0.75 && c.ledge < 0.2) { if (h < 0.18) m.boulder(x, y + 0.06, z, 0.16 + rnd(i, q, 86) ** 2 * 0.5, i * 11 + q, c.bucket, { soil: 0.1 }); else if (h < 0.28) leaves.bush(x, y - 0.05, z, 0.3 + rnd(i, q, 87) * 0.45, i * 13 + q, lit); else if (h < 0.5) leaves.grass(x, y - 0.02, z, 0.35 + rnd(i, q, 88) * 0.35, i * 13 + q, lit); }
    }
    if (c.slide > 0.25) for (let q = 0; q < 4; q++) { const j = 6 + Math.floor(rnd(i, q, 89) * 16); if (j >= HALF && !c.even) continue; const [x, y, z] = m.at(V(i, j)); if (y > 2.7) m.boulder(x, y + 0.05, z, 0.2 + rnd(i, q, 90) ** 3 * 0.95, i * 17 + q, c.bucket, { soil: 0.3 }); }
  };
  for (let i = 0; i < C; i++) { plant(cols[i], i); if (i % 24 === 23) yield 'vách: cây, đá tảng'; }
  return { rims, rimAt: (s: number) => { let i = 0, b = C; while (i + 1 < b) { const q = (i + b) >> 1; if (cols[q].s <= s) i = q; else b = q; } return Math.max(rim[i], rim[(i + 1) % C]); } };
}

/** Lòng khe ải 4 và giếng ải 5: vách đá lởm chởm tối dần xuống, đáy than cháy âm ỉ hắt đỏ lên vách, xà chống bắc ngang. */
function shafts(m: RockMesh, big: boolean, cx: number, k: Kit, bucket: number, hot: { p: number[]; u: number[]; c: number[] }) {
  const DEPTH = [0, -0.3, -0.95, -1.9, -3.1, -4.9, -7.05];
  holes().forEach((h, hi) => {
    if (h.maxX - h.minX > 10 !== big) return;
    const x0 = h.minX - cx, x1 = h.maxX - cx, { minZ: z0, maxZ: z1 } = h, q: { x: number; z: number; nx: number; nz: number }[] = [];
    for (const [ax, az, bx, bz, nx, nz, px, pz] of [[x0, z0, x1, z0, 0, -1, -1, 0], [x1, z0, x1, z1, 1, 0, 0, -1], [x1, z1, x0, z1, 0, 1, 1, 0], [x0, z1, x0, z0, -1, 0, 0, 1]]) { const len = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(len / (big ? 1.1 : 1.15))); for (let i = 0; i < n; i++) q.push({ x: ax + ((bx - ax) * i) / n, z: az + ((bz - az) * i) / n, nx: nx + (i ? 0 : px), nz: nz + (i ? 0 : pz) }); }
    const R = DEPTH.length, id = q.flatMap((c, i) => DEPTH.map((y, r) => {
      const e = sm(0.3, 2.2, -y), out = e * (0.1 + 0.75 * n3(c.x * 0.55, y * 0.6, c.z * 0.55, 91) + rnd(Math.floor(i / 2), Math.floor(r / 2), 92) * 0.35), yy = y + (r > 1 && r < R - 1 ? (rnd(i, r, 93) - 0.5) * 0.3 : 0);
      return m.vert(c.x + c.nx * out, yy, c.z + c.nz * out, 0.1, 0.5, mix(1, big ? 0.32 : 0.16, sm(0, 5, -y)));
    }));
    m.lit((x, y, z, nx, ny) => { const e = Math.exp(-(y + 7) / (big ? 2.1 : 1.35)) * (ny > 0 ? 1 - 0.9 * Math.min(1, ny * 1.6) : 1) * (0.55 + 0.9 * n2(x * 0.5 + z * 0.5, nx + 3, 94)) * (big ? 1 : 0.6); return [e * 1.25, e * 0.3, e * 0.05]; }, () => {
      for (let i = 0; i < q.length; i++) for (let r = 0; r + 1 < R; r++) { const n = (i + 1) % q.length; m.quad(id[i * R + r], id[i * R + r + 1], id[n * R + r + 1], id[n * R + r], bucket, r === 3 ? 1 : 0); }
      const n = big ? 60 : 6; for (let i = 0; i < n; i++) m.boulder(x0 + 0.3 + rnd(hi, i, 95) * (x1 - x0 - 0.6), -6.9, z0 + 0.3 + rnd(hi, i, 96) * (z1 - z0 - 0.6), 0.25 + rnd(hi, i, 97) ** 2 * (big ? 0.9 : 0.45), hi * 97 + i, bucket, { dark: 0.4, tone: 1, flat: 0.8 });
    });
    const y = KV.pitY + 0.08, g = big ? 1.5 : 0.75; for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]]) { hot.p.push(x + Math.sign(x - (x0 + x1) / 2) * 1.2, y, z + Math.sign(z - (z0 + z1) / 2) * 1.2); hot.u.push(x, z); hot.c.push(g, g, g); }
    if (!big) {   // xà gỗ, ống thép bắc ngang khe
      for (let i = 0, n = Math.floor((z1 - z0) / 2.6); i < n; i++) { const z = z0 + ((i + 0.5) / n) * (z1 - z0) + (rnd(hi, i, 98) - 0.5) * 0.7, y = -1.1 - rnd(hi, i, 99) * 0.5, wood = rnd(hi, i, 100) < 0.7; k.log(wood ? WOOD : IRON, [x0 - 0.6, y, z], [x1 + 0.6, y + (rnd(hi, i, 101) - 0.5) * 0.35, z + (rnd(hi, i, 102) - 0.5) * 0.5], wood ? 0.13 : 0.08, 7, wood ? 0x6d5844 : 0x5d4a40, -1); if (i % 2) k.log(WOOD, [x0 - 0.6, y - 2.1, z + 0.4], [x1 + 0.6, y - 2.4, z - 0.2], 0.12, 6, 0x3d3228, -1); }
      return;
    }
    // Giếng: xà gãy chìa ra từ vách, gờ chắn quanh miệng (cùng hộp va chạm trong layout)
    for (let i = 0; i < 16; i++) { const c = q[Math.floor(rnd(i, 103) * q.length)], y = -1.6 - rnd(i, 104) * 3.4, l = 1 + rnd(i, 105) * 2.2; k.log(i % 3 ? WOOD : IRON, [c.x + c.nx, y, c.z + c.nz], [c.x - c.nx * l, y - 0.2 - rnd(i, 106) * 0.9, c.z - c.nz * l + (rnd(i, 107) - 0.5)], 0.14, 7, i % 3 ? 0x5a4838 : 0x5d4a40, 0x7a644c); }
    const t = 0.35, top = 0.7;
    k.box('granite', x0 - t, 0, z1, x1 + t, top, z1 + t, 0xb9b39c, { skip: 'b' }); k.box('granite', x0 - t, 0, z0, x0, top, z1, 0xb9b39c, { skip: 'b' }); k.box('granite', x1, 0, z0, x1 + t, top, z1, 0xb9b39c, { skip: 'b' });
    k.box(IRON, x0 - t, top, z1, x1 + t, top + 0.03, z1 + t, BRONZE); k.box(IRON, x0 - t, top, z0, x0, top + 0.03, z1, BRONZE); k.box(IRON, x1, top, z0, x1 + t, top + 0.03, z1, BRONZE);
  });
}

/** Đồ khung hang: gom mọi lớp nhỏ về gỗ và thép cho ít lượt vẽ; bóng đèn của mọi hang vào chung một bộ. */
class Frames extends Kit {
  constructor(private lamps: Kit) { super(); }
  override quad(...a: Parameters<Kit['quad']>) { if (a[0] === 'glow') return this.lamps.quad(...a); a[0] = MERGE[a[0]] ?? a[0]; super.quad(...a); }
  override tri(...a: Parameters<Kit['tri']>) { if (a[0] === 'glow') return this.lamps.tri(...a); a[0] = MERGE[a[0]] ?? a[0]; super.tri(...a); }
}
const MERGE: Partial<Record<Layer, Layer>> = { plain: WOOD, iron: IRON, bronze: IRON };

/** Đổi lưới theo khoảng cách: gần vẽ `fine`, xa vẽ `far` (hoặc thôi). `fine` tắt bằng lớp vẽ chứ không bằng `visible`, để lưới tra vết đạn (surfaceGrid.ts) vẫn gom đủ vách các sân xa. */
class Swap extends THREE.LOD {
  constructor(private fine: THREE.Object3D, private far: THREE.Object3D | null, private at: THREE.Sphere, reach: number) {
    super(); this.name = `${fine.name}-lod`; this.near = at.radius + reach; this.add(fine); if (far) { far.visible = false; this.add(far); }
  }
  private near: number;
  override update(camera: THREE.Camera) {
    const e = camera.matrixWorld.elements, o = this.matrixWorld.elements, c = this.at.center, on = Math.hypot(e[12] - c.x - o[12], e[13] - c.y, e[14] - c.z) < this.near;   // o[12]: chỗ dời của cả khe
    this.fine.traverse((o) => { o.layers.mask = on ? 1 : 0; }); if (this.far) this.far.visible = !on;
  }
}
/** Chỉ camera đổ bóng thấy lớp này (SELF_LAYER trong game.ts), lượt vẽ chính bỏ qua. */
const SHADOW_LAYER = 1;
/** Quá mép nhóm bao xa (m) thì đổi sang lưới thô / thôi vẽ cây, khung hang. */
const REACH = { rock: 30, leaf: 36, frame: 8, pit: 60 } as const;

/** Vách đá quanh các sân của khe `id`, hành lang nối, hang quái, lòng khe (khe 0), núi đồi và dãy đá vôi phía xa; quanh trục x = 0. */
export function* buildCliffs(id: number): Work<THREE.Group> {
  const gorge = GORGES[id], ROOMS = gorge.rooms, at = (stage: number) => ROOMS.findIndex((r) => r.id === stage), S = ROOMS.length, CHUNKS = chunksOf(gorge);
  const root = new THREE.Group(); root.name = 'khevong-da';
  const names = [...CHUNKS.map((c) => c.name), 'khevong-da-khe', 'khevong-da-gieng'], W = CHUNKS.length, lamps = new Kit();
  const m = new RockMesh(names, [...CHUNKS.map((c) => at(c.room)), S, S + 1]), kits = ROOMS.map(() => new Frames(lamps)), mat = cliffMaterials(), leaves = new Leaves(S), hot = { p: [] as number[], u: [] as number[], c: [] as number[] };
  const cols = yield* columns(gorge, CHUNKS), { rims, rimAt } = yield* wall(gorge, m, cols, leaves);
  for (const { c, path, col } of rims) { carveCave(m, kits[at(c.stage)], c, path, col.g, col.frame, col.bucket); yield 'hang'; }
  for (const big of [false, true]) { const i = at(big ? 5 : 4); if (i >= 0) shafts(m, big, gorge.cx, kits[i], big ? W + 1 : W, hot); }
  const mesh = (g: THREE.BufferGeometry, material: THREE.Material, name: string, o: { receive?: boolean; hit?: boolean } = {}) => { const q = new THREE.Mesh(g, material); q.name = name; q.receiveShadow = !!o.receive; if (!o.hit) q.userData.noBulletHoles = true; return q; };
  const ball = (g: THREE.BufferGeometry) => { g.computeBoundingSphere(); return g.boundingSphere!; };
  const { rock, coarse, glow } = yield* m.finishing(), shade: Float32Array[] = [];
  for (const [i, g] of rock.entries()) {
    yield 'vách: lưới'; if (!g) continue; const fine = mesh(g, mat.rock, names[i], { receive: true, hit: true }), far = coarse[i]; if (!far) { root.add(new Swap(fine, null, ball(g), REACH.pit)); continue; }
    root.add(new Swap(fine, mesh(far, mat.rock, `${names[i]}-xa`, { receive: true }), ball(g), REACH.rock));
    shade.push(far.getAttribute('position').array as Float32Array);
  }
  yield 'vách: lưới';
  // Bóng của vách: gộp mọi lưới thô thành một lưới (mỗi tầng bóng một lệnh vẽ), lượt vẽ chính không thấy
  { const all = new Float32Array(shade.reduce((t, a) => t + a.length, 0)), g = new THREE.BufferGeometry(); let at = 0; for (const a of shade) { all.set(a, at); at += a.length; } g.setAttribute('position', new THREE.BufferAttribute(all, 3)); const q = mesh(g, mat.shade, 'khevong-da-bong'); q.castShadow = true; q.layers.set(SHADOW_LAYER); root.add(q); }
  glow.forEach((g, i) => { if (g) { const q = mesh(g, mat.glow, i < S ? `khevong-da-${ROOMS[i].id}-sang` : `${names[W + i - S]}-sang`); root.add(new Swap(q, null, ball(g), i < S ? REACH.frame : REACH.pit)); } });
  if (hot.p.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(hot.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(hot.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(hot.c, 3)); root.add(mesh(g, mat.ember, 'khevong-da-than-hong')); }
  // Đất đồi sau vách: `rimOf` là khoảng cách từ đỉnh vách ra; phần trùm của vách phủ lên mép đất
  const rimOf = (x: number, z: number) => { nearest(x, z); return near.d - rimAt(near.s % CONTOUR_LEN); };
  yield 'vách: bóng'; root.add(mesh(yield* terrain(rimOf, leaves), mat.ground, 'khevong-nui'));
  yield 'đồi'; root.add(mesh(yield* karst(), mat.far, 'khevong-nui-xa'));
  for (const [i, q] of leaves.sets.entries()) { yield 'cây'; const g = leafMesh(q); if (g) root.add(new Swap(mesh(g, mat.leaf, `khevong-cay-${ROOMS[i].id - 1}`), null, ball(g), REACH.leaf)); }
  for (const [i, k] of kits.entries()) { yield 'khung hang'; const q = kitMeshes(k, `khevong-da-do-${ROOMS[i].id}`, false); root.add(new Swap(q, null, new THREE.Box3().setFromObject(q).getBoundingSphere(new THREE.Sphere()), REACH.frame)); }
  root.add(kitMeshes(lamps, 'khevong-da-den', false));
  return root;
}

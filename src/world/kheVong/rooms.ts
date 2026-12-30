import * as THREE from 'three';
import { Crag } from './crag';
import { ballast, coalSpill, creteFloor, decal, pebbles, puddles, scatterPools, soilFloor, tracks, type Pool } from './ground';
import { crosses, followOf, GORGES, LINK, ROUTE } from './layout';
import { banner, dress as plainDress, galleries, pennants, pumpPipes, shutGate, teaCorner, vaultDoor, weighbridge, wellApron } from './props';
import { relic } from './relics';
import { gate, railway, structure } from './structures';
import { shadowMesh } from './parts';
import type { Work } from './slice';
import { OWN } from './own';
import { drawGate, drawWall, ownGate, ownWall } from './style';
import { TRIM } from './trim';
import { Yard } from './yard';

/** Đồ riêng của từng sân: vết xe, cột đèn, cầu ray, biển, băng rôn. Trả về danh sách vũng nước. */
const dress = (yd: Yard, o: Parameters<typeof plainDress>[1]) => plainDress(yd, { ...o, lamp: OWN[yd.id].lamp });
const DRESS: Record<number, (yd: Yard) => Pool[]> = {
  1: (yd) => {
    weighbridge(yd, 24, 18); shutGate(yd); teaCorner(yd, 11.5, 0.62);
    tracks(yd, [[24, 0.8], [23.9, 12], [24.1, 24], [24, 35.5]], 3); tracks(yd, [[24, 1], [24.6, 6], [29, 13], [33, 17.5], [40, 19.6], [46, 20]], 5, 0.65); tracks(yd, [[24, 34.5], [22.6, 29], [18.4, 19.6], [11, 17.6], [3, 21]], 7, 0.65);
    dress(yd, { lamps: [4.5, 14, 25, 34.6], trestles: [[1, 8.3, 7.2]], over: [[25, 10.6, 14.2]], signs: ['mu', 'da', 'noiquy', 'dien', 'lua'] });
    banner(yd, 11, true, 'bang1', 8.6); banner(yd, 37, true, 'bang2', 8.6); for (const [a, b] of [[20, 2], [28, 46]]) pennants(yd.big(35), [yd.wx(a), 5, yd.wz(35.9)], [yd.wx(b), 4.6, yd.wz(35.9)], 0.5, a);
    return [[22.7, 8.4, 1.2, 0.5, 1.4], [27.2, 29.6, 1.7, 0.75, 0.4], ...scatterPools(yd, 9, 11, 1.6, 46.4, 1.05)];
  },
  2: (yd) => {
    tracks(yd, [[29, 0.8], [28.6, 14], [29.6, 28], [29, 45.4]], 9, 0.7); tracks(yd, [[29, 3], [25, 12], [22, 24], [24, 36], [28, 44]], 13, 0.5);
    dress(yd, { lamps: [5, 15.5, 29, 37.5], trestles: [[-1, 32.2, 8.4], [1, 32.2, 8.4]], signs: ['da', 'lua', 'mu', 'dien', 'noiquy'] });
    banner(yd, 12.5, true, 'bang2', 9); banner(yd, 45.5, true, 'bang1', 9);
    return [[25.4, 17, 1.9, 0.8, 0.5], [33.6, 25.5, 1.6, 0.9, 2], ...scatterPools(yd, 12, 23, 1.6, 56.4, 1.15)];
  },
  3: (yd) => {
    pumpPipes(yd); dress(yd, { lamps: [6.6, 16.8, 30, 36], signs: ['dien', 'da', 'bom', 'mu'], low: false }); banner(yd, 10.5, true, 'bang1', 8); banner(yd, 39.5, true, 'bang2', 8);
    return [[8, 12, 1.1, 0.7, 0.4, 0.6], [6.4, 24.5, 0.8, 1.2, 0.2, 0.6], [25.6, 15.4, 1.4, 0.8, 1.1, 0.6], [23.4, 27.5, 1.0, 1.5, 0.5, 0.6], [43.4, 21, 1.2, 0.8, 2.1, 0.6], [40.2, 31.5, 0.9, 1.3, 0.3, 0.6]];
  },
  5: (yd) => {
    wellApron(yd); galleries(yd); vaultDoor(yd); tracks(yd, [[32, 0.8], [31.6, 8], [30, 14], [22, 22], [14, 27]], 17, 0.45);
    dress(yd, { lamps: [5, 15, 29, 37], signs: ['da', 'lua', 'mu'] }); banner(yd, 14, false, 'bang1', 9); banner(yd, 50, false, 'bang2', 9);
    return [[31, 9.6, 1.7, 0.8, 0.3], ...scatterPools(yd, 10, 53, 1.8, 62, 1.1)];
  },
};

/** Đồ trong các sân của khe `id`: mặt đất, khối của layout.json / yards.json, khung cổng, cột đèn, ống bơm và đồ mỏ. Mỗi sân một nhóm lưới riêng. */
export function* buildRooms(id: number): Work<THREE.Group> {
  const group = new THREE.Group(), dark: number[] = [], rooms = GORGES[id].rooms; group.name = 'khevong';
  for (const r of rooms) {
    const yd = new Yard(r.id), next = followOf(r.id), own = OWN[r.id], rocks = r.pieces.filter((p) => p.name === 'rock'), crag = rocks.length ? new Crag(yd) : null; let shed = 0;
    if (crag) yield* crag.raise(rocks, (y) => yd.base(y));
    for (const p of r.pieces) {
      yield `khối ${p.name}`; if (p.name === 'rock') continue; if (p.name === 'shed') shed++;
      if (own.wall && p.kind === 'solid' && (p.name === 'edge' || p.name === 'wall')) { drawWall(yd, p, own.wall); continue; }
      if (own.cover?.(yd, p, shed) || relic(yd, p)) continue;
      if (r.id > 5 && p.kind === 'solid') ownWall(yd, p); else if (p.kind !== 'floor' || p.top > 0 || p.name === 'bridge') structure(yd, p, p.name === 'shed' ? shed : 0);
      else if (p.name === 'walk' || p.name === 'link') creteFloor(yd, p.x - p.w / 2, p.y - p.d / 2, p.x + p.w / 2, p.y + p.d / 2, 0, p.name === 'link' ? 0xaaa9a0 : 0xb2b3aa, 2.6, 0.4); else yield* soilFloor(yd, p);
    }
    const rails = [...new Set(r.pieces.filter((p) => p.name === 'tie').map((p) => p.x))], run = r.pieces.find((p) => p.name === 'rail');
    if (run) for (const x of rails) { ballast(yd, x, run.y - run.d / 2 - 0.8, run.y + run.d / 2 + 0.8, 1.65); railway(yd, x, run.y - run.d / 2, run.y + run.d / 2); }
    yield 'ray'; coalSpill(yd); yield 'than vương'; pebbles(yd, r.id === 3 ? 45 : 170, r.id * 19); yield 'sỏi';
    const pools = own.dress ? yield* own.dress(yd) : DRESS[r.id] ? DRESS[r.id](yd) : yield* TRIM[r.id](yd), c = r.width / 2;
    if (r.id !== ROUTE[0]) (own.gate ? drawGate(yd, 0, null, own.gate) : r.id > 5 ? ownGate(yd, 0, null) : gate(yd, 0, 1, null));
    if (next) { if (own.gate) drawGate(yd, r.depth, `san${next}`, own.gate); else if (r.id > 5) ownGate(yd, r.depth, `san${next}`); else gate(yd, r.depth, 1, `san${next}`); }
    if (next && !crosses(r.id, 'exit')) { decal(yd, 'water', c - 1.6, r.depth + 3.2, 2, 2.4, 1, 0.008, 0.6); decal(yd, 'water', c + 1.4, r.depth + 6.8, 2, 2.4, 2, 0.008, 0.6); pools.push([c + 1.7, r.depth + LINK.len * 0.32, 1.1, 0.6, 0.5], [c - 2.1, r.depth + LINK.len * 0.68, 0.9, 0.7, 1.8]); }
    yield 'cổng'; const g = yield* yd.build(), wet = puddles(yd, pools); if (wet) g.add(wet); yield 'vũng nước'; const da = crag ? yield* crag.build() : null; if (da) g.add(da); g.userData.tally = yd.tally(); group.add(g); for (const v of yd.shadow()) dark.push(v); yield 'bóng';
  }
  group.add(shadowMesh(dark, 'khevong-san-bong'));   // một lưới cho cả khe: mỗi tầng bóng một lệnh vẽ
  return group;
}

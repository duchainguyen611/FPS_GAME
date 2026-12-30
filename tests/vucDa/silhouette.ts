import { SkinnedMesh, Vector3, type MeshBasicMaterial } from 'three';
import { MOBS, type MobKind } from '../../src/game/vucDa/config';
import { mobParts, rayUnit } from '../../src/game/vucDa/mobs';
import type { MobPose, SpeciesDef } from '../../src/game/vucDa/zodiac';

export const REST: MobPose = { t: 1.07, seed: 0.18, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, dead: 0, stun: 0 };
/** Số ô nhìn thấy: `seen` hình, `miss` đạn xuyên qua hình, `air` trúng chỗ trống, `head` / `headHit` ô đầu và ô đầu tính là đầu, `headWrong` hộp đầu ăn vào chỗ khác, `lamp` / `lampHit` ô sáng và ô sáng tính là chỗ ngắt. */
export interface Look { seen: number; miss: number; air: number; head: number; headHit: number; headBox: number; headWrong: number; lamp: number; lampHit: number; lost: Record<string, number> }
export const blank = (): Look => ({ seen: 0, miss: 0, air: 0, head: 0, headHit: 0, headBox: 0, headWrong: 0, lamp: 0, lampHit: 0, lost: {} });
const BUILT = new WeakMap<SpeciesDef, ReturnType<SpeciesDef['build']>>(), v = new Vector3();

/** Vẽ bóng con quái lên lưới ô vuông cạnh `cell` mét nhìn từ góc `ang` (0: chính diện, π: sau lưng), rồi bắn một viên vào mỗi ô bằng đúng hàm dò đạn của trận. Bỏ qua các khớp trong `skip` (đuôi, cánh: vốn không tính trúng). */
export function look(kind: MobKind, def: SpeciesDef, pose: Partial<MobPose>, ang: number, out = blank(), cell = 0.04, skip: RegExp = /^$/): Look {
  let m = BUILT.get(def); if (!m) BUILT.set(def, m = def.build());
  def.animate(m.nodes, { ...REST, ...pose }, m.glow as MeshBasicMaterial); m.root.updateMatrixWorld(true);
  const c = Math.cos(ang), s = Math.sin(ang), R = 2.4, N = Math.ceil((2 * R) / cell), Y0 = -0.2, NY = Math.ceil(3.8 / cell), depth = new Float32Array(N * NY).fill(1e9), tag = new Array<string>(N * NY).fill('');
  for (const o of m.root.children) {
    if (!(o instanceof SkinnedMesh)) continue;
    const g = o.geometry, n = g.attributes.position.count, P: number[][] = [], skin = g.attributes.skinIndex, lamp = o.material === m.glow, ix = g.index;
    for (let i = 0; i < n; i++) { o.getVertexPosition(i, v); P.push([v.x * c - v.z * s, v.y, v.x * s + v.z * c]); }
    for (let i = 0; i < (ix?.count ?? n); i += 3) {
      const [ia, ib, ic] = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)), A = P[ia], B = P[ib], C = P[ic], d = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(d) < 1e-10) continue;
      const name = (lamp ? '*' : '') + o.skeleton.bones[skin.getX(ia)].name;
      const lo = (k: number, base: number) => Math.max(0, Math.floor((Math.min(A[k], B[k], C[k]) - base) / cell)), hi = (k: number, base: number, top: number) => Math.min(top - 1, Math.ceil((Math.max(A[k], B[k], C[k]) - base) / cell));
      for (let q = lo(1, Y0); q <= hi(1, Y0, NY); q++) for (let p = lo(0, -R); p <= hi(0, -R, N); p++) {
        const x = (p + 0.5) * cell - R, y = (q + 0.5) * cell + Y0, u = ((x - A[0]) * (C[1] - A[1]) - (y - A[1]) * (C[0] - A[0])) / d, w = ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0])) / d;
        if (u < 0 || w < 0 || u + w > 1) continue;
        const z = A[2] + u * (B[2] - A[2]) + w * (C[2] - A[2]), k = q * N + p; if (z < depth[k]) { depth[k] = z; tag[k] = name; }
      }
    }
  }
  const p = mobParts(kind), S = MOBS[kind], unit = { x: 0, y: 0, z: 0, yaw: 0, reach: S.height + 0.9, parts: pose.wind ? p.raised : p.parts, over: pose.wind ? p.cut : undefined };
  for (let k = 0; k < depth.length; k++) {
    const x = ((k % N) + 0.5) * cell - R, y = (Math.floor(k / N) + 0.5) * cell + Y0, h = rayUnit(unit, { x: x * c - 5 * s, y, z: -x * s - 5 * c }, { x: s, y: 0, z: c }, 20), t = tag[k], bone = t.replace('*', '');
    if (!t) { if (h) out.air++; continue; }
    if (skip.test(bone)) continue;
    const head = /^(head|jaw)/.test(bone); out.seen++;
    if (!h) { out.miss++; out.lost[bone] = (out.lost[bone] ?? 0) + 1; }
    if (head) { out.head++; if (h?.part === 'head') out.headHit++; }
    if (h?.part === 'head') { out.headBox++; if (!head) out.headWrong++; }
    if (t[0] === '*' && pose.wind && !head) { out.lamp++; if (h?.part === 'cut') out.lampHit++; }
  }
  return out;
}

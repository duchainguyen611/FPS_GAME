import { BufferAttribute, Mesh, SphereGeometry, MeshStandardMaterial, Group } from 'three';
import { describe, expect, it } from 'vitest';
import type { CamPose } from '../../src/game/vucDa/cutscene';
import { Glide } from '../../src/game/vucDa/talkCam';
import { filmTime, hushAt, hushed, poseTime } from '../../src/game/vucDa/entrance';
import { muotBoss } from '../../src/game/vucDa/bosses/muot';
import { BOSS_IDS } from '../../src/game/vucDa/zodiac';

const B = { x: 10, y: 0, z: -20 }, cam = (a: number, d: number, h: number, fov = 45): CamPose => ({ x: B.x + Math.sin(a) * d, y: h, z: B.z + Math.cos(a) * d, lx: B.x, ly: 4, lz: B.z, fov, shake: 0, roll: 0 });
/** Máy đang lượn quanh boss lúc nó nói, rồi nói xong: trả về quãng máy dời ở từng khung, khung đầu là khung chuyển. */
function glide(from: number, to: number, clear: (x: number, y: number, z: number) => boolean = () => true) {
  const g = new Glide(), dt = 1 / 60, D = 1.4, path = []; let p = cam(from, 11, 3);
  for (let i = 0; i < 30; i++) { p = cam(from + i * 0.002, 11, 3); g.note(p, B, dt); }
  const moved: number[] = []; for (let t = dt; t < D; t += dt) { const q = g.ease(cam(to, 17, 5, 50), B, t, D, () => clear); moved.push(Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)); p = q; path.push(q); }
  return { moved, path };
}

describe('Hiện tên boss ngay trong cảnh đang quay (người dùng 2027-01-02: "không nhảy góc máy")', () => {
  it.each([[0.2, 0.9], [0.2, 2.8], [3, -3]])('máy từ góc %s lượn liền sang góc %s, không khung nào nhảy', (a, b) => {
    const { moved } = glide(a, b); expect(Math.max(...moved)).toBeLessThan(0.45); expect(Math.max(...moved.slice(0, 2))).toBeLessThan(0.06); expect(moved.at(-1)!).toBeLessThan(0.05);
  });
  it('có vật chắn giữa đường thì máy không lượn vào vật', () => {
    const wall = (x: number, _y: number, z: number) => Math.atan2(x - B.x, z - B.z) < 0.7; for (const q of glide(0.2, 1.1, wall).path) expect(Math.atan2(q.x - B.x, q.z - B.z)).toBeLessThan(0.72);
  });
  it.each(BOSS_IDS)('%s · dáng boss nối liền từ lúc nói sang lúc hiện tên', (k) => {
    // Giờ của dáng không nhảy, và nói xong rồi thì không bao giờ tụt lại trước `hushAt` (thân sẽ tưởng chưa nói xong, bật về chỗ cũ)
    const end = hushed(k), pose = (r: number) => poseTime(k, filmTime(k, r)); for (let r = end - 1; r < end + 1; r += 1 / 60) { expect(Math.abs(pose(r + 1 / 60) - pose(r))).toBeLessThan(0.09); if (r > end + 1e-6) expect(pose(r)).toBeGreaterThanOrEqual(hushAt(k) - 1e-6); }
  });
});

describe('Lông trắng của Hổ và Gà dịu lại cả trong trận (người dùng 2027-01-02)', () => {
  const ball = (r: number, g: number, b: number, soft: boolean) => {
    const geo = new SphereGeometry(1, 8, 6), n = geo.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, g, b], i * 3); geo.setAttribute('color', new BufferAttribute(c, 3)); geo.deleteAttribute('uv');
    const root = new Group(), m = new Mesh(geo, new MeshStandardMaterial({ vertexColors: true })); root.add(m); root.userData.diuTrang = soft; muotBoss(root); const a = m.geometry.attributes.color; return [a.getX(0), a.getY(0), a.getZ(0)];
  };
  it('trắng tối đi rõ mà vẫn là trắng; cam, đỏ, vàng và con không đánh dấu thì giữ nguyên', () => {
    const white = ball(0.9, 0.88, 0.84, true); expect(white[1]).toBeLessThan(0.6); expect(white[1]).toBeGreaterThan(0.3); expect(white[2] / white[0]).toBeCloseTo(0.84 / 0.9, 1);
    for (const c of [[0.85, 0.3, 0.04], [0.5, 0.03, 0.03], [0.9, 0.6, 0.1]] as const) ball(c[0], c[1], c[2], true).forEach((v, i) => expect(v).toBeCloseTo(c[i], 1)); ball(0.9, 0.88, 0.84, false).forEach((v, i) => expect(v).toBeCloseTo([0.9, 0.88, 0.84][i], 2));
  });
});

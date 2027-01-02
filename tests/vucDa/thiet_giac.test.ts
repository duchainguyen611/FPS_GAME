import { Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ThietGiacView } from '../../src/game/vucDa/bosses/thiet_giac';
import { BODY } from '../../src/game/vucDa/bosses/thiet_giac.body';
import { CRASH, HALT, LAND, OFF, RAM, STAB, STAMP, WAY } from '../../src/game/vucDa/bosses/thiet_giac_vao';
import { film } from '../../src/game/vucDa/films/thiet_giac';
import { spineY } from '../../src/game/vucDa/bosses/thiet_giac_giap';
import { RULES } from '../../src/game/vucDa/config';
import { sceneCam, sceneFrame, SCENES } from '../../src/game/vucDa/cutscene';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';
import { marks, room } from '../../src/world/kheVong/layout';

function pig() {
  const model = new ThietGiacView(), wagon = model.wagon = new Group();
  const b: BossPose = {
    kind: 'thiet_giac', phase: 0, state: 'ready', x: 0, y: 0, z: 0, yaw: 0, at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const get = (name: string) => model.root.getObjectByName(name)!;
  function pose(state: BossPose['state'], phase: number, end: number, start = 0) {
    Object.assign(b, { state, phase });
    for (let i = Math.round(start * 30); i <= Math.round(end * 30); i++) {
      model.update({ ...b, introT: i / 30 }, i / 30, 1 / 30);
    }
    model.root.updateMatrixWorld(true);
  }
  return { model, b, get, pose, wagon };
}

function inside(point: Vector3, box: readonly number[]) {
  point.toArray().forEach((n, i) => {
    expect(n).toBeGreaterThanOrEqual(box[i]);
    expect(n).toBeLessThanOrEqual(box[i + 3]);
  });
}

describe('Hợi · Thiết Trư Hỏa Giác', () => {
  /** Chiếu phim ra mắt ở nhịp 1/60 giây, gọi `each` sau mỗi khung; `say`: phần câu đang nói. */
  function play(from: number, to: number, each: (i: number, p: ReturnType<typeof pig>) => void, p = pig()) {
    Object.assign(p.b, marks(2, 'B')[0], { yaw: Math.PI, state: 'intro' });
    for (let f = Math.round(from * 60); f <= Math.round(to * 60); f++) { p.model.update({ ...p.b, introT: f / 60 }, f / 60, 1 / 60); p.model.root.updateMatrixWorld(true); each(f / 60, p); }
    return p;
  }

  it('chạy trên vách: móng bám mặt đá thật, không chạy trên không; từ lúc chạy tới lúc đáp đất chỉ một cảnh máy', () => {
    const sole = new Vector3(); let near = 0, all = 0;
    play(-1.3, OFF - 0.1, (i, { b, get }) => {
      const gaps = [0, 1, 2, 3].map((n) => { const leg = get(`chan${n}`); leg.localToWorld(sole.set(0, -2.45, 0)); return sole.y - WAY.under(b, sole.x, sole.z); }).sort((x, y) => x - y);
      all++; if (gaps[0] < 0.35) near++;
      expect(gaps[1], `giờ phim ${i.toFixed(2)}`).toBeLessThan(0.75);
    });
    expect(near / all).toBeGreaterThan(0.85);
    expect(film.scene.shots.filter((v) => v.at > -1.3 && v.at <= LAND + 0.3)).toHaveLength(0);
  });

  it('phi từ sườn núi ngoài sân, lao khỏi vách, đáp xuống ray rồi dừng đúng chỗ, không khung nào nhảy cóc', () => {
    const start = WAY.spot(-film.scene.open!), edge = WAY.spot(OFF), land = WAY.spot(LAND), { width, depth } = room(2);
    expect(start.x).toBeLessThan(-30); expect(start.h).toBeGreaterThan(25); expect(edge.x).toBeLessThan(0); expect(edge.h).toBeGreaterThan(12);
    expect(land.x).toBeGreaterThan(4); expect(land.x).toBeLessThan(width); expect(land.h).toBe(0);
    let was: Vector3 | null = null, turned = 0, yaw = 0, far = 0;
    const p = play(-film.scene.open!, INTRO, (i, { model, b }) => {
      const at = model.root.position; if (was) { far = Math.max(far, at.distanceTo(was)); const d = Math.abs(Math.atan2(Math.sin(model.root.rotation.y - yaw), Math.cos(model.root.rotation.y - yaw))); turned = Math.max(turned, d); }
      was = at.clone(); yaw = model.root.rotation.y; expect(at.y).toBeGreaterThanOrEqual(b.y - 0.001); if (i > LAND + 0.2) expect(at.y).toBeCloseTo(b.y, 3);
      if (i >= HALT) expect(at.distanceTo(new Vector3(b.x, b.y, b.z))).toBeLessThan(0.001);
    });
    expect(far).toBeLessThan(0.62); expect(turned).toBeLessThan(0.09);
    expect(Math.cos(p.model.root.rotation.y - p.b.yaw)).toBeCloseTo(1, 4);
    for (const s of film.scene.shots) for (const c of [s.from, s.to]) { expect(c[0]).toBeGreaterThanOrEqual(0); expect(c[0]).toBeLessThanOrEqual(width); expect(c[1]).toBeGreaterThanOrEqual(0); expect(c[1]).toBeLessThanOrEqual(depth); }
    expect(SCENES.thiet_giac.secs).toBe(INTRO);
    expect(SCENES.chet_thiet_giac.secs).toBe(RULES.slain);
  });

  it('toa nằm yên trên ray tới đúng lúc mõm chạm, bị hất văng, nằm lại; bỏ qua phim thì biến mất', () => {
    const nose = new Vector3(), rest = new Vector3(), last = new Vector3(); let touch = 99;
    const p = play(1, CRASH + 1, (i, { get, wagon, b }) => {
      nose.set(0, -0.3, -2.5).applyMatrix4(get('dauHoi').matrixWorld); const gap = b.x - 1.05 - nose.x;
      if (i < RAM - 0.02) { expect(wagon.visible).toBe(true); expect(wagon.position.distanceTo(rest.set(b.x, b.y, b.z))).toBeLessThan(0.05); expect(gap).toBeGreaterThan(-0.25); }
      if (Math.abs(i - RAM) < 0.009) touch = gap;
      if (Math.abs(i - RAM - 0.45) < 0.009) { expect(wagon.position.y).toBeGreaterThan(b.y + 1.8); expect(wagon.position.x).toBeGreaterThan(b.x + 3); }
      last.copy(wagon.position);
    });
    expect(Math.abs(touch)).toBeLessThan(0.7);
    play(CRASH + 1, CRASH + 1.3, (_, { wagon }) => { expect(wagon.position.distanceTo(last)).toBeLessThan(0.001); }, p);
    p.pose('ready', 0, 2.24, 2.24);
    expect(p.wagon.visible).toBe(false); expect(p.model.root.position.x).toBeCloseTo(p.b.x); expect(p.model.root.rotation.x).toBe(0);
    p.model.reset(); expect(p.wagon.visible).toBe(false);
  });

  it('đứng yên thế thường suốt đoạn nói; mắt nằm trong khung cận ngay trước câu nói', () => {
    const [from, to] = film.calm; let head = 0; expect(from).toBeGreaterThanOrEqual(film.stood); expect(film.stood).toBeGreaterThan(HALT);
    const p = play(2.5, to, (i, { get, model }) => { const r = get('dauHoi').rotation.x; if (i > from + 0.15) expect(Math.abs(r - head)).toBeLessThan(0.02); head = r; if (i >= from) for (const n of ['x', 'z'] as const) expect(Math.abs(model.root.rotation[n])).toBeLessThan(0.001); });
    play(2.5, 4.5, () => {}, p);
    const c = sceneCam('thiet_giac', 4.5, sceneFrame('thiet_giac', p.b, () => true)), cam = new PerspectiveCamera(c.fov, 16 / 9, .05, 100);
    cam.position.set(c.x, c.y, c.z); cam.lookAt(c.lx, c.ly, c.lz); cam.updateMatrixWorld();
    for (const x of [-.62, .62]) { const eye = p.get('dauHoi').localToWorld(new Vector3(x, .24, -1.56)).project(cam); expect(Math.max(Math.abs(eye.x), Math.abs(eye.y))).toBeLessThan(.72); expect(Math.abs(eye.z)).toBeLessThan(1); }
  });

  it('nói câu mộ: nanh cắm xuống đất, chồm lên rồi dậm hai móng đúng lúc, nói xong về gần thế chiến đấu', () => {
    const p = play(4.2, 4.7, () => {}), tusk = new Vector3(), low = (k: number) => tusk.set(k * 1.84, .19, -1.9).applyMatrix4(p.get('dauHoi').matrixWorld).y;
    const at = new Map<number, [tusk: number, pivot: number]>(); let f = 0;
    for (let s = 0; s <= 1; s += 1 / (3.26 * 60), f++) { p.model.update({ ...p.b, introT: 4.9, boast: s }, 4.7 + f / 60, 1 / 60); p.model.root.updateMatrixWorld(true); at.set(Math.round(s * 100), [low(-1), p.get('dauHoi').getWorldPosition(tusk).y]); expect(p.model.root.position.distanceTo(new Vector3(p.b.x, p.b.y, p.b.z))).toBeLessThan(.001); }
    expect(at.get(Math.round(STAB * 100) + 4)![0]).toBeLessThan(p.b.y + .45);
    expect(at.get(82)![0]).toBeGreaterThan(p.b.y + 3.4); expect(at.get(82)![1]).toBeGreaterThan(at.get(Math.round(STAMP * 100) + 3)![1] + 1);
    expect(film.hits).toEqual([STAB, STAMP]);
    play(6, INTRO, () => {}, p); expect(Math.abs(p.get('dauHoi').rotation.x)).toBeLessThan(.12); expect(p.get('hamHoi').rotation.x).toBeGreaterThan(-.4);
  });

  it('khóa và tâm ba điểm yếu khớp vùng bắn', () => {
    const { b, get, pose } = pig();
    b.locks.k1 = 'lit';
    pose('solve', 0, 1);
    inside(get('khoaHoi').getWorldPosition(new Vector3()), BODY.phases[0].locks!.k1[0]);
    b.weak = {id: 'a', until: 5};
    pose('exposed', 0, 1);
    inside(get('dauHoi').localToWorld(new Vector3(-1, -.51, -1.52)), BODY.phases[0].weak[0]);
    pose('exposed', 1, 1);
    inside(get('vanHoiR').localToWorld(new Vector3(0, 0, .08)), BODY.phases[1].weak[0]);
    pose('exposed', 2, 1);
    inside(get('songHoi').localToWorld(new Vector3(0, spineY(-1.34), -1.34)), BODY.phases[2].weak[0]);
  });

  it('chồm lên ở pha hai, xòe kiếm từ hai thành tám ở pha ba', () => {
    const { get, pose } = pig();
    const blades = get('kiemHoi') as InstancedMesh, mat = new Matrix4();
    const lifted = () => Array.from({length: blades.count}, (_, i) => {
      blades.getMatrixAt(i, mat); return new Vector3(0, 1, 0).transformDirection(mat).y;
    }).filter(y => y > .33).length;
    pose('ready', 0, .7); expect(lifted()).toBe(0);
    pose('shift', 1, 1);
    expect(get('dauHoi').getWorldPosition(new Vector3()).y).toBeGreaterThan(4);
    pose('ready', 1, 1); expect(lifted()).toBe(2);
    pose('ready', 2, 1); expect(lifted()).toBe(8);
  });

  it('khi gục tắt mắt, trả lại dáng ban đầu sau khi dựng lại', () => {
    const { model, pose, get } = pig();
    const eyes = (get('dauHoi').children[1] as Mesh).material as MeshBasicMaterial;
    pose('ready', 2, 1); pose('dead', 2, 4.6);
    expect(eyes.color.r).toBeLessThan(.01);
    expect(get('dauHoi').getWorldPosition(new Vector3()).y).toBeLessThan(1.5);
    model.reset(); pose('ready', 0, 1);
    expect(eyes.color.r).toBeGreaterThan(1);
    expect(get('dauHoi').getWorldPosition(new Vector3()).y).toBeGreaterThan(2.6);
  });
});

import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { addFlagWaveToOverride, buildMeshFlags, FLAG_WIND, flagFrame, flagGeometry, type MeshFlag } from '../src/world/meshFlags';
import { buildLandmarks } from '../src/world/landmarks';
import { buildMapData } from '../src/world/mapData';
import { buildWallFlags, WALL_FLAGS, wallFlagSpecs, wallOut } from '../src/world/wallFlags';

const map = buildMapData('da_nang');
const flags = (map.flags ?? []) as MeshFlag[];
const wind = new THREE.Vector3(...FLAG_WIND.dir).normalize();
const upright = (f: MeshFlag) => Math.abs(f.axis[1]) >= FLAG_WIND.upright;

/** Khoảng cách từ điểm p tới đoạn cột bắt đầu ở top, đi theo axis, dài len. */
function distToPole(p: THREE.Vector3, f: MeshFlag) {
  const top = new THREE.Vector3(...f.top), ax = new THREE.Vector3(...f.axis).normalize();
  const t = THREE.MathUtils.clamp(p.clone().sub(top).dot(ax), 0, f.pole ?? Infinity);
  return p.distanceTo(top.addScaledVector(ax, t));
}

describe('cờ Đà Nẵng', () => {
  it('has the facade flags on slanted poles and the upright pole flags', () => {
    expect(flags.length).toBeGreaterThanOrEqual(80);
    expect(flags.filter((f) => !upright(f)).length).toBeGreaterThanOrEqual(70);
  });

  it('attaches the short side of every flag along its pole', () => {
    const g = flagGeometry(flags);
    const pos = g.getAttribute('position'), uv = g.getAttribute('uv');
    const per = (FLAG_WIND.segW + 1) * (FLAG_WIND.segH + 1);
    let worst = 0;
    flags.forEach((f, k) => {
      expect(f.h).toBeLessThan(f.w);   // cạnh bám cột là cạnh ngắn
      for (let o = k * per; o < (k + 1) * per; o++) {
        if (uv.getX(o) !== 0) continue;   // mép cán
        worst = Math.max(worst, distToPole(new THREE.Vector3().fromBufferAttribute(pos, o), f));
      }
    });
    expect(worst).toBeLessThan(0.02);
  });

  it('keeps the hoist edge on the pole itself (pole longer than the flag)', () => {
    for (const f of flags) expect(f.pole ?? 0).toBeGreaterThanOrEqual(f.h);
  });

  it('spreads every flag at right angles to its pole', () => {
    for (const f of flags) {
      const fr = flagFrame(f);
      expect(Math.abs(fr.fly.dot(fr.down))).toBeLessThan(1e-6);
    }
  });

  it('flies a flag the importer turned away from a wall (dir) that way, not with the wind', () => {
    const f: MeshFlag = { top: [0, 10, 0], axis: [0, -1, 0], fly: [1, 0, 0], h: 1, w: 2, pole: 6, dir: [0, 0, -1] };
    const fr = flagFrame(f, [1, 0, 0]);
    expect(fr.fly.z).toBeLessThan(-0.8);
    expect(Math.abs(fr.fly.x)).toBeLessThan(0.05);
  });

  it('flies upright-pole flags with the wind', () => {
    // (lá có dir: bộ nhập map quay khỏi tường — test riêng ở trên)
    for (const f of flags.filter((g) => upright(g) && !g.dir)) {
      const fr = flagFrame(f);
      const along = wind.clone().addScaledVector(fr.down, -wind.dot(fr.down)).normalize();
      expect(fr.fly.dot(along)).toBeGreaterThan(0.99);
    }
  });

  it('lets facade flags on poles slanting down hang downward, away from the wall and downwind', () => {
    for (const f of flags.filter((g) => !upright(g) && !g.dir)) {
      const fr = flagFrame(f);
      const toWall = new THREE.Vector3(f.axis[0], 0, f.axis[2]).normalize();
      const along = new THREE.Vector3(f.fly[0], 0, f.fly[2]).normalize();
      expect(fr.fly.y).toBeLessThan(-0.2);                                   // trọng lực kéo lá cờ rủ xuống
      expect(fr.fly.dot(toWall)).toBeLessThan(0);                            // ra phía đường, không đâm vào tường
      expect(fr.fly.dot(along) * Math.sign(along.dot(wind))).toBeGreaterThan(0.3);   // xuôi gió dọc tường
    }
  });

  it('gives the cloth normals on the same side as its triangles (lit, not black)', () => {
    const g = flagGeometry(flags);
    const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), idx = g.getIndex()!;
    const v = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, i);
    for (let t = 0; t < idx.count; t += 3 * FLAG_WIND.segW * FLAG_WIND.segH) {
      const [a, b, c] = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
      const face = v(b).sub(v(a)).cross(v(c).sub(v(a)));
      expect(face.dot(new THREE.Vector3().fromBufferAttribute(nor, a))).toBeGreaterThan(0);
    }
  });

  it('lets bullets pass through the flags: no collision box where the cloth hangs', () => {
    const inSolid = (x: number, y: number, z: number) =>
      map.boxes.some((b) => x > b.minX && x < b.maxX && y > b.minY && y < b.maxY && z > b.minZ && z < b.maxZ);
    // cờ mặt tiền (cột chéo): tấm cờ treo giữa phố, ngoài tường. (Ba lá cờ cột cao của mô hình cắm lẹm
    // vào nhà thật nên không xét.)
    // (lá cờ đặt theo dáng game vẽ — flagFrame; cột điện dời ra khỏi nhà có thể đứng chỗ tấm cờ mô hình cũ)
    const blocked = flags.filter((f) => !upright(f)).filter((f) => {
      const fr = flagFrame(f);
      for (let u = 0.3; u <= 0.9; u += 0.3) for (let v = 0.3; v <= 0.7; v += 0.4) {
        const q = fr.top.clone().addScaledVector(fr.fly, u * fr.w).addScaledVector(fr.down, v * fr.h);
        if (inSolid(q.x, q.y, q.z)) return true;
      }
      return false;
    });
    expect(blocked.map((f) => f.top.join(', '))).toEqual([]);
  });

  it('draws the cloth opaque and casting a waving shadow (not see-through)', () => {
    const mesh = buildMeshFlags(flags);
    const m = mesh.material as THREE.MeshStandardMaterial;
    expect(m.transparent).toBe(false);
    expect(m.opacity).toBe(1);
    expect(m.depthWrite).toBe(true);
    expect(m.alphaTest).toBe(0);
    expect(m.emissiveIntensity).toBeGreaterThan(0);   // đỏ đặc cả trong bóng râm
    expect(mesh.castShadow).toBe(true);
    expect(mesh.customDepthMaterial).toBeTruthy();   // bóng gợn theo lá cờ
  });

  it('keeps the cloth a solid colour from up close: no sky glare at grazing angles, no shadows of things behind it', () => {
    const mesh = buildMeshFlags(flags);
    const m = mesh.material as THREE.MeshPhysicalMaterial;
    expect(m.specularIntensity ?? 1).toBe(0);
    expect(m.metalness).toBe(0);
    expect(mesh.receiveShadow).toBe(false);
  });

  it('waves the flag in the ambient-occlusion pass too, leaving other meshes untouched', () => {
    const m = new THREE.MeshNormalMaterial();
    addFlagWaveToOverride(m);
    const sh = {
      uniforms: {} as Record<string, unknown>,
      vertexShader: 'void main() {\n#include <beginnormal_vertex>\n#include <begin_vertex>\n}',
      fragmentShader: '',
    };
    m.onBeforeCompile(sh as unknown as THREE.WebGLProgramParametersWithUniforms, undefined as unknown as THREE.WebGLRenderer);
    expect(sh.uniforms.uFlagTime).toBeTruthy();
    // chunk gốc giữ nguyên, sóng chỉ chạy khi đỉnh có thuộc tính lá cờ
    expect(sh.vertexShader).toContain('#include <begin_vertex>');
    expect(sh.vertexShader).toContain('#include <beginnormal_vertex>');
    expect(sh.vertexShader.match(/if \(length\(aFly\) > 1e-4\)/g)?.length).toBe(2);
    expect(sh.vertexShader).toContain('transformed += fN');
    expect(m.customProgramCacheKey()).toBe('flag-wave-override');
  });

  it('draws both faces of the cloth in the ambient-occlusion pass, so the flag is solid seen from behind', () => {
    // lá cờ chỉ là một tấm: vẽ một mặt thì nhìn từ phía sau cờ vắng khỏi ảnh pháp tuyến / độ sâu của GTAO → góc tối
    // của tường, khung cửa phía sau phủ lên mặt cờ (người dùng 2026-12-13: "nhìn góc nào cũng không thấy vật ở sau")
    const m = new THREE.MeshNormalMaterial();
    addFlagWaveToOverride(m);
    expect(m.side).toBe(THREE.DoubleSide);
  });
});

describe('cờ ở Hà Nội, Sài Gòn, Huế', () => {
  for (const id of ['ha_noi', 'sai_gon', 'hue'] as const) {
    it(`builds the ${id} flags with the same cloth as Đà Nẵng`, () => {
      const lm = buildLandmarks(id)!;
      const cloth = lm.flags.children.find((o) => o.name === 'mesh-flags') as THREE.Mesh | undefined;
      expect(cloth).toBeTruthy();
      expect((cloth!.material as THREE.Material).name).toBe('flag-cloth');
      expect(cloth!.castShadow).toBe(true);
    });
  }
});

describe('cờ cắm tường mặt phố ở Hà Nội, Sài Gòn, Huế', () => {
  const inSolid = (boxes: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }[], p: THREE.Vector3) =>
    boxes.some((b) => p.x > b.minX && p.x < b.maxX && p.y > b.minY && p.y < b.maxY && p.z > b.minZ && p.z < b.maxZ);

  for (const id of ['ha_noi', 'sai_gon', 'hue'] as const) {
    const list = WALL_FLAGS[id];
    const boxes = buildMapData(id).boxes;

    it(`puts at least 7 wall flags in ${id}`, () => {
      expect(list.length).toBeGreaterThanOrEqual(7);
    });

    it(`plants every ${id} flag pole on a real wall, poking out into open air`, () => {
      for (const f of list) {
        const base = new THREE.Vector3(f.x, f.y, f.z), out = wallOut(f);
        expect(inSolid(boxes, base.clone().addScaledVector(out, -0.3)), `tường sau chân cột ${f.x}, ${f.z}`).toBe(true);
        expect(inSolid(boxes, base.clone().addScaledVector(out, 0.3)), `trước chân cột ${f.x}, ${f.z}`).toBe(false);
      }
    });

    it(`keeps every waving ${id} flag clear of houses and balconies`, () => {
      wallFlagSpecs(list).forEach((s, k) => {
        const fr = flagFrame(s);
        for (let u = 0.1; u <= 1; u += 0.15) for (let v = 0; v <= 1; v += 0.25) {
          const p = fr.top.clone().addScaledVector(fr.fly, u * fr.w).addScaledVector(fr.down, v * fr.h);
          expect(inSolid(boxes, p), `lá cờ ${k} (${list[k].x}, ${list[k].z}) chạm khối ở u ${u.toFixed(2)} v ${v}`).toBe(false);
        }
      });
    });
  }

  it('hangs the wall flags like the Đà Nẵng facade flags: short side on the pole, drooping away from the wall', () => {
    for (const s of wallFlagSpecs(WALL_FLAGS.ha_noi)) {
      const fr = flagFrame(s);
      expect(Math.abs(fr.fly.dot(fr.down))).toBeLessThan(1e-6);
      expect(fr.fly.y).toBeLessThan(-0.2);
      expect(fr.h).toBeLessThan(fr.w);
    }
  });

  it('builds poles and cloth that cast shadows', () => {
    const g = buildWallFlags(WALL_FLAGS.sai_gon);
    const cloth = g.getObjectByName('mesh-flags') as THREE.Mesh, poles = g.getObjectByName('wall-flag-poles') as THREE.Mesh;
    expect(cloth.castShadow && poles.castShadow).toBe(true);
    expect((cloth.material as THREE.Material).name).toBe('flag-cloth');
  });
});

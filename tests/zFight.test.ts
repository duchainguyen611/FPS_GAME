import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { ZFIGHT, fixZFighting } from '../src/world/zFight';

/** Khối hộp màu đặc (màu theo đỉnh, như hình bản đồ), tâm (x, y, z). */
function box(w: number, h: number, d: number, x: number, y: number, z: number, color: number, mat?: THREE.Material) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return new THREE.Mesh(g, mat ?? new THREE.MeshStandardMaterial({ vertexColors: true }));
}

const maxZ = (m: THREE.Mesh) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox!.max.z; };

describe('fixZFighting', () => {
  it('lifts a small panel whose face lies on a wall face, leaving the wall alone', () => {
    // Arrange: tường đỏ mặt trước ở z = 0; tấm 0,4 m mặt trước cũng ở z = 0 (đúng kiểu khung ở tiệm ĐỒ BẠC)
    const root = new THREE.Group();
    const wall = box(4, 3, 0.2, 0, 1.5, -0.1, 0xaa2222);
    const panel = box(0.4, 0.6, 0.05, 0, 1.5, -0.025, 0xcccccc);
    root.add(wall, panel);

    // Act
    const n = fixZFighting(root);

    // Assert
    expect(n).toBeGreaterThan(0);
    expect(maxZ(panel)).toBeCloseTo(ZFIGHT.lift, 5);
    expect(maxZ(wall)).toBeCloseTo(0, 5);
  });

  it('keeps a sign in front of a board that gets lifted to the same depth (biển quán ở Thủ Đô, Thành Phố)', () => {
    // Arrange: bảng gỗ trùng mặt tường nên bị đẩy ra một nấc; tấm biển có polygonOffset vốn đứng trước bảng đúng một nấc
    const root = new THREE.Group();
    const wall = box(4, 3, 0.2, 0, 1.5, -0.1, 0xaa2222), board = box(1, 1, 0.05, 0, 1.5, -0.025, 0x775533);
    const sign = box(0.9, 0.9, 0.02, 0, 1.5, ZFIGHT.lift - 0.01, 0xffffff, new THREE.MeshStandardMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 }));
    root.add(wall, board, sign);

    // Act
    fixZFighting(root);

    // Assert
    expect(maxZ(board)).toBeCloseTo(ZFIGHT.lift, 5);
    expect(maxZ(sign)).toBeGreaterThan(maxZ(board) + ZFIGHT.planeTol);
  });

  it('puts a face nudged only by polygonOffsetUnits in front, even when it is the larger one (đồ gắn tường Cung Đình)', () => {
    // Arrange: tấm to dán lên mặt hộp nhỏ hơn; vật liệu chỉ đẩy một khoảng cố định (Factor = 0)
    const root = new THREE.Group();
    const small = box(1, 1, 0.2, 0, 1.5, -0.1, 0xaa2222);
    const sheet = box(2, 2, 0.05, 0, 1.5, -0.025, 0xcccccc, new THREE.MeshStandardMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8 }));
    root.add(small, sheet);

    // Act
    fixZFighting(root);

    // Assert
    expect(maxZ(sheet)).toBeCloseTo(ZFIGHT.lift, 5);
    expect(maxZ(small)).toBeCloseTo(0, 5);
  });

  it('separates three stacked faces from each other, not only from the largest', () => {
    // Arrange: tường, bảng, nhãn cùng mặt trước z = 0 (hai mái bạt gối nhau ở chợ: cùng bị đẩy một nấc nên vẫn trùng)
    const root = new THREE.Group();
    const wall = box(4, 3, 0.2, 0, 1.5, -0.1, 0xaa2222), board = box(1, 1, 0.05, 0, 1.5, -0.025, 0xcccccc), label = box(0.3, 0.3, 0.04, 0, 1.5, -0.02, 0x2222aa);
    root.add(wall, board, label);

    // Act
    fixZFighting(root);

    // Assert
    expect(maxZ(wall)).toBeCloseTo(0, 5);
    expect(maxZ(board)).toBeCloseTo(ZFIGHT.lift, 5);
    expect(maxZ(label)).toBeCloseTo(ZFIGHT.lift * 2, 5);
  });

  it('lifts the smaller object even when the wall is cut into triangles smaller than the panel', () => {
    // Arrange: tường chia lưới 40×30 ô (tam giác 0,005 m²) dưới tấm 1 m² một khối
    const root = new THREE.Group();
    const wallGeo = new THREE.BoxGeometry(4, 3, 0.2, 40, 30, 1);
    wallGeo.translate(0, 1.5, -0.1);
    const wall = new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ color: 0xaa2222 }));
    const panel = box(1, 1, 0.05, 0, 1.5, -0.025, 0xcccccc);
    root.add(wall, panel);

    // Act
    fixZFighting(root);

    // Assert
    expect(maxZ(panel)).toBeCloseTo(ZFIGHT.lift, 5);
    expect(maxZ(wall)).toBeCloseTo(0, 5);
  });

  it('leaves coplanar faces of the same colour and material untouched', () => {
    // Arrange
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true });
    const wall = box(4, 3, 0.2, 0, 1.5, -0.1, 0x888888, mat);
    const panel = box(0.4, 0.6, 0.05, 0, 1.5, -0.025, 0x888888, mat);
    root.add(wall, panel);

    // Act
    const n = fixZFighting(root);

    // Assert
    expect(n).toBe(0);
    expect(maxZ(panel)).toBeCloseTo(0, 5);
  });

  it('leaves faces that only touch along an edge untouched', () => {
    // Arrange: hai tấm cạnh nhau cùng mặt phẳng, chung mép x = 0
    const root = new THREE.Group();
    const a = box(1, 1, 0.1, -0.5, 0.5, -0.05, 0xaa2222);
    const b = box(1, 1, 0.1, 0.5, 0.5, -0.05, 0x2222aa);
    root.add(a, b);

    // Act
    const n = fixZFighting(root);

    // Assert
    expect(n).toBe(0);
  });

  it('leaves faces already a centimetre apart untouched', () => {
    // Arrange
    const root = new THREE.Group();
    const wall = box(4, 3, 0.2, 0, 1.5, -0.1, 0xaa2222);
    const panel = box(0.4, 0.6, 0.05, 0, 1.5, -0.025 + 0.01, 0xcccccc);
    root.add(wall, panel);

    // Act
    const n = fixZFighting(root);

    // Assert
    expect(n).toBe(0);
  });

  it('does nothing on a second run over the same meshes', () => {
    // Arrange
    const root = new THREE.Group();
    root.add(box(4, 3, 0.2, 0, 1.5, -0.1, 0xaa2222), box(0.4, 0.6, 0.05, 0, 1.5, -0.025, 0xcccccc));
    fixZFighting(root);

    // Act
    const n = fixZFighting(root);

    // Assert
    expect(n).toBe(0);
  });

  it('lifts by the world distance when the mesh is scaled', () => {
    // Arrange: tấm có tọa độ cục bộ ×100 và nút thu nhỏ 0,01 (như tọa độ nén của file .glb)
    const root = new THREE.Group();
    const wall = box(4, 3, 0.2, 0, 1.5, -0.1, 0xaa2222);
    const panel = box(40, 60, 5, 0, 150, -2.5, 0xcccccc);
    panel.scale.setScalar(0.01);
    root.add(wall, panel);

    // Act
    fixZFighting(root);

    // Assert
    expect(maxZ(panel) * 0.01).toBeCloseTo(ZFIGHT.lift, 5);
  });

  it('separates the top and bottom faces of a double-sided leaf', () => {
    // Arrange: lá phẳng ở y = 0,34, mặt trên xanh sáng, mặt dưới xanh tối, chung độ cao (như lá sen Huế)
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(0.6, 0.6).rotateX(-Math.PI / 2).translate(0, 0.34, 0);
    const top = new THREE.Mesh(geo, mat);
    const bottom = new THREE.Mesh(geo.clone().rotateX(Math.PI).translate(0, 0.68, 0), mat);
    for (const [m, c] of [[top, 0x6fae4f], [bottom, 0x2f5a22]] as const) {
      const col = new THREE.Color(c), a = new Float32Array(m.geometry.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) { a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; }
      m.geometry.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    root.add(top, bottom);

    // Act
    fixZFighting(root);

    // Assert: mặt trên lên, mặt dưới xuống, cách nhau đúng `lift`
    top.geometry.computeBoundingBox(); bottom.geometry.computeBoundingBox();
    expect(top.geometry.boundingBox!.min.y).toBeCloseTo(0.34 + ZFIGHT.lift / 2, 5);
    expect(bottom.geometry.boundingBox!.max.y).toBeCloseTo(0.34 - ZFIGHT.lift / 2, 5);
  });

  it('sinks the underside of a block and keeps the paving tile below it level with its neighbours (vạch sáng quanh khối che Phố Biển)', () => {
    // Arrange: nền lát 3 x 3 ô 2 m, mỗi ô rời; khối 1,4 m đứng giữa, đáy đúng mặt nền
    const root = new THREE.Group(), paving = new THREE.MeshStandardMaterial({ color: 0x777777, side: THREE.DoubleSide });
    const tiles = [-2, 0, 2].flatMap((x) => [-2, 0, 2].map((z) => new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2).translate(x, 4, z), paving)));
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2, 1.4).translate(0, 5, 0), new THREE.MeshStandardMaterial({ color: 0xd0d0d0, side: THREE.DoubleSide }));
    root.add(...tiles, block);

    // Act
    fixZFighting(root);

    // Assert
    for (const t of tiles) { t.geometry.computeBoundingBox(); expect(t.geometry.boundingBox!.max.y).toBe(4); }
    block.geometry.computeBoundingBox();
    expect(block.geometry.boundingBox!.min.y).toBeCloseTo(4 - ZFIGHT.lift, 5);
  });

  it('leaves back-to-back faces alone when the material draws only the front side', () => {
    // Arrange
    const root = new THREE.Group();
    const geo = new THREE.PlaneGeometry(0.6, 0.6).rotateX(-Math.PI / 2).translate(0, 0.34, 0);
    const top = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x6fae4f }));
    const bottom = new THREE.Mesh(geo.clone().rotateX(Math.PI).translate(0, 0.68, 0), new THREE.MeshStandardMaterial({ color: 0x2f5a22 }));
    root.add(top, bottom);

    // Act
    const n = fixZFighting(root);

    // Assert
    expect(n).toBe(0);
  });
});

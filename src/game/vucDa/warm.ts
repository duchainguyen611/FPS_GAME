import * as THREE from 'three';

/**
 * Mồi vẽ nháp lúc màn chờ còn che: tam giác tí hon mang đúng kiểu vật liệu sẽ gặp trong trận, để card dịch xong shader
 * trước khi vào chơi. Thiếu thì lần đầu vật thật hiện ra (con quái đầu tiên ra chiêu, bước sang sân mới) khựng một nhịp.
 */
const speck = () => {
  const g = new THREE.BufferGeometry(), f = (n: number) => new THREE.Float32BufferAttribute(new Array(n).fill(0), n / 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.01, 0, 0, 0, 0, 0.01], 3)); g.setAttribute('color', f(9)); g.setAttribute('uv', f(6)); return g;
};
const quiet = <T extends THREE.Mesh>(m: T) => { m.name = 'moi-ve-nhap'; m.frustumCulled = false; m.userData.noBulletHoles = true; return m; };

/** Vạch báo và màn sáng quanh vùng đánh: lưới thật chỉ có khi đòn hiện ra. `more`: vật liệu khác cũng chưa có lưới nào trong cảnh. */
export function paintSeeds(more: THREE.Material[]): THREE.Mesh[] {
  const g = speck(), flat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true });
  return [flat, new THREE.MeshBasicMaterial({ transparent: true, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), ...more].map((m) => quiet(new THREE.Mesh(g, m)));
}

/**
 * Đủ các biến thể của shader đổ bóng: có ảnh hay không × một hay hai mặt × lưới thường, nhân bản, nhân bản có màu từng mảnh.
 * Lệnh dịch sẵn của Three bỏ qua lượt bóng. Nó lại dùng chung một vật liệu bóng cho mọi vật và chỉ chọn lại shader khi vật kế tiếp
 * khác KIỂU LƯỚI, không xét mặt và ảnh; nên phải vẽ liền nhau theo đúng thứ tự dưới đây, lặp lại tấm đầu ở cuối.
 * Nằm ở lớp chỉ camera đổ bóng thấy (`SELF_LAYER` trong game.ts).
 */
export function shadeSeeds(layer: number): THREE.Mesh[] {
  const g = speck(), out: THREE.Mesh[] = [], map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); map.needsUpdate = true;
  const kinds = (m: THREE.Material) => { const one = new THREE.InstancedMesh(g, m, 1), hued = new THREE.InstancedMesh(g, m, 1); hued.setColorAt(0, new THREE.Color(1, 1, 1)); return [new THREE.Mesh(g, m), one, hued]; };
  let first: THREE.Material | null = null;
  for (const tex of [null, map]) for (const side of [THREE.DoubleSide, THREE.FrontSide]) { const m = new THREE.MeshBasicMaterial({ map: tex, side }); first ??= m; out.push(...kinds(m)); }
  out.push(new THREE.Mesh(g, first!));
  for (const m of out) { quiet(m).castShadow = true; m.layers.set(layer); } return out;
}

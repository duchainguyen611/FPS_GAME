import * as THREE from 'three';
import { type Clay, type Rig, ramp } from './ngo_khung';

const silver = 0xd5f2ff, cobalt = 0x203873, steel = 0x6586b4;
const gold = 0xefbd65, brass = 0xa6652a, black = 0x241b25, red = 0xb81826;
const sides = [-1, 1] as const;

/** Giáp gắn vào khớp sẵn có để chân, đầu và cổ vẫn tự do khi đổi thế đánh. */
export function forge(rig: Rig, metal: Clay, sparks: Clay) {
  rig.bone('giapBac', [0, 2.71, -1.78], 'chest');
  rig.bone('muVang', [0, 4.43, -2.94], 'headM');
  const chest = metal.on('giapBac'), rune = sparks.on('giapBac');
  // Yếm bạc ba lớp chồng, gân chữ V bọc quanh sườn.
  for (let i = 0; i < 3; i++) {
    const w = 1.08 - i * 0.19, y = 3.05 - i * 0.338;
    chest.patch((u, v) => {
      const x = u * 2 - 1;
      return new THREE.Vector3(w * x, y - 0.443 * v - 0.372 * (1 - Math.abs(x)), -2.467 + 0.485 * x * x + i * 0.091 - 0.079 * v);
    }, 10, 3, (_, v) => v < 0.58 ? cobalt : steel, { inside: [0, 2.65, -1.14], rim: silver, rimR: 0.048, t: 0.087, back: cobalt });
  }
  chest.put(new THREE.OctahedronGeometry(0.34), silver, [0, 2.321, -2.51], [0, 0, 0], [0.8, 1.47, 0.46]);
  rune.put(new THREE.OctahedronGeometry(0.26), 0xffffff, [0, 2.321, -2.58], [0, 0, 0], [0.75, 1.46, 0.433]);
  // Trán giáp bạc, ngọc hình thoi. Thu vào trước khi mũ pha cuối trồi lên.
  rig.bone('tranBac', [0, 4.431, -3.235], 'headM');
  const circlet = metal.on('tranBac');
  circlet.put(new THREE.OctahedronGeometry(0.217), silver, [0, 4.528, -3.463], [0, 0, 0], [0.873, 1.563, 0.651]);
  sparks.on('tranBac').put(new THREE.OctahedronGeometry(0.17), 0xffffff, [0, 4.549, -3.548], [0, 0, 0], [0.62, 1.258, 0.43]);
  const helm = metal.on('muVang');
  // Mũ chiến áp sát trán, chừa hai mắt và đường há hàm.
  helm.patch((u, v) => {
    const x = u * 2 - 1;
    return new THREE.Vector3(x * (0.62 + 0.185 * v), 4.21 + 0.496 * v + 0.264 * Math.abs(x), -3.751 + 0.646 * v + x * x * 0.344);
  }, 10, 4, (_, v) => v < 0.218 ? brass : black, { inside: [0, 4, -2.8], rim: gold, rimR: 0.048, t: 0.072, back: black });
  helm.put(new THREE.OctahedronGeometry(0.255), gold, [0, 4.62, -3.495], [0, 0, 0], [0.77, 1.5, 0.72]);
  helm.put(new THREE.OctahedronGeometry(0.153), red, [0, 4.63, -3.624], [0, 0, 0], [0.67, 1.32, 0.68]);
  for (const k of sides) {
    const side = k < 0 ? 'L' : 'R';
    rig.bone('ta' + side, [k * 1.04, 3.19, -1.14], 'chest');
    circlet.sweep(ramp(steel, silver, steel), [[k * 0.08, 4.451, -3.527, 0.082],
      [k * 0.352, 4.541, -3.424, 0.099], [k * 0.612, 4.699, -3.051, 0.083],
      [k * 0.85, 4.736, -2.725, 0.003]], [0, 1, 0], 7, 3);
    const skirt = metal.on('ta' + side);
    helm.sweep(ramp(brass, gold, 0xffe6a4), [[k * 0.129, 4.49, -3.479, 0.083],
      [k * 0.512, 4.637, -3.246, 0.134], [k * 0.811, 4.85, -3.081, 0.115],
      [k * 1.01, 5.14, -2.89, 0.082], [k * 1.055, 5.511, -2.691, 0.003]], [0, 1, 0], 9, 3, 0.124);
    // Pha hai có hai dải lụa chàm và các mũi giáp bạc vút ra sau.
    for (let i = 0; i < 2; i++) {
      const x = 1.83 + i * 0.43, y = 2.14 - i * 0.63;
      chest.sweep(i ? cobalt : 0x2266a6, [[k * 1.21, 3.02, -1.45, 0.226, 0.085],
        [k * x, 2.61, -0.856, 0.263, 0.071], [k * (x + 0.312), y, 0.28, 0.205, 0.039],
        [k * (x + 0.45), y + 0.13, 1.446, 0.109, 0.03], [k * (x + 0.79), y - 0.2, 2.321, 0.004]], [0, 1, 0], 8, 3, 0.15);
    }
    // Lam giáp đen viền vàng trên nền áo trận đỏ, xích vòng từ gông ra sau lưng.
    for (let i = 0; i < 5; i++) {
      const f = i / 4, x = 1.661 + f * 0.654;
      skirt.sweep(i % 2 ? 0x7b1022 : red, [[k * 0.936, 3.54, -1.212 + f, 0.289, 0.15],
        [k * x, 2.771, -1.287 + f * 1.932, 0.48, 0.135], [k * (x + 0.562), 1.906, -1.03 + f * 2.46, 0.452, 0.122],
        [k * (x + 0.593 + f * 0.844), 0.841 + f, -0.641 + f * 3.14, 0.213, 0.054],
        [k * (x + 0.792 + f * 1.261), 0.39 + f * 1.08, -0.431 + f * 4.12, 0.004]], [0, 0.15, 1], 9, 3, 0.218);
    }
    for (let i = 0; i < 3; i++) {
      skirt.patch((u, v) => {
        const x = Math.sin(u * Math.PI);
        return new THREE.Vector3(k * (1.291 + 0.778 * x + v * 0.245 + i * 0.12),
          3.29 - i * 0.285 - v * (0.384 + 0.298 * x), -2.018 + u * 2.32);
      }, 8, 3, (_, v) => v < 0.62 ? black : 0x5e2625, { inside: [0, 2.8, -1], rim: gold, rimR: 0.048, t: 0.09, back: black });
    }
    skirt.links([[k * 1.208, 2.82, -2.08], [k * 1.934, 2.15, -1.972],
      [k * 2.738, 1.95, -0.76], [k * 2.6, 2.71, 0.55], [k * 1.012, 3.246, 1.041]], 0.169, 0.058, brass);
    // Trụ giáp chân trước theo cẳng chân khi nhảy.
    const x = k * 1.0;
    rig.bone('giapChan' + side, [x, 1.15, -0.967], k < 0 ? 'a1' : 'b1');
    const guard = metal.on('giapChan' + side);
    for (let i = 0; i < 2; i++) {
      guard.patch((u, v) => {
        const a = (u - 0.5) * 4.2;
        return new THREE.Vector3(x + Math.sin(a) * 0.429, 0.84 + i * 0.369 + 0.35 * v - 0.184 * Math.cos(a),
          -1.073 - Math.cos(a) * 0.493 + i * 0.085);
      }, 9, 2, i ? cobalt : steel, { inside: [x, 1.1, -0.986], rim: silver, rimR: 0.04, t: 0.062, back: cobalt });
    }
    rig.bone('ung' + side, [x, 1.15, -0.967], k < 0 ? 'a1' : 'b1');
    const shin = metal.on('ung' + side);
    shin.patch((u, v) => {
      const a = (u - 0.5) * 3.94, r = 0.421 + v * 0.081;
      return new THREE.Vector3(x + Math.sin(a) * r, 0.652 + (0.61 + 0.332 * Math.cos(a)) * v,
        -1.062 + 0.167 * v - Math.cos(a) * r);
    }, 10, 4, (_, v) => v < 0.31 ? 0x641c24 : black, { inside: [x, 1.1, -0.986], rim: gold, rimR: 0.041, t: 0.063, back: brass });
    shin.put(new THREE.OctahedronGeometry(0.19), gold, [x, 1.127, -1.451], [0, 0, 0], [0.682, 1.545, 0.384]);
    // Nửa phù hiệu trên mỗi nắp tụ. Khi mở, cả hoa văn đi theo nắp.
    const cap = metal.on('cap' + side);
    for (let i = 0; i < 2; i++) {
      const r = i ? 0.46 : 0.315;
      cap.wire(Array.from({ length: 11 }, (_, j) => {
        const a = (j / 10) * Math.PI;
        return new THREE.Vector3(k * Math.sin(a) * r, 2.124 + Math.cos(a) * r, -2.57 + i * 0.037);
      }), 0.026, gold, 5);
    }
    cap.sweep(gold, [[k * 0.018, 2.412, -2.56, 0.034], [k * 0.223, 2.149, -2.609, 0.085],
      [k * 0.018, 1.858, -2.575, 0.018]], [0, 0, 1], 6, 2);
  }
}

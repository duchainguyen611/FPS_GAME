import * as THREE from 'three';
import { hash } from '../../../world/saPa/kit';
import type { armorCarving } from '../models';
import { joint, type XYZ } from '../sculpt';

type Chisel = ReturnType<typeof armorCarving>;
type Part = InstanceType<Chisel>;
const COAL = 0x211d26, FUR = 0x37313a, SILVER = 0x453943, GUM = 0x792b32, INK = 0x160e18;
const BRASS = 0xe69736, BONE = 0xeec9a0, ROOT = 0x8c4726;
const X: XYZ = [1, 0, 0], Y: XYZ = [0, 1, 0], Z: XYZ = [0, 0, 1];

function oval(p: Part, color: number, at: XYZ, size: XYZ, roll = 0, yaw = 0) {
  p.add(new THREE.SphereGeometry(1, 16, 10).scale(...size).rotateZ(roll).rotateY(yaw).translate(...at), color);
}

/** Đầu quay cùng hai nanh. Hàm, lợi dưới, lưỡi và chòm râu quay quanh bản lề bên trong má. */
export function dauThietTru(C: Chisel, eyes: THREE.MeshBasicMaterial) {
  const skull = new C(), lower = new C(), fire = new C();
  skull.sweep(FUR, [[0, 0, 0.89, 0.15], [0, 0.12, 0.25, 1.22, 1.36], [0, 0.04, -0.71, 1.15, 1.12],
    [0, -0.04, -1.18, 0.89, 0.73], [0, -0.23, -1.65, 0.61, 0.44], [0, -0.27, -2.12, 0.51, 0.33]], X, 18, 4, 0.04);
  // Bờm chính hất từ trán lên gáy. Mỗi lọn có gân nổi và ngọn tách.
  for (let row = 0; row < 3; row++) for (let i = -4; i <= 4; i++) {
    const x = i * 0.245 + (row % 2) * 0.07, f = Math.abs(x), j = hash(i, row, 23);
    const y = 0.43 + row * 0.39 - f * f * 0.54, z = -1.37 + f * 0.52 + row * 0.46;
    const rise = 1.03 + j * 0.41 - 0.24 * row;
    skull.sweep(j > 0.65 ? SILVER : FUR, [[x * 0.63, y, z, 0.15, 0.1], [x * 0.93, y + 0.46, z + 0.23, 0.33, 0.22],
      [x * 1.17, y + rise * 0.78, z + 0.63, 0.19, 0.13], [x * 1.23 + 0.23 * (j - 0.6), y + rise, z + 1.02 + j * 0.37, 0.005]], X, 10, 3, 0.22);
  }

  // Tách lọn nhỏ bên ngoài bờm chính, từ chỏm đầu tới cổ.
  for (let i = 0; i < 38; i++) {
    const k = i % 2 ? 1 : -1, u = hash(i, 18), v = hash(i, 31), x = k * (0.03 + u * 1.09);
    const y = 0.71 - u * u * 0.53 + v * 0.56, z = -1.46 + 0.52 * u + 0.67 * v;
    skull.sweep(i % 3 ? 0x463842 : 0x66515a, [[x * 0.5, y - 0.29, z + 0.15, 0.062], [x * 0.83, y, z, 0.129, 0.078],
      [x * 1.07, y + 0.49, z + 0.21, 0.15, 0.105], [x * 1.21, y + 0.94, z + 0.56, 0.081],
      [x * 1.27 + k * 0.22 * v, y + 1.02 + 0.37 * hash(i, 30), z + 1.06, 0.003]], X, 7, 2, 0.23);
  }
  // Họng nằm trong sọ, lưỡi theo cằm khi há miệng.
  oval(skull, 0x1e0812, [0, -0.76, -1.13], [0.56, 0.62, 0.456]);
  oval(skull, GUM, [0, -0.602, -1.77], [0.525, 0.135, 0.54]);
  lower.sweep(COAL, [[0, -0.5, -0.53, 0.41], [0, -0.8, -1.23, 0.67, 0.32],
    [0, -0.99, -1.83, 0.52, 0.19], [0, -0.955, -2.14, 0.41, 0.15], [0, -0.91, -2.26, 0.01]], X, 16);
  oval(lower, GUM, [0, -0.868, -1.83], [0.5, 0.106, 0.46]);
  lower.sweep(0x8f2835, [[0, -0.63, -1.03, 0.33, 0.15], [0, -0.643, -1.45, 0.325, 0.135],
    [0, -0.709, -1.86, 0.29, 0.115], [0, -0.719, -2.043, 0.169, 0.078], [0, -0.719, -2.08, 0.01]], X, 14);
  lower.sweep(GUM, [[0, -0.52, -1.34, 0.02], [0, -0.54, -1.58, 0.022], [0, -0.61, -1.95, 0.002]]);
  for (let h = -4; h <= 4; h++) {
    const x = h * 0.093, y = Math.abs(x);
    lower.sweep(h % 2 ? FUR : SILVER, [[x, -1, -2.03 + y, 0.105], [x * 1.1, -1.18, -1.98 + y, 0.114],
      [x * 1.2, -1.51 + 0.62 * y + 0.12 * hash(h, 12), -1.79 + y, 0.004]], X, 7, 2, 0.16);
  }
  // Mõm dẹt, hai vành mũi nghiêng và rãnh giữa.
  oval(skull, 0x6d4146, [0, -0.256, -1.98], [0.639, 0.407, 0.436]);
  oval(skull, 0x95444c, [0, -0.254, -2.278], [0.61, 0.373, 0.224]);
  skull.sweep(0x622532, [[0, -0.6, -2.32, 0.004], [0, -0.49, -2.455, 0.017], [0, -0.13, -2.49, 0.001]], X);
  for (let i = 0; i < 3; i++) {
    const z = -1.46 - i * 0.18, y = 0.272 - i * 0.082;
    skull.sweep(0x674e54, [[-0.54, y - 0.29, z, 0.02], [-0.32, y - 0.05, z - 0.03, 0.088], [0, y, z, 0.114],
      [0.32, y - 0.05, z - 0.03, 0.088], [0.54, y - 0.29, z, 0.02]], Y, 9, 3, 0.06);
  }
  eyes.vertexColors = true;
  for (const k of [-1, 1]) {
    oval(skull, 0x240f18, [k * 0.263, -0.249, -2.486], [0.134, 0.196, 0.028], k * 0.53, -k * 0.22);
    skull.add(new THREE.TorusGeometry(1, 0.222, 8, 18).scale(0.151, 0.213, 0.23).rotateZ(k * 0.53)
      .rotateY(-k * 0.22).translate(k * 0.263, -0.249, -2.478), 0x96454b);
    // Gò má vuốt xéo lên đuôi mắt.
    oval(skull, FUR, [k * 0.756, -0.278, -1.13], [0.503, 0.602, 0.56], -k * 0.23);
    for (let i = 0; i < 9; i++) {
      const j = hash(i, 23), y = 0.508 - i * 0.19 + 0.12 * (j - 0.5), len = 0.58 + j * 0.42;
      skull.sweep(i % 3 ? FUR : SILVER, [[k * 0.84, y, -1.142, 0.21], [k * 1.15, y + 0.04, -0.81, 0.31, 0.26],
        [k * 1.435, y + y * 0.26, -0.49, 0.206], [k * (1.21 + len * 0.63), y + y * 0.41 - 0.53 + j * 0.65, 0.03 + j * 0.53, 0.006]], Y, 10, 3, 0.24);
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.041 - 0.155 * i;
      skull.sweep(i === 1 ? 0x5c4950 : FUR, [[k * 0.35, y - 0.26, -1.87, 0.05], [k * 0.64, y - 0.08, -1.586, 0.139],
        [k * 1.01, y, -1.413, 0.126], [k * 1.442, y + 0.17 - 0.14 * i, -1.045, 0.004]], Y, 9, 3, 0.17);
    }
    // Tai nhọn có vành kép. Hốc mắt vát về phía sống mũi.
    skull.sweep(FUR, [[k * 0.78, 0.48, -0.68, 0.33], [k * 1.032, 0.885, -0.767, 0.386, 0.23],
      [k * 1.32, 1.23, -0.693, 0.226, 0.143], [k * 1.69, 1.58, -0.475, 0.004]], X, 12, 3, 0.12);
    skull.sweep(0x713941, [[k * 0.93, 0.69, -0.89, 0.049], [k * 1.086, 0.973, -0.973, 0.238, 0.075],
      [k * 1.336, 1.24, -0.815, 0.114, 0.045], [k * 1.61, 1.51, -0.582, 0.001]], X, 9);
    const angle = k * 0.44;
    oval(skull, INK, [k * 0.62, 0.251, -1.395], [0.394, 0.221, 0.171], angle, -angle);
    oval(fire, 0xff2507, [k * 0.618, 0.238, -1.514], [0.208, 0.101, 0.079], angle, -angle);
    oval(fire, 0xfff8b5, [k * 0.597, 0.239, -1.587], [0.058, 0.076, 0.027], angle, -angle);
    skull.sweep(FUR, [[k * 0.097, 0.32, -1.52, 0.09], [k * 0.348, 0.338, -1.556, 0.201, 0.168],
      [k * 0.757, 0.592, -1.324, 0.263, 0.33], [k * 1.096, 0.849, -1.071, 0.184], [k * 1.354, 1.267, -0.972, 0.004]], Y, 12, 4, 0.13);
    skull.sweep(SILVER, [[k * 0.234, 0.347, -1.69, 0.012], [k * 0.428, 0.417, -1.691, 0.073],
      [k * 0.709, 0.629, -1.622, 0.079], [k * 1.07, 0.912, -1.156, 0.002]], Y, 8, 3, 0.12);
    // Răng cửa ngắn, hai cặp răng nanh so le.
    for (let i = 0; i < 5; i++) {
      const x = k * (0.054 + i * 0.092), z = -2.175 + x * x * 0.85, h = i === 4 ? 0.368 : 0.15 - i * 0.009;
      skull.sweep(t => t < 0.3 ? 0xbd8051 : BONE, [[x, -0.56, z, 0.079], [x, -0.69, z, 0.064], [x * 0.91, -0.61 - h, z + 0.073, 0.006]], X, 8, 3);
      lower.sweep(BONE, [[x * 0.88, -0.921, z - 0.014, 0.066], [x * 0.9, -0.821, z - 0.023, 0.05],
        [x * 1.03, -0.87 + h * 0.86, z - 0.025, 0.004]], X, 8, 3);
    }
    lower.sweep(0xb05350, [[k * 0.47, -0.59, -1.2, 0.078], [k * 0.524, -0.729, -1.58, 0.071],
      [k * 0.463, -0.841, -1.983, 0.068], [k * 0.342, -0.891, -2.166, 0.067], [-k * 0.041, -0.903, -2.243, 0.068]]);
    // Vành đồng theo đúng độ cong của ngà. Phần tư cuối để trần, nhọn và sáng.
    skull.sweep(t => {
      if (t > 0.705) return t < 0.81 ? 0xe3b891 : BONE;
      const u = (t * 6.4) % 1;
      return u < 0.09 ? 0xffcc70 : u < 0.47 ? BRASS : u < 0.57 ? ROOT : 0x9d6344;
    }, [[k * 0.69, -0.51, -1.45, 0.327], [k * 0.921, -0.51, -1.53, 0.377], [k * 1.26, -0.435, -1.654, 0.34],
      [k * 1.611, -0.211, -1.789, 0.291], [k * 1.842, 0.191, -1.895, 0.233],
      [k * 1.832, 0.807, -1.942, 0.143], [k * 1.527, 1.403, -1.84, 0.005]], Y, 16, 10, 0.017);
    for (const [x, r, w, c] of [[0.767, 0.394, 0.071, ROOT], [0.873, 0.403, 0.058, BRASS], [0.987, 0.379, 0.042, ROOT]]) {
      skull.add(new THREE.TorusGeometry(r, w, 7, 20).rotateY(1.876 * k).translate(x * k, -0.509, -1.51 - (x - 0.844) * 0.39), c);
    }
    skull.sweep(t => t < 0.4 ? ROOT : 0xe8c59c, [[k * 0.67, -0.611, -1.627, 0.147], [k * 0.774, -0.963, -1.692, 0.13],
      [k * 0.956, -1.186, -1.727, 0.091], [k * 1.224, -1.298, -1.641, 0.003]], Z, 10, 4);
  }
  // Hai mép môi kéo giãn cùng bản lề. Giữ phần trong tối để tách nanh khỏi lưỡi.
  const membrane = new THREE.BufferGeometry();
  const sides = new THREE.BufferAttribute(new Float32Array(3 * 2 * 8 * 3), 3);
  membrane.setAttribute('position', sides.setUsage(THREE.DynamicDrawUsage));
  const index: number[] = [];
  for (const start of [0, 16, 32]) for (let i = start; i < start + 14; i += 2) {
    index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  membrane.setIndex(index);
  const lip = new THREE.Mesh(membrane, new THREE.MeshBasicMaterial({ color: 0x300e19, side: THREE.DoubleSide }));
  lip.frustumCulled = false; lip.userData.noBulletHoles = true;
  const chin = lower.mesh();
  chin.position.set(0, 0.54, 0.86);
  const jaw = joint([0, -0.54, -0.86], chin);
  const head = joint([0, 2.75, -2.1], skull.mesh(), fire.mesh(eyes), jaw);
  head.name = 'dauHoi'; jaw.name = 'hamHoi';
  head.add(lip);
  const gape = (angle: number) => {
    jaw.rotation.x = -angle;
    for (let i = 0; i <= 7; i++) {
      const a = (0.44 + angle) * i / 7 - 0.055, y = -Math.sin(a), z = -Math.cos(a);
      const reach = 1.09 - 0.201 * Math.sin(i * Math.PI / 7);
      for (let j = 0; j < 2; j++) {
        const n = j * 16 + i * 2, side = j ? 1 : -1;
        sides.setXYZ(n, side * 0.51, -0.54 + y * reach, -0.86 + z * reach);
        sides.setXYZ(n + 1, side * 0.53, -0.54 + y * 0.52, -0.86 + z * 0.52);
        sides.setXYZ(32 + i * 2 + j, side * 0.53, -0.54 + y * 0.54, -0.86 + z * 0.54);
      }
    }
    sides.needsUpdate = true;
  };
  gape(0);
  return { head, jaw, gape };
}

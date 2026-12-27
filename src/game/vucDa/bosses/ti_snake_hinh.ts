import * as THREE from 'three';
import { buou, dai, Khung, SIDES, tien, vong, type Bind } from './ty_rat_khung';
import { dau, mien, ngoc } from './ti_snake_dau';

export const DOT = 36, KHUC = 0.6, LINH = 14, LK = 0.55;
const GOLD = 0xbd873e, EDGE = 0xffdc8e, BRONZE = 0x73491e, JADE = 0x164638, DARK = 0x071c17;
const TAU = 2 * Math.PI;
const G: [number, number][] = [[0, 0.44], [1, 0.51], [3, 0.57], [6, 0.66], [9, 0.67], [12, 0.62], [15, 0.46], [18, 0.27], [20.6, 0.12], [21.6, 0.07]];
/** Bán kính thân cách đầu `s` mét. */
export const day = (s: number) => { for (let i = 1; i < G.length; i++) if (s <= G[i][0]) { const [a, r] = G[i - 1], [b, q] = G[i]; return r + ((q - r) * (s - a)) / (b - a); } return 0.07; };
const linh = (n: string, e: number): Bind => ({ ...Object.fromEntries(Array.from({ length: LINH }, (_, i) => [n + i, [e * 8, 0, i * LK] as [number, number, number]])), [n + 'H']: [e * 8, 0, 0], [n + 'J']: [e * 8, -0.21, -0.05, n + 'H'] });
export const BONES: Bind = {
  ...Object.fromEntries(Array.from({ length: DOT }, (_, i) => ['c' + i, [0, 0, i * KHUC] as [number, number, number]])),

  head: [0, 0.05, -0.1], jaw: [0, -0.16, -0.15, 'head'], hong: [0, -0.16, -0.15, 'head'],
  luoi: [0, -0.06, -0.79, 'jaw'], mu: [0, 0.51, -0.36, 'head'],
  bL: [0, 0, 0], bR: [0, 0, 0],
  y1: [0, 0, 0], y2: [0, 0, 0], y3: [0, 0, 0],
  ...linh('l', -1), ...linh('r', 1),
};

type Knot = [number, number, number, number, number?];
const knots = (n: number, fn: (u: number) => Knot) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));

/** Lưới liên tục dọc +Z, vảy gối lên nhau, tấm bụng sáng phía -Y. */
function than(k: Khung) {
  const shades = [0x164534, 0x245943, 0x123b31, 0x12392a, 0x1f5039, 0x103327, 0x1a493e];
  for (let i = 0; i < DOT; i++) {
    const z = i * KHUC, p = k.part('than', [i - 1, i, i + 1, i + 2].filter(j => j >= 0 && j < DOT).map(j => 'c' + j), { at: [0, 0, 0], r: 0.44 });
    p.sweep(DARK, knots(3, u => [0, 0, z + u * KHUC, day(z + u * KHUC)]), [1, 0, 0], 20, 1);
    const rows = i > 25 ? 2 : 3;
    for (let j = 0; j < rows; j++) {
      const row = i * 3 + j, h = KHUC / rows, t = z + h * j, R = day(t), N = i > 25 ? 7 : 13;
      const w = 4.75 / N;
      for (let q = 0; q < N; q++) {
        const a = (q - N / 2 + (row % 2 ? 0.25 : 0.75)) * w, x = Math.sin(a), y = Math.cos(a);
        const tip = (q * 17 + row * 11 + q * row) % 67 === 3;
        const col = tip ? GOLD : shades[(q * 19 + q * row + row * 3) % shades.length];
        const dr = day(t + h * 1.76) - R;
        p.scale(col, [x * R, y * R, t - 0.056], [x * dr, y * dr, h * 1.76], [x, y, 0], R * w * 0.694, R * 0.061);
      }
      p.sweep(u => u > 0.15 && u < 0.85 ? 0xc1ad74 : 0x827348, knots(8, u => {
        const a = (u - 0.5) * 1.88;
        return [Math.sin(a) * R, -Math.cos(a) * R, t + 0.055 * Math.cos(3 * a), h * 0.595, R * 0.083];
      }), [0, 0, 1], 6, 1);
    }
    if ([10, 16, 23, 29].includes(i)) {
      const r = day(z + 0.26) * 1.105;
      dai(p, j => j === 2 ? BRONZE : EDGE, [0, 0, z + 0.26], [0, 0, 1], r, 0.22, 0.037, 24);
      p.sweep(GOLD, knots(48, u => [(r + 0.055) * Math.sin(u * TAU), (r + 0.055) * Math.cos(u * TAU),
        z + 0.26 + 0.07 * Math.cos(u * TAU * 9), 0.023]), [0, 0, 1], 5, 1);
    }
  }
  const tip = k.part('than', 'c35');
  tip.sweep(JADE, [[0, 0, 0.4, 0.095], [0, 0, 0.8, 0.072], [0, 0.057, 1.25, 0.004]], [1, 0, 0], 9, 3);
}

/** Mang khum hai bên gáy. Viền đồng, đường thêu và hạt châu đều lấy tọa độ từ cùng mặt cong. */
function mang(k: Khung, d: number) {
  const s = k.part('than', d < 0 ? 'bL' : 'bR');
  const point = (a: number, u: number, depth: number, r: number): Knot => {
    const w = 0.56 + 1.39 * Math.sin(a) + 0.19 * Math.sin(2 * a);
    const y = 1.19 * Math.cos(a) - 0.29 * u + 0.14 * Math.sin(a * 3) * u;
    return [d * (0.13 + w * u), y, 0.22 * Math.sin(2.8 * u) - 0.31 * u * u + 0.12 * y + depth, r];
  };
  const shell = (a: number, u: number, z: number) => {
    const [x, y, f] = point(a, u, z, 0); return new THREE.Vector3(x, y, f);
  };
  for (const face of SIDES) {
    const geo = new THREE.BufferGeometry(), pos: number[] = [], indices: number[] = [];
    for (let i = 0; i <= 24; i++) for (let j = 0; j <= 12; j++) {
      const a = Math.PI * i / 24, u = j / 12, v = shell(a, u, face * (0.044 + 0.024 * Math.cos(14 * a) * u));
      pos.push(v.x, v.y, v.z);
      if (!i || !j) continue;
      const n = i * 13 + j;
      if (d * face < 0) indices.push(n - 14, n - 13, n, n, n - 1, n - 14);
      else indices.push(n, n - 13, n - 14, n - 14, n - 1, n);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(indices);
    s.add(geo, face < 0 ? 0x0e2a23 : JADE);
  }
  for (let i = 1; i < 12; i++) for (let j = 1; j < 7; j++) {
    const a = i * Math.PI / 13, u = 0.11 + 0.124 * j + (i % 2) * 0.056;
    const [x, y, z] = point(a, u, -0.061, 0);
    s.scale((i + j) % 3 ? 0x0d251f : 0x13382e, [x, y, z], [-d * 0.042, -0.326, -0.042], [-d * 0.23, 0, -1], 0.145, 0.023);
  }
  for (const u of [0.93, 1]) s.sweep(u === 1 ? GOLD : EDGE, knots(30, t => point(t * Math.PI, u, -0.052, u === 1 ? 0.058 : 0.017)), [0, 0, 1], 7, 1);
  // Viền chạy về sát cổ ở mép trên và mép dưới của mang.
  for (const a of [0, Math.PI]) s.sweep(GOLD, knots(12, u => point(a, u, -0.062, 0.042)), [0, 1, 0], 6, 1);
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * (i + 0.42) / 14;
    const [x, y, z] = point(a, 0.979, -0.115, 0);
    buou(s, EDGE, [x, y, z], [0.034, 0.034, 0.026], [0, 0, 0], 6);
  }
  // Đôi rắn vàng uốn hình chữ S, thân có sống vảy và vây nhọn như nét thêu trong tranh.
  const motif = (t: number, offset: number, r: number) => point(0.69 + 1.79 * t, 0.626 + 0.162 * Math.sin(t * TAU - 0.45) + offset, -0.155, r);
  s.sweep(GOLD, knots(30, t => motif(t, 0, 0.064 * (1 - t * t) + 0.004)), [0, 0, 1], 6, 1);
  s.sweep(EDGE, knots(30, t => motif(t, 0.062 * (1 - t), 0.016)), [0, 0, 1], 5, 1);
  for (let i = 0; i < 11; i++) {
    const t = i * 0.077 + 0.07;
    s.sweep(0xe0a648, [motif(t, 0, 0.03), motif(t - 0.078, -0.107, 0.002)], [0, 0, 1], 5, 1);
  }
  const [x, y, z] = motif(0, 0, 0);
  buou(s, GOLD, [x - d * 0.066, y, z], [0.155, 0.079, 0.061], [0, 0, d * 0.2], 10);
  buou(s, EDGE, [x - d * 0.113, y + 0.02, z - 0.057], [0.025, 0.026, 0.02], [0, 0, 0], 6);
  for (const a of [1.6, 2.13, 2.61]) {
    const [x, y, z] = point(a, 1, -0.06, 0);
    vong(s, GOLD, 0.073, 0.019, [x, y - 0.07, z], [0, 0, 1], 12, 5);
    ngoc(s, x, y - 0.31, z, a === 1.6 ? 0.108 : 0.087);
  }
}

/** Ống nọc, ba phiến bụng và mắt dọc nằm giữa các hộp điểm yếu. */
function nguc(k: Khung) {
  for (let i = 1; i <= 3; i++) {
    const id = 'y' + i, s = k.part(id, id), hot = k.part(id + 'hot', id, { light: 'yeu' + i });
    const r = i === 1 ? 0.185 : 0.325;
    if (i > 1) {
      dai(s, j => j === 2 ? BRONZE : EDGE, [0, 0, 0], [0, 1, 0], 0.6, 0.197, 0.04, 24);
      for (const d of SIDES) {
        s.sweep(GOLD, [[0, 0.535, -0.65, 0.038], [d * 0.268, 0.328, -0.677, 0.056],
          [d * 0.54, 0.17, -0.434, 0.053], [d * 0.64, 0.07, -0.075, 0.029]], [0, 1, 0], 7, 3);
        vong(s, EDGE, 0.07, 0.016, [d * 0.398, 0.087, -0.548], [0, 0, 1], 10, 4);
      }
    }
    ngoc(k.part(id + 'gem', id), 0, 0, -0.654, r);
    if (i === 1) {
      tien(hot, [[0.154, -0.41], [0.217, -0.302], [0.217, 0.302], [0.154, 0.41]], 0xff9f21, [0, 0, -0.58], [0, 1, 0]);
      for (const y of [-0.34, 0.34]) vong(s, EDGE, 0.215, 0.038, [0, y, -0.58], [0, 1, 0], 14, 5);
    } else if (i === 2) {
      for (const y of [-0.225, 0, 0.225]) buou(hot, 0xffad2a, [0, y, -0.628], [0.37, 0.108, 0.107]);
    } else {
      buou(hot, 0xff9a18, [0, 0, -0.652], [0.308, 0.462, 0.135]);
      buou(hot, 0x161106, [0, 0, -0.793], [0.043, 0.32, 0.029]);
      ngoc(s, 0, -0.724, -0.558, 0.178);
    }
  }
}

/** Xác lột vẫn có vảy, cặp nanh, xương hàm và viền sáng riêng, cùng độ cong với xương do XaView đặt. */
function xac(k: Khung, pre: 'l' | 'r') {
  const x = pre === 'l' ? -8 : 8, names = Array.from({ length: LINH }, (_, i) => pre + i);
  const s = k.part('linh', names, { at: [0, 0, 0], r: 0.49 });
  const r = (u: number) => 0.47 + 0.091 * Math.sin(7 * u) - 0.39 * u * u;
  const len = (LINH - 1) * LK;
  s.sweep(0x164638, knots(LINH * 2, u => [x, 0, u * len, r(u), r(u)]), [1, 0, 0], 16, 1);
  for (let i = 0; i < 20; i++) {
    const z = i * len / 21;
    s.sweep(0x455e52, knots(16, u => {
      const a = u * TAU, t = z + 0.129 * Math.sin(5 * a + i * Math.PI), R = r(t / len);
      return [x + R * Math.sin(a), R * Math.cos(a), t, 0.012];
    }), [0, 0, 1], 4, 1);
  }
  for (const d of SIDES) s.sweep(0x80b188, knots(18, u => [x + d * (r(u) + 0.037), 0.082 * Math.sin(u * 16), len * u, 0.02]), [0, 1, 0], 5, 1);
  dau(k, pre);
}

/** Vảy ướt có ánh xanh ở rìa. Nét chạm vàng bắt sáng hẹp hơn da. */
function men(m: THREE.MeshStandardMaterial) {
  m.roughness = 0.35; m.metalness = 0.23;
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vSkin;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vSkin = position;
    `);
    shader.fragmentShader = 'varying vec3 vSkin;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 eye = normalize(vViewPosition);
      float fres = pow(1.0 - clamp(dot(normal,eye), 0., 1.), 3.0);
      float gold = smoothstep(0.07, 0.28, diffuseColor.r - diffuseColor.b);
      vec3 p = fract(floor(vSkin * 135.) * vec3(.1031, .103, .0973));
      p += dot(p,p.yxz + 33.33);
      float grain = fract((p.x + p.y)*p.z);
      float glint = pow(max(dot(normal,normalize(eye + vec3(-.65,.76,.05))),0.), 42.);
      vec3 rim = mix(vec3(.29,.74,.61), vec3(1.,.77,.39), gold);
      float patina = smoothstep(.86, 1., grain);
      float jade = smoothstep(.008,.044,diffuseColor.g-diffuseColor.r);
      outgoingLight *= 1. - .18 * jade - .14 * gold;
      outgoingLight += diffuseColor.rgb * (.13 + .24 * normal.y);
      outgoingLight += vec3(.125,.095,.032) * patina * (gold + jade * .54);
      outgoingLight += rim * (.21 * fres + glint * (.34 + .4 * gold)) * smoothstep(-.85,.5,normal.y);
      outgoingLight *= .86 + .28 * grain;
      #include <opaque_fragment>
    `);
  };
}

function daBong() {
  const m = new THREE.MeshLambertMaterial({ transparent: true, vertexColors: true, depthWrite: false, fog: false });
  m.name = 'light-xa-hau'; m.userData.surface = -1;
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow(1.0 - clamp(dot(normal,normalize(vViewPosition)),0.,1.),1.6);
      float line = smoothstep(.075,.55,diffuseColor.g);
      outgoingLight = mix(vec3(.004,.124,.077),vec3(.39,1.61,.89),edge + .68 * line);
      diffuseColor.a *= .31 + .68 * edge + .4 * line;
      #include <opaque_fragment>
    `);
  };
  return m;
}

let mau: Khung | undefined;
export function xaHinh(): Khung {
  if (!mau) {
    const k = new Khung('ti_snake', BONES);
    than(k); dau(k, ''); mien(k); nguc(k);
    for (const d of SIDES) mang(k, d);
    xac(k, 'l'); xac(k, 'r');
    mau = k.done(); men(mau.metal);
  }
  const k = mau.twin(), m = daBong();
  for (const o of k.meshes.linh) { o.material = m; o.castShadow = o.receiveShadow = false; }
  return k;
}

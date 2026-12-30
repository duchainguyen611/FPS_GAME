import * as THREE from 'three';
import { buou, dai, Khung, mix, SIDES, tien, vong, type Bind } from './ty_rat_khung';
import { dau, mien, ngoc } from './ti_snake_dau';

export const DOT = 36, KHUC = 0.6, LINH = 14, LK = 0.55;
export const SUON = 6, SN = 0.5, GOC = 0.2;
const GOLD = 0xbd873e, EDGE = 0xffdc8e, BRONZE = 0x73491e, JADE = 0x164638, DARK = 0x071c17;
const TAU = 2 * Math.PI;
const G: [number, number][] = [[0, 0.44], [1, 0.51], [3, 0.57], [6, 0.66], [9, 0.67], [12, 0.62], [15, 0.46], [18, 0.27], [20.6, 0.12], [21.6, 0.07]];
/** Bán kính thân cách đầu `s` mét. */
export const day = (s: number) => { for (let i = 1; i < G.length; i++) if (s <= G[i][0]) { const [a, r] = G[i - 1], [b, q] = G[i]; return r + ((q - r) * (s - a)) / (b - a); } return 0.07; };
/** Mang bành: {@link SUON} khúc xương mỗi bên trên trục cổ (b), ba khuyên ngọc (k). */
const mangXuong = (d: 'L' | 'R'): Bind => ({ ...Object.fromEntries(Array.from({ length: SUON }, (_, i) => ['b' + d + i, [0, 0, i * SN] as [number, number, number]])), ...Object.fromEntries([0, 1, 2].map((i) => ['k' + d + i, [d === 'L' ? -12 : 12, -8, i * 2] as [number, number, number]])) });
const linh = (n: string, e: number): Bind => ({ ...Object.fromEntries(Array.from({ length: LINH }, (_, i) => [n + i, [e * 8, 0, i * LK] as [number, number, number]])), [n + 'H']: [e * 8, 0, 0], [n + 'J']: [e * 8, -0.21, -0.05, n + 'H'] });
export const BONES: Bind = {
  ...Object.fromEntries(Array.from({ length: DOT }, (_, i) => ['c' + i, [0, 0, i * KHUC] as [number, number, number]])),

  head: [0, 0.05, -0.1], jaw: [0, -0.16, -0.15, 'head'], hong: [0, -0.16, -0.15, 'head'],
  luoi: [0, -0.06, -0.79, 'jaw'], mu: [0, 0.51, -0.36, 'head'],
  ...mangXuong('L'), ...mangXuong('R'),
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

/**
 * Mang bành mọc liền từ cổ như hổ mang thật: mỗi bên {@link SUON} khúc xương nằm đúng trên trục cổ, nối tiếp nhau từ gáy xuống ngực.
 * Mép trong của mang nằm ở {@link GOC} (sâu trong thịt cổ) nên cổ uốn kiểu nào, mang gập hay xòe thế nào cũng không hở.
 * Hệ nặn: x ra hai bên, −y phía bụng (mặt trước), +z đi từ gáy xuống ngực.
 */
const DAI = SUON * SN;
/** Nửa bề rộng mang: phình nhanh sau gáy, thon dần rồi chìm hẳn vào thân ở ngực. */
const rong = (a: number) => 0.36 - 0.13 * a ** 6 + 1.62 * Math.sin(Math.PI * a ** 0.7) ** (a < 0.37 ? 0.8 : 1.2);
/** Điểm trên màng: `a` dọc cổ, `u` từ trong cổ (0) ra viền (1), `mat` 1 mặt trước, −1 mặt sau, 0 giữa màng; `noi` nhô khỏi mặt. */
const diem = (d: number, a: number, u: number, mat = 0, noi = 0, r = 0): Knot => {
  const than = 0.036 + 0.27 * (1 - u) ** 2.4;   // gốc dày liền thịt cổ, ra viền mỏng dần
  const gan = 0.012 * Math.cos(a * 46) * u * u;
  return [d * mix(GOC, rong(a), u), -0.34 * u * u * Math.sin(Math.PI * a) + gan - mat * (than + noi), a * DAI - 0.5 * u * u * (1 - a) ** 2, r];
};
const diemV = (...p: Parameters<typeof diem>) => { const [x, y, z] = diem(...p); return new THREE.Vector3(x, y, z); };
/** Ba chỗ treo khuyên trên viền, mỗi chỗ nằm giữa một khúc xương: khúc nào, và toạ độ trong khúc đó (bên phải). */
export const TREO = [2, 3, 4].map((khuc) => {
  let lo = 0, hi = 1; const z = (khuc + 0.5) * SN; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (diem(1, m, 1)[2] < z) lo = m; else hi = m; }
  const [x, y] = diem(1, lo, 1); return { khuc, at: new THREE.Vector3(x, y, SN / 2) };
});

/** Da mang chuyển mềm giữa hai khúc xương trong khoảng này (m); phần trọng số của khúc trước, chính, sau tại chỗ treo. */
const MEM = 0.38, KE = ((k) => k * k * (3 - 2 * k))((1 - SN / 2 / MEM) / 2);
export const TRON: [number, number][] = [[-1, KE], [0, 1 - 2 * KE], [1, KE]];

function mang(k: Khung, d: 1 | -1) {
  const s = k.part('than', Array.from({ length: SUON }, (_, i) => (d < 0 ? 'bL' : 'bR') + i), { at: [0, 0, 0], r: MEM });
  const NA = 40, NU = 12, pos: number[] = [], idx: number[] = [];
  for (const mat of [1, -1]) for (let i = 0; i <= NA; i++) for (let j = 0; j <= NU; j++) {
    pos.push(...diemV(d, i / NA, (j / NU) ** 0.85, mat).toArray()); if (!i || !j) continue;
    const n = pos.length / 3 - 1, w = NU + 1; if (d * mat > 0) idx.push(n - w - 1, n - w, n, n - w - 1, n, n - 1); else idx.push(n, n - w, n - w - 1, n - 1, n, n - w - 1);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); s.add(geo, 0x123429);

  // Vảy lợp tiếp từ cổ ra, mặt sau cùng màu lưng, mặt trước sẫm hơn cho nét vàng nổi lên.
  const mau = { [-1]: [0x164534, 0x245943, 0x123b31, 0x1f5039, 0x103327, 0x1a493e], [1]: [0x0f3027, 0x18463a, 0x12382d, 0x1d4f3d] } as Record<number, number[]>;
  for (const mat of [1, -1]) for (let i = 0; i < 17; i++) {
    const a = 0.03 + i * 0.055, W = rong(a) - 0.2, nhip = 0.235;
    for (let j = 0, x = 0.34 + (i % 2) * nhip / 2; x < W; j++, x += nhip) {
      const u = (x - GOC) / (rong(a) - GOC), p = diemV(d, a, u, mat), doc = diemV(d, a + 0.02, u, mat).sub(p), ngang = diemV(d, a, u + 0.02, mat).sub(p), n = ngang.clone().cross(doc).normalize(); if (n.y * mat > 0) n.negate();
      doc.normalize().multiplyScalar(0.3); s.scale((i * 7 + j * 11) % 23 === 5 ? GOLD : mau[mat][(i * 5 + j * 3 + i * j) % mau[mat].length], p.toArray(), doc.toArray(), n.toArray(), 0.152, 0.03);
    }
  }

  // Viền đồng chạm: hai gờ nổi ôm mép, giữa là dải đồng đính hạt; hai đầu viền chui vào cổ.
  const doc = (f: (t: number) => Knot, n = 48) => knots(n, f);
  s.sweep(GOLD, doc((a) => diem(d, a, 1, 0, 0, 0.064)), [0, 1, 0], 8, 1);
  for (const mat of [1, -1]) {
    const dai: number[] = [], ix: number[] = [];
    for (let i = 0; i <= 48; i++) for (const u of [0.89, 0.995]) { dai.push(...diemV(d, i / 48, u, mat, 0.016).toArray()); const n = dai.length / 3 - 1; if (i && u > 0.9) { if (d * mat > 0) ix.push(n - 3, n - 2, n, n - 3, n, n - 1); else ix.push(n, n - 2, n - 3, n - 1, n, n - 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(dai, 3)); g.setIndex(ix); s.add(g, BRONZE);
    s.sweep(EDGE, doc((a) => diem(d, a, 0.885, mat, 0.02, 0.023)), [0, 1, 0], 6, 1);
    for (let i = 0; i < 17; i++) { const a = 0.06 + i * 0.052, [x, y, z] = diem(d, a, 0.945, mat, 0.026); buou(s, i % 2 ? EDGE : GOLD, [x, y, z], i % 2 ? [0.026, 0.024, 0.026] : [0.036, 0.022, 0.05], [0, 0, 0], 6); }
  }

  // Đôi rắn vàng uốn hình chữ S trên mặt trước, có gai lưng; mặt sau một nét gân vàng chẻ nhánh.
  const net = (t: number, lech: number, r: number) => diem(d, 0.15 + 0.6 * t, 0.56 + 0.19 * Math.sin(t * TAU - 0.45) + lech, 1, 0.045, r);
  s.sweep(GOLD, knots(30, (t) => net(t, 0, 0.066 * (1 - t * t) + 0.005)), [0, 1, 0], 7, 1);
  s.sweep(EDGE, knots(30, (t) => net(t, 0.045 * (1 - t), 0.017)), [0, 1, 0], 5, 1);
  for (let i = 0; i < 11; i++) { const t = i * 0.077 + 0.07; s.sweep(0xe0a648, [net(t, 0, 0.03), net(t - 0.078, -0.07, 0.002)], [0, 1, 0], 5, 1); }
  const [x, y, z] = net(0, 0, 0);
  buou(s, GOLD, [x - d * 0.05, y, z - 0.04], [0.13, 0.066, 0.105], [0, d * 0.4, 0], 10);
  buou(s, EDGE, [x - d * 0.09, y - 0.06, z - 0.05], [0.026, 0.02, 0.026], [0, 0, 0], 6);
  for (const [a0, u0, r0, q] of [[0.3, 0.7, 0.19, 1], [0.52, 0.36, 0.15, -1], [0.62, 0.68, 0.15, 1]]) {
    const xoay = (t: number): Knot => { const g = t * 8.2 * q + 0.6, r = r0 * (1 - 0.82 * t); return diem(d, a0 + (r * Math.sin(g)) / DAI, u0 + (r * Math.cos(g)) / rong(a0), 1, 0.03, 0.02 * (1 - 0.6 * t)); };
    s.sweep(GOLD, knots(26, xoay), [0, 1, 0], 5, 1); const [bx, by, bz] = xoay(1); buou(s, EDGE, [bx, by, bz], [0.03, 0.022, 0.03], [0, 0, 0], 6);
  }
  const song = (a: number, r: number) => diem(d, a, 0.52 + 0.12 * Math.sin(a * 7), -1, 0.035, r);
  s.sweep(GOLD, knots(30, (t) => song(0.08 + 0.74 * t, 0.034 * Math.sin(Math.PI * (0.12 + 0.86 * t)) + 0.004)), [0, 1, 0], 6, 1);
  for (let i = 0; i < 5; i++) { const a = 0.18 + i * 0.12, b = 0.52 + 0.12 * Math.sin(a * 7); s.sweep(GOLD, knots(6, (t) => diem(d, a + 0.07 * t * t, mix(b, 0.87, t), -1, 0.035, 0.024 * (1 - 0.7 * t))), [0, 1, 0], 5, 1); }

  // Khuyên ngọc: xương riêng, luôn rủ thẳng xuống từ đúng điểm trên viền.
  TREO.forEach((_, i) => { const p = k.part('than', (d < 0 ? 'kL' : 'kR') + i); vong(p, GOLD, 0.078, 0.02, [0, -0.07, 0], [0, 0, 1], 12, 5); ngoc(p, 0, -0.31, 0, i ? 0.09 : 0.11); });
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

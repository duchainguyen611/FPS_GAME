import { giuDa } from './muot';
import * as THREE from 'three';
import { glow, type XYZ } from '../sculpt';
import { carver, Clay, coreDisc, Hull, Limb, lit, mix, ramp, Rig, rnd, TAU, v3, type Knot } from './ngo_khung';
import { handBones, sculptHand } from './ngo_nguoi';

/** Mùi · Băng Sơn Hộ Pháp: người dê khổng lồ lông tuyết, sừng băng xoắn ốc, giáp đá viền bạc, rìu đá hai lưỡi, thành băng trên lưng. */
const FUR = 0xbccdde, FUR2 = 0xe1edf7, SHADE = 0x798fa9, DEEP = 0x374966, FACE = 0xb2c1d6;
const STONE = 0x203853, STONE2 = 0x415a7b, SLATE = 0x0e1d36, SILVER = 0xd4eafa, BRONZE = 0x758ba7;
const GILT = 0xffe1a8, OCHRE = 0x3272ab, BLACK = 0x080c1a, CLOTH = 0x224d85, CLOTH2 = 0x0e2048, WOOD = 0x231e31, BONE = 0xfff3df;
const ICE = ramp(0x0a285f, 0x1558ab, 0x51cbff, 0xf2fcff);
const MANE = [ramp(DEEP,SHADE,FUR,FUR2),ramp(SHADE,FUR,FUR2,0xffffff),ramp(0x597292,0x9fb8d9,FUR2)];
const PEARL = ramp(0x355484,0x99b8db,SILVER,0xffffff);
export const HOOF = 0.42, WRIST: XYZ = [1.95, 2.35, -0.15];
export function muiModel() {
  const rig = new Rig(), C = carver('mui', false);
  // Trên nền tuyết, nén vùng sáng của lông và bạc trước khi đưa vào bloom.
  const carve=C.metal.onBeforeCompile;
  C.metal.onBeforeCompile=(shader,renderer)=>{
    carve.call(C.metal,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float tufts=cang(may(vec3((vStone.x+.052*sin(vStone.y*6.))*96.,vStone.y*9.,vStone.z*44.)));
      outgoingLight*=mix(1.,.72+.31*tufts,smoothstep(.31,.65,diffuseColor.r));
      float peak=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
      outgoingLight*=vec3(.88,.956,1.)/(1.+.397*peak);
      #include <opaque_fragment>
    `);
  };
  rig.bone('body', [0, 2.6, 0.1]); rig.bone('chest', [0, 3.4, 0.05], 'body'); rig.bone('neck', [0, 5.05, -0.3], 'chest'); rig.bone('head', [0, 5.5, -0.75], 'neck'); rig.bone('jaw', [0, 5.4, -0.95], 'head');
  for (const [n, k] of [['L', -1], ['R', 1]] as const) { rig.bone('horn' + n, [k * 0.38, 5.98, -0.75], 'head'); rig.bone('ear' + n, [k * 0.5, 5.75, -0.72], 'head'); rig.bone('beard' + n, [k * 0.12, 5.12, -1.35], 'jaw'); rig.bone('flap' + n, [k * 0.5, 2.5, -0.55], 'body'); rig.bone('pad' + n, [k * 1.35, 5.05, 0], 'chest'); rig.bone('gate' + n, [k * 0.7, 4.35, -1.02], 'chest'); rig.bone('cap' + n, [n === 'L' ? 0.9 : 2.1, 5.32, -0.55], 'chest'); }
  rig.bone('hornC', [0.62, 5.85, -1.0], 'head'); rig.bone('guardA', [0.78, 6.45, -1.15], 'hornC'); rig.bone('guardB', [0.78, 5.6, -1.15], 'hornC'); rig.bone('crys', [1.5, 5.1, -0.25], 'chest'); rig.bone('seal', [0, 4.35, -1.0], 'chest'); rig.bone('cape0', [0, 5.0, 0.8], 'chest'); rig.bone('cape1', [0, 3.5, 1.15], 'cape0'); rig.bone('cape2', [0, 2.2, 1.3], 'cape1'); rig.bone('frost', [0, 5.1, -1.4], 'jaw');
  rig.bone('mask', [0, 5.6, -1.9], 'head'); for (let i = 0; i < 3; i++) rig.bone('mask' + i, [[-0.35, 0.35, 0][i], [5.85, 5.8, 5.3][i], -2.35], 'mask');
  for (let i = 0; i < 3; i++) rig.bone('tower' + i, [[-1.5, 0, 1.5][i], 5.0, [0.7, 0.95, 0.7][i]], 'chest'); rig.bone('axe', [0, 3, -2]); rig.bone('axe2', [0, 3.6, -2], 'axe'); rig.bone('pool', [0, 0, 0]);
  for (const [i,n] of ['L','R'].entries()) {
    const k = i ? 1 : -1;
    rig.bone('mantle'+n,[k*1.16,4.88,-.22],'pad'+n);
    rig.bone('skirt'+n,[k*.63,2.58,-.33],'flap'+n);
    rig.bone('wing'+n,[k*1.34,4.92,.3],'pad'+n);
    rig.bone('robe'+n,[k*.77,2.63,.19],'body');
    rig.bone('lapel'+n,[k*.64,4.32,-.98],'gate'+n);
  }
  rig.bone('diadem',[0,6.16,-1.32],'head');
  const arm = (k: number) => new Limb(rig, k < 0 ? 'a' : 'b', 'chest', [[k * 1.4, 4.75, 0], [k * 1.9, 3.55, 0.28], [k * WRIST[0], WRIST[1], WRIST[2]]], [0, 0, 1]), leg = (k: number) => new Limb(rig, k < 0 ? 'c' : 'd', 'body', [[k * 0.6, 2.6, 0.1], [k * 0.85, 1.75, -0.42], [k * 0.85, 0.98, 0.5], [k * 0.85, HOOF, 0.18]], [0, 0, -1]);
  const arms = [arm(-1), arm(1)], legs = [leg(-1), leg(1)]; arms.forEach((l, i) => handBones(rig, l, [(i ? 1 : -1) * WRIST[0], WRIST[1], WRIST[2]], i ? 1 : -1, 1.12));
  const skin = new Clay(rig, C), ice = new Clay(rig, C), fort = new Clay(rig, C), wall = new Clay(rig, C), vein = new Clay(rig, C), eye = new Clay(rig, C), weak = new Clay(rig, C), mask = new Clay(rig, C);
  const armor = new Clay(rig,C), royal = new Clay(rig,C);
  const T = new Hull([[0, 1.95, 0.16, 0.12], [0, 2.1, 0.16, 0.6, 0.55], [0, 2.6, 0.12, 0.84, 0.74], [0, 3.15, 0.06, 0.9, 0.78], [0, 3.8, 0.04, 1.2, 1.0], [0, 4.45, 0.06, 1.42, 1.12], [0, 4.95, 0.04, 1.2, 0.92], [0, 5.3, -0.12, 0.7, 0.62], [0, 5.45, -0.2, 0.08]], [0, 0, -1]);
  const TUFT = MANE, torso = skin.chain(['body', 'chest'], 0.5, true); torso.sweep(FUR, T.knots, [1, 0, 0], 14, 2, 0.05);
  // Bờm vai và lưng: lọn dài đổ xuống
  const tuft = (c: string, t: number, a: number, L: number, w: number, i: number, ex = -0.03) => { const p = T.at(t, a, ex), n = T.out(t, a); skin.on(c, true).lock([p.x, p.y, p.z], [n.x * 0.75, -0.75, n.z * 0.75], L, w, [n.x * -0.12, -0.12, n.z * -0.12], TUFT[i % 3], [n.z, 0, -n.x], 0.4, 5); };
  for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) { const a = Math.PI + (i - 4) * 0.42 + (r % 2) * 0.2; tuft(r < 4 ? 'chest' : 'body', 0.86 - r * 0.13, a, 0.95 + rnd(r, i) * 0.35, 0.23, r + i); }
  for (let r = 0; r < 3; r++) for (const k of [-1, 1]) for (let i = 0; i < 3; i++) tuft('chest', 0.78 - r * 0.11, k * (0.35 + i * 0.42 + (r % 2) * 0.15), 0.72, 0.2, r + i + 1);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) tuft(r ? 'chest' : 'body', 0.36 + r * 0.075, (i - 3) * 0.36 + (r % 2) * 0.18, 0.55, 0.19, i + r);
  for (let i = 0; i < 9; i++) tuft('body', 0.27, (i - 4) * 0.7, 0.62, 0.2, i);
  // Hai cánh giáp ngực mở ra để lộ ấn dưới râu.
  const ch = skin.on('chest'), bd = skin.on('body');
  ch.plate(T, 0.52, 0.72, -1.15, 1.15, 0.1, 9, 3, (u, v) => ((Math.floor(u * 9) + Math.floor(v * 3)) % 2 ? STONE : STONE2), { rim: SILVER, rimR: 0.045, t: 0.09 });
  for (const k of [-1, 1]) { ch.wire([[0.5, 4.0], [0.72, 4.18], [0.9, 4.05], [0.8, 3.85], [0.66, 3.95]].map(([x, y]) => v3([k * x, y, -0.93 - 0.12 * (1 - x)])), 0.035, GILT, 5); ch.plate(T, 0.76, 0.88, k * 1.45, k * 2.4, 0.1, 4, 2, STONE, { rim: SILVER, rimR: 0.04, t: 0.08 }); }
  for (const [n, k] of [['L', -1], ['R', 1]] as const) { const g = skin.on('gate' + n); g.patch((u, v) => { const x = k * (0.02 + u * 0.66), y = 3.86 + v * 0.98 - u * u * 0.12 * (v > 0.5 ? 1 : -1); return new THREE.Vector3(x, y, -1.28 + u * u * 0.22 + Math.abs(v - 0.5) * 0.12); }, 3, 4, (_, v) => (v < 0.24 || v > 0.76 ? STONE2 : SLATE), { inside: [0, 4.35, -0.2], rim: SILVER, rimR: 0.038, t: 0.07, back: BLACK }); g.bolt(GILT, [k * 0.5, 4.35, -1.3], [k * 0.3, 0, -1], 0.07); g.wire([[0.12, 4.62], [0.36, 4.68], [0.42, 4.4], [0.2, 4.3], [0.16, 4.05]].map(([x, y]) => v3([k * x, y, -1.37 + x * x * 0.2])), 0.026, SILVER, 4); }
  const seal = weak.on('seal'); coreDisc(seal, 0.56, [0, 4.35, -1.06], [0, -0.02, -1]); { const s = skin.on('seal'); s.tor(SILVER, 0.6, 0.07, [0, 4.35, -1.06], [0, 0, 1], 22); s.tor(CLOTH, 0.68, 0.05, [0, 4.35, -1.0], [0, 0, 1], 22); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; vein.on('seal').cyl(0xffffff, 0.05, 0.05, 0.1, [Math.cos(a) * 0.6, 4.35 + Math.sin(a) * 0.6, -1.1], [0, 0, 1], 6); } }
  bd.cuff(T, 0.2, 0.31, 0.1, STONE, SILVER, { n: 18, rimR: 0.045, studs: 0 }); bd.plate(T, 0.215, 0.295, -0.85, 0.85, 0.17, 10, 1, (u) => (Math.abs(u-.5) < .31 ? CLOTH : STONE), { t: 0.04 }); { const b: XYZ = [0, 2.6, -0.92]; bd.tor(GILT, 0.26, 0.055, b, [0, 0, 1], 18); bd.rock(OCHRE, b, [0.22, 0.22, 0.12], [0, 0, 0], 5, 0.05, 0); bd.sweep(SILVER, [[-0.2, 2.72, -1.06, 0.02], [0, 2.66, -1.12, 0.05], [0.2, 2.72, -1.06, 0.02]], [0, 1, 0], 5, 1); }
  // Vạt vải trước, sau và áo choàng rách
  for (const [n, k] of [['L', -1], ['R', 1]] as const) skin.on('flap' + n).patch((u, v) => new THREE.Vector3(k * (0.04 + u * 0.75), 2.5 - v * (1.15 + 0.35 * u + (Math.floor(u * 4) % 2) * 0.22 * v), -0.86 + u * u * 0.3 - v * 0.16), 4, 3, (u, v) => (v > 0.7 ? 0x3b66a0 : u > 0.72 ? CLOTH2 : CLOTH), { inside: [0, 2, 0.5], t: 0.03, back: CLOTH2, rim: SILVER, rimR: 0.018, sides: 'rd' });
  { const c = skin.chain(['cape0', 'cape1', 'cape2'], 0.5); c.patch((u, v) => { const a = (u - 0.5) * 2, w = 1.05 + v * 0.35; return new THREE.Vector3(a * w, 5.0 - v * (3.3 + 0.35 * Math.sin(u * 19)), 0.98 + v * 0.42 - a * a * 0.42 + Math.sin(u * 14) * 0.05); }, 9, 6, (u, v) => (v > 0.82 ? 0x3b66a0 : Math.floor(u * 9) % 2 ? CLOTH : CLOTH2), { inside: [0, 3.5, 0], t: 0.03, back: CLOTH2 }); }

  // Cổ, đầu dê: sống mũi gồ, tai cụp ngang, mắt hổ phách con ngươi ngang, râu bạc
  skin.chain(['chest', 'neck', 'head'], 0.25, true).sweep(FUR, [[0, 4.8, 0.0, 0.85, 0.8], [0, 5.2, -0.25, 0.66, 0.64], [0, 5.55, -0.6, 0.52, 0.52], [0, 5.68, -0.8, 0.1]], [1, 0, 0], 11, 2, 0.06);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, x = Math.sin(a), z = Math.cos(a); skin.on('neck', true).lock([x * 0.52, 5.32 + z * 0.12, -0.42 - z * 0.3], [x * 0.8, -0.72, -z * 0.55], 0.85 + rnd(i, 4) * 0.3, 0.21, [x * -0.1, -0.15, 0], TUFT[i % 3], [z, 0, x], 0.4, 5); }
  const O: XYZ = [0, 5.72, -1.05], P = (x: number, y: number, z: number): XYZ => [O[0] + x * 1.2, O[1] + y * 1.2, O[2] + z * 1.08], K = (x: number, y: number, z: number, r: number, h = r): Knot => [...P(x, y, z), r * 1.2, h * 1.2];
  const h = skin.on('head', true), hs = skin.on('head'), j = skin.on('jaw', true), js = skin.on('jaw');
  h.sweep(FACE, [K(0, 0.02, 0.5, 0.2), K(0, 0.12, 0.16, 0.45, 0.42), K(0, 0.14, -0.2, 0.43, 0.38), K(0, 0.06, -0.52, 0.31, 0.32), K(0, -0.05, -0.86, 0.25, 0.27), K(0, -0.15, -1.12, 0.25, 0.22), K(0, -0.19, -1.27, 0.17, 0.15), K(0, -0.2, -1.34, 0.02)], [1, 0, 0], 12, 2, 0.04); h.sweep(0xb4bec9, [K(0, 0.5, -0.12, 0.12, 0.05), K(0, 0.42, -0.5, 0.15, 0.07), K(0, 0.22, -0.9, 0.12, 0.07), K(0, 0.05, -1.18, 0.04)], [1, 0, 0], 7, 2); // sống mũi
  j.sweep(FACE, [K(0, -0.24, 0.1, 0.26, 0.17), K(0, -0.36, -0.35, 0.24, 0.13), K(0, -0.4, -0.8, 0.18, 0.1), K(0, -0.38, -1.12, 0.15, 0.08), K(0, -0.36, -1.22, 0.02)], [1, 0, 0], 9, 2); js.sweep(0x5a3a4a, [K(0, -0.23, -0.05, 0.16, 0.05), K(0, -0.29, -0.5, 0.15, 0.05), K(0, -0.31, -0.95, 0.09, 0.03), K(0, -0.31, -1.08, 0.01)], [1, 0, 0], 7, 2); hs.sweep(0x2a1c26, [K(0, -0.12, -0.1, 0.24, 0.07), K(0, -0.24, -0.6, 0.19, 0.05), K(0, -0.32, -1.1, 0.13, 0.04), K(0, -0.33, -1.2, 0.01)], [1, 0, 0], 7, 2);
  hs.sweep(BLACK,[K(0,-.092,-1.191,.164,.094),K(0,-.135,-1.308,.184,.108),K(0,-.19,-1.395,.077,.054)],[1,0,0],8,2);
  hs.sweep(0x3a172b,[K(0,-.19,-.04,.23),K(0,-.35,-.31,.221,.15),K(0,-.357,-.59,.148,.067)],[1,0,0],7,2);
  const crest = royal.on('diadem');
  crest.sweep(PEARL,[K(0,.26,-.74,.015),K(0,.535,-.43,.175,.1),K(0,.789,-.391,.125),K(0,1.185,-.164,.002)],[1,0,0],6,2);
  crest.rock(OCHRE,P(0,.582,-.55),[.112,.184,.1],[.44,0,0],9);
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    hs.sweep(BLACK, [K(k * 0.04, -0.14, -1.37, 0.02), K(k * 0.13, -0.11, -1.32, 0.05, 0.035), K(k * 0.22, -0.06, -1.2, 0.015)], [0, 1, 0], 6, 1);
    hs.sweep(BLACK, [K(k * 0.2, 0.12, -0.62, 0.03), K(k * 0.33, 0.18, -0.44, 0.13, 0.11), K(k * 0.44, 0.25, -0.2, 0.03)], [0, 1, 0], 7, 2); eye.on('head').sweep(0xffffff, [K(k * 0.23, 0.1, -0.63, 0.006), K(k * 0.325, 0.15, -0.53, 0.048, 0.074), K(k * 0.405, 0.2, -0.4, 0.048, 0.074), K(k * 0.465, 0.26, -0.24, 0.006)], [0, 1, 0], 7, 2); hs.sweep(BLACK, [K(k * 0.33, 0.15, -0.575, 0.01), K(k * 0.385, 0.178, -0.495, 0.016, 0.022), K(k * 0.43, 0.205, -0.41, 0.01)], [0, 1, 0], 5, 1);
    h.sweep(FUR2, [K(k * 0.07, 0.14, -0.8, 0.04), K(k * 0.24, 0.285, -0.62, 0.12, 0.08), K(k * 0.44, 0.38, -0.34, 0.13, 0.09), K(k * 0.56, 0.48, 0.02, 0.02)], [0, 1, 0], 6, 2, 0.1); h.rock(FUR2, P(k * 0.34, -0.06, -0.22), [0.18, 0.26, 0.34], [0.2, 0, k * 0.15], 9);
    hs.sweep(DEEP,[K(k*.101,.116,-.801,.017),K(k*.31,.224,-.62,.044),K(k*.497,.328,-.32,.054),K(k*.63,.44,-.12,.002)],[0,1,0],6,2);
    for(let r=0;r<3;r++){
      const u=r*.088;
      h.sweep(MANE[r],[K(k*.071,.153+u,-.784+u,.012),K(k*.23,.281+u,-.628+u,.084,.058),
        K(k*.421,.349+u,-.428+u,.084,.05),K(k*(.643-u),.581+u,-.108,.002)],[0,1,0],5,2);
      crest.sweep(PEARL,[K(k*.046,.392,-.59,.026),K(k*.269,.552,-.408,.11,.062),
        K(k*(.446+u),.861-u,-.254,.084),K(k*(.633+2*u),1.063-u*2,-.104,.001)],[1,0,0],5,2);
    }
    for (let i = 0; i < 3; i++) js.sweep(BONE, [K(k * (0.04 + i * 0.045), -0.3, -1.12 + i * 0.05, 0.035, 0.022), K(k * (0.045 + i * 0.048), -0.17, -1.16 + i * 0.05, 0.008, 0.006)], [1, 0, 0], 4, 1);
    for (let i=0;i<6;i++){
      const x=k*(.195+.034*Math.sin(i*.73)), z=-1.074+i*.124, len=i===1?.308:.108+.032*rnd(i);
      hs.sweep(BONE,[K(x,-.25,z,.058),K(x*1.066,-.285-len*.46,z-.025,.04),K(x*.93,-.29-len,z+.036,.003)],[1,0,0],5,1);
      js.sweep(BONE,[K(x*.84,-.371,z,.039),K(x*.93,-.302,z,.032),K(x*.96,i===0?-.181:-.261,z-.026,.002)],[1,0,0],5,1);
    }
    const e = skin.on('ear' + n, true); e.sweep(FUR, [K(k * 0.4, 0.2, 0.08, 0.1, 0.1), K(k * 0.68, 0.2, 0.12, 0.16, 0.07), K(k * 0.95, 0.212, -0.12, 0.12, 0.05), K(k * 1.18, 0.306, -0.06, 0.004)], [0, 0, 1], 7, 2); e.sweep(0x8c6f78, [K(k * 0.46, 0.2, 0.0, 0.05, 0.02), K(k * 0.7, 0.19, 0.03, 0.1, 0.02), K(k * 1.0, 0.264, -0.18, 0.02)], [0, 0, 1], 5, 1);
    // Bờm tuyết dựng ở gáy và đổ thành lớp hai bên má.
    for(let i=0;i<15;i++){
      const row=Math.floor(i/5), u=(i%5)/4, r=rnd(i,k);
      h.lock(P(k*(.28+.101*row),.064-.441*u,-.456+row*.22),
        [k*(.42+.36*row),-.34-.85*u,.23+r*.44],.75+.42*r+.18*row,.183+.078*r,
        [k*.22,-.31,.24],MANE[(i+row)%3],[1,k*.28,0],.59,5);
    }
    for(let i=0;i<19;i++){
      const u=i/19, a=rnd(i,k), d=i%3;
      skin.on('neck',true).lock([k*(.063+.7*u),5.34+.674*(1-u)+.17*d,-.72+.26*d],
        [k*(.08+.85*u),1-1.96*u,.9],1.05+.659*a+.217*d,.189+.098*a,
        [k*.23,-.82,.32],MANE[i%3],[1,0,0],.58,5);
    }
    // Râu bạc hai mảng, rẽ sang bên khi lộ ấn
    const b = skin.on('beard' + n, true);
    for (let i=0;i<15;i++) {
      const u=(i%5)/4, r=Math.floor(i/5), L=1.476-.477*u-.231*r+.316*rnd(i,k), x=k*(.041+.241*u);
      const z=-1.145+.238*r+.148*u+.036*Math.sin(i*5);
      b.sweep(MANE[(i+r)%3], [K(x,-.414,z,.083), K(x*1.451,-.693,z-.099,.126,.094),
        K(x*1.631,-.416-.487*L,z-.066,.132,.091),K(x*1.49,-.41-.742*L,z+.138+.104*Math.sin(i),.091,.06),
        K(x*1.11+k*.058*Math.cos(i),-.399-L,z+.132-.25*rnd(i),.002)],[1,0,0],5,2);
    }
    for (let i = 0; i < 5; i++) ice.on('frost').sweep(ICE, [[k * (0.06 + i * 0.09), 5.12 - (i % 2) * 0.1, -2.2 + i * 0.1, 0.09], [k * (0.08 + i * 0.1), 4.7 - (i % 2) * 0.1, -2.22 + i * 0.1, 0.07], [k * (0.08 + i * 0.1), 4.05 + i * 0.12, -2.2 + i * 0.1, 0.003]], [1, 0, 0], 5, 1);
    for(let i=0;i<8;i++) h.lock(P(k*(.024+.08*(i%4)),.383+.128*(i%3),-.493+.206*(i%4)),
      [k*.28,.749,1.05],.85+.446*rnd(i,k),.149,[k*.21,-.37,.13],MANE[i%3],[1,0,0],.51,5);
    // Sừng băng xoắn: vòng rưỡi, mỏng dần, gờ bạc ở chân
    // Lọn râu nhỏ bay tự do, tai nhọn nổi trước chân sừng.
    for(let j=0;j<8;j++){
      const u=j/8;
      b.lock(P(k*(.016+u*.287),-.432,-1.19+.123*u),[k*(.067+.41*u),-1,.041],
        1.908-.94*u+.237*rnd(j,k),.079,[k*(.102-.64*u),-.15,-.18+.169*rnd(k,j)],MANE[j%3],[1,0,0],.69,5);
    }
    e.sweep(MANE[1],[K(k*.31,.084,-.32,.071),K(k*.64,.139,-.396,.142,.119),
      K(k*.913,.207,-.461,.11,.077),K(k*1.149,.348,-.56,.006)],[0,1,0],7,2);
    e.sweep(DEEP,[K(k*.431,.089,-.46,.019),K(k*.662,.144,-.501,.093,.049),
      K(k*.806,.183,-.536,.064,.039),K(k*1.095,.319,-.578,.002)],[0,1,0],6,2);
    const horn='horn'+n;
    const knot=(u:number):Knot=>{
      const a=.19+u*9.93,r=mix(.979,.101,u**.883),w=.36*(1-u)**.77+.012;
      return [k*(1.292-Math.cos(a)*r),6.286+Math.sin(a)*r,-.684-.567*u-.116*Math.cos(a),w,w*.896];
    };
    const kn:Knot[]=[[k*.32,6.04,-.86,.319],...Array.from({length:35},(_,i)=>knot(i/34))];
    ice.on(horn,true).sweep(t=>ICE(.102+.389*t+.112*Math.cos(128*t)),kn,[0,0,1],10,2);
    const face=(u:number,a:number)=>{
      const [x,y,z,w]=knot(u), an=.19+u*9.93;
      return new THREE.Vector3(x-k*Math.cos(an)*w*Math.sin(a),y+Math.sin(an)*w*Math.sin(a),z-w*Math.cos(a));
    };
    const seams=vein.on(horn);
    for(let i=0;i<23;i++){
      const u=.026+i*.039;
      seams.wire(Array.from({length:9},(_,j)=>face(u+.011*rnd(i,j),j*.731-2.84)),.012-.006*u,0xffffff,3);
    }
    for(const a of [-.66,.35,1.48,2.89]){
      seams.wire(Array.from({length:52},(_,j)=>face(.013+j*.018,a+.39*rnd(j,k))),.012,0xffffff,3);
    }
    for(const u of [.04,.066]){
      skin.on(horn).wire(Array.from({length:13},(_,j)=>face(u,j*TAU/12)),.032,SILVER,5);
    }
  }
  // Điểm yếu pha 1: lõi ở chân sừng phải, hai nửa đai đá che
  { const a: XYZ = [0.66, 0.22, -0.74]; coreDisc(weak.on('hornC'), 0.46, [0.805, 6.02, -1.41], a); skin.on('hornC').tor(SILVER, 0.48, 0.07, [0.805, 6.02, -1.394], a, 18); const D = v3(a).normalize(), U = new THREE.Vector3(0, 1, 0).addScaledVector(D, -D.y).normalize(), W = D.clone().cross(U); for (const [n, s] of [['guardA', 1], ['guardB', -1]] as const) skin.on(n).patch((u, v) => { const g = (u - 0.5) * Math.PI, r = v * 0.53; return new THREE.Vector3(0.78, 6.02, -1.12).addScaledVector(D, 0.2 - v * v * 0.16).addScaledVector(W, Math.sin(g) * r).addScaledVector(U, Math.cos(g) * r * s); }, 6, 2, (u) => (Math.floor(u * 6) % 2 ? STONE : STONE2), { inside: [0, 5.6, -0.5], rim: SILVER, rimR: 0.03, t: 0.06, back: BLACK }); }
  // Mặt nạ băng (chốt k1 pha 3): ba mảnh trước mặt
  [[-0.75, -0.02, 5.35, 6.35], [0.02, 0.75, 5.35, 6.3], [-0.55, 0.55, 4.95, 5.33]].forEach(([x0, x1, y0, y1], i) => mask.on('mask' + i, true).patch((u, v) => { const x = mix(x0, x1, u), y = mix(y0, y1, v) + (rnd(Math.round(u * 3), Math.round(v * 3), i) - 0.5) * 0.12; return new THREE.Vector3(x, y, -2.72 + x * x * 0.75 + (y - 5.6) ** 2 * 0.35); }, 3, 3, (u, v) => ICE(0.45 + 0.5 * rnd(u, v, i)), { inside: [0, 5.6, -1], rim: 0xf2fcff, rimR: 0.03, t: 0.05, back: 0x8fd0ff }));

  // Vai: tấm giáp đá xếp lớp, băng nhọn; vai phải có cụm tinh thể (điểm yếu pha 2)
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    const p = skin.on('pad' + n), mantle=armor.on('mantle'+n), wing=royal.on('wing'+n);
    p.rock(STONE,[k*1.407,4.838,.066],[.882,.724,.974],[.046,0,k*.108],7,.043,1);
    p.rock(STONE2,[k*1.622,5.154,.01],[.667,.671,.799],[0,0,k*.13],4,.03,1);
    for(let col=0;col<2;col++){
      const ax=k*(1.629+col*.792),az=col?-.123:-1.104;
      const normal:XYZ=col?[k,0,0]:[0,0,-1];
      p.cyl(STONE,.331,.411,.136,[ax,4.806,az],normal,8);
      p.tor(SILVER,.345,.041,[ax+.088*normal[0],4.806,az+.088*normal[2]],normal,8);
      p.rock(OCHRE,[ax+.1*normal[0],4.807,az+.1*normal[2]],.171,[0,.54,0],4,0,0);
      for(let v=0;v<8;v++){
        const a=v*TAU/8;
        const at=(r:number,z:number):Knot=>[ax+normal[0]*.114+(1-col)*Math.cos(a)*r,4.803+Math.sin(a)*r,az+normal[2]*.114+col*r*Math.cos(a),z];
        p.sweep(PEARL,[at(.173,.008),at(.283,.055),at(v%2?.38:.52,.003)],normal,4,1);
      }
    }
    for(let j=0;j<4;j++){
      const plate=(u:number,v:number)=>{
        const a=(u-.5)*3.49, d=j+.91*v, r=.854+.091*d, arch=Math.cos(a);
        return new THREE.Vector3(k*(1.26+arch*r),
          5.438+.317*arch+.083*Math.sin(u*9)-.317*d-.23*(1-arch),.024+Math.sin(a)*r);
      };
      const part=j%2 ? mantle : p;
      part.patch(plate,12,4,(_,v)=>v>.75?BRONZE:j%2?SLATE:STONE,{inside:[k*1.42,4.4,.03],rim:SILVER,rimR:.034,t:.084});
      const lip=(u:number,v:number)=>{
        const a=(u-.5)*3.49;
        return plate(u,v).add(new THREE.Vector3(k*.077*Math.cos(a),.03,.077*Math.sin(a)));
      };
      for(let i=0;i<6;i++){
        const u=.082+i*.166;
        part.wire([lip(u-.08,.66),lip(u,.24),lip(u+.08,.66)],.019,SILVER,4);
      }
    }
    for(let i=0;i<4;i++){
      const u=i*.267;
      wing.sweep(PEARL,[[k*1.29,4.34+u,-.84,.042],[k*1.88,4.36+u,-.991,.16,.085],
        [k*2.56,4.62+u,-.677,.116,.064],[k*(3.02+.381*u),5.16+u*1.51,-.22,.003]],[0,1,0],6,2);
      wing.sweep(ICE,[[k*2.11,4.42+u,-.56,.09],[k*2.573,4.73+u,-.424,.176],
        [k*(3.084+.245*u),5.568+1.44*u,.103,.004]],[0,1,0],5,1);
    }
    const bib=royal.on('lapel'+n);
    for(let j=0;j<3;j++){
      const v=j*.21;
      bib.sweep(PEARL,[[k*.02,3.512+v,-1.541,.019],[k*.54,3.735+v,-1.451,.133,.081],
        [k*1.038,4.07+v,-1.05,.098],[k*1.479,4.664+v,-.834,.003]],[0,1,0],6,2);
    }
    const skirt=armor.on('skirt'+n), robe=royal.on('robe'+n);
    for(let j=0;j<3;j++){
      const tile=(u:number,v:number)=>new THREE.Vector3(k*(.063+u*(1.023+.128*j)+.183*v),
        2.54+.35*u-j*.324-.424*v-.179*Math.sin(u*Math.PI),-1.05+.664*u*u-.071*j-.083*v);
      skirt.patch(tile,9,3,(_,v)=>v>.66?STONE2:j===1?SLATE:STONE,
        {inside:[0,2,.2],rim:SILVER,rimR:.028,t:.048});
      for(let i=0;i<4;i++){
        const p=tile(.15+i*.222,.437);p.z-=.064;
        skirt.bolt(GILT,p.toArray() as XYZ,[k*.45,0,-1],.041);
      }
      const cloth=(u:number,v:number)=>new THREE.Vector3(
        k*(.59+.292*j+u*.817+v*(.481+.414*j)+.137*Math.sin(v*8+u*4+j)),
        2.72+.37*u-v*(2.309-.257*j+.183*Math.cos(u*9+j)),
        -.863+.724*j+.72*u+v*(.652+.293*j)+.357*v*v*Math.sin(u*8+j));
      robe.patch(cloth,9,11,(u,v)=>v>.881?STONE2:u<.14||u>.89?OCHRE:j===1?CLOTH2:CLOTH,
        {inside:[0,2,.3],rim:SILVER,rimR:.03,t:.037,back:CLOTH2});
      for(const side of [-1,1]){
        robe.wire(Array.from({length:9},(_,i)=>cloth(.5+side*.291*Math.sin(i*Math.PI/4),.31+i*.072)
          .add(new THREE.Vector3(k*.052,0,-.05))),.02,SILVER,4);
      }
    }
    for (let i = 0; i < 6; i++) { const z = (i - 2.5) * 0.27; ice.on('pad' + n).sweep(ICE, [[k * 1.86, 4.42, z, 0.07], [k * 1.9, 4.2 - (i % 2) * 0.12, z, 0.05], [k * 1.9, 3.9 - (i % 3) * 0.12, z, 0.003]], [1, 0, 0], 5, 1); } if (k < 0) for (let i = 0; i < 4; i++) ice.on('padL', true).sweep(ICE, [[-1.1 - i * 0.16, 5.25 - i * 0.05, -0.35 + i * 0.22, 0.16], [-1.25 - i * 0.22, 5.65 + (i % 2) * 0.25, -0.4 + i * 0.24, 0.12], [-1.38 - i * 0.26, 6.0 + (i % 2) * 0.4, -0.42 + i * 0.26, 0.003]], [1, 0, 0], 5, 1);
  }
  { const c = ice.on('crys', true), R: [number, number, number, number, number][] = [[0, 0.05, 0.1, 1.35, 0.3], [-0.3, 0.0, 0.25, 0.95, 0.22], [0.32, -0.05, 0.2, 1.0, 0.22], [0.1, 0, 0.5, 0.8, 0.2], [-0.42, -0.05, -0.12, 0.6, 0.16], [0.45, -0.1, -0.15, 0.62, 0.16]]; for (const [x, y, z, L, r] of R) c.sweep(ICE, [[1.45 + x, 5.05 + y, -0.05 + z, r], [1.45 + x * 1.5, 5.05 + y + L * 0.7, -0.05 + z * 1.3, r * 0.92], [1.45 + x * 1.8, 5.05 + y + L, -0.05 + z * 1.5, 0.004]], [1, 0, 0], 6, 1); coreDisc(weak.on('crys'), 0.52, [1.5, 5.32, -0.5], [0.12, 0.12, -1]); skin.on('crys').tor(SILVER, 0.55, 0.07, [1.5, 5.32, -0.48], [0.12, 0.12, -1], 20); }
  for (const [n, s] of [['capL', -1], ['capR', 1]] as const) skin.on(n).patch((u, v) => { const g = v * Math.PI, r = u * 0.62; return new THREE.Vector3(1.5 + s * Math.sin(g) * r, 5.32 + Math.cos(g) * r, -0.72 + u * u * 0.14 + s * Math.sin(g) * r * 0.1); }, 2, 6, (_, v) => (Math.floor(v * 6) % 2 ? STONE : STONE2), { inside: [1.4, 5.2, 0.3], rim: SILVER, rimR: 0.032, t: 0.06, back: BLACK });

  // Tay: lông dày, bao tay đá chạm; chân dê móng chẻ
  arms.forEach((l, i) => {
    const k = i ? 1 : -1, c = skin.chain(l.names, 0.22, true), W: XYZ = [k * WRIST[0], WRIST[1], WRIST[2]]; c.sweep(FUR, [[k * 1.15, 4.95, 0, 0.5, 0.55], [k * 1.55, 4.45, 0.08, 0.52, 0.54], [k * 1.8, 3.85, 0.2, 0.42, 0.44], [k * 1.92, 3.5, 0.26, 0.38, 0.4], [k * 1.96, 3.05, 0.1, 0.42, 0.42], [k * 1.95, 2.55, -0.1, 0.27, 0.29], [W[0], W[1] - 0.05, W[2], 0.2]], [1, 0, 0], 10, 2, 0.07);
    for (let q = 0; q < 14; q++) { const u = q / 13, a = q * 2.4, y = mix(4.75, 3.0, u), x = k * mix(1.45, 1.95, Math.min(1, u * 1.3)), z = mix(0.05, 0.2, u), d = [Math.sin(a), Math.cos(a)]; c.lock([x + d[0] * 0.36, y, z + d[1] * 0.36], [d[0] * 0.45, -1, d[1] * 0.45], 0.7, 0.18, [-d[0] * 0.08, 0, -d[1] * 0.08], TUFT[q % 3], [d[1], 0, -d[0]], 0.4, 5); }
    const F = new Hull([[k * 1.95, 3.2, 0.14, 0.44], [k * 1.96, 2.85, 0.02, 0.4], [k * 1.95, 2.48, -0.11, 0.31]], [0, 0, -1]), g = skin.on(l.names[1]); g.cuff(F, 0.08, 0.95, 0.06, STONE, SILVER, { n: 11, rimR: 0.045, studs: 0 }); g.cuff(F, 0.42, 0.58, 0.11, OCHRE, GILT, { n: 11, rimR: 0.018, studs: 6, stud: SILVER }); for (let q = 0; q < 5; q++) { const p = F.xyz(0.1, k * (0.5 + q * 0.55), 0.12); ice.on(l.names[1]).sweep(ICE, [[p[0], p[1], p[2], 0.07], [p[0] + k * 0.07, p[1] + 0.28, p[2], 0.05], [p[0] + k * 0.12, p[1] + 0.5 + (q % 2) * 0.15, p[2], 0.003]], [1, 0, 0], 5, 1); }
    const side=i?'R':'L';
    rig.bone('bracer'+side,[k*1.95,2.86,.02],l.names[1]);
    const guard=armor.on('bracer'+side);
    guard.cuff(F,.04,.91,.179,SLATE,SILVER,{n:14,rimR:.052,studs:9,stud:GILT});
    for(let j=0;j<6;j++){
      const a=j*TAU/6;
      guard.wire([F.at(.833,a,.219),F.at(.47,a-.51,.224),F.at(.121,a,.225),F.at(.47,a+.51,.224),F.at(.833,a,.219)],.031,SILVER,4);
      guard.bolt(OCHRE,F.xyz(.454,a,.22),F.nor(.454,a),.069);
    }
    for(let j=0;j<12;j++){
      const a=j*2.4;
      skin.on(l.names[1],true).lock(F.xyz(.89,a,.023),[Math.sin(a)*.6,-1,Math.cos(a)*.54],.274+rnd(j)*.226,.126,
        [0,-.052,-.137],MANE[j%3],[1,0,0],.57,5);
    }
    sculptHand(skin, l, W, k, 1.12, { fur: 0x9db5d0, pad: 0x424c59, claw: ramp(0x5fa8e0, 0xbfe6ff, 0xf6fdff), nail: .262 });
  });
  legs.forEach((l, i) => {
    const k = i ? 1 : -1, c = skin.chain(l.names, 0.18, true); c.sweep(FUR, [[k * 0.5, 2.8, 0.15, 0.48, 0.6], [k * 0.68, 2.3, -0.1, 0.52, 0.6], [k * 0.85, 1.78, -0.36, 0.4, 0.44], [k * 0.85, 1.4, 0.05, 0.3, 0.34], [k * 0.85, 1.0, 0.45, 0.23, 0.26], [k * 0.85, 0.7, 0.33, 0.2, 0.22], [k * 0.85, 0.42, 0.18, 0.24, 0.25]], [1, 0, 0], 9, 2, 0.08);
    for (let q = 0; q < 12; q++) { const u = q / 11, a = q * 2.4, y = mix(2.55, 1.15, u), z = u < 0.55 ? mix(0.0, -0.35, u / 0.55) : mix(-0.35, 0.35, (u - 0.55) / 0.45), d = [Math.sin(a), Math.cos(a)], r = mix(0.42, 0.2, u); c.lock([k * mix(0.62, 0.85, Math.min(1, u * 2)) + d[0] * r, y, z + d[1] * r], [d[0] * 0.4, -1, d[1] * 0.4 + 0.2], 0.62, 0.17, [0, 0, 0.05], TUFT[(q + 1) % 3], [d[1], 0, -d[0]], 0.4, 5); }
    const S = new Hull([[k * 0.85, 1.0, 0.45, 0.24], [k * 0.85, 0.72, 0.34, 0.21], [k * 0.85, 0.5, 0.22, 0.23]], [0, 0, -1]); skin.on(l.names[2]).cuff(S, 0.15, 0.85, 0.06, STONE, SILVER, { n: 10, rimR: 0.035, studs: 5, stud: GILT });
    rig.bone('boot'+(i?'R':'L'),[k*.85,.82,.39],l.names[2]);
    const boot=armor.on('boot'+(i?'R':'L'));
    boot.plate(S,0,u=>.964-.245*Math.abs(2*u-1),-1.9,1.9,.164,10,3,(u)=>Math.abs(u-.5)<.117?OCHRE:STONE,{rim:SILVER,rimR:.038,t:.059});
    for(const s of [-1,1]) boot.sweep(PEARL,[[...S.xyz(.752,0,.214),.021],[...S.xyz(.29,s*.86,.224),.096],
      [k*.85+s*.446,1.42,.153,.003]],[0,0,1],5,2);
    const f = skin.on(l.names[3], true); for (const s of [-1, 1]) f.sweep(ramp(0x4b5565, 0x363c48, 0x20242c), [[k * 0.85 + s * 0.13, 0.5, 0.2, 0.16, 0.22], [k * 0.85 + s * 0.15, 0.28, 0.08, 0.19, 0.3], [k * 0.85 + s * 0.16, 0.06, -0.02, 0.21, 0.36], [k * 0.85 + s * 0.16, 0.0, -0.03, 0.19, 0.34], [k * 0.85 + s * 0.16, 0, -0.03, 0.01]], [1, 0, 0], 8, 1); for (let q = 0; q < 6; q++) { const a = (q / 6) * TAU; f.lock([k * 0.85 + Math.sin(a) * 0.2, 0.62, 0.22 + Math.cos(a) * 0.2], [Math.sin(a) * 0.6, -1, Math.cos(a) * 0.6], 0.42, 0.14, [0, 0, 0], TUFT[q % 3], [Math.cos(a), 0, -Math.sin(a)], 0.5, 5); }
  });

  // Rìu đá hai lưỡi: cán quấn da, đầu rìu chạm linh thú bạc, mép lưỡi băng. Trục cán +Y, gốc ở giữa cán.
  { const o: XYZ = [0, 3, -2], a = skin.on('axe'), b = skin.on('axe2'), bi = ice.on('axe2', true), v = vein.on('axe2'); a.cyl(WOOD, 0.09, 0.1, 2.9, [0, o[1] - 0.85, o[2]], [0, 1, 0], 9); for (let i = 0; i < 14; i++) a.tor(i % 2 ? BRONZE : SLATE, 0.105, 0.028, [0, o[1] - 2.0 + i * .18, o[2]], [0.15, 1, 0], 10, 4); a.rock(STONE2, [0, o[1] - 2.35, o[2]], [0.16, 0.24, 0.16], [0, 0, 0], 3, 0.05); a.tor(SILVER, 0.14, 0.04, [0, o[1] - 2.14, o[2]], [0, 1, 0], 10);
    b.cyl(WOOD, 0.1, 0.09, 1.75, [0, o[1] + 1.45, o[2]], [0, 1, 0], 9); b.cyl(SLATE, 0.2, 0.2, 1.05, [0, o[1] + 1.7, o[2]], [0, 1, 0], 8); for (const y of [1.2, 2.2]) b.tor(SILVER, 0.21, 0.05, [0, o[1] + y, o[2]], [0, 1, 0], 12); b.sweep(SILVER, [[0, o[1] + 2.25, o[2], 0.12], [0, o[1] + 2.5, o[2], 0.1], [0, o[1] + 2.85, o[2], 0.005]], [1, 0, 0], 6, 1);
    for (const k of [-1, 1]) {
      // Hai mép cong lõm vào cán. Lưỡi băng vát hai mặt chung sống, không có khe giữa các mảnh.
      const f=(u:number,w:number,s:number)=>{
        const y=w*2-1, x=mix(.152,1.515-.473*y*y,u);
        const hh=.529-.291*Math.sin(u*Math.PI)+.656*u*u;
        return new THREE.Vector3(k*x,4.7+y*hh,-2+s*(.211-.141*u));
      };
      for(const s of [-1,1]){
        const opts={inside:[k*.6,4.7,-2-s] as XYZ,t:.012};
        b.patch((u,w)=>f(u,w,s),10,14,u=>u<.245?STONE2:u>.853?BRONZE:SLATE,opts);
        const edge=(w:number)=>f(1,w,0).add(new THREE.Vector3(k*(.392-.351*(2*w-1)**2),.584*(w-.5),0));
        bi.patch((u,w)=>f(.964,w,s).lerp(edge(w),u),3,16,(u,w)=>ICE(.279+.626*u+.08*Math.sin(w*52)),opts);
        v.wire(Array.from({length:19},(_,i)=>edge(i/18)),.021,0xffffff,4);
        b.wire(Array.from({length:16},(_,i)=>f(.932,i/15,s)),.038,SILVER,4);
        for (const w of [0,1]) b.wire(Array.from({length:12},(_,i)=>f(i/11,w,s)),.031,SILVER,4);
        // Phù điêu đầu rồng bạc, bờm xòe theo đường cong lưỡi rìu.
        const relief=(x:number,y:number,r:number):Knot=>[k*x,4.7+y,-2+s*(.251-.084*x),r,r*.652];
        b.sweep(PEARL,[relief(.161,.147,.03),relief(.386,.186,.13),relief(.578,.058,.083),
          relief(.51,-.108,.072),relief(.774,-.192,.141),relief(1.105,-.122,.071),relief(1.221,.127,.006)],[0,1,0],6,2);
        for(let j=0;j<4;j++) {
          const e=j*.115;
          b.sweep(PEARL,[relief(.543+e*.364,.035-e*.44,.027),relief(.733+e*.87,.16-e*.47,.079),
            relief(.814+e,.452-e*.761,.048),relief(.88+e,.68-e*.812,.002)],[0,1,0],5,2);
        }
        v.ball(0xffffff,[k*.341,4.897,-2+s*.324],.043);
      }
      for(let i=0;i<7;i++){
        const p=f(.937-.113*i,0,0);
        bi.sweep(ICE,[[p.x,p.y+.045,p.z,.072],[p.x,p.y-.122,p.z,.05],
          [p.x,p.y-.174-.347*rnd(i,k),p.z,.002]],[1,0,0],5,1);
      }
    }
    for(const s of [-1,1]){
      b.tor(SILVER,.225,.046,[0,4.7,-2+s*.219],[0,0,1],16);
      v.rock(0xffffff,[0,4.7,-2+s*.268],[.151,.232,.103],[0,0,0],6,0,0);
    }
  }
  // Thành băng trên lưng (pha 3): ba tháp đá đen lợp băng, cửa sổ sáng
  for(let i=0;i<3;i++){
    const id='tower'+i, c=wall.on(id), f=fort.on(id,true), lines=vein.on(id);
    const k=i-1, x=k*1.77, z=i===1?1.167:.841, y=4.794, L=i===1?3.156:2.528, lean=k*1.277;
    const at=(u:number,dx=0,dz=0):XYZ=>[x+u*lean+dx,y+L*u,z+dz];
    const tower=new Hull([[...at(0),.69],[...at(.54),.511],[...at(1),.48]],[0,0,-1]);
    c.sweep(STONE,tower.knots,[1,0,0],8,1);
    for(const v of [.146,.563,.848]) c.cuff(tower,v,v+.11,.065,SLATE,SILVER,{n:8,rimR:.025});
    for(let q=0;q<8;q++){
      const a=q*TAU/8, dx=Math.sin(a), dz=Math.cos(a);
      c.box(STONE2,[.197,.31,.179],at(.976,.522*dx,.522*dz),[0,a,-k*.19]);
      lines.wire([at(.285,.593*dx,.593*dz),at(.596,.513*dx,.513*dz),at(.77,.501*dx,.501*dz)].map(v3),.028,0xffffff,4);
      const H=.69+1.157*rnd(i,q);
      f.sweep(ICE,[[...at(.078,.63*dx,.461*dz),.29],[...at(H*.413,.831*dx,.65*dz),.219],
        [...at(H*.664,1.258*dx,.929*dz),.003]],[0,0,1],5,1);
    }
    for(let j=-2;j<=2;j++){
      const H=j===0?.49:.231+.193*rnd(i,j);
      f.sweep(ICE,[[...at(.948,j*.201),j===0?.463:.192],[...at(1+H*.55,j*.246),j===0?.276:.133],
        [...at(1+H,j*.32),.003]],[1,0,0],6,1);
      lines.wire([at(1,j*.22,-.234),at(1+H*.53,j*.232,-.163),at(1+H,j*.32)].map(v3),.019,0xffffff,3);
    }
  }
  { const p = fort.on('pool'); for (let i = 0; i < 9; i++) p.put(new THREE.CylinderGeometry(0.45 + rnd(i) * 0.4, 0.5 + rnd(i) * 0.4, 0.03, 9), ICE(0.35 + rnd(i, 2) * 0.35), [(rnd(i, 3) - 0.5) * 2.6, 0.02 + i * 0.003, -3.1 + (rnd(i, 4) - 0.5) * 1.2]); }
  // Vân băng sáng trên ngực, tay
  const vb = vein.on('chest'); for (const k of [-1, 1]) { vb.wire([0.5, 0.56, 0.6, 0.66, 0.7].map((t, i) => T.at(t, k * (1.45 + (i % 2) * 0.2), 0.04)), 0.035, 0xffffff, 4); arms.forEach((l, i) => { if ((i ? 1 : -1) === k) vein.chain(l.names, 0.22).wire([[0.36, 4.4, -0.35], [0.5, 4.1, -0.3], [0.36, 3.85, -0.22], [0.5, 3.6, -0.12]].map(([x, y, z]) => v3([k * (1.2 + x), y, z])), 0.035, 0xffffff, 4); }); }
  const iceMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.05, emissive: 0x073788, emissiveIntensity: 0.42 }), maskMat = iceMat.clone(); maskMat.transparent = true; maskMat.opacity = 0.82; maskMat.emissiveIntensity = 0.7;
  iceMat.color.setScalar(.76);
  const mats = { eyes: glow(0xff7a12), vein: glow(0x5ab8ff, 1), weak: lit(0.4), ice: iceMat, mask: maskMat };
  const da = skin.skin(); giuDa(da.geometry, [STONE, STONE2], ['padL', 'padR'].map((n) => rig.index(n))); // vai đá
  const m = { skin: da, armor: armor.skin(), royal: royal.skin(), ice: ice.skin(iceMat), fort: fort.skin(iceMat), wall: wall.skin(), vein: vein.skin(mats.vein), eye: eye.skin(mats.eyes), weak: weak.skin(mats.weak), mask: mask.skin(maskMat) };
  return { rig, arms, legs, mats, m };
}

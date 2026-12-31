import { HAT_MIN, noiKhoi } from '../species/matNet';
import { giuLuoi } from './muot';
import * as THREE from 'three';
import { carveCrest } from '../crestCarve';
import { glow, type XYZ } from '../sculpt';
import { carver, Clay, coreDisc, Hull, Limb, lit, mix, ramp, Rig, rnd, TAU, v3 } from './ngo_khung';
import { dauThan, plumes } from './than_dau';
import { handBones, sculptHand } from './ngo_nguoi';

/** Thân · Lục Tý Hầu Vương: khỉ chiến lông sẫm bờm vàng, kim cô cắm đôi lông trĩ, sáu tay, xích neo, đá quặng và đôi cột đồng. */
const FUR = 0x312c3c, FUR2 = 0x534758, DEEP = 0x1c1723, PALE = 0x736173, FACE = 0x755046, FACE2 = 0x4c353a;
const GOLD = 0xd29440, GILT = 0xffdb8d, BRONZE = 0x734329, DARK = 0x261926, STONE = 0x292431, STONE2 = 0x514859;
const IRON = 0x655453, BLACK = 0x131217, CLOTH = 0xc27a19, CLOTH2 = 0x693217, OCHRE = 0xe79715;
export const SOLE = 0.34, SEG = 0.62, LINKS = 16, PALM = 1.05;
/** Vai sáu tay: cặp trước, cặp giữa, cặp sau. */
export const SHOULDERS: XYZ[] = [[1.2, 4.5, -0.12], [1.12, 4.86, 0.3], [0.98, 4.2, 0.48]];
export const wristOf = (p: number, k: number): XYZ => [k * (SHOULDERS[p][0] + 0.6), SHOULDERS[p][1] - 2.32, SHOULDERS[p][2] - 0.2];
export function thanModel() {
  const rig = new Rig(), C = carver('than');
  rig.bone('body', [0, 2.55, 0.1]); rig.bone('chest', [0, 3.3, 0.05], 'body'); rig.bone('neck', [0, 4.95, -0.2], 'chest'); rig.bone('head', [0, 5.35, -0.5], 'neck'); rig.bone('jaw', [0, 5.22, -0.72], 'head');
  for (const [n, k] of [['L', -1], ['R', 1]] as const) { for (let i = 0; i < 4; i++) rig.bone('fea' + n + i, [k * [0.2, 0.42, 0.72, 0.98][i], [6.15, 6.75, 7.2, 7.3][i], [-0.75, -0.45, 0.1, 0.75][i]], i ? 'fea' + n + (i - 1) : 'head'); rig.bone('gate' + n, [k * 0.68, 4.05, -0.95], 'chest'); rig.bone('pad' + n, [k * 1.15, 4.95, 0], 'chest'); rig.bone('sash' + n, [k * 0.35, 2.55, -0.6], 'body'); rig.bone('sasb' + n, [k * 0.4, 1.9, -0.85], 'sash' + n); rig.bone('scar' + n, [k * 0.4, 4.8, 0.75], 'chest'); rig.bone('scab' + n, [k * 0.8, 4.4, 1.8], 'scar' + n); }
  rig.bone('sock', [1.35, 4.62, -0.5], 'chest'); rig.bone('lidA', [1.35, 5.12, -0.62], 'sock'); rig.bone('lidB', [1.35, 4.1, -0.62], 'sock'); rig.bone('gear', [0, 4.05, -1.0], 'chest'); rig.bone('hub', [0, 4.05, -1.1], 'chest'); rig.bone('back', [0, 2.55, 0.75], 'body'); rig.bone('bac1', [0, 1.8, 1.0], 'back');
  rig.bone('plume', [0, 6.1, -.72], 'head');
  for (const k of [-1, 1]) rig.bone(k < 0 ? 'eyeL' : 'eyeR', [k*.223, 5.728, -1.533], 'head');
  const arms: Limb[] = []; 'abefgh'.split('').forEach((n, j) => { const p = j >> 1, k = j % 2 ? 1 : -1, [x, y, z] = SHOULDERS[p]; arms.push(new Limb(rig, n, 'chest', [[k * x, y, z], [k * (x + 0.5), y - 1.16, z + 0.2], wristOf(p, k)], [0, 0, 1])); }); arms.forEach((l, j) => handBones(rig, l, wristOf(j >> 1, j % 2 ? 1 : -1), j % 2 ? 1 : -1, PALM));
  rig.bone('palm', [wristOf(0, -1)[0] + 0.2, wristOf(0, -1)[1] - 0.36, wristOf(0, -1)[2]], 'aF');
  const leg = (k: number) => new Limb(rig, k < 0 ? 'c' : 'd', 'body', [[k * 0.56, 2.5, 0.1], [k * 0.88, 1.48, -0.32], [k * 0.85, SOLE, 0.08]], [0, 0, -1]), legs = [leg(-1), leg(1)];
  for (let i = 0; i < LINKS; i++) rig.bone('link' + i, [0, 0, 0]); rig.bone('hook', [0, 0, 0]); for (let i = 0; i < 3; i++) rig.bone('ore' + i, [0, 0, 0]); for (let i = 0; i < 2; i++) rig.bone('pil' + i, [0, 0, 0]);
  const skin = new Clay(rig, C), gold = new Clay(rig, C), iron = new Clay(rig, C), ore = new Clay(rig, C), pil = new Clay(rig, C), vein = new Clay(rig, C), eye = new Clay(rig, C), weak = new Clay(rig, C), spark = new Clay(rig, C);
  const T = new Hull([[0, 2.0, 0.12, 0.1], [0, 2.15, 0.12, 0.52, 0.5], [0, 2.6, 0.1, 0.68, 0.6], [0, 3.05, 0.02, 0.7, 0.6], [0, 3.6, 0.0, 1.0, 0.82], [0, 4.2, 0.04, 1.24, 0.98], [0, 4.7, 0.06, 1.08, 0.84], [0, 5.0, -0.04, 0.6, 0.56], [0, 5.12, -0.1, 0.08]], [0, 0, -1]);
  const TUFT = [ramp(DEEP, FUR, PALE), ramp(DEEP, FUR2, 0x786270), ramp(BLACK, FUR, FUR2)];
  const torso = skin.chain(['body', 'chest'], 0.45), ch = skin.on('chest'), bd = skin.on('body'); torso.sweep(FUR, T.knots, [1, 0, 0], 14, 2, 0.05);
  // Cơ ngực, bụng, lưng
  for (const k of [-1, 1]) { ch.rock(FUR2, [k * 0.46, 4.32, -0.76], [0.56, 0.36, 0.17], [0.32, k * -0.3, k * -0.2], 3, 0.05); for (let i = 0; i < 3; i++) torso.rock(i ? FUR2 : FUR, [k * 0.22, 3.6 - i * 0.32, -0.7 + i * 0.05], [0.24, 0.18, 0.14], [0.1, 0, 0], 5 + i, 0.05, 0); ch.ball(FUR, [k * 0.95, 4.83, 0.15], [0.56, 0.42, 0.56], [0, 0, k * -0.35], 18); ch.ball(FUR, [k * 0.55, 4.4, 0.72], [0.55, 0.62, 0.34], [-0.2, 0, 0], 16);
    // Lông vai nằm rạp, xuôi ra sau.
    for (let i = 0; i < 16; i++) { const a = (i % 4) * 0.42 - 0.15, q = Math.floor(i / 4) * 0.27 - 0.42, x = 0.95 + Math.sin(a) * 0.5, y = 4.83 + Math.cos(a) * 0.4 * Math.sqrt(1 - q * q) - 0.03, z = 0.15 + q * 0.52; ch.lock([k * x, y, z], [k * Math.sin(a) * 0.45, -0.18 - 0.4 * Math.max(0, q) - 0.35 * Math.sin(a), 0.85], 0.5 + rnd(i, k + 3) * 0.22, 0.13, [0, 0.03, 0], TUFT[i % 3], [Math.cos(a), -k * Math.sin(a), 0], 0.36, 6); } bd.rock(FUR, [k * 0.45, 2.45, 0.35], [0.4, 0.42, 0.42], [0, 0, 0], 13); }
  for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { const t = 0.78 - r * 0.13, a = Math.PI + (i - 3) * 0.48 + (r % 2) * 0.24, p = T.at(t, a, -0.02), n = T.out(t, a); (r < 3 ? ch : bd).lock([p.x, p.y, p.z], [n.x * 0.6, -0.85, n.z * 0.6], 0.62 + rnd(r, i) * 0.25, 0.18, [0, -0.1, 0], TUFT[(r + i) % 3], [n.z, 0, -n.x], 0.4, 4); }

  // Đầu khỉ: mặt trần hình tim, mày gồ, mõm nhô, răng nanh, bờm vàng
  skin.chain(['chest', 'neck', 'head'], 0.22, true).sweep(FUR, [[0, 4.65, 0.0, 0.66, 0.6], [0, 5.0, -0.2, 0.5, 0.5], [0, 5.3, -0.45, 0.42, 0.42], [0, 5.42, -0.55, 0.08]], [1, 0, 0], 10, 2, 0.05);
  dauThan(skin, gold, eye); plumes(skin, gold);

  // Cổ giáp chữ V, đai khoá huy hiệu Mắt Khe, tà gấm viền hai lớp và giáp đá xếp vảy.
  const g = gold.on('chest'), gb = gold.on('body');
  gb.cuff(T, .183,.332,.1, DARK, GOLD, { n:18, rimR:.042 });
  gb.plate(T,.2,.311,-1.57,1.57,.139,18,3,(u,v) => v < .25 || v > .75 ? BRONZE : Math.floor(u*18)%2 ? OCHRE : BLACK);
  gb.cyl(DARK,.46,.45,.16,[0,2.64,-.747],[0,.05,-1],24);
  gb.tor(GOLD,.475,.03,[0,2.64,-.842],[0,.05,-1],26);
  carveCrest((a,b,c,h)=>gb.triangle(a,b,c,h),[0,2.64,-.836],[0,.05,-1],.37,{ hex:GILT, eye:OCHRE, th:.2 });
  for (const [n,k] of [['L',-1],['R',1]] as const) {
    for (const offset of [0,.098]) {
      const line = [[.942,4.63,-.858],[.707,4.32,-1.021],[.46,4.17,-1.061],[0,3.982,-.988]];
      g.wire(line.map(([x,y,z])=>v3([k*x,y-offset,z])), offset ? .027 : .052, offset ? GILT : GOLD);
    }
    for (let i=0;i<3;i++) {
      const x=.73-.187*i, y=4.32-.116*i;
      g.put(new THREE.OctahedronGeometry(.132),GOLD,[k*x,y,-1.045],[0,0,-k*.6],[.7,1.34,.41]);
    }
    skin.chain(['sash'+n,'sasb'+n],.35).patch((u,v)=>new THREE.Vector3(
      k*(.015+u*(.523+v*.146)+.13*v*v), 2.51-v*(1.23+.435*Math.sin(u*3.14)-.17*u),
      -.731-.231*v+u*u*.31+.093*Math.sin(u*9+v*2)),
      8,8,(u,v)=> v>.87 || u<.09 || u>.91 ? GOLD : u<.22 || u>.78 ? CLOTH2 : STONE,
      {inside:[0,2,.5],t:.021,rim:GILT,rimR:.015,back:CLOTH2});
    for (let r=0;r<3;r++) {
      const scarf=skin.chain(['scar'+n,'scab'+n],.5);
      scarf.patch((u,v)=>{
        const wave = Math.sin(8*v+1.94*r+k*.54+.8*u);
        return new THREE.Vector3(k*(.38+v*(2.45+.33*r)+.15*u+.24*wave*v),
          4.66-.39*r-v*(1.72-.28*k)-u*(.41-.284*v)+.43*v*wave+.21*Math.sin(5*v+u*.64),
          .617+v*(2.16-.29*r)+.17*Math.sin(v*9+u*2));
      },4,15,u=>u<.26?GILT:r===1?CLOTH:GOLD,{inside:[0,4,0],t:.011,back:CLOTH});
    }
    const pad=gold.on('pad'+n);
    for (let r=0;r<3;r++) for(let tooth=-1;tooth<=1;tooth++) {
      pad.patch((u,v)=>{
        const a=tooth*.905+(u-.5)*1.03, d=.12+v*(.73-.295*Math.abs(u-.5)*2)+r*.29;
        const rad=.787+r*.081+.065*Math.sin(3.14*u);
        return new THREE.Vector3(k*(1.193+Math.sin(d)*Math.cos(a)*rad),4.618+Math.cos(d)*rad-.093*r, Math.sin(a)*rad-.057);
      },4,3,u=>u<.5?STONE2:STONE, {inside:[k*1.1,4.58,0],rim:GOLD,rimR:.022,sides:'ird',t:.059,back:DARK});
    }
  }
  skin.chain(['back','bac1'],.35).patch((u,v)=>new THREE.Vector3((u-.5)*(1.15+v*.31),2.51-v*(1.11+.31*Math.sin(u*3.14)),.75+v*.32-Math.abs(u-.5)*.35),
    6,6,CLOTH,{inside:[0,2,0],t:.015,back:CLOTH2,rim:GOLD,rimR:.018});
  // Điểm yếu pha 1: ổ vai treo (vai phải), hai nắp đồng
  { const a: XYZ = [0.32, 0.05, -0.95]; coreDisc(weak.on('sock'), 0.48, [1.36, 4.6, -0.66], a); gold.on('sock').tor(GOLD, 0.51, 0.07, [1.35, 4.6, -0.63], a, 20); for (let i = 0; i < 6; i++) { const w = (i / 6) * TAU; gold.on('sock').bolt(GILT, [1.36 + Math.cos(w) * 0.5, 4.6 + Math.sin(w) * 0.52, -0.68 + Math.cos(w) * 0.17], a, 0.045); } for (const [n, s] of [['lidA', 1], ['lidB', -1]] as const) gold.on(n).patch((u, v) => { const w = u * Math.PI, r = v * 0.56; return new THREE.Vector3(1.4 + Math.cos(w) * r * 0.95, 4.6 + s * Math.sin(w) * r, -0.88 + v * v * 0.13 + Math.cos(w) * r * 0.32); }, 6, 2, (_, v) => (v > 0.72 ? 0x94632f : BRONZE), { inside: [1.2, 4.6, 0], rim: GILT, rimR: 0.03, t: 0.05, back: BLACK }); }
  // Điểm yếu pha 2: lòng bàn tay trái
  { const [x, y, z] = wristOf(0, -1), a: XYZ = [1, 0, 0], c: XYZ = [x + 0.24, y - 0.36, z]; coreDisc(weak.on('palm'), 0.46, c, a); gold.on('palm').tor(GILT, 0.48, 0.05, c, a, 18); }
  // Điểm yếu pha 3: bánh răng giữa ngực; lõi ở trục, hai cánh che
  { const c: XYZ = [0, 4.05, -1.12], w = gold.on('gear'); w.tor(GOLD, 0.66, 0.1, c, [0, 0, 1], 22, 6); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; w.box(i % 2 ? GOLD : GILT, [0.2, 0.2, 0.18], [Math.cos(a) * 0.8, 4.05 + Math.sin(a) * 0.8, -1.12], [0, 0, a]); } for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; w.box(BRONZE, [0.5, 0.12, 0.08], [Math.cos(a) * 0.4, 4.05 + Math.sin(a) * 0.4, -1.08], [0, 0, a]); } coreDisc(weak.on('hub'), 0.52, [0, 4.05, -1.14], [0, 0, -1]); w.tor(GILT, 0.55, 0.05, [0, 4.05, -1.18], [0, 0, 1], 20);
    for (const [n,k] of [['gateL',-1],['gateR',1]] as const) {
      const panel = gold.on(n);
      panel.patch((u,v) => {
        const a = v*Math.PI, r = u*.6;
        return new THREE.Vector3(k*Math.sin(a)*r, 4.05+Math.cos(a)*r, -1.36+u*u*.12);
      },4,12,(u,v) => Math.floor(u*4+v*3)%2 ? DARK : 0x2c1c24,
        { inside:[0,4.05,0], rim:GILT, rimR:.023, t:.05, back:BLACK });
      // Mỗi cánh mang nửa hoa văn để khi mở ngực không còn chi tiết che lõi.
      carveCrest((a,b,c,h)=>panel.triangle(a,b,c,h),[0,4.05,-1.365],[0,0,-1],.47,{ hex:GOLD, side:k === 1 ? -1 : 1, th:.13 });
      panel.wire(Array.from({length:15},(_,j)=>{
        const a=j*Math.PI/14;
        return new THREE.Vector3(k*.49*Math.sin(a),4.05+.49*Math.cos(a),-1.352);
      }),.015,GOLD,4);
      panel.put(new THREE.OctahedronGeometry(.132),GOLD,[k*.067,4.05,-1.428],[0,0,0],[.56,1.39,.57]);
    }
  }

  // Sáu tay
  arms.forEach((l, i) => {
    const p = i >> 1, k = i % 2 ? 1 : -1, [x, y, z] = SHOULDERS[p], W = wristOf(p, k), f = p ? 1.02 : 1.23, c = skin.chain(l.names, 0.2); c.sweep(FUR, [[k * (x - 0.22), y + 0.18, z, 0.4 * f, 0.44 * f], [k * (x + 0.08), y - 0.12, z + 0.02, 0.46 * f, 0.48 * f], [k * (x + 0.3), y - 0.65, z + 0.12, 0.36 * f, 0.37 * f], [k * (x + 0.5), y - 1.14, z + 0.18, 0.28 * f, 0.3 * f], [k * (x + 0.56), y - 1.5, z + 0.08, 0.35 * f, 0.34 * f], [k * (x + 0.6), y - 2.05, z - 0.12, 0.22 * f, 0.23 * f], [W[0], W[1] - 0.04, W[2], 0.22]], [1, 0, 0], 13, 3, 0.02);
    for (let q = 0; q < (p ? 5 : 9); q++) { const u = q / (p ? 4 : 8), a = q * 2.4 + 2, d = [Math.sin(a), Math.cos(a)]; c.lock([k * mix(x + 0.1, x + 0.55, u) + d[0] * 0.3 * f, y - 0.1 - u * 1.35, z + mix(0.05, 0.1, u) + d[1] * 0.3 * f], [d[0] * 0.45, -1, d[1] * 0.45], 0.5, 0.13, [0, 0, 0], TUFT[q % 3], [d[1], 0, -d[0]], 0.4, 4); }
    const F = new Hull([[k * (x + 0.57), y - 1.55, z + 0.06, 0.34 * f], [k * (x + 0.59), y - 1.85, z - 0.04, 0.29 * f], [k * (x + 0.6), y - 2.16, z - 0.15, 0.22 * f]], [0, 0, -1]), b = gold.on(l.names[1]);
    b.cuff(F,0,1,.06,DARK,GILT,{n:14,rimR:.038});
    for (const v of [.155,.85]) b.cuff(F,v-.06,v+.06,.106,BRONZE,GOLD,{n:14,rimR:.017,t:.016});
    const zig = Array.from({length:25},(_,i)=>F.at(i%2 ? .72 : .28,TAU*i/24,.13));
    b.wire(zig,.019,GILT,4);
    for (let j = 0; j < 6; j++) b.bolt(GOLD,F.xyz(.5,j*TAU/6,.135),F.nor(.5,j*TAU/6),.042);
    if (!p) {
      const U = new Hull([[k*(x+.092),y-.225,z+.04,.534],[k*(x+.268),y-.58,z+.103,.469]], [0,0,-1]);
      gold.on(l.names[0]).cuff(U,.11,.89,.027,BRONZE,GOLD,{n:15,rimR:.031});
    }
    sculptHand(skin, l, W, k, PALM, { fur: 0x513841, pad: FACE2, claw: ramp(0x3a2f2a, 0x8d8272, 0xd8ccb2), nail: 0.02 });
  });
  // Chân khỉ: đùi to, xà cạp vàng, bàn chân năm ngón có ngón cái toè
  legs.forEach((l, i) => {
    const k = i ? 1 : -1, c = skin.chain(l.names, 0.2); c.sweep(FUR, [[k * 0.42, 2.75, 0.12, 0.4, 0.46], [k * 0.6, 2.3, 0.0, 0.48, 0.52], [k * 0.78, 1.85, -0.2, 0.4, 0.42], [k * 0.88, 1.48, -0.3, 0.3, 0.32], [k * 0.88, 1.1, -0.1, 0.31, 0.33], [k * 0.86, 0.65, 0.05, 0.2, 0.22], [k * 0.85, 0.32, 0.08, 0.2, 0.22]], [1, 0, 0], 9, 2, 0.06);
    for (let q = 0; q < 8; q++) { const u = q / 7, a = q * 2.4, d = [Math.sin(a), Math.cos(a)]; c.lock([k * mix(0.6, 0.88, u) + d[0] * 0.36, mix(2.3, 1.5, u), mix(0, -0.25, u) + d[1] * 0.36], [d[0] * 0.4, -1, d[1] * 0.4], 0.45, 0.14, [0, 0, 0], TUFT[q % 3], [d[1], 0, -d[0]], 0.4, 4); }
    const F = new Hull([[k * 0.88, 1.2, -0.16, 0.33], [k * 0.87, 0.85, 0.0, 0.29], [k * 0.86, 0.5, 0.07, 0.23]], [0, 0, -1]); gold.on(l.names[1]).cuff(F, 0.05, 0.95, 0.05, BRONZE, GILT, { n: 12, rimR: 0.045, studs: 0 }); gold.on(l.names[1]).cuff(F, 0.4, 0.62, 0.09, GOLD, GILT, { n: 12, rimR: 0.016, studs: 5, stud: 0xd8402a });
    const f = skin.on(l.names[2], true); f.sweep(FACE2, [[k * 0.85, 0.2, 0.42, 0.06], [k * 0.85, 0.2, 0.3, 0.19, 0.19], [k * 0.86, 0.2, 0.0, 0.2, 0.2], [k * 0.88, 0.15, -0.35, 0.27, 0.15], [k * 0.88, 0.12, -0.5, 0.24, 0.11], [k * 0.88, 0.11, -0.55, 0.03]], [1, 0, 0], 9, 2); for (let q = 0; q < 4; q++) { const tx = k * (0.88 + (q - 1.2) * 0.13); f.sweep(FACE, [[tx, 0.13, -0.44, 0.075, 0.09], [tx + k * (q - 1.2) * 0.02, 0.14, -0.62, 0.075, 0.085], [tx + k * (q - 1.2) * 0.03, 0.075, -0.78 + q * 0.03, 0.05, 0.06], [tx, 0.05, -0.83 + q * 0.03, 0.01]], [1, 0, 0], 6, 1); } f.sweep(FACE, [[k * 0.7, 0.15, -0.1, 0.09], [k * 0.52, 0.14, -0.3, 0.085], [k * 0.45, 0.09, -0.46, 0.055], [k * 0.44, 0.06, -0.52, 0.01]], [0, 1, 0], 6, 1);
  });

  // Xích neo: từng khúc hai mắt, mỗi khúc một xương; móc neo vàng
  for (let i = 0; i < LINKS; i++) iron.on('link' + i).links([[0, 0, 0.02], [0, 0, SEG * 0.55]], 0.2, 0.062, i % 4 ? IRON : 0x8a6a34);
  { const H = iron.on('hook'); H.tor(GOLD, 0.17, 0.06, [0, 0, 0.12], [1, 0, 0], 12); H.cyl(GOLD, 0.09, 0.08, 0.95, [0, 0, 0.75], [0, 0, 1], 8); H.box(BRONZE, [0.75, 0.12, 0.12], [0, 0, 0.42]); for (const k of [-1, 1]) { H.sweep(ramp(GOLD, GILT, 0xfff0c0), [[0, 0, 1.2, 0.1], [k * 0.28, 0, 1.22, 0.1], [k * 0.52, 0, 1.0, 0.085], [k * 0.62, 0, 0.72, 0.05], [k * 0.64, 0, 0.55, 0.004]], [0, 1, 0], 6, 2); H.ball(GILT, [k * 0.39, 0, 0.42], 0.08, [0, 0, 0], 6); } }
  // Ba tảng quặng vân vàng; đôi cột đồng quấn xích
  for (let i=0;i<3;i++) {
    const rock=ore.on('ore'+i,true);
    rock.rock(STONE2,[0,0,0],[.93,.764,.864],[0,0,0],21+i,.127,2);
  }
  for (let i=0;i<2;i++) {
    const c=pil.on('pil'+i), rune=vein.on('pil'+i), L=1.91;
    c.cyl(STONE,.368,.368,2*L,[0,0,0],[0,1,0],14);
    for (let j=0;j<14;j++) {
      const a=j*TAU/14;
      c.wire([-1.55,1.55].map(y=>new THREE.Vector3(Math.cos(a)*.366,y,Math.sin(a)*.366)),.023,STONE2,4);
    }
    for (const s of [-1,1]) {
      c.cyl(BRONZE,.441,.441,.47,[0,s*(L-.155),0],[0,1,0],18);
      for (const y of [L-.4,L-.31,L+.029]) c.tor(y>L?GILT:GOLD,.444,.043,[0,s*y,0],[0,1,0],18);
      c.cyl(STONE,.37,.37,.127,[0,s*(L+.102),0],[0,1,0],18);
      rune.tor(0xffffff,.263,.028,[0,s*(L+.174),0],[0,1,0],18);
      c.put(new THREE.OctahedronGeometry(.247),GOLD,[0,s*(L+.181),0],[0,0,0],[1,.67,1]);
      c.tor(GOLD,.379,.041,[0,s*.547,0],[.132,1,0],18);
    }
    for (const k of [-1,1]) {
      const path: XYZ[]=Array.from({length:19},(_,q)=>[Math.cos(q*.55)*.403,k*(.46+q*.061),Math.sin(q*.55)*.403]);
      c.links(path,.128,.044,GOLD);
      rune.wire(path.map(([x,y,z])=>new THREE.Vector3(-x*.925,y,-z*.925)),.019,0xffffff,4);
    }
  }
  // Mạch lôi kim trên tay, ngực
  arms.forEach((l, i) => { const p = i >> 1, k = i % 2 ? 1 : -1, [x, y, z] = SHOULDERS[p]; vein.chain(l.names, 0.2).wire([[0.12, 0.05, -0.46], [0.3, -0.25, -0.38], [0.18, -0.5, -0.27], [0.42, -0.8, -0.14], [0.36, -1.1, -0.12]].map(([a, b, c]) => v3([k * (x + a), y + b, z + c * (p ? 0.88 : 1)])), (u) => 0.032 * (1 - u * 0.6), 0xffffff, 4); });
  const vb = vein.on('chest'); for (const k of [-1, 1]) vb.wire([[0.9, 4.05, -0.72], [0.8, 3.85, -0.72], [0.86, 3.65, -0.62], [0.68, 3.45, -0.66]].map(([x, y, z]) => v3([k * x, y, z])), 0.03, 0xffffff, 4);
  { const s = spark.on('hub'); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; s.wire([0.6, 0.8, 1.0, 1.25].map((r, q) => new THREE.Vector3(Math.cos(a + (q % 2) * 0.18) * r, 4.05 + Math.sin(a + (q % 2) * 0.18) * r, -1.16 + q * 0.05)), (u) => 0.03 * (1 - u) + 0.004, 0xffffff, 4); } }
  sonHauVuong(C.metal);
  const quang = C.metal.clone();
  sonHauVuong(quang, true);
  const mats = { eyes: glow(0xff4208), vein: glow(0xffb63a, 1), weak: lit(0.4) };
  const m = { skin: skin.skin(), gold: gold.skin(), iron: iron.skin(), ore: tangDa(ore.skin(quang)), pil: pil.skin(), vein: vein.skin(mats.vein), eye: eye.skin(mats.eyes), weak: weak.skin(mats.weak), spark: spark.skin(mats.vein) };
  return { rig, arms, legs, mats, m };
}

/** Tảng quặng là đá: giữ nguyên mặt đẽo, không bo tròn. */
const tangDa = (o: THREE.SkinnedMesh) => { giuLuoi(o.geometry); return o; };

/** Lông than và kim loại xước trên cùng một lưới. Vân tính ở tư thế gốc để bám theo từng khớp. */
function sonHauVuong(m: THREE.MeshStandardMaterial, rock = false) {
  m.customProgramCacheKey = () => rock ? 'than-quang' : 'than-kim-loi';
  m.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 bindPos;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      bindPos = position;
    `);
    shader.fragmentShader = `varying vec3 bindPos;\n${rock ? HAT_MIN : ''}\n` + shader.fragmentShader
      .replace('#include <normal_fragment_maps>', rock ? `#include <normal_fragment_maps>
        // Mặt đá: hốc sứt to, sần nhỏ, và khe nứt lõm xuống quanh mạch kim
        vec3 q = bindPos*3.6 + .22*sin(bindPos.zyx*8.) + .06*sin(bindPos.yzx*35.);
        float crack = abs(sin(q.x+.63*q.y)+sin(q.z-1.28*q.y)*.84+.31*sin(q.z*2.65));
        float hoc = smoothstep(.3,.62,may(bindPos*7.)), san = cang(may(bindPos*24.)), khoang = smoothstep(.72,.8,may(bindPos*41.))*(1.-smoothstep(.006,.016,length(fwidth(bindPos))));
        ${noiKhoi('.02*hoc + .006*san - .03*exp(-crack*9.)', '1.0', { tan: 36, cao: 0.0014, gan: 0.006, xa: 0.018 }).replace('vStone', 'bindPos')}
      ` : '#include <normal_fragment_maps>')
      .replace('#include <roughnessmap_fragment>', `
        // Da mặt và răng ngả hồng, vàng thì gần như không có xanh lam: tách theo tỉ lệ để da không bóng như kim loại.
        float tint = vColor.b/max(vColor.r,.001);
        float hide = smoothstep(.28,.32,tint)*(1.-smoothstep(.62,.8,tint))*smoothstep(.02,.055,vColor.r);
        float metal = smoothstep(.065, .24, vColor.r-vColor.b)*smoothstep(.03,.17,vColor.g)*(1.-hide);
        float roughnessFactor = ${rock ? '.95' : 'mix(.77,.34,metal)'};
      `)
      .replace('#include <metalnessmap_fragment>', rock ? 'float metalnessFactor = 0.;' : 'float metalnessFactor = .08 + .58*metal;')
      .replace('#include <opaque_fragment>', `
        vec3 p=bindPos;
        float strand=abs(p.x)*182.+p.z*93.+sin(p.y*5.+p.z*4.)*17.+sin(p.y*17.+p.x*21.)*2.;
        float scratch=sin(strand)*.105+sin(strand*2.4+p.z*21.)*.065;
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.), 2.7);
        float up = smoothstep(-.55,.8,normal.y+.26*normal.x);
        ${rock ? `outgoingLight *= (.7+.24*hoc+.22*san)*(1.-.45*exp(-crack*6.));
        outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight,vec3(.34)))*vec3(1.06,1.,.95), .2) + khoang*.05;` : 'outgoingLight *= .93+scratch*(1.-hide)*(1.-smoothstep(1.2,4.,fwidth(strand)));'}
        outgoingLight += diffuseColor.rgb*(.16+.22*up+.26*metal);
        outgoingLight += ${rock ? '.3*' : ''}rim*mix(vec3(.17,.095,.11),vec3(1.05,.58,.21),up)*(.44+.61*metal);
        float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
        outgoingLight /= 1.+.37*max(peak-.96,0.);
        ${rock ? `
          outgoingLight += vec3(1.,.38,.048)*(.23*exp(-crack*7.)+2.8*exp(-crack*37.));
        ` : ''}
        #include <opaque_fragment>
      `);
  };
}

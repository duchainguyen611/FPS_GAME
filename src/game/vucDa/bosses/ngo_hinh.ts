import * as THREE from 'three';
import { glow, type XYZ } from '../sculpt';
import { carver, Clay, coreDisc, FIRE, flameMat, Hull, Limb, lit, mix, ramp, Rig, rnd, TAU, v3, type Carve, type Knot } from './ngo_khung';

/** Ngọ · Thiên Mã Phần Thiên: ngựa chiến than đen, giáp đồng mỏ, bờm lửa và đôi bánh xe mặt trời. Nặn ở tư thế đứng bốn chân. */
const HIDE = 0x211f29, FLESH = 0x37313b, COAL = 0x25252b, ROCK = 0x343340, IRON = 0x282737, WORN = 0x938575, RUST = 0x805137, BLACK = 0x141318, OCHRE = 0xe79715, BRONZE = 0x85502b, GOLD = 0xd59549, GILT = 0xffd784, RED = 0xa11921, BONE = 0xd8c9a4;
export const HOOF = 0.5;
export function ngoModel() {
  const rig = new Rig(), C = carver('ngo'), clock = { value: 0 };
  rig.bone('body', [0, 2.8, 1.15]); rig.bone('chest', [0, 2.85, -0.25], 'body'); rig.bone('neck', [0, 3.1, -1.3], 'chest'); rig.bone('neck2', [0, 3.95, -1.95], 'neck'); rig.bone('head', [0, 4.72, -2.4], 'neck2'); rig.bone('jaw', [0, 4.28, -2.42], 'head');
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    rig.bone('ear' + n, [k * 0.24, 4.98, -2.35], 'head'); rig.bone('mane' + n, [k * 0.05, 3.9, -1.75], 'neck2'); rig.bone('low' + n, [k * 0.05, 3.2, -1.15], 'neck'); rig.bone('pe' + n, [k * 0.95, 3.2, -1.35], 'chest');
    rig.bone('vai' + n, [k * .9, 3.39, -1.16], 'chest');
    rig.bone('ao' + n, [k * .93, 3.35, .38], 'body');
    rig.bone('wheel' + n, [k * 1.5, 3.45, 0.75]); rig.bone('cloth' + n, [k * 0.95, 3.15, 0.6], 'body'); rig.bone('bk' + n, [k * 0.5, 1.7, 0.5], 'body'); rig.bone('rib' + n, [k * 1.05, 3.05, -1.0], 'chest'); rig.bone('ribb' + n, [k * 1.35, 2.95, 0.1], 'rib' + n);
    for (let i = 0; i < 4; i++) rig.bone('sh' + n + i, [k * 0.55, 3.75 - (i > 2 ? 0.1 : 0), [-1.0, -0.2, 0.75, 1.6][i]], i < 2 ? 'chest' : 'body');
  }
  rig.bone('hair', [0, 4.0, -1.95], 'neck2'); rig.bone('hairH', [0, 4.8, -2.4], 'head'); rig.bone('hairN', [0, 3.3, -1.3], 'neck'); rig.bone('maneH', [0, 4.8, -2.4], 'head'); rig.bone('heart', [0, 2.12, -1.8], 'chest'); rig.bone('lamp', [0, 1.7, 0.55], 'body');
  rig.bone('tail', [0, 3.3, 2.15], 'body'); rig.bone('tail1', [0, 2.75, 2.85], 'tail'); rig.bone('tail2', [0, 1.95, 3.2], 'tail1'); rig.bone('tailF', [0, 3.2, 2.3], 'tail');
  rig.bone('mien', [0,5,-2.59], 'head');
  rig.bone('coal', [0, 0, 0]);
  const front = (k: number) => new Limb(rig, k < 0 ? 'a' : 'b', 'chest', [[k * 0.72, 2.6, -1.2], [k * 0.78, 1.5, -1.32], [k * 0.78, HOOF, -1.2]], [0, 0, -1]);
  const hind = (k: number) => new Limb(rig, k < 0 ? 'c' : 'd', 'body', [[k * 0.62, 2.8, 1.45], [k * 0.84, 2.0, 0.98], [k * 0.82, 1.32, 1.85], [k * 0.82, HOOF, 1.62]], [0, 0, -1]);
  const legs = [front(-1), front(1), hind(-1), hind(1)]; for (const l of legs) rig.bone('fl' + l.names[0][0], [rig.at[l.names[0][0] + 'F'].x, 0.35, rig.at[l.names[0][0] + 'F'].z], l.names[0][0] + 'F');
  rig.bone('ember', [0.82, 0.3, 1.24], 'dF'); rig.bone('capA', [0.82 - 0.36, 0.3, 1.3], 'dF'); rig.bone('capB', [0.82 + 0.36, 0.3, 1.3], 'dF');

  // Các lớp trang phục bung ngay tại khớp. Tấm che ở pha trước rút vào dưới giáp mới.
  rig.bone('matNa',[0,4.59,-2.86],'head');
  rig.bone('vuongMien',[0,5,-2.58],'head');
  rig.bone('daiLua',[0,1.63,.55],'body');
  for (const side of ['L','R']) {
    const k=side==='L' ? -1:1;
    rig.bone('hong'+side,[k*1,3,.55],'cloth'+side);
    rig.bone('co'+side,[k*.46,4,-1.93],'neck2');
    rig.bone('giap'+side,[k*.74,3.08,-1.85],'pe'+side);
    rig.bone('canh'+side,[k*1.02,3.39,-1.2],'chest');
  }
  const T = new Hull([[0, 3.02, 2.4, 0.12], [0, 3.0, 2.1, 0.7, 0.62], [0, 2.92, 1.45, 1.0, 0.98], [0, 2.86, 0.7, 0.92, 0.88], [0, 2.78, -0.1, 1.02, 1.06], [0, 2.84, -0.9, 1.1, 1.16], [0, 2.9, -1.5, 0.86, 0.96], [0, 2.92, -1.85, 0.4, 0.5], [0, 2.92, -1.98, 0.02]]);
  const NK = new Hull([[0, 2.75, -1.05, 0.75, 1.05], [0, 3.3, -1.5, 0.69, 0.92], [0, 3.85, -1.85, 0.58, 0.78], [0, 4.4, -2.15, 0.465, 0.61], [0, 4.75, -2.38, 0.33, 0.42], [0, 4.95, -2.5, 0.05]], [0, 0.6, 0.8]);
  const skin = new Clay(rig, C), hair = new Clay(rig, C), shell = new Clay(rig, C), wheel = new Clay(rig, C), vein = new Clay(rig, C), eye = new Clay(rig, C), fire = new Clay(rig, C), weak = new Clay(rig, C), sun = new Clay(rig, C);
  // Chỉ gửi các lớp đã mở sang GPU. Vó có lửa ở cả ba pha, bờm lửa chỉ có từ pha hai.
  const redArmor = new Clay(rig, C), regalia = new Clay(rig, C), hoofFire = new Clay(rig, C);
  const torso = skin.chain(['body', 'chest'], 0.7), neck = skin.chain(['chest', 'neck', 'neck2', 'head'], 0.4);
  torso.sweep(HIDE, T.knots, [1, 0, 0], 16, 2, 0.05); neck.sweep(HIDE, NK.knots, [1, 0, 0], 12, 2, 0.08);
  for (const k of [-1, 1]) {
    const ch = skin.on('chest', true), bd = skin.on('body', true);
    ch.rock(HIDE, [k * 0.44, 2.5, -1.62], [0.48, 0.66, 0.46], [0.2, 0, k * 0.2], 3); ch.rock(FLESH, [k * 0.8, 2.86, -1.12], [0.42, 0.86, 0.6], [0.25, 0, k * -0.08], 5); ch.rock(HIDE, [k * 0.78, 2.3, -0.8], [0.36, 0.5, 0.5], [0.4, 0, 0], 6);
    bd.rock(FLESH, [k * 0.66, 2.86, 1.45], [0.5, 0.86, 0.78], [-0.35, 0, k * -0.06], 7); bd.rock(HIDE, [k * 0.6, 2.35, 1.0], [0.4, 0.55, 0.5], [0.2, 0, 0], 8);
    for (let i = 0; i < 4; i++) { const z = -0.45 + i * 0.36; torso.sweep(FLESH, [[k * 0.72, 3.55, z, 0.1], [k * 1.02, 2.95, z + 0.08, 0.13], [k * 0.86, 2.3, z - 0.02, 0.1], [k * 0.4, 1.86, z - 0.1, 0.02]], [0, 1, 0], 6, 2); }
    // Gân cổ nối ức lên hàm
    neck.sweep(FLESH, [[k * 0.5, 2.9, -1.75, 0.12], [k * 0.44, 3.4, -2.05, 0.17], [k * 0.3, 3.95, -2.28, 0.13], [k * 0.22, 4.3, -2.42, 0.03]], [1, 0, 0], 7, 2, 0.1);
  }

  // Đầu: u dọc sọ từ đỉnh đầu tới mõm, w nhô lên trán.
  const H = (x: number, u: number, w: number): XYZ => [x, 4.74 - 0.6 * u + 0.8 * w, -2.36 - 0.8 * u - 0.6 * w], hd = (x: number, u: number, w: number, r: number, h = r): Knot => [...H(x, u, w), r, h];
  const SK = new Hull([hd(0, -0.24, 0, 0.12), hd(0, 0, 0, 0.36, 0.38), hd(0, 0.4, 0.02, 0.48, 0.44), hd(0, 0.85, -0.02, 0.36, 0.35), hd(0, 1.3, -0.07, 0.31, 0.29), hd(0, 1.64, -0.1, 0.335, 0.297), hd(0, 1.84, -0.13, 0.23, 0.216), hd(0, 1.9, -0.13, 0.02)], [0, 0.8, -0.6]);
  const head = skin.on('head'), jaw = skin.on('jaw'), smooth = skin.on('head');
  head.sweep(HIDE, SK.knots, [1, 0, 0], 12, 2, 0.05);
  jaw.sweep(HIDE, [hd(0, 0.12, -0.42, 0.28, 0.2), hd(0, 0.55, -0.44, 0.33, 0.24), hd(0, 1.05, -0.524, 0.265, 0.164), hd(0, 1.45, -0.562, 0.253, 0.155), hd(0, 1.64, -0.55, 0.12, 0.08), hd(0, 1.68, -0.53, 0.01)], [1, 0, 0], 10, 2);
  jaw.sweep(0x6e2a22, [hd(0, 0.2, -0.36, 0.18, 0.1), hd(0, 0.8, -0.38, 0.17, 0.08), hd(0, 1.35, -0.44, 0.13, 0.05), hd(0, 1.5, -0.45, 0.01)], [1, 0, 0], 8, 2);
  smooth.sweep(0x2a0f10, [hd(0, 0.35, -0.3, 0.26, 0.12), hd(0, 1.0, -0.3, 0.21, 0.08), hd(0, 1.62, -0.3, 0.17, 0.06), hd(0, 1.7, -0.3, 0.01)], [1, 0, 0], 8, 2);
  vein.on('jaw').ball(0xffffff, H(0, 0.32, -0.34), [0.17, 0.12, 0.16]);
  for (const k of [-1, 1]) {
    const f = (c: Carve, hex: number, p: Knot[], side: XYZ = [0, 1, 0], n = 8, flute = 0) => c.sweep(hex, p.map(([x, u, w, r, h]) => hd(k * x, u, w, r, h)), side, n, 2, flute);
    head.rock(FLESH, H(k * 0.3, 0.32, -0.26), [0.2, 0.36, 0.42], [-0.6, 0, k * 0.1], 11); // gò má tròn
    f(smooth, BLACK, [[0.34, 0.26, 0.22, 0.05], [0.39, 0.5, 0.12, 0.19, 0.14], [0.35, 0.9, 0.0, 0.05]]);
    f(eye.on('head'), 0xff7c20, [[.46,.24,.24,.02],[.518,.455,.173,.069,.103],[.487,.64,.14,.076,.079],[.33,.897,.17,.014]]);
    eye.on('head').ball(0xffffff,H(k*.553,.556,.173),[.042,.079,.075]);
    f(smooth, GOLD, [[.169,1.12,.21,.011],[.411,.74,.252,.052],[.565,.35,.349,.051],[.621,-.18,.395,.006]]);
    f(smooth, BRONZE, [[.334,.98,-.11,.011],[.466,.668,-.04,.037],[.52,.396,-.035,.05],[.558,.24,-.12,.02]]);
    f(head, FLESH, [[0.2, 0.98, 0.16, 0.03], [0.42, 0.7, 0.22, 0.09], [0.51, 0.4, 0.33, 0.11], [0.46, 0.02, 0.42, 0.015]], [0, 1, 0], 7, 0.15); // chân mày dữ
    f(head, HIDE, [[0.3, 0.92, -0.08, 0.04], [0.42, 0.66, -0.08, 0.075], [0.45, 0.34, -0.02, 0.07], [0.38, 0.02, 0.04, 0.02]], [0, 1, 0], 6);
    f(head, HIDE, [[0.2, 1.42, 0.06, 0.05], [0.28, 1.6, 0.02, 0.1], [0.24, 1.78, -0.06, 0.06]], [0, 1, 0], 7); // cánh mũi
    smooth.ball(BLACK, H(k * .249, 1.74, .039), [.082, .127, .111], [0.5, k * 0.4, 0]); eye.on('head').ball(0xff9a3a, H(k * .283, 1.78, .045), [.027,.052,.026]);
    for (let i = 0; i < 6; i++) { const u = 1.68 - i * 0.17, x = 0.2 - (i ? 0 : 0.08) + (i > 2 ? 0.03 : 0), L = i === 1 ? 0.238 : 0.111 + rnd(i, 2) * 0.028; smooth.sweep(BONE, [hd(k * x, u, -0.29, 0.05), hd(k * x, u + 0.02, -0.29 - L * 0.6, 0.035), hd(k * x * 0.96, u - 0.02, -0.29 - L, 0.004)], [1, 0, 0], 5, 1); const l = i === 0 ? .162 : .099; skin.on('jaw').sweep(BONE, [hd(k * x * 0.86, u - 0.14, -0.49, 0.045), hd(k * x * 0.86, u - 0.12, -0.49 + l * 0.6, 0.032), hd(k * x * 0.84, u - 0.16, -0.49 + l, 0.004)], [1, 0, 0], 5, 1); }
    const e = skin.on(k < 0 ? 'earL' : 'earR', true); e.sweep(HIDE, [[k * 0.22, 4.95, -2.32, 0.1, 0.08], [k * 0.29, 5.2, -2.3, 0.15, 0.08], [k * 0.31, 5.48, -2.36, 0.09, 0.05], [k * 0.27, 5.74, -2.46, 0.005]], [1, 0, 0], 7, 2); e.sweep(BLACK, [[k * 0.24, 5.05, -2.4, 0.04], [k * 0.3, 5.25, -2.39, 0.09, 0.03], [k * 0.29, 5.55, -2.42, 0.01]], [1, 0, 0], 5, 1);
    // Giáp má: hai tấm đồng xếp lớp
    smooth.cyl(BRONZE, 0.21, 0.17, 0.1, H(k * 0.5, 0.3, -0.24), [k, 0, 0], 12); smooth.tor(GILT, 0.17, 0.03, H(k * 0.55, 0.3, -0.24), [k, 0, 0], 14, 4); smooth.bolt(GOLD, H(k * 0.57, 0.3, -0.24), [k, 0, 0], 0.06);
    for (const P of [[[0.4, -0.02, 0.18], [0.46, 0.1, 0.0], [0.5, 0.24, -0.16]], [[0.5, 0.4, -0.28], [0.44, 0.72, -0.24], [0.33, 1.05, -0.2], [0.3, 1.2, -0.02], [0.2, 1.24, 0.17]]] as XYZ[][]) smooth.wire(P.map(([x, u, w]) => v3(H(k * x, u, w))), 0.034, RUST, 5);
  }
  // Vương miện hình cánh chim và đường gờ dọc sống mũi.
  smooth.plate(SK, .139, u => .486 - Math.abs(u-.5)*.36, -.86, .86,
    (u,v) => .035 + .12*(1-Math.abs(u-.5)*2)*(1-v), 8, 6, u => Math.abs(u-.5)<.09 ? GOLD : IRON,
    { rim: GOLD, rimR: .023, t: .032 });
  for (const k of [-1,1]) {
    smooth.sweep(GILT,[hd(0,.81,.348,.018),hd(.19*k,.49,.446,.043),hd(.3*k,.12,.408,.05),hd(.47*k,-.2,.41,.012)],[1,0,0],5,2);
    smooth.sweep(BRONZE,[hd(.07*k,.721,.389,.019),hd(.108*k,.907,.306,.031),hd(.1*k,1.37,.214,.018),hd(.062*k,1.6,.197,.003)],[1,0,0],5,2);
    const crown=skin.on('mien');
    for (let i=0;i<3;i++) {
      const x=.36+.114*i, h=.58-.136*i;
      crown.sweep(ramp(BRONZE,GILT,BRONZE,GILT),[
        hd(k*(x-.13),.13,h-.16,.08),hd(k*x,-.05,h+.01,.133,.067),
        hd(k*(x+.18),-.34,h+.16,.096,.048),hd(k*(x+.21),-.74+i*.086,h+.28,.006)
      ], [1,0,0],6,2);
    }
  }
  smooth.ball(BRONZE,H(0,.31,.55),[.159,.21,.121],[.65,0,0]);
  eye.on('head').ball(0xff6820,H(0,.31,.639),[.07,.127,.062],[.65,0,0]);

  const mask=redArmor.on('matNa'), helm=regalia.on('vuongMien');
  mask.plate(SK,.14,u=>.84-.25*Math.abs(u-.5),-.76,.76,
    u=>.125+.038*Math.cos(6.28*(u-.5)),8,7,(u,v)=>v>.81?RED:Math.abs(.5-u)<.12?GOLD:IRON,
    {rim:GILT,rimR:.027,t:.047});
  for(const k of [-1,1]){
    mask.wire([.31,.38,.47,.54,.65,.72].map(t=>SK.at(t,k*(.31+.23*Math.cos(t*11)),.195)),.023,GILT);
  }
  helm.sweep(ramp(GOLD,GILT,BRONZE,GILT),[hd(0,.75,.42,.024),hd(0,.39,.59,.152,.076),
    hd(0,.1,.925,.169,.12),hd(0,-.28,1.53,.006)],[1,0,0],6,2);
  for(const k of [-1,1]) {
    mask.sweep(ramp(GOLD,IRON,GOLD),[hd(k*.39,1.07,-.11,.024),hd(k*.442,.74,-.15,.11,.059),
      hd(k*.536,.334,-.13,.182,.102),hd(k*.56,-.094,.021,.081),hd(k*.711,-.42,.061,.005)],[0,1,0],5,2);
    mask.sweep(GILT,[hd(k*.37,1.1,-.114,.009),hd(k*.515,.66,-.178,.025),hd(k*.69,.27,-.127,.045),hd(k*.701,-.324,.064,.005)],[0,1,0],5,2);
    for(let j=0;j<3;j++) {
      const e=.25*j;
      helm.sweep(ramp(BRONZE,0xffcb5b,GOLD,GILT),[hd(k*.09,.41,.548,.055),hd(k*(.265+e*.24),.25,.612-e*.36,.124,.09),
        hd(k*(.41+.57*e),-.126,.916-e*.55,.106,.06),hd(k*(.72+e*1.24),-.62,1.22-e*.72,.001)],[1,0,0],6,2);
    }
    helm.sweep(RED,[hd(.1*k,.442,.556,.021),hd(.27*k,.145,.805,.059),hd(.415*k,-.282,.971,.005)],[1,0,0],5,2);
  }
  helm.ball(0xff3011,H(0,.275,.839),[.128,.183,.117],[.55,0,0]);
  // Chân: bắp than đẽo, tấm than trước ống, vòng đồng, móng sắt nung
  legs.forEach((l, i) => {
    const k = i % 2 ? 1 : -1, fr = i < 2, J = l.names.map((n) => rig.at[n]), c = skin.chain(l.names, 0.16), z = fr ? -1.2 : 1.62, x = k * (fr ? 0.78 : 0.82), n = l.names, F = n[n.length - 1];
    if (fr) c.sweep(HIDE, [[J[0].x, 2.85, -1.1, 0.3, 0.42], [J[0].x, 2.45, -1.2, 0.36, 0.44], [k * 0.76, 1.95, -1.27, 0.29, 0.32], [k * 0.78, 1.52, -1.32, 0.25, 0.26], [k * 0.78, 1.2, -1.28, 0.19, 0.2], [k * 0.78, 0.8, -1.22, 0.18, 0.2], [k * 0.78, 0.55, -1.2, 0.24, 0.26], [k * 0.78, 0.4, -1.22, 0.26, 0.28]], [1, 0, 0], 9, 2, 0.08);
    else c.sweep(HIDE, [[k * 0.6, 3.0, 1.5, 0.34, 0.6], [k * 0.72, 2.5, 1.3, 0.42, 0.62], [k * 0.83, 2.02, 1.08, 0.33, 0.44], [k * 0.83, 1.65, 1.42, 0.24, 0.29], [k * 0.82, 1.33, 1.82, 0.21, 0.25], [k * 0.82, 0.98, 1.74, 0.18, 0.2], [k * 0.82, 0.65, 1.64, 0.2, 0.22], [k * 0.82, 0.42, 1.6, 0.27, 0.29]], [1, 0, 0], 9, 2, 0.08);
    // Gối và khoeo bọc sắt
    if (fr) { const kn = skin.on(n[1], true); kn.rock(IRON, [k * 0.78, 1.52, -1.42], [0.25, 0.27, 0.2], [0, 0, 0], 21, 0.06); kn.bolt(GILT, [k * 0.78, 1.52, -1.6], [0, 0, -1], 0.07); }
    else skin.on(n[2], true).rock(IRON, [k * 0.82, 1.38, 1.98], [0.22, 0.26, 0.2], [0.4, 0, 0], 23, 0.06);
    const shin = new Hull(fr ? [[k * 0.78, 1.35, -1.3, 0.2], [k * 0.78, 0.8, -1.22, 0.2], [k * 0.78, 0.55, -1.2, 0.24]] : [[k * 0.82, 1.3, 1.82, 0.21], [k * 0.82, 0.9, 1.72, 0.2], [k * 0.82, 0.58, 1.63, 0.22]], [0, 0, -1]), sb = skin.on(n[fr ? 1 : 2]);
    sb.cuff(shin, .034,.948, .078, IRON, GOLD, { n: 14, rimR: .043 });
    sb.cuff(shin, .066,.264,.11, BRONZE,GILT,{n:12,rimR:.018,studs:7,stud:GILT});
    for(const m of [-1,1]) sb.wire([0,.2,.4,.6,.8,1].map(u=>shin.at(.28+.62*u,m*(.91-.68*Math.sin(u*2.41)),.145)),.02,GOLD,4);
    sb.plate(shin,.18,u=>.76-.4*Math.abs(.5-u),-.52,.52,.14,4,3,ROCK,{rim:GOLD,rimR:.017,t:.025});
    const bone=n[fr?1:2], origin=rig.at[bone].toArray() as XYZ;
    rig.bone('ung'+F,origin,bone);
    rig.bone('lua'+F,origin,bone);
    const greave=redArmor.on('ung'+F), royal=regalia.on('lua'+F);
    greave.plate(shin,0,u=>.95-.43*Math.abs(u-.5),-1.5,1.5,.172,9,4,(u,v)=>v<.2?BRONZE:Math.abs(u-.5)<.2?RED:0x573032,
      {rim:GOLD,rimR:.031,t:.047});
    for (const e of [-1,1]) {
      greave.sweep(ramp(GOLD,GILT,BRONZE),[[...shin.xyz(.58,e*.024,.212),.008],
        [...shin.xyz(.39,e*.495,.246),.066,.021],[...shin.xyz(.2,e*.967,.218),.009]],[0,1,0],5,2);
      greave.wire([.22,.38,.53,.71].map(t=>shin.at(t,e*(1.31-t),.235)),.021,GILT,4);
      royal.sweep(ramp(BRONZE,GILT,GOLD),[[...shin.xyz(.58,e*1.03,.24),.021],
        [...shin.xyz(.14,e*1.04,.255),.114,.06],[x+e*.414,1.58,z-.28,.087,.042],[x+e*.53,1.87,z-.154,.005]],[1,0,0],5,2);
    }
    for (const side of [-1,1]) {
      greave.wire([.81,.54,.2].map((v,j)=>shin.at(v,side*[.12,.65,.918][j],.237)),.023,GILT);
      royal.wire([.59,.39,.18].map((v,j)=>shin.at(v,side*[.015,.379,.012][j],.347)),.021,BRONZE);
    }
    royal.bolt(RED,shin.xyz(.38,0,.35),shin.nor(.38,0),.086);
    royal.cuff(shin,.06,.385,.242,0xa41419,GILT,{n:12,rimR:.032,studs:8,stud:GOLD});
    royal.plate(shin,0,u=>.89-.69*Math.abs(u-.5),-.64,.64,.295,5,3,GOLD,{rim:GILT,rimR:.024,t:.024});
    // Móng: chụp sắt, đế, khe nung và tua lửa
    const h = skin.on(F, true); h.put(new THREE.CylinderGeometry(0.281, 0.4, 0.42, 9), 0x3a3236, [x, 0.22, z - 0.03], [0, 0, 0], [1, 1, 1.12]); h.put(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 9), IRON, [x, 0.04, z - 0.03], [0, 0, 0], [1, 1, 1.12]); skin.on(F).tor(GOLD, 0.29, 0.04, [x, 0.42, z - 0.02], [0, 1, 0], 14);
    for (let q = 0; q < 7; q++) { const a = (q / 7) * TAU + 0.2; vein.on(F).wire([v3([x + Math.sin(a) * 0.3, 0.37, z - 0.03 - Math.cos(a) * 0.33]), v3([x + Math.sin(a + 0.1) * 0.375, 0.2, z - 0.03 - Math.cos(a + 0.1) * 0.42]), v3([x + Math.sin(a - 0.05) * 0.42, 0.07, z - 0.03 - Math.cos(a - 0.05) * 0.47])], 0.026, 0xffffff, 4); }
    vein.on(F).tor(0xffed9d,.394,.05,[x,.084,z-.03],[0,1,0],16,5);
    const fl = hoofFire.on('fl' + n[0][0]); for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU, s = Math.sin(a), o = -Math.cos(a); fl.lock([x + s * 0.24, 0.46, z + o * 0.24], [s * 0.55, 0.75, o * 0.4 + 0.75], 0.5 + rnd(q, i) * 0.34, 0.11, [0, 0.25, 0.2], FIRE, [o, 0, -s], 0.45, 4); }
  });
  // Móng sau phải (điểm yếu pha 1): lõi nung sau hai nắp kẹp
  coreDisc(weak.on('ember'), 0.35, [0.82, 0.3, 1.2], [0.1, 0.25, -1]); weak.on('ember').tor(0xffb638, 0.36, 0.05, [0.82, 0.3, 1.19], [0.1, 0.25, -1], 18);
  const LID = 0x9a5a2c;   // mặt trong nắp: đồng ấm, mở ra không thành ô đen
  for (const [n, k] of [['capA', -1], ['capB', 1]] as const) { const q = skin.on(n); q.patch((u, v) => new THREE.Vector3(0.82 + k * u * 0.4, 0.02 + v * 0.52, 1.05 + u * u * 0.24 + v * 0.05), 3, 2, IRON, { back: LID, inside: [0.82, 0.3, 2], rim: GOLD, rimR: 0.024, t: 0.05 }); q.bolt(GILT, [0.82 + k * 0.2, 0.3, 1.0], [0, 0, -1], 0.045); }

  // Yên thép và áo đỏ hai bên hông: có ở mọi pha
  const saddle = skin.chain(['body', 'chest'], 0.5);
  saddle.plate(T, 0.33, 0.55, -1.15, 1.15, 0.1, 10, 4, (u) => (u < 0.1 || u > 0.9 ? OCHRE : BRONZE), { rim: GILT, rimR: 0.04 }); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) saddle.bolt(WORN, T.xyz(0.36 + i * 0.053, k * 0.98, 0.17), T.nor(0.4, k * 0.98), 0.045);
  for (const [n, k] of [['clothL', -1], ['clothR', 1]] as const) {
    const q = skin.on(n), f = (u: number, v: number) => { const z = 1.5 - u * 1.75, y = 3.15 - v * (1.35 - Math.abs(u - 0.5) * 0.5); return new THREE.Vector3(k * (1.03 + Math.sin(v * 2.4) * 0.17 + Math.sin(u * 14) * 0.035 * v), y, z); };
    q.patch(f, 9, 5, (_, v) => (v > 0.8 ? 0x4d1312 : RED), { inside: [0, 2.7, 0.6], rim: GOLD, rimR: 0.03, t: 0.025, back: 0x3a0f0e, jit: 0.14 });
    const c: XYZ = [k * 1.24, 2.5, 0.62]; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; q.sweep(GILT, [[c[0], c[1] + Math.cos(a) * 0.12, c[2] + Math.sin(a) * 0.12, 0.03], [c[0] + k * 0.02, c[1] + Math.cos(a + 0.2) * 0.24, c[2] + Math.sin(a + 0.2) * 0.24, 0.035, 0.02], [c[0], c[1] + Math.cos(a + 0.35) * 0.36, c[2] + Math.sin(a + 0.35) * 0.36, 0.004]], [1, 0, 0], 5, 1); } q.tor(GILT, 0.1, 0.03, c, [1, 0, 0], 12);
  }
  // Đai hông: đai thép vạch vàng đen, khoá lò tròn dưới bụng (điểm yếu pha 2)
  const belt = skin.on('body'); belt.cuff(T, 0.4, 0.475, 0.12, COAL, GOLD, { n: 20, rimR: 0.045, studs: 12, stud: WORN });
  const by = 1.76, bz = 0.55; belt.cyl(IRON, 0.62, 0.58, 0.2, [0, by, bz], [0, -1, 0], 18); belt.tor(GOLD, 0.56, 0.07, [0, by - 0.11, bz], [0, 1, 0], 22); coreDisc(weak.on('lamp'), 0.54, [0, by - 0.12, bz], [0, -1, 0]);
  for (const [n, k] of [['bkL', -1], ['bkR', 1]] as const) { const q = skin.on(n); q.patch((u, v) => { const a = v * Math.PI, r = 0.53 * u; return new THREE.Vector3(k * Math.sin(a) * r, by - 0.2 - (1 - u) * 0.07, bz - Math.cos(a) * r); }, 2, 6, BRONZE, { back: LID, inside: [k * 0.2, 2.5, bz], rim: GILT, rimR: 0.022, t: 0.04 }); q.bolt(GILT, [k * 0.26, by - 0.27, bz], [0, -1, 0], 0.05); }

  // Hai nửa giáp cùng mở để lộ tim. Chùm lửa trên ức tách theo đường ráp giữa.
  for (const [n,k] of [['peL',-1],['peR',1]] as const) {
    const q=skin.on(n);
    const face=(u:number,v:number)=>new THREE.Vector3(
      k*Math.sin(u*1.44)*(1.24+.073*v),
      mix(1.89+1.07*Math.pow(u,.74),3.36+.37*u+.094*Math.sin(6*u),v),
      -1.11-Math.cos(u*1.27)*(1.114+.18*Math.sin(v*2.79)));
    q.patch(face,12,6,(_,v)=>v<.15 ? BRONZE : IRON, {inside:[0,2.8,-.4],t:.087,rim:GOLD,rimR:.042});
    for (const v of [.17,.87]) q.wire(Array.from({length:14},(_,i)=>{
      const p=face(i/13,v); p.z-=.107;p.x+=k*.082*i/13;return p;
    }),.019,GILT);
    // Ngọn lửa: lưỡi ngoài thấp dần, thân uốn chữ S, gốc đỏ than lên ngọn vàng
    const lua=(u:number,v:number,out:number)=>{ const p=face(u,v); p.z-=out; return p; };
    for (const [u0,v0,top,r,lean] of [[.13,.14,.97,.2,.04],[.29,.17,.7,.17,.08],[.43,.2,.84,.17,.1],[.58,.24,.62,.135,.13]]) {
      const pts:[number,number,number,number,number][]=[];
      for(let i=0;i<=8;i++){
        const t=i/8, p=lua(Math.max(.02,u0+lean*t*t+.042*Math.sin(t*5.6)*(1-.35*t)), mix(v0,top,t), .075+.03*Math.sin(t*Math.PI));
        const w=r*Math.pow(Math.sin(Math.PI*(.24+.76*t)),.85)*(1-.3*t)+.004;
        pts.push([p.x,p.y,p.z,w,w*.26]);
      }
      q.sweep(ramp(0x8f2413,0xe2641c,GOLD,GILT),pts,[0,0,1],6,2);
    }
    q.sweep(ramp(0xc8421a,GOLD,GILT),[[k*.012,2.06,-2.36,.004],[k*.085,2.36,-2.49,.09,.03],[k*.07,2.7,-2.54,.075,.03],[k*.095,3.02,-2.53,.045,.02],[k*.03,3.36,-2.47,.004]],[0,0,1],6,2);
    if(k===1) q.ball(GOLD,[0,2.895,-2.48],[.094,.105,.061]);
    // Dải khăn đỏ bay hai bên
    const r = skin.chain([k < 0 ? 'ribL' : 'ribR', k < 0 ? 'ribbL' : 'ribbR'], 0.35);
    for (let j = 0; j < 2; j++) r.patch((u, v) => new THREE.Vector3(k * (1.05 + u * .91 + Math.sin(u * 5 + j) * .18), 3.05 + j * .22 - u * .42 + (v - 0.5) * (0.3 - u * 0.12) + Math.sin(u * 8 + j * 2) * .26, -.95 + u * (3.46 + j * .64)), 14, 2, RED, { inside: [0, 3, 0], t: 0.012, back: 0x5a1513, rim: 0x9a5a24, rimR: 0.014, jit: 0.2 });
  }
  { const d: XYZ = [0, -0.7, -0.72], c = (k: number): XYZ => [0, 2.12 + d[1] * k, -1.8 + d[2] * k], hb = regalia.on('heart'); hb.cyl(IRON, 0.52, 0.64, 0.34, c(-0.12), d, 18); hb.tor(GOLD, 0.58, 0.075, c(0.06), d, 24); hb.tor(BRONZE, 0.66, 0.06, c(-0.02), d, 24); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, x = Math.cos(a) * 0.65, y = Math.sin(a) * 0.65; hb.bolt(GILT, [x, c(0)[1] + y * 0.72, c(0)[2] - y * 0.7], d, 0.04); } coreDisc(weak.on('heart'), 0.55, c(0.07), d); }
  // Giáp xếp lớp sau khi phá vỏ than. Hình cung nổi ở vai, vạt bào đỏ xẻ đuôi từ hông.
  for (const [n,k] of [['L',-1],['R',1]] as const) {
    const flank=redArmor.on('hong'+n), collar=regalia.on('co'+n);
    for(let j=0;j<3;j++) {
      // Bản giáp hông gối mép trên nền vải, cùng đung đưa theo yên.
      const tile=(u:number,v:number)=>new THREE.Vector3(
        k*(1.205+.107*Math.sin(u*Math.PI)+.045*(2-j)+.082*v),
        3.42-.367*j-.5*v+.228*Math.abs(2*u-1),
        -.317+1.986*u+.21*v+.163*j);
      flank.patch(tile,10,4,(_,v)=>v>.74?BRONZE:j===1?IRON:RED,
        {inside:[0,3,.6],rim:GOLD,rimR:.036,t:.065,back:IRON});
      for(let i=0;i<5;i++){
        const p=tile(.106+i*.195,.56);p.x+=k*.051;
        flank.bolt(GILT,p.toArray() as XYZ,[k,0,0],.046);
      }
      const collarPlate=(u:number,v:number)=>new THREE.Vector3(
        k*(.182+(.56-.068*j)*Math.sin(u*1.74)+.033*v),
        3.33+j*.243+.484*u+.346*v,
        -2.52-.093*j+.957*u*u-.027*v);
      collar.patch(collarPlate,9,3,(_,v)=>v<.34?BRONZE:j===1?RED:GOLD,
        {inside:[0,4,-1.96],rim:GILT,rimR:.038,t:.06});
    }
    const shoulder=redArmor.on('vai'+n), cape=regalia.on('ao'+n);
    for (let j=0;j<3;j++) {
      const plate=(u:number,v:number)=>{
        const a=(u-.5)*2.95, arch=Math.cos(a), edge=j+.93*(1-v);
        return new THREE.Vector3(k*(.76+(.535+.144*edge)*arch),3.71+.327*arch-.343*edge+.22*u,-1.17+(.84+.089*edge)*Math.sin(a)+.104*edge);
      };
      shoulder.patch(plate,12,4,(_,v)=>v<.25?BRONZE:j===1?ROCK:IRON,{inside:[0,2,-1],rim:GOLD,rimR:.039,t:.081});
      const line=(u:number,v:number)=>{
        const p=plate(u,v),a=(u-.5)*2.95;p.x+=k*.12*Math.cos(a);p.z+=.12*Math.sin(a);p.y+=.03;return p;
      };
      shoulder.wire(Array.from({length:15},(_,i)=>line(i/14,.29)),.019,GILT,4);
      for(let i=0;i<5;i++) {
        const u=.1+.2*i;
        shoulder.wire([line(u-.051,.36),line(u,.755),line(u+.054,.39)],.023,GOLD,4);
      }
    }
    for(let j=0;j<3;j++){
      const cloth=(u:number,v:number)=>new THREE.Vector3(
        k*(1.08+.31*j+v*(.94+j*.28)+.114*Math.sin(7*v+j)+.07*Math.cos(u*5)),
        3.46-.13*j-v*(1.28+.24*j)-.61*u+.21*Math.sin(7*v+j),
        -.15+u*1.09+v*(3.07-.29*j+.28*Math.cos(u*8+j)));
      cape.patch(cloth,8,12,(_,v)=>v>.91 ? 0x62111b : j===1?RED:0x761426,{inside:[0,2,0],rim:GOLD,rimR:.023,t:.022,back:0x420e1a});
      for(const s of [-1,1]) {
        cape.wire([0,.25,.5,.75,1].map(f=>cloth(.5+s*.333*Math.sin(f*Math.PI),.41+f*.394)
          .add(new THREE.Vector3(k*.057,0,0))),.031,GOLD,4);
      }
      cape.wire(Array.from({length:9},(_,i)=>cloth(i/8,.84).add(new THREE.Vector3(k*.04,0,0))),.022,GILT,4);
    }
  }
  // Giáp đỏ pha hai và cánh chim xoè trên vai ở pha cuối.
  const shield=regalia.on('daiLua');
  const sash=(u:number,v:number)=>new THREE.Vector3(
    (2*u-1)*(.61+.76*v),1.24+.39*Math.abs(2*u-1)+.064*Math.cos(u*15),1.67-v*1.84-.64*Math.abs(2*u-1));
  shield.patch(sash,12,8,(_,v)=>v<.22?RED:IRON,{inside:[0,2.95,.65],t:.078,rim:GOLD,rimR:.056});
  for (const n of ['L','R']){
    const k=n==='L'?-1:1, guard=redArmor.on('giap'+n), wing=regalia.on('canh'+n);
    for(let j=0;j<3;j++){
      const band=(u:number,v:number)=>{
        const x=.19+u*1.26;
        return new THREE.Vector3(k*x,2.004+j*.243+.78*u+.37*v+.14*Math.sin(u*6),
          -2.502+.923*u*u-.052*j);
      };
      guard.patch(band,9,3,(_,v)=>v<.3?BRONZE:j===1?0x481721:RED,{inside:[0,2,0],rim:GOLD,rimR:.029,t:.043});
      for(let i=0;i<4;i++){
        const v=band(.33+.147*i,.62);v.z-=.063;
        guard.bolt(GILT,v.toArray() as XYZ,[k*.5,0,-1],.032);
      }
    }
    for(let j=0;j<4;j++){
      const e=j*.232;
      wing.sweep(ramp(0x983321,BRONZE,GILT,GOLD),[
        [k*.66,3.02-e*.65,-1.872,.054],[k*1.19,3.28-e*.5,-1.89,.246,.139],
        [k*1.73,3.55-e*.82,-1.61,.162,.094],[k*(2.31-e*.44),4.36-1.32*e,-1.23,.003]],[0,1,0],6,2);
      wing.sweep(GILT,[[k*.78,3.001-e*.65,-2.018,.017],[k*1.16,3.211-e*.52,-2.04,.04],
        [k*1.733,3.54-e*.82,-1.713,.035],[k*(2.27-e*.44),4.31-1.32*e,-1.265,.003]],[1,0,0],4,2);
      shield.sweep(j%2 ? GOLD : GILT, [[k*.03,1.019,.96-.147*j,.049],[k*.423,1.024,.781-.16*j,.119,.044],
        [k*(.64+.102*j),1.245,.354-.131*j,.078,.046],[k*(.808+.176*j),1.412,.108-.188*j,.004]],[0,0,1],6,2);
    }
    shield.wire([0,.2,.4,.6,.8,1].map(u=>sash(.5+k*.462*u,.4-.27*Math.sin(Math.PI*u)).add(new THREE.Vector3(0,-.135,0))),.035,GILT,5);
  }
  shield.tor(GOLD,.249,.066,[0,.949,.54],[0,-1,0],16,6);
  shield.ball(0xcf211b,[0,.978,.54],[.217,.16,.217]);
  // Vết nứt nham thạch bám mặt thân
  const crack = (c: Carve, h: Hull, t: number, a: number, dt: number, da: number, n: number, seed: number) => { const P = Array.from({ length: n + 1 }, (_, i) => h.at(t + dt * i, a + da * i + (rnd(i, seed) - 0.5) * 0.3, 0.02)); c.wire(P, (u) => 0.020 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)) + 0.006, 0xffffff, 4); for (let i = 1; i < n; i += 2) c.wire([P[i], h.at(t + dt * (i + 0.4), a + da * i + 0.16 * (i % 4 > 1 ? 1 : -1), 0.03), h.at(t + dt * (i + 1.1), a + da * i + 0.27 * (i % 4 > 1 ? 1 : -1), 0.02)], (u) => 0.022 * (1 - u) + 0.004, 0xffffff, 4); };
  const vb = vein.chain(['body', 'chest'], 0.7), vn = vein.chain(['chest', 'neck', 'neck2', 'head'], 0.4);
  for (const k of [-1, 1]) { crack(vb, T, 0.56, k * 1.75, 0.02, k * 0.06, 8, 3 + k); crack(vb, T, 0.24, k * 1.3, 0.018, k * 0.09, 7, 9 + k); crack(vb, T, 0.62, k * 2.4, -0.03, k * 0.02, 7, 5 + k); crack(vb, T, 0.12, k * 0.8, 0.02, k * 0.1, 6, 17 + k); crack(vn, NK, 0.22, k * 1.5, 0.07, k * 0.06, 7, 21 + k); crack(vn, NK, 0.2, k * 2.2, 0.08, k * -0.05, 6, 25 + k); }
  legs.forEach((l, i) => { const k = i % 2 ? 1 : -1, c = vein.chain(l.names, 0.16), P: XYZ[] = i < 2 ? [[k * 1.02, 2.75, -1.35], [k * 1.13, 2.4, -1.25], [k * 1.05, 2.1, -1.4], [k * 1.04, 1.85, -1.25], [k * 1.0, 1.7, -1.35]] : [[k * 1.12, 2.7, 1.5], [k * 1.17, 2.4, 1.2], [k * 1.16, 2.15, 1.3], [k * 1.13, 1.95, 1.15], [k * 1.06, 1.7, 1.45]]; c.wire(P.map(v3), (u) => 0.035 * (1 - u) + 0.008, 0xffffff, 4); });

  // Pha 1: bờm tóc than, đuôi than và giáp phiến than trên lưng (nứt văng khi sang pha 2)
  const DARK = [ramp(0x1b1a20, 0x3a3640, 0x565060), ramp(0x141318, 0x2b2830, 0x413c48), ramp(0x201d22, 0x463f49, 0x6a6070)];
  // Mỗi lọn có đường cong và chiều dài khác nhau. Giữ lớp tóc đen ở chân bờm khi bén lửa.
  for (let i=0;i<13;i++) for(const k of [-1,0,1]){
    const u=.16+.82*i/13, p=NK.at(u,0,-.15), r=rnd(i,k,7), l=1.38+1.23*r+.45*u;
    const line=(j:number,s:number,lit:boolean):Knot=>{
      const h=lit ? 1.46 : 1;
      return [p.x+k*(.14+(lit?1.29:.62)*j+.18*Math.sin(j*5+i))+.09*Math.sin(j*6+i),
        p.y+h*(j*((lit ? .73 : .48)+r*.61)+.21*Math.sin(j*10+i*.9+k*2)*j+.3*Math.sin(j*4))-.12*Math.abs(k),
        p.z+j*l*h,s*(.86+r*.35),s*.62];
    };
    hair.on(u>.78?'hairH':u>.42?'hair':'hairN').sweep(DARK[(i+k+1)%3],
      [line(0,.17,false),line(.27,.254,false),line(.55,.21,false),line(.79,.102,false),line(1,.002,false)],[0,1,.01],6,2);
    const f=fire.on(u>.8?'maneH':(u>.42?'mane':'low')+((k||(i%2?1:-1))<0?'L':'R'));
    const heat=(i+k)%2===0?ramp(0x8e1205,0xff5a03,0xffc331,0xff6011,0x8f0b02):ramp(0x59170f,0xb02503,0xff6905,0xffbd33);
    f.sweep(heat,[line(.12,.075,true),line(.32,.158,true),line(.57,.17,true),line(.79,.071,true),line(1,.003,true)],[0,1,0],5,2);
    const streak=Array.from({length:9},(_,j)=>{
      const [x,y,z]=line(j*.095+.15,0,true);
      return new THREE.Vector3(x+.075*k,y+.068,z);
    });
    f.wire(streak,t=>.007+.024*Math.sin(Math.PI*t),ramp(0xff4b03,0xffe9a1,0xff7811),4);
  }
  for(let j=0;j<8;j++) {
    const x=j*.093-.322;
    hair.on('hairH').lock([x,5.014,-2.477],[1.2*x,.64,1],1.11+rnd(j)*.92,.214,[.12,-.32,.3],DARK[j%3],[1,0,0],.58,6);
  }
  // Ngọn lửa trước bờm rẽ sang hai bên, vẫn thấy khi nhìn thẳng dưới chân ngựa.
  for(const k of [-1,1]) for(let i=0;i<9;i++) {
    const u=i/8, x=.19+.31*u, y=4.87-1.31*u, z=-2.32+.85*u;
    const points: Knot[]=[];
    for (let j=0;j<8;j++) {
      const v=j/7, w=Math.sin(Math.PI*v)*.103+.032*(1-v)+.003;
      points.push([k*(x+v*(.54+u*1.12)+.176*Math.sin(7*v+i)), y+v*(1.63-.42*u)+.146*Math.sin(12*v+i),
        z+v*(1.21+.92*u), w,w*.68]);
    }
    const f=fire.on(u<.46?'maneH':'mane'+(k<0?'L':'R'));
    f.sweep(ramp(0x9d1204,0xff4502,0xffbd32,0xff6c10),points,[1,0,0],5,2);
    f.wire(points.map(([x,y,z])=>new THREE.Vector3(x,y,z-.059)),v=>.024*Math.sin(Math.PI*v)+.003,0xffcf53,4);
  }
  const tl = skin.chain(['tail', 'tail1', 'tail2'], 0.4); for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, s = Math.sin(a), o = Math.cos(a), q = rnd(i, 8); tl.sweep(DARK[i % 3], [[s * 0.06, 3.28 + o * 0.06, 2.05, 0.09], [s * 0.16, 3.2 + o * 0.12, 2.6, 0.14, 0.09], [s * 0.3, 2.6 + o * 0.16, 3.1 + q * 0.2, 0.18, 0.09], [s * 0.36, 1.85 + q * 0.2, 3.3 + o * 0.2 + q * 0.2, 0.13, 0.06], [s * 0.3, 1.15 + q * 0.4, 3.2 + o * 0.3 + q * 0.4, 0.005]], [1, 0, 0], 6, 2, 0.12); }
  skin.on('tail').cuff(new Hull([[0, 3.28, 2.1, 0.17], [0, 3.22, 2.45, 0.2]]), 0.2, 0.9, 0.03, BRONZE, GOLD, { n: 10, rimR: 0.03 });
  for (const [n, k] of [['L', -1], ['R', 1]] as const) for (let g = 0; g < 4; g++) { const q = shell.on('sh' + n + g, true), t0 = [0.71, 0.61, 0.28, 0.16][g]; for (let r = 0; r < 2; r++) for (let j = 0; j < 3; j++) { const t = t0 - r * 0.055, a = k * (0.12 + j * 0.42) + (r % 2) * 0.08 * k, p = T.xyz(t, a, 0.07 + (2 - j) * 0.035), nn = T.nor(t, a); q.slab(p, [nn[0] * 0.1, 0.1 + nn[1] * 0.06 - j * 0.12, 0.62], nn, 0.56, 0.085, g * 17 + r * 5 + j + k, [COAL, ROCK, 0x53545e]); } if (g < 3) q.slab(T.xyz(t0, 0, 0.12), [0, 0.42, 0.5], [0, 1, -0.4], 0.42, 0.1, g + 90 + k, [ROCK, 0x53545e]); }

  // Pha 2, 3: bờm lửa, đuôi lửa, bánh xe mặt trời
  for (let i = 0; i < 6; i++) fire.on('maneH').lock([(i - 2.5) * 0.09, 5.0, -2.42], [(i - 2.5) * 0.22, 1, 0.15], 0.83 + rnd(i, 4) * .47, .114, [0, .1, 1.62], FIRE, [1, 0, 0], 0.45, 6);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, s = Math.sin(a), o = Math.cos(a); fire.on('tailF').lock([s * 0.12, 3.24 + o * 0.12, 2.45], [s * 0.35, 0.18 + o * 0.35, 1], 1.7 + rnd(i, 6) * 0.9, 0.24, [0, 0.4, 0], FIRE, [o, -s, 0], 0.45, 6); }
  for (const [n, k] of [['wheelL', -1], ['wheelR', 1]] as const) {
    const at = rig.at[n].toArray() as XYZ, ax: XYZ = [k, 0, 0], w = wheel.on(n), g = sun.on(n), R = 1.5, P = (a: number, r: number, d = 0): XYZ => [at[0] + k * d, at[1] + Math.cos(a) * r, at[2] + Math.sin(a) * r];
    w.tor(BRONZE, R, 0.13, at, ax, 32, 5); w.tor(GOLD, R - 0.17, 0.055, P(0, 0, 0.05), ax, 32); w.tor(GILT, R + 0.02, 0.045, P(0, 0, 0.13), ax, 32, 4); w.cyl(IRON, 0.4, 0.34, 0.34, at, ax, 16); w.tor(GILT, 0.38, 0.05, P(0, 0, 0.14), ax, 18); w.cyl(OCHRE, 0.25, 0.22, 0.1, P(0, 0, 0.2), ax, 6); w.cyl(BLACK, 0.12, 0.12, 0.06, P(0, 0, 0.27), ax, 6);
    w.tor(IRON,1.5,.061,P(0,0,.106),ax,40,5);
    w.tor(GOLD,.285,.032,P(0,0,.191),ax,20,4);
    g.cyl(0xff9a18,.081,.081,.058,P(0,0,.285),ax,10);
    for(let i=0;i<24;i++){
      const a=i*TAU/24;
      w.sweep(GILT,[[...P(a,1.42,.126),.009],[...P(a+.068,1.507,.161),.028],[...P(a+.183,1.474,.161),.007]],[1,0,0],4,1);
      if(i%2) w.bolt(GILT,P(a,.314,.218),ax,.034);
    }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, L = i===0 ? .64 : i % 2 ? 1.24 : 1.467; for (const d of [0.05, -0.05]) g.sweep(ramp(0xff8a13, 0xffdb62, 0xff6305), [[...P(a, 0.36, d), .077,.03], [...P(a+.072,L*.59,d),.049,.023], [...P(a-.033,L*.784,d),.074,.029], [...P(a + 0.05, L, d), 0.006]], [0, 1, 0.01], 4, 2); }
    g.tor(0xff8a26, R - 0.1, 0.03, P(0, 0, 0.1), ax, 32, 4); g.tor(0xff8a26, R - 0.1, 0.03, P(0, 0, -0.1), ax, 32, 4);
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, s = Math.sin(a), o = Math.cos(a); fire.on(n).lock(P(a, R + 0.08), [k * 0.05, o * 0.75 + s * 0.65, s * 0.75 - o * 0.65], 0.22 + rnd(i, 9) * .416, .083, [0, o * 0.3, s * 0.3], FIRE, [1, 0, 0], 0.5, 5); }
  }
  for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 0.25 + (i / 16) * 1.35; wheel.on('coal', true).rock([COAL, BLACK, ROCK][i % 3], [Math.cos(a) * d, 0.16 + (1.5 - d) * 0.18, Math.sin(a) * d], 0.2 + rnd(i, 4) * 0.2, [i, i * 2, 0], i, 0.2, 0); }   // vụn than khi bánh xe tan
  rig.solve(); const mats = { eyes: glow(0xffb03a), vein: glow(0xff4a12, 0.9), weak: lit(0.4), fire: flameMat(clock, 1.7, .139), sun: lit(1.5) };
  const m = {
    skin: skin.skin(), redArmor: redArmor.skin(), regalia: regalia.skin(), hooves: hoofFire.skin(mats.fire),
    hair: hair.skin(), shell: shell.skin(), wheel: wheel.skin(), vein: vein.skin(mats.vein), eye: eye.skin(mats.eyes), weak: weak.skin(mats.weak), fire: fire.skin(mats.fire), sun: sun.skin(mats.sun) };
  return { rig, legs, clock, mats, m };
}
export type NgoModel = ReturnType<typeof ngoModel>;

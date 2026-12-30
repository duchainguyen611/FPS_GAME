import { carveCrest } from '../crestCarve';
import type { XYZ } from '../sculpt';
import { bulong, buou, dai, hop, Khung, mai, SIDES, tam, than, thatLung, tien, tru, vong, xich, type Bind, type Nan } from './ty_rat_khung';
import { armor, gearBones } from './suu_giap';

/** Khuôn Sửu · Ngưu Thần Cõng Núi: trâu thần sừng lưỡi liềm, lưng cõng ngọn núi có đền đá, ngực mang đĩa mặt trời (cửa lò). */
const HIDE=0x292331, SINEW=0x493847, DARK=0x160f1b, HAIR=0x211a26, HORN=0xb87839, HORN2=0x6b3c24;
const BRONZE=0x734023, GOLD=0xd38f3c, GILT=0xffdb87, STONE=0x554450, STONE2=0x302a38;
const MOSS=0x3d422a, RED=0xba1521, HOOF=0x1b1820, TILE=0x461f26;
const BONES: Bind = {
  hips: [0, 2.95, 1.8], spine: [0, 3, 0.6], chest: [0, 3.15, -0.65], neck: [0, 3.2, -1.95], head: [0, 2.95, -2.95], jaw: [0, 2.62, -3.3],
  shL: [-1.25, 3.05, -1.15], elL: [-1.5, 1.85, -0.75], haL: [-1.45, 0.72, -1.15], fiL: [-1.45, 0.36, -1.28],
  shR: [1.25, 3.05, -1.15], elR: [1.5, 1.85, -0.75], haR: [1.45, 0.72, -1.15], fiR: [1.45, 0.36, -1.28],
  hiL: [-0.95, 2.7, 1.7], knL: [-1.25, 1.75, 1.12], foL: [-1.18, 0.92, 1.95], hiR: [0.95, 2.7, 1.7], knR: [1.25, 1.75, 1.12], foR: [1.18, 0.92, 1.95],
  du0: [0, 3.15, 2.9], du1: [0, 2.7, 3.2], du2: [0, 2.15, 3.3], du3: [0, 1.6, 3.32],
  // núi trên lưng, đền, hai nửa mái, tầng trên (thành búa), hai mảng tường, mặt trời
  nui: [0, 4.05, -0.05, 'chest'], den: [0, 5.05, 0, 'nui'], maiL: [0, 6.02, 0, 'den'], maiR: [0, 6.02, 0, 'den'], tang: [0, 6.4, 0, 'den'], tuL: [-1.12, 5.5, 0, 'den'], tuR: [1.12, 5.5, 0, 'den'], nhat: [0, 6.1, 0, 'den'],
  // khớp sừng trái, nắp giáp cẳng tay phải, cửa lò ngực, cầu chì trán, búa
  capA: [-1.22, 3.33, -3.02, 'head'], capB: [-1.22, 3.33, -3.02, 'head'], nap: [1.5, 1.3, -0.98, 'elR'], cua: [0, 1.56, -0.62, 'chest'], k1: [0, 3.89, -4.1, 'head'], khuyen: [0, 2.4, -5.2, 'head'], bua: [0, 0, 0],
  vaL: [-1.2, 4.2, 0.2, 'chest'], vaL1: [-1.5, 3.7, 1.5], vaR: [1.2, 4.2, 0.2, 'chest'], vaR1: [1.5, 3.7, 1.5], den2: [1.4, 2.74, 0.98, 'hips'],
  ...gearBones,
};
/** Chỗ chạm đất của móng trước, móng sau (bên phải). */
export const HAND: XYZ = [1.45, 0, -1.36], FOOT: XYZ = [1.18, 0, 1.74];

function torso(k: Khung) {
  const s = k.part('than', ['hips', 'spine', 'chest', 'neck', 'head'], { at: [0, 0, 0], r: 0.75 });
  s.sweep(HIDE, [[0, 2.95, 2.95, 0.4], [0, 2.98, 2.5, 1.05, 1.02], [0, 2.95, 1.7, 1.3, 1.22], [0, 2.98, 0.7, 1.32, 1.28], [0, 3.1, -0.4, 1.62, 1.56], [0, 3.2, -1.25, 1.6, 1.58], [0, 3.22, -1.95, 1.25, 1.3], [0, 3.05, -2.6, 0.95, 1.02], [0, 2.95, -3.05, 0.6]], [1, 0, 0], 18, 3, 0.05);
  for (const e of SIDES) {
    // sườn, cơ lưng kéo từ sống lưng xuống bụng
    for (let i = 0; i < 6; i++) { const z = 1.9 - i * 0.5, w = i > 3 ? 0.18 : 0; k.part('than', ['hips', 'spine', 'chest'], { at: [0, 0, 0], r: 0.6 }).sweep(i % 2 ? HIDE : SINEW, [[e * (0.9 + w), 3.95 + w, z + 0.2, 0.16], [e * (1.33 + w), 3.2, z + 0.06, 0.23], [e * (1.2 + w), 2.4, z - 0.1, 0.19], [e * 0.72, 1.86 - w, z - 0.2, 0.05]], [0, 1, 0], 8, 2, 0.1); }
    const c = k.part('than', 'chest', { at: [0, 0, 0] });
    buou(c, HIDE, [e * 1.12, 3.15, -1.0], [0.84, 1.12, 0.98], [0, 0, -0.2 * e]);
    buou(c, SINEW, [e * 0.62, 1.98, -1.32], [0.7, 0.48, 0.72], [0.25, 0, 0.22 * e]);   // ngực
    for (let i = 0; i < 4; i++) c.sweep(i % 2 ? SINEW : HIDE, [[e * (0.5 + i * 0.16), 2.3, -2.15 + i * 0.1, 0.1], [e * (0.95 + i * 0.12), 2.05 + i * 0.2, -1.75 + i * 0.12, 0.2], [e * (1.45 + i * 0.05), 2.5 + i * 0.24, -1.2, 0.06]], [0, 1, 0], 7, 2, 0.14);
    const b = k.part('than', ['spine', 'hips'], { at: [0, 0, 0], r: 0.5 });
    for (let i = 0; i < 3; i++) buou(b, i % 2 ? HIDE : SINEW, [e * 0.36, 1.78 + i * 0.05, 0.28 + i * 0.5], [0.38, 0.22, 0.29]);
    // bờm cổ dựng thành từng lọn, che gáy
    const m = k.part('than', ['chest', 'neck', 'head'], { at: [0, 0, 0], r: 0.6 });
    for (let i=0;i<24;i++){
      const u=(i%6)/5, v=Math.floor(i/6)/3, z=-2.91+1.88*v, x=e*(.082+u*.821);
      m.sweep(i%4===0?SINEW:HAIR,[[x,3.46-u*.14,z,.098],[x*1.163,4.121+.37*v-.49*u,z+.22,.25,.153],
        [x*1.481,4.47+.314*v-.74*u,z+.567,.202,.12],
        [x*1.712,4.57+.32*v-.971*u+.092*Math.sin(i*5),z+1.08,.008]],[1,0,0],6,2,.09);
    }
    for (let i = 0; i < 5; i++) m.sweep(HAIR, [[e * (0.12 + i * 0.13), 2.3 + i * 0.08, -2.4 + i * 0.12, 0.13], [e * (0.16 + i * 0.16), 1.95 + i * 0.1, -2.35 + i * 0.14, 0.17], [e * (0.2 + i * 0.17), 1.45 + i * 0.16, -2.1 + i * 0.12, 0.01]], [1, 0, 0], 7, 2, 0.2);
  }
}

function harness(k: Khung) {
  // Hai đai đồng thắt núi vào lưng.
  const s = k.part('than', 'chest', { at: [0, 0, 0] }), h = k.part('than', ['spine', 'hips'], { at: [0, 0, 0], r: 0.3 });
  thatLung(s, BRONZE, 0, 3.1, -0.12, 1.74, 1.63, 0.2, 0.09, 0.1); thatLung(s, GOLD, 0, 3.1, -0.3, 1.74, 1.63, 0.035, 0.12, 0.1); thatLung(s, GOLD, 0, 3.1, 0.06, 1.74, 1.63, 0.035, 0.12, 0.1);
  thatLung(h, 0x4a4246, 0, 2.97, 1.0, 1.42, 1.36, 0.17, 0.08, 0.05); thatLung(h, 0x8d7350, 0, 2.97, 0.86, 1.42, 1.36, 0.03, 0.105, 0.05); thatLung(h, 0x8d7350, 0, 2.97, 1.14, 1.42, 1.36, 0.03, 0.105, 0.05);
  for (const e of SIDES) {
    for (let i = 0; i < 5; i++) { const a = 1.15 + i * 0.32; bulong(s, [e * Math.sin(a) * 1.84, 3.1 + Math.cos(a) * 1.73, -0.12], [e * Math.sin(a), Math.cos(a), 0], 0.065, GILT); }
    for (let i = 0; i < 4; i++) hop(h, i % 2 ? RED : GILT, 0.09, 0.2, 0.3, [e * 1.5, 2.55 + i * 0.2, 1.0], [0.4, 0, 0]);
    // giáp váy: phiến than viền đồng trôi về sau hông, đứng dậy thì rủ xuống đùi
    const v = k.part('than', 'hips', { at: [0, 0, 0] });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const a = 0.75 + i * 0.52 + j * 0.24, r = 1.36 + j * 0.05, x = Math.sin(a) * e, y = Math.cos(a) * -1 + 0.05; than(v, [x * r, 2.95 + y * r * 0.94, 1.25 + j * 0.55], [x * 0.16, y * 0.14 - 0.1, 0.95], [x, y, -0.1], 0.72, 0.1, 40 + i + j * 7, [0x3a3231, 0x4c4240, 0x5b4c40], 0x9a7440); }
  }
  // khoá lưng đầu thú, dây xích và đèn mỏ
  const f = k.part('than', 'hips', { at: [0, 0, 0] });
  tien(f, [[0.02, 0.16], [0.24, 0.12], [0.36, 0], [0.42, -0.1], [0.42, -0.2]], (i) => (i === 1 ? BRONZE : i === 3 ? BRONZE : GOLD), [0, 1.62, 1.3], [0, -1, 0], 12);
  for (const e of SIDES) f.sweep(GILT, [[e * 0.1, 1.5, 1.24, 0.05], [e * 0.3, 1.42, 1.2, 0.05], [e * 0.36, 1.38, 1.02, 0.01]], [0, 0, 1], 5, 2);
  xich(k.part('than', 'den2', { at: [0, 0, 0] }), [[1.38, 2.72, 0.98], [1.5, 2.45, 1.04], [1.5, 2.2, 1.08]], 0.055, 0x7a6448);
  const l = k.part('than', 'den2', { at: [1.5, 1.9, 1.1] }); tien(l, [[0.03, 0.36], [0.17, 0.24], [0.19, 0.18], [0.14, 0.17]], BRONZE, [0, 0, 0], [0, 1, 0], 8); tien(l, [[0.14, -0.17], [0.19, -0.18], [0.17, -0.25], [0.02, -0.27]], BRONZE, [0, 0, 0], [0, 1, 0], 8);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; hop(l, BRONZE, 0.03, 0.36, 0.03, [Math.sin(a) * 0.15, 0, Math.cos(a) * 0.15]); }
  tru(k.part('than', 'den2', { at: [1.5, 1.9, 1.1], light: 'den' }), 0xffb34a, 0.11, 0.11, 0.33, [0, 0, 0], [0, 1, 0], 8);
}

/** Sừng đúc liền, rãnh đồng siết dần theo đường cong từ gốc đến ngọn. */
function horn(s:Nan, e:number) {
  const point=(u:number):XYZ=>{
    const a=u*2.77;
    return [e*(1.08+1.796*Math.sin(a)),.379+.909*(1-Math.cos(a))-.178*Math.sin(2*a),-.061-1.148*Math.sin(2.43*u)**2];
  };
  const width=(u:number)=>.504*(1-u**1.27)**.84+.004;
  const knots:[number,number,number,number][]=[[e*.52,.455,-.04,.456]];
  for(let i=0;i<=32;i++) knots.push([...point(i/32),width(i/32)]);
  s.sweep(t=>t>.823?GILT:t>.682?GOLD:Math.floor(t*36)%2?HORN:0x92542b,knots,[0,0,1],14,2,.041);
  for(let i=0;i<16;i++) {
    const u=.129+i*.046, a=point(u-.006), b=point(u+.006);
    const axis:XYZ=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];
    vong(s,HORN2,width(u),.032*(1-.72*u),point(u),axis,14,4);
    vong(s,i%3===0?GILT:GOLD,width(u)+.002,.024*(1-.66*u),b,axis,14,4);
  }
  for(const side of SIDES) {
    s.sweep(GILT,Array.from({length:19},(_,i)=>{
      const u=.156+i*.045, [x,y,z]=point(u);
      return [x,y+.31*width(u),z+side*.949*width(u),.028*(1-.95*u)];
    }),[0,0,1],4,1);
  }
}

function head(k: Khung) {
  const s = k.part('than', 'head'), eye = k.part('than', 'head', { light: 'mat' });
  s.sweep(HIDE, [[0, 0.1, 0.75, 0.6], [0, 0.18, 0.1, 0.94, 0.88], [0, 0.08, -0.6, 0.82, 0.8], [0, -0.18, -1.2, 0.674, 0.577], [0, -0.42, -1.7, 0.619, 0.466], [0, -0.52, -2.0, 0.574, 0.39], [0, -0.54, -2.2, 0.22]], [1, 0, 0], 16, 3, 0.05);
  buou(s,0x17141e,[0,-.423,-2.105],[.588,.312,.244],[.19,0,0],16);
  s.sweep(0x32121b,[[0,-.18,-.52,.37,.23],[0,-.566,-1.069,.458,.308],
    [0,-.687,-1.652,.414,.166],[0,-.753,-2.021,.284,.129]],[1,0,0],10,2);
  for (const e of SIDES) {
    buou(s, 0x070607, [e * 0.312, -0.41, -2.292], [.157,.129,.066], [0, e * -0.5, e * 0.5]);
    s.sweep(SINEW, [[e * 0.1, -0.2, -2.14, 0.03], [e * 0.36, -0.2, -2.2, 0.075], [e * 0.47, -0.42, -2.1, 0.06], [e * 0.3, -0.58, -2.12, 0.02]], [0, 0, 1], 6, 2);
    // gò má, nếp mõm
    for(let i=0;i<14;i++){
      const u=(i%7)/6, row=Math.floor(i/7);
      s.sweep(i%4===1?SINEW:HAIR,[[e*.459,-.031-u*.526,-1.157+row*.593,.099],
        [e*(.729+.136*row),-.17-u*.556,-.833+row*.653,.179,.128],
        [e*(.968+.244*row),-.384-u*.63,-.495+row*.647,.127,.094],
        [e*(1.184+.39*row-.376*u),-.61-u*.714+.094*Math.cos(i*5),.16+row*.439,.005]],[0,1,0],5,2,.07);
    }
    for(let i=0;i<3;i++)s.sweep(i===1?HAIR:SINEW,[[e*.218,.003-i*.082,-1.824,.013],
      [e*.47,.065-i*.108,-1.472,.055],[e*.663,.014-i*.116,-1.073,.108],[e*.898,.087-i*.167,-.756,.006]],[0,1,0],6,2);
    // hốc mắt, mắt xếch, gờ mày nặng
    buou(s, 0x090708, [e * 0.66, 0.2, -0.86], [0.24, 0.16, 0.24], [0, e * -0.5, e * 0.35]);
    eye.sweep(0xff920c, [[e * 0.5, 0.1, -1.13, 0.012], [e * 0.66, 0.2, -1.07, .114,.108], [e * 0.8, 0.31, -0.92, .106,.086], [e * 0.88, 0.4, -0.78, 0.01]], [0, 1, 0], 8, 2);
    buou(eye,0xffee79,[e*.687,.212,-1.17],[.051,.078,.036],[0,0,e*.34],8);
    s.sweep(HIDE, [[e * 0.14, 0.24, -1.3, 0.1], [e * 0.48, 0.32, -1.18, 0.16], [e * 0.8, 0.52, -0.92, 0.19], [e * 1.0, 0.68, -0.5, 0.14], [e * 1.05, 0.7, -0.1, 0.02]], [0, 1, 0], 9, 3, 0.16);
    for(let i=0;i<4;i++){
      const y=i*.081;
      s.sweep(i%2?HAIR:SINEW,[[e*.161,.176+y,-1.333,.053],[e*.531,.299+y,-1.267,.096,.077],
        [e*.868,.523+y,-.953,.098,.067],[e*(1.212-i*.084),.718+y,-.491,.004]],[0,1,0],5,2);
    }
    // tai cụp dưới sừng, khuyên đồng
    s.sweep(HIDE, [[e * 0.8, -0.02, 0.0, 0.12, 0.1], [e * 1.2, -0.16, 0.12, 0.24, 0.08], [e * 1.62, -0.42, 0.18, 0.2, 0.06], [e * 1.95, -0.74, 0.1, 0.01]], [0, 0.4, 1], 8, 3, 0.06);
    s.sweep(0x6b3f38, [[e * 0.95, -0.08, -0.03, 0.05, 0.05], [e * 1.25, -0.19, 0.02, 0.15, 0.05], [e * 1.6, -0.43, 0.08, 0.11, 0.04], [e * 1.82, -0.63, 0.06, 0.01]], [0, 0.4, 1], 6, 2);
    vong(s, GOLD, 0.225, 0.041, [e * 1.62, -0.72, 0.12], [e*.4, 0, 1], 14, 5);
    // sừng lưỡi liềm: vành khía như sừng trâu, bịt đồng ở gốc và gần ngọn
    horn(s,e);
    if(e>0){
      dai(s,i=>i===2?HORN2:GOLD,[1.214,.378,-.089],[1,-.08,-.15],.49,.796,.084,16);
      for(let i=0;i<6;i++){
        const x=.911+i*.129;
        vong(s,i%3?GOLD:GILT,.566,.021,[x,.378-.081*(x-1),-.097-.144*(x-1)],[1,-.08,-.15],14,4);
      }
    }
    // lọn lông trán
    for(let i=0;i<11;i++){
      const u=(i%4)*.139,v=Math.floor(i/4)*.17;
      s.sweep(i%4===1?SINEW:HAIR,[[e*(.028+u),.241+v,-1.287+.415*u+.38*v,.039],
        [e*(.07+u),.631+v,-1.021+.42*u+.44*v,.163,.114],
        [e*(.121+u),.948+v,-.629+.475*u,.15,.099],[e*(.173+u),1.115+v-.251*u,-.169,.082],
        [e*(.181+u*1.33),1.14+v-.2*u,.366,.004]],[1,0,0],5,2,.086);
    }
    // răng nanh hàm trên
    for(let i=0;i<6;i++){
      const z=-2.056+i*.171, len=i===1?.365:.14+.054*Math.cos(i*4);
      s.sweep(0xffdfa2,[[e*.413,-.653,z,.074],[e*.436,-.762,z,.068],
        [e*.411,-.733-len,z+.061,.004]],[1,0,0],6,2);
    }
  }
  // Khuyên mũi và cầu chì giữa trán.
  vong(k.part('than', 'khuyen'), GOLD, .204, .043, [0, -0.2, 0], [0, 0, 1], 18, 6);
  // cầu chì giữa trán: hốc sắt, lõi thuỷ tinh, hai chấu
  const f = k.part('than', 'k1'); tien(f, [[0.02, 0.05], [0.2, 0.06], [0.25, 0.12], [0.3, 0.08], [0.32, -0.12]], (i) => (i === 2 ? GILT : i === 1 ? GOLD : 0x3a3230), [0, 0, 0], [0, 0.72, -0.7], 10);
  for (const e of SIDES) hop(f, 0x8b8176, 0.07, 0.16, 0.12, [e * 0.2, 0.06, -0.08], [0.7, 0, 0]);
  buou(k.part('than', 'k1', { light: 'chi' }), 0xffb224, [0, 0.09, -0.1], [0.17, 0.12, 0.12], [0.75, 0, 0], 10);
  // hàm dưới
  const j = k.part('than', 'jaw');
  j.sweep(HIDE, [[0, 0.02, 0.35, 0.4, 0.3], [0, -0.16, -0.35, 0.46, 0.25], [0, -0.22, -1.0, 0.41, 0.2], [0, -0.24, -1.45, 0.34, 0.16], [0, -0.22, -1.66, 0.03]], [1, 0, 0], 12, 3, 0.05);
  j.sweep(0x5b2424, [[0, 0.02, 0.1, 0.3, 0.2], [0, -0.03, -0.6, 0.33, 0.16], [0, -0.08, -1.3, 0.26, 0.1], [0, -0.1, -1.55, 0.02]], [1, 0, 0], 10, 2);
  for (const e of SIDES) for (let i = 0; i < 4; i++) j.sweep(0xcfc0a0, [[e * (0.27 + i * 0.03), -0.1 + i * 0.03, -1.42 + i * 0.27, 0.05], [e * (0.29 + i * 0.03), 0.05 + (i === 1 ? 0.12 : 0) + i * 0.03, -1.44 + i * 0.27, 0.006]], [1, 0, 0], 6, 2);
  for(const e of SIDES) for(let i=0;i<8;i++){
    const u=i/8;
    j.sweep(i%4?HAIR:SINEW,[[e*(.041+u*.389),-.258,-1.433+.861*u,.116],
      [e*(.073+u*.403),-.522,-1.319+.858*u,.142,.103],[e*(.088+u*.454),-.794+.198*u,-1.228+.784*u,.086],
      [e*(.08+u*.387),-1.17+.393*u+.079*Math.sin(i*4),-1.013+.832*u,.002]],[1,0,0],5,2);
  }
  // khớp sừng trái: lõi nóng, hai nửa bao đồng
  const core = k.part('than', 'head', { light: 'yeu1' }); tru(core, 0xf26a0c, 0.5, 0.47, 0.84, [-1.22, 0.38, -0.07], [-1, -0.08, -0.12], 18);
  for (let i = 0; i < 5; i++) vong(core, 0xffc040, 0.51, 0.03, [-0.9 - i * 0.16, 0.4 - i * 0.012, -0.03 - i * 0.02], [-1, -0.08, -0.12], 18, 4);
  for (const [n, a] of [['capA', 0], ['capB', Math.PI]] as const) {
    const c = k.part('than', n);
    tien(c, [[0.5, -0.46], [0.6, -0.46], [0.64, -0.4], [0.6, -0.3], [0.6, 0.3], [0.64, 0.4], [0.6, 0.46], [0.5, 0.46]], (i) => (i === 3 ? BRONZE : i === 1 || i === 2 || i === 4 || i === 5 ? GOLD : DARK), [0, 0, 0], [-1, -0.08, -0.12], 16, 1, a - Math.PI / 2, 0.5);
    for (const x of [-0.34, 0, 0.34]) for (const q of [-0.9, 0, 0.9]) bulong(c, [x, Math.cos(q) * 0.62 * (a ? -1 : 1), Math.sin(q) * 0.62], [0, Math.cos(q) * (a ? -1 : 1), Math.sin(q)], 0.036, x ? GILT : HORN2);
    for(let i=-2;i<=2;i++){
      const x=i*.159, sign=a?-1:1;
      c.sweep(GOLD,Array.from({length:9},(_,j)=>{
        const angle=(j-4)*.374;
        return [x+.045*Math.sin(j*1.51),sign*.599*Math.cos(angle)-.076*x,.609*Math.sin(angle)+.107*x,.025];
      }),[1,0,0],4,1);
    }
  }
}

function limbs(k: Khung) {
  for (const e of SIDES) {
    const R = e > 0 ? 'R' : 'L', a = k.part('than', ['sh' + R, 'el' + R, 'ha' + R], { r: 0.38 });
    a.sweep(HIDE, [[-e * 0.42, 0.42, 0.05, 0.4], [0, 0.05, 0, 0.72, 0.8], [e * 0.2, -0.6, 0.2, 0.6, 0.64], [e * 0.27, -1.15, 0.38, 0.45, 0.5], [e * 0.26, -1.65, 0.22, 0.46, 0.48], [e * 0.2, -2.3, 0, 0.36, 0.38]], [1, 0, 0], 12, 3, 0.07);
    buou(a, SINEW, [e * 0.24, 0.02, 0.02], [0.56, 0.72, 0.68], [0, 0, e * 0.18]);
    for (const z of [-0.45, 0, 0.42]) a.sweep(z ? SINEW : HIDE, [[e * 0.34, 0.45, z * 0.8, 0.14], [e * 0.66, -0.1, z, 0.21], [e * 0.6, -0.72, z * 0.8 + 0.15, 0.18], [e * 0.45, -1.2, z * 0.5 + 0.32, 0.03]], [0, 0, 1], 7, 2, 0.14);
    // giáp vai đá, viền đồng
    const p = k.part('than', 'sh' + R);
    for (let i = 0; i < 4; i++) { const q = (i - 2) * 0.5; than(p, [e * (0.42 - Math.abs(q) * 0.08), 0.62 - Math.abs(q) * 0.1, Math.sin(q) * 0.82], [e * 0.62, -0.62, Math.sin(q) * 0.28], [e * 0.8, 0.75, Math.sin(q) * 0.7], 0.78, 0.15, 60 + i + (e > 0 ? 9 : 0), [STONE2, STONE, MOSS], 0x9a8f7c); }
    for (let i = 0; i < 3; i++) { const q = (i - 1) * 0.62; than(p, [e * 0.72, 0.08, Math.sin(q) * 0.72], [e * 0.3, -0.72, Math.sin(q) * 0.15], [e, 0.25, Math.sin(q) * 0.8], 0.74, 0.12, 80 + i, [0x3a3231, 0x4c4240, 0x5b4c40], 0x9a7440); }
    // bao tay đồng: tay phải nửa trước là nắp mở được (điểm yếu pha 2)
    const f = k.part('than', 'el' + R, { at: [e * 1.5, 1.3, -0.96] }), ax: XYZ = [e * 0.045, 1, 0.33], tone = (i: number) => (i === 2 ? 0x462a26 : GOLD);
    const engrave=(face:Nan)=>{
      const z=e<0?-.641:-.677;
      vong(face,GOLD,.125,.026,[0,.054,z],[0,.27,-1],10,5);
      bulong(face,[0,.054,z],[0,.27,-1],.076,GILT);
      for(const a of SIDES){
        face.sweep(GILT,[[a*.131,.075,z,.021],[a*.27,.106,z+.06,.043],
          [a*.366,.198,z+.149,.036],[a*.334,.321,z+.176,.005]],[0,1,0],5,2);
        face.sweep(GOLD,[[a*.31,-.044,z+.061,.014],[a*.179,-.116,z+.013,.038],
          [0,-.228,z-.04,.013]],[0,1,0],5,2);
        for(const y of [-.176,.341]) bulong(face,[a*.411,y,z+.168+y*.23],[a*.7,0,-.7],.051,GILT);
      }
    };
    if (e < 0) dai(f, tone, [0, 0, 0], ax, 0.48, 0.92, 0.1, 16, 1, 0.54);
    else {
      tien(f, [[0.44, -0.46], [0.54, -0.46], [0.58, -0.4], [0.64, 0.4], [0.6, 0.46], [0.5, 0.46]], tone, [0, 0, 0], ax, 16, 1, Math.PI / 2, 0.5);
      const n = k.part('than', 'nap', { at: [1.5, 1.3, -0.96] }); tien(n, [[0.44, -0.46], [0.56, -0.46], [0.6, -0.4], [0.66, 0.4], [0.62, 0.46], [0.5, 0.46]], tone, [0, 0, 0], ax, 16, 1, -Math.PI / 2, 0.5);
      engrave(n);
      const g = k.part('than', 'elR', { at: [1.5, 1.3, -0.96], light: 'yeu2' }); tru(g, 0xe85a08, 0.42, 0.47, 0.84, [0, 0, 0], ax, 16);
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.17, z = -Math.sqrt(0.25 - x * x); g.sweep(0xffb838, [[x, -0.42, z - 0.1, 0.035], [x * 1.05, 0, z - 0.02, 0.06], [x * 1.1, 0.42, z + 0.1, 0.035]], [1, 0, 0], 5, 2); }
    }
    if (e<0) engrave(f);
    // bàn tay: hai ngón móng guốc, ngón cái
    const h = k.part('than', ['ha' + R, 'fi' + R], { r: 0.14 }); h.sweep(HIDE, [[0, 0.16, 0.02, 0.34, 0.35], [0, -0.14, -0.05, 0.43, 0.4], [0, -0.38, -0.13, 0.46, 0.36], [0, -0.5, -0.16, 0.4, 0.3]], [1, 0, 0], 12, 3, 0.06);
    dai(k.part('than', 'ha' + R), i=>i===2?HORN2:GOLD, [0, 0.06, 0], [0, 1, 0.12], 0.37, 0.17, 0.08, 12);
    const g = k.part('guoc', 'fi' + R); for (const o of SIDES) g.sweep((t) => (t < 0.3 ? HIDE : HOOF), [[o * 0.2, 0.05, 0.02, 0.21, 0.26], [o * 0.225, -0.12, -0.06, 0.22, 0.31], [o * 0.235, -0.345, -0.1, 0.251, 0.384], [o * 0.235, -0.36, -0.1, 0.02]], [1, 0, 0], 9, 2, 0.03);
    k.part('guoc', 'ha' + R).sweep((t) => (t < 0.5 ? HIDE : HOOF), [[-e * 0.3, -0.12, 0.05, 0.15], [-e * 0.47, -0.3, 0.08, 0.14], [-e * 0.44, -0.52, 0.14, 0.13], [-e * 0.42, -0.54, 0.14, 0.02]], [0, 0, 1], 8, 2);
    // Ngón tay quặp về phía cán khi khớp fi xoay, móng cong vẫn rõ khi xòe tay.
    const fingers=k.part('banTay','fi'+R);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.226, L=.57-.061*Math.abs(i-1.36);
      fingers.sweep(t=>t>.671?0x594135:t>.433?HIDE:SINEW,[[x,.126,.009,.146],[x*1.084,-.098,-.105,.137],
        [x*1.18,-L*.626,-.024,.137],[x*1.146,-L*.883,.143,.111],[x*1.11,-L*.783,.301,.051]],
        [1,0,0],7,2,.061);
      fingers.sweep(GOLD,[[x*1.176,-L*.981,.115,.068],[x*1.148,-L*.907,.278,.067],
        [x*1.123,-L*.574,.415,.002]],[1,0,0],6,2);
    }
    k.part('banTay','ha'+R).sweep(HIDE,[[-e*.281,.076,.11,.186],[-e*.493,-.077,.328,.164],
      [-e*.462,-.331,.459,.142],[-e*.206,-.438,.43,.079]],[1,0,0],8,2);
    // chân sau: đùi to, khuỷu gập, ống bọc giáp, móng chẻ
    const l = k.part('than', ['hi' + R, 'kn' + R, 'fo' + R], { r: 0.32 });
    l.sweep(HIDE, [[-e * 0.3, 0.5, 0.15, 0.45], [0, 0.1, 0.05, 0.66, 0.92], [e * 0.18, -0.5, -0.3, 0.56, 0.7], [e * 0.3, -0.95, -0.55, 0.42, 0.44], [e * 0.29, -1.35, -0.18, 0.37, 0.44], [e * 0.23, -1.78, 0.25, 0.27, 0.3]], [1, 0, 0], 12, 3, 0.07);
    for (const z of [-0.5, 0.05, 0.55]) l.sweep(z > 0.3 ? HIDE : SINEW, [[e * 0.3, 0.55, z * 0.8 + 0.1, 0.15], [e * 0.6, -0.05, z * 0.9, 0.24], [e * 0.6, -0.6, z * 0.6 - 0.28, 0.17], [e * 0.45, -1.0, -0.42 + z * 0.2, 0.03]], [0, 0, 1], 7, 2, 0.14);
    tam(k.part('than', 'kn' + R), [0, -0.2, -0.42], [0, 0.55, -0.08], [0, 0.15, -1], 0.62, 0.12, [[-0.3, 0], [-0.5, 0.5], [-0.25, 0.95], [0, 1.1], [0.25, 0.95], [0.5, 0.5], [0.3, 0]], BRONZE, GOLD, 1.8);
    const o = k.part('than', 'fo' + R); o.sweep(HIDE, [[0, 0.12, -0.02, 0.27, 0.31], [0, -0.25, 0, 0.27, 0.27], [0, -0.55, -0.08, 0.3, 0.3], [0, -0.68, -0.13, 0.32, 0.32]], [1, 0, 0], 10, 2, 0.06);
    dai(o, tone, [0, -0.25, 0], [0, 1, 0.1], 0.27, 0.5, 0.09, 12); for (const q of SIDES) o.sweep(HOOF, [[q * 0.17, -0.55, -0.12, 0.17, 0.24], [q * 0.19, -0.72, -0.18, 0.19, 0.31], [q * 0.2, -0.905, -0.22, 0.231, 0.395], [q * 0.2, -0.92, -0.22, 0.02]], [1, 0, 0], 9, 2, 0.03);
  }
  // đuôi roi, chùm lông
  const t = k.part('than', ['hips', 'du0', 'du1', 'du2', 'du3'], { at: [0, 0, 0], r: 0.22 }); t.sweep(HIDE, [[0, 3.2, 2.7, 0.24], [0, 3.12, 2.98, 0.17], [0, 2.7, 3.2, 0.12], [0, 2.15, 3.3, 0.09], [0, 1.6, 3.32, 0.08]], [1, 0, 0], 8, 3);
  const tf = k.part('than', 'du3'); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; tf.sweep(HAIR, [[0, 0.1, 0, 0.09], [Math.sin(a) * 0.14, -0.35, Math.cos(a) * 0.14, 0.12], [Math.sin(a) * 0.1, -0.85, Math.cos(a) * 0.1, 0.006]], [1, 0, 0], 6, 2, 0.2); }
}

function mountain(k: Khung) {
  const s = k.part('than', 'nui'); buou(s, STONE2, [0, -0.1, 0.1], [1.35, 0.92, 1.6], [0, 0, 0], 11);
  for (let r = 0; r < 3; r++) { const n = [13, 11, 8][r]; for (let i = 0; i < n; i++) { const a = ((i + r * 0.5) / n) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), R = 1.3 - r * 0.28; than(s, [x * R, -0.35 + r * 0.42, z * R * 1.15 + 0.1], [x * 0.42, 0.5 - r * 0.04, z * 0.5], [x, 0.45 + r * 0.2, z], 0.86 - r * 0.06, 0.17, 100 + r * 20 + i, r === 1 ? [STONE2, STONE, MOSS] : [0x3f3b39, STONE2, STONE], 0x9a8f7c); } }
  // hai cây thông bám sườn núi
  for (const [x, y, z, h] of [[1.05, 0.55, 0.75, 0.85], [-1.1, 0.5, -0.65, 0.7], [-0.75, 0.6, 1.05, 0.55]] as const) { s.sweep(0x3a2a20, [[x, y - 0.2, z, 0.06], [x * 1.08, y + h * 0.4, z * 1.05, 0.045], [x * 1.05, y + h, z * 1.08, 0.01]], [1, 0, 0], 5, 2); for (let i = 0; i < 3; i++) tien(s, [[0.34 - i * 0.08, 0], [0.02, 0.3]], i % 2 ? 0x3d4a2c : 0x4b5a35, [x * 1.07, y + h * (0.4 + i * 0.26), z * 1.06], [0.06 * x, 1, 0], 6); }
  // nền đền, bậc, tám cột, vách và cửa sổ sáng
  const d = k.part('than', 'den'), w = k.part('than', 'den', { light: 'den' });
  hop(d, STONE, 2.15, 0.2, 1.9, [0, -0.1, 0]); hop(d, 0x857d70, 1.98, 0.14, 1.72, [0, 0.06, 0]); hop(d, STONE2, 0.7, 0.12, 0.3, [0, -0.02, -1.0]);
  hop(d, 0x3b2a24, 1.36, 0.72, 1.1, [0, 0.48, 0]); for (const x of [-0.78, -0.27, 0.27, 0.78]) for (const z of SIDES) { tru(d, 0x6d2f22, 0.075, 0.068, 0.74, [x, 0.48, z * 0.7], [0, 1, 0], 8); hop(d, GOLD, 0.2, 0.07, 0.2, [x, 0.84, z * 0.7]); hop(d, STONE2, 0.2, 0.08, 0.2, [x, 0.15, z * 0.7]); }
  for (const z of SIDES) for (const x of [-0.45, 0, 0.45]) hop(w, x ? 0xff9a30 : 0xffc860, x ? 0.22 : 0.3, x ? 0.3 : 0.5, 0.04, [x, 0.42, z * 0.56]); for (const x of SIDES) hop(w, 0xff9a30, 0.04, 0.3, 0.42, [x * 0.69, 0.45, 0]);
  hop(d, BRONZE, 1.9, 0.1, 1.66, [0, 0.9, 0]);
  for (const e of SIDES) {
    // mảng tường thành hai bên đền: rơi xuống ở chiêu Thành đổ
    const u = k.part('than', e < 0 ? 'tuL' : 'tuR'); hop(u, STONE, 0.2, 0.86, 1.5, [0, 0, 0]); for (let i = 0; i < 4; i++) hop(u, i % 2 ? STONE2 : 0x857d70, 0.24, 0.24, 0.24, [0, 0.52, -0.6 + i * 0.4]); for (let i = 0; i < 6; i++) hop(u, i % 2 ? 0x57514a : 0x78705f, 0.03, 0.22, 0.42, [e * 0.11, -0.25 + Math.floor(i / 3) * 0.3, -0.48 + (i % 3) * 0.47]);
    mai(k.part('than', e < 0 ? 'maiL' : 'maiR'), [0, 0, 0], 2.7, 2.4, 0.52, 0.34, TILE, GOLD, e);
  }
  // tầng trên: pha 2 bị nhổ ra làm đầu búa
  const t = k.part('p1', 'tang'), tw = k.part('p1', 'tang', { light: 'den' }); hop(t, STONE, 1.05, 0.12, 0.95, [0, 0.06, 0]); hop(t, 0x3b2a24, 0.78, 0.42, 0.7, [0, 0.32, 0]); for (const x of SIDES) for (const z of SIDES) tru(t, 0x6d2f22, 0.055, 0.05, 0.42, [x * 0.45, 0.32, z * 0.4], [0, 1, 0], 6);
  for (const z of SIDES) hop(tw, 0xffb040, 0.3, 0.24, 0.03, [0, 0.32, z * 0.36]); mai(t, [0, 0.52, 0], 1.6, 1.45, 0.5, 0.3, TILE, GOLD); tien(t, [[0.09, 0], [0.13, 0.08], [0.05, 0.18], [0.08, 0.26], [0.01, 0.42]], GILT, [0, 1.06, 0], [0, 1, 0], 8);
  // mặt trời lò trong đền: quầng tia đồng và khối cầu nóng
  const m = k.part('p3', 'nhat'), n = k.part('p3', 'nhat', { light: 'nhatHoa' }); buou(n, 0xff6113, [0, 0, 0], [.946,.946,.946], [0, 0, 0], 16);

  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, x = Math.sin(a), y = Math.cos(a), r = i % 2 ? 1.38 : 1.186; tam(m, [x * 0.98, y * 0.98, 0.1], [x * (r - 0.98), y * (r - 0.98), 0], [0, 0, -1], 0.24, 0.05, [[-0.4, 0], [-0.5, 0.35], [0, 1], [0.5, 0.35], [0.4, 0]], i % 2 ? GOLD : BRONZE, GILT, 1.8); }
  vong(m, GOLD, 0.98, 0.07, [0, 0, 0.05], [0, 0, 1], 30, 6); vong(m, BRONZE, 1.08, 0.05, [0, 0, 0.1], [0, 0, 1], 30, 6);
}

function furnace(k: Khung) {
  // Buồng lò dưới ức: miệng lò tròn, lõi nóng, song sắt; cửa là đĩa đồng chạm huy hiệu Mắt Khe, quanh miệng lò là chín răng.
  const at: XYZ = [0, 1.62, -0.62], n: XYZ = [0, -1, -0.12], s = k.part('than', 'chest', { at }), g = k.part('than', 'chest', { at, light: 'yeu3' });
  tien(s, [[0.5, -0.1], [0.78, 0.0], [0.8, 0.1], [0.68, 0.16], [0.6, 0.12], [0.56, -0.05]], (i) => (i === 2 ? GOLD : i === 1 || i === 3 ? BRONZE : DARK), [0, 0, 0], n, 24);
  tru(g, 0xf25c08, 0.6, 0.6, 0.12, [0, 0.0, 0], n, 24); tru(g, 0xff9a20, 0.42, 0.42, 0.14, [0, -0.02, 0], n, 20); tru(g, 0xffd060, 0.2, 0.2, 0.16, [0, -0.04, 0], n, 16);
  for (let i = -2; i <= 2; i++) hop(k.part('p3', 'chest', { at }), 0x2d2522, 0.06, 0.07, 1.16 - Math.abs(i) * 0.14, [i * 0.2, -0.13, -0.02], [-0.12, 0, 0]);
  const d = k.part('than', 'cua', { at }); tien(d, [[0.02, 0.32], [0.17, 0.3], [0.22, 0.22], [0.5, 0.2], [0.54, 0.25], [0.6, 0.24], [0.62, 0.14]], (i) => [GILT, GOLD, BRONZE, GOLD, GILT, BRONZE][i], [0, 0, 0], n, 24);
  carveCrest((a, b, c, h) => d.triangle(a, b, c, h), [0, -0.2, -0.024], n, 0.46, { hex: GILT, eye: 0xffd98a, up: [0, 0, -1], th: 0.22, blind: true });
  const lua = k.part('p3', 'cua', { at, light: 'lo' }); vong(lua, 0xff7a14, 0.36, 0.06, [0, -0.2, -0.024], n, 24, 6); tru(lua, 0xffa92c, 0.16, 0.14, 0.08, [0, -0.33, -0.04], n, 14);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.35, x = Math.sin(a), z = Math.cos(a), r = i % 2 ? 0.44 : 0.3; tam(s, [x * 0.74, -0.06 - z * 0.09, z * 0.74], [x * r, 0.02 - z * r * 0.12, z * r], n, 0.27, 0.06, [[-0.5, 0], [-0.4, 0.5], [0, 1], [0.4, 0.5], [0.5, 0]], i % 2 ? GOLD : BRONZE, GILT, 1.7); }
}

function hammer(k: Khung) {
  const s = k.part('p2', 'bua'), g = k.part('p2', 'bua', { light: 'lo' });
  s.sweep(t=>Math.floor(t*24)%2?0x30181b:0x4f2a24,[[0,-1.78,0,.158],[0,-.4,0,.151],
    [0,.8,0,.148],[0,2.47,0,.2]],[1,0,0],12,12);
  for(const y of [-1.72,-1.312,-.266,.806,1.131,1.566]){
    dai(s,i=>i===2?BRONZE:GOLD,[0,y,0],[0,1,0],.148,.186,.067,12);
    vong(s,GILT,.218,.019,[0,y,0],[0,1,0],12,4);
  }
  tien(s,[[.012,-.3],[.208,-.146],[.249,-.06],[.154,.09]],GOLD,[0,-1.761,0],[0,1,0],10);
  // Búa đền có hai mặt chạm trâu, đai đồng giữ khối đá rạn và hai má đe giật cấp.
  const cy=2.413;
  hop(s,STONE2,2.86,1.564,1.462,[0,cy,0]);
  for(const e of SIDES){
    for(let i=0;i<3;i++){
      const size=1.82-.145*i;
      hop(s,[BRONZE,STONE2,GOLD][i],.181,size,size,[e*(1.131+i*.158),cy,0]);
    }
    for(const a of SIDES){
      hop(s,GOLD,2.358,.086,.117,[0,cy+a*.741,e*.734]);
      hop(s,GOLD,.099,1.402,.1,[a*1.007,cy,e*.762]);
      for(const b of SIDES) bulong(s,[e*1.559,cy+a*.546,b*.552],[e,0,0],.079,GILT);
    }
    tru(s,DARK,.574,.576,.101,[1.567*e,cy,0],[e,0,0],8);
    vong(s,GOLD,.532,.058,[1.636*e,cy,0],[e,0,0],8,5);
    // Phù điêu đầu trâu trên hai mặt đe, quay theo mặt được đưa ra trước.
    const sign=e>0?1:-1;
    const stroke=(path:number[][],c=GOLD)=>s.sweep(c,path.map(([x,y,w])=>[x,cy+sign*y,e*.814,w,w*.664]),[0,1,0],6,2);
    stroke([[0,.377,.031],[0,.152,.289],[0,-.163,.18],[0,-.349,.214],[0,-.399,.034]]);
    for(const a of SIDES){
      stroke([[a*.139,.18,.116],[a*.439,.121,.105],[a*.668,.22,.076],[a*.718,.387,.053],[a*.598,.562,.004]],GILT);
      stroke([[a*.197,.024,.036],[a*.384,-.079,.059],[a*.491,-.081,.004]]);
      stroke([[a*.165,-.063,.022],[a*.394,-.246,.032],[a*.467,-.401,.003]],GILT);
      stroke([[a*.283,.006,.026],[a*.163,-.028,.03],[a*.092,-.084,.007]],DARK);
      buou(s,DARK,[a*.098,cy-.314*sign,.961*e],[.042,.037,.03], [0,0,0],6);
    }
    for(let i=-1;i<=1;i++){
      const edge=i===0?.851:i*.479;
      g.sweep(0xff7107,[[edge,cy-.793,e*.738,.027],[edge+.071,cy-.407,e*.747,.029],
        [edge-.091,cy-.211,e*.74,.015],[edge+.053,cy+.071,e*.742,.004]],[1,0,0],4,1);
    }
  }
}

function cloth(k: Khung) {
  for(const e of SIDES){
    const n=e>0?'R':'L', s=k.part('than',['va'+n,'va'+n+'1'],{at:[0,0,0],r:.56});
    for(let i=0;i<3;i++){
      const strip=(u:number,d:number):[number,number,number,number,number]=>{
        const a=5.94*u+i*1.551, w=(.069+.188*Math.sin(Math.PI*u))*(1-.911*u**4);
        return [e*(1.12+u*(2.063+.37*i)+.194*Math.sin(a)),4.278-i*.436-.277*u+.348*Math.sin(a)
          +d*w,-.217+u*(3.22-.367*i),d?.016:w,.062];
      };
      s.sweep(t=>t<.14?GOLD:i===1?0x801421:RED,Array.from({length:10},(_,j)=>strip(j/9,0)),[0,1,.2],6,2);
      s.sweep(0xeb5941,Array.from({length:10},(_,j)=>strip(j/9,.84)),[1,0,0],4,2);
    }
  }
}

let mau: Khung | null = null;
export function suuHinh(): Khung {
  if (!mau) { const k = new Khung('suu', BONES); torso(k); harness(k); head(k); limbs(k); mountain(k); furnace(k); hammer(k); cloth(k); armor(k); mau = k.done(); }
  return mau.twin();
}

import * as THREE from 'three';
import type { XYZ } from '../sculpt';
import { Hull, ramp, rnd, type Clay, type Knot } from './ngo_khung';

const INK = 0x130f19, PELT = 0x302332, SKIN = 0x794839, LIP = 0x42212a;
const GOLD = 0xe1a24b, EDGE = 0xffda83, STEEL = 0x342334;
const ivory = ramp(0x914f2d, 0xffdf9b, 0xfff6d9);
const hair = [
  ramp(0x432025, 0x995218, 0xd9983d, 0xffd676),
  ramp(0x261524, 0x69301b, 0xb97225, 0xfbb556),
  ramp(0x50251b, 0xc87c24, 0xf8b94e, 0xffeda6),
];

/** Mặt và hàm dùng chung gốc ngay dưới giữa hai mắt. Hướng nhìn là −Z. */
export function dauThan(skin: Clay, gold: Clay, light: Clay) {
  const h = skin.on('head'), j = skin.on('jaw');
  const pt = (x: number, y: number, z: number): XYZ => [x, 5.62 + y, -0.72 + z];
  const p = (x: number, y: number, z: number, r: number, d = r): Knot => [...pt(x, y, z), r, d];
  h.sweep(PELT, [p(0, .04, .6, .01), p(0, .04, .3, .52, .5), p(0, .05, -.13, .6, .56),
    p(0, .03, -.44, .51, .45), p(0, 0, -.62, .34, .3), p(0, 0, -.68, .01)], [1, 0, 0], 18, 3);
  // Sống mũi lõm, mép trên kéo rộng ra hai bên nanh.
  h.sweep(ramp(0x50323a, SKIN, 0xab6950, 0x693331), [
    p(0, .08, -.44, .37, .33), p(0, .04, -.63, .21, .24), p(0, -.08, -.76, .26, .19),
    p(0, -.14, -.91, .335, .14), p(0, -.15, -.99, .26, .105), p(0, -.16, -1.02, .002),
  ], [1, 0, 0], 16, 3);
  h.sweep(0x45232a, [p(0, .13, -.71, .055), p(0, .055, -.86, .096, .07),
    p(0, -.04, -.99, .155, .081), p(0, -.075, -1.041, .001)], [1, 0, 0], 10, 2);
  h.sweep(LIP, [p(0, -.21, -.53, .33, .065), p(0, -.228, -.8, .34, .084),
    p(0, -.219, -.95, .282, .056), p(0, -.222, -1.014, .001)], [1, 0, 0], 14, 2);
  j.sweep(ramp(0x432536, SKIN, 0x9a5847), [p(0, -.27, -.22, .35, .22),
    p(0, -.38, -.57, .35, .175), p(0, -.41, -.82, .278, .132), p(0, -.414, -.943, .001)], [1, 0, 0], 14, 2);
  // Khoang miệng co theo hàm dưới. Không thấy xuyên qua má lúc gầm.
  skin.chain(['head','jaw'], .42).sweep(0x230e1c, [p(0, -.11, -.52, .3, .17),
    p(0, -.26, -.55, .339, .238), p(0, -.41, -.57, .26, .14)], [1, 0, 0], 12, 3);
  h.ball(0x220d1a,pt(0,-.32,-.47),[.31,.325,.22]);
  j.ball(0x8b2639, pt(0, -.298, -.659), [.204, .092, .214]);
  for (const k of [-1, 1]) {
    const eye = k < 0 ? 'eyeL' : 'eyeR';
    const side = (x: number, y: number, z: number, r: number, d = r) => p(k * x, y, z, r, d);
    h.ball(0x603137, pt(k * .615, .083, -.132), [.156, .211, .11], [.3, -k * .23, -k * .4]);
    h.ball(0x301a25, pt(k * .63, .093, -.22), [.093, .138, .04], [0, -k * .23, -k * .4], 9);
    gold.on('head').tor(GOLD, .088, .019, pt(k * .65, -.081, -.19), [k * .4, 0, -1], 12);
    // Gò má, hốc mắt đen và mí mắt xếch.
    h.sweep(ramp(0x52212a, 0x975843, 0x593340), [side(.182, -.122, -.804, .07),
      side(.32, -.042, -.65, .139, .117), side(.47, .056, -.447, .117), side(.56, .143, -.263, .02)], [0, 1, 0], 9, 3);
    h.sweep(INK, [side(.044, .096, -.746, .01), side(.17, .103, -.714, .103, .095),
      side(.316, .139, -.645, .141, .105), side(.469, .242, -.477, .086), side(.52, .23, -.4, .005)], [0, 1, 0], 10, 2);
    light.on(eye).sweep(0xffffff, [side(.084,.06,-.816,.002), side(.187,.09,-.809,.045,.027),
      side(.288,.135,-.77,.05,.025), side(.41,.21,-.681,.003)], [0, 1, 0], 8, 3);
    light.on(eye).ball(0xffffff, pt(k * .223, .108, -.813), [.022, .043, .018], [0,0,0], 7);
    h.sweep(0x632f28, [side(.019,.157,-.767,.038), side(.167,.204,-.798,.077,.085),
      side(.317,.261,-.69,.093), side(.48,.32,-.51,.117), side(.55,.38,-.35,.023)], [0,1,0], 9, 2);
    for (let i = 0; i < 3; i++) h.sweep(hair[i === 0 ? 2 : i - 1], [
      side(.025,.135+i*.042,-.814,.011), side(.18,.188+i*.036,-.862+i*.01,.045),
      side(.43,.289+i*.048,-.677,.062,.055), side(.62+i*.058,.307+i*.061,-.458,.04),
      side(.78+i*.06,.43+i*.118,-.21,.001)], [0,1,0], 6, 3);
    h.ball(INK, pt(k * .08, -.029, -1.027), [.043, .026, .03], [0,0,k * .51], 9);
    h.sweep(ivory, [side(.235,-.245,-.89,.066),side(.251,-.338,-.914,.051),
      side(.243,-.431,-.904,.03),side(.218,-.527,-.874,.002)], [1,0,0], 8, 3);
    j.sweep(ivory, [side(.195,-.35,-.792,.049), side(.219,-.275,-.82,.035), side(.221,-.176,-.802,.002)], [1,0,0], 7, 2);
    for (let i = 0; i < 3; i++) {
      const x = .033 + i * .064, z = -.947 + i * .012;
      h.sweep(ivory, [side(x,-.245,z,.043),side(x,-.31,z,.032),side(x,-.352+i*.009,z+.01,.008)], [1,0,0], 6, 1);
      j.sweep(ivory, [side(x,-.36,z+.095,.035),side(x,-.284,z+.091,.025),side(x,-.25,z+.1,.004)], [1,0,0], 6, 1);
    }
    // Bờm hai lớp, từng lọn vòng qua tai rồi hất ngược về vai.
    for (let i = 0; i < 18; i++) {
      const r = i % 9, u = r / 8, back = i >= 9 ? 1 : 0, a = .19 * rnd(i,k), y = .32 - .77 * u;
      const len = .74 + .386 * Math.sin(Math.PI * u) + a + .24 * back;
      const z = -.46 + .37 * back + a;
      h.sweep(hair[(i * 7 + back) % 3], [
        side(.28, y, z, .076), side(.52, y-.07, z+.08, .137, .164),
        side(len*.72, y-.175+.163*(1-u), z+.24, .086+.018*back, .084),
        side(len*.94, y+.08-.35*u+a, z+.57, .035, .035),
        side(len-.055, y+.41-.74*u+a, z+.98, .001)], [0,1,0], 8, 3, .1);
      if (!back) h.sweep(hair[(i+1)%3], [
        side(.36,y-.022,z-.015,.028),side(.535,y-.062,z-.071,.045,.029),
        side(len*.78,y-.192+.166*(1-u),z+.097,.045,.021),
        side(len+.037,y+.05-.35*u+a,z+.514,.018), side(len+.12,y+.22-.65*u+a,z+.79,.001)
      ], [0,1,0], 5,3);
    }
    for (let i = 0; i < 6; i++) {
      const x = .032 + .054*i, z = -.801 + .085*i;
      j.sweep(hair[i%3], [side(x,-.406,z,.069),side(x+.035,-.56,z+.05,.089),
        side(x*1.18,-.743,z+.136,.067),side(x*1.14,-1.09+.056*i,z+.293,.001)], [1,0,0], 6, 3);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const a = i * .27;
    h.lock(pt(.412*Math.sin(a), .23, .175), [Math.sin(a)*.7,-.52,1], 1.41+rnd(i)*.34,
      .205, [0,-.4,0], hair[(i+6)%3], [Math.cos(a),-Math.sin(a),0], .6, 6);
  }
  // Mũ đồng hun, sống nổi dát vàng. Ba đôi cánh sau bung khi đủ sáu tay.
  const cr = gold.on('head');
  cr.cuff(new Hull([[0,5.925,-.738,.602,.665],[0,6.2,-.697,.527,.592]], [0,0,-1]),
    0,1,.008,STEEL,EDGE,{n:22,rimR:.028});
  for (let i = -6; i <= 6; i++) {
    const fan = Math.abs(i) > 3, a = fan ? Math.sign(i)*(.58+.31*(Math.abs(i)-4)) : i*.453;
    const L = fan ? 1.42-.21*(Math.abs(i)-4) : .98 - Math.abs(i)*.126;
    const blade = gold.on(fan ? 'plume' : 'head'), base = fan ? .423 : .637;
    const point = (u:number,v:number) => {
      const w = (u-.5)*2*(.01+(.208+.043*Number(fan))*Math.sin((.17+v*.83)*Math.PI));
      const r = base + v*v*(fan ? .875 : .237) + (1-Math.abs(u*2-1))*.06;
      return new THREE.Vector3(Math.sin(a)*r+Math.cos(a)*w, (fan ? 6.16 : 5.933)+L*v,
        -.737-Math.cos(a)*r+Math.sin(a)*w+(fan ? .73 : .37)*v*v);
    };
    blade.patch(point,4,5,(u) => u < .5 ? 0x744029 : STEEL,
      {inside:[0,6,-.71],rim:GOLD,rimR:.021,t:.031,back:0x744121});
    blade.wire(Array.from({length:6},(_,q)=>point(.5,q/5).add(new THREE.Vector3(Math.sin(a)*.038,0,-Math.cos(a)*.038))), .021, EDGE, 5);
  }
  cr.put(new THREE.OctahedronGeometry(.21), EDGE, [0,6.035,-1.469], [0,0,0], [.72,1.3,.37]);
  cr.put(new THREE.OctahedronGeometry(.156), 0xe63814, [0,6.04,-1.508], [0,0,0], [.66,1.28,.46]);
  for (const [n,k] of [['L',-1],['R',1]] as const) {
    const f = skin.chain([0,1,2,3].map(i=>'fea'+n+i),.25);
    const feather: Knot[] = [[.2,6.06,-.8,.063],[.3,6.62,-.65,.074],[.53,7.11,-.3,.072],
      [.89,7.46,.12,.064],[1.29,7.58,.62,.052],[1.61,7.315,1.16,.041],
      [1.79,6.81,1.62,.032],[2.09,6.59,2.09,.01]].map(([x,y,z,r])=>[k*x,y,z,r,r*.62]);
    f.sweep(t=> Math.floor(t*26)%2 ? 0xffe3a3 : 0xc13813, feather,[1,0,0],7,6);
    cr.cyl(GOLD,.108,.081,.49,[k*.274,6.414,-.696],[k*.25,1,.36],10);
  }
}

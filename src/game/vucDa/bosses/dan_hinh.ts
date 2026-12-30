import { carveCrest } from '../crestCarve';
import type { XYZ } from '../sculpt';
import { bulong, buou, dai, hop, Khung, may, SIDES, tam, thatLung, tien, tru, vong, type Bind, type Nan } from './ty_rat_khung';
import { bongMeo, chanMeo, tayMeo, van, type DaMeo } from './dan_meo';

/** Khuôn Dần · Hổ Vương Tu La: hổ vằn đỏ đeo tràng hạt, giáp đồng xương; pha 2 mọc cặp tay sau cầm đôi nanh cong, pha 3 mang vòng lửa và hai hồn hổ. */
const FUR = 0xb74e13, FUR2 = 0xe06d18, MARK = 0x17110f, BELLY = 0xf1d8b1, BRONZE = 0x49312c, GOLD = 0xb0702a, GILT = 0xffcb73, DARK = 0x1c1521, RED = 0xba1023, RED2 = 0x5c1216, BONE = 0xffe8bb, FIRE = 0xff8a1e, FIRE2 = 0xffd768;
export const HO: DaMeo = { fur: FUR, fur2: FUR2, belly: BELLY, mark: MARK, nose: 0x8a4038, eye: 0xff950d, claw: BONE, metal: BRONZE, gold: GOLD, gilt: GILT, wide: 1.06, snout: 1, fang: 0.86, sharp: false, limb: 1.15 };
export const TAIL = 9;
const two = (n: string, p: [number, number, number], up?: string): Bind => ({ [n.replace('*', 'L')]: up ? [-p[0], p[1], p[2], up.replace('*', 'L')] : [-p[0], p[1], p[2]], [n.replace('*', 'R')]: up ? [...p, up.replace('*', 'R')] : p });
export const BONES: Bind = {
  hat: [0,2.85,-.65,'chest'], uc: [0,2.85,-.65,'chest'],
  hips: [0, 2.55, 1.9], spine: [0, 2.8, 0.7], chest: [0, 2.85, -0.65], neck: [0, 2.95, -1.75], head: [0, 2.9, -2.65], jaw: [0, 2.55, -2.95],
  ...two('sh*', [1.2, 2.75, -1.1]), ...two('el*', [1.5, 1.6, -0.62]), ...two('ha*', [1.42, 0.6, -1.15]), ...two('fi*', [1.42, 0.26, -1.5]),
  ...two('sh*2', [1.1, 3.55, -0.5]), ...two('el*2', [1.5, 2.42, 0.02]), ...two('ha*2', [1.44, 1.36, -0.42]), ...two('fi*2', [1.44, 1.02, -0.77]),
  ...two('hi*', [0.92, 2.35, 1.8]), ...two('kn*', [1.3, 1.55, 1.0]), ...two('fo*', [1.22, 0.72, 2.0]), ...two('tai*', [0.62, 3.62, -2.62], 'head'),
  // nắp đệm chân, nắp bả vai, hai mảng bờm gáy, khoá cổ
  nap1: [1.42, 0.03, -1.55, 'haR'], napB: [-1.2, 2.75, -1.1, 'chest'], ...two('gay*', [0.3, 3.95, -1.6], 'neck'), gay: [0, 3.7, -1.62, 'neck'], k1: [0, 1.32, -2.55, 'neck'],
  taF: [0, 1.7, 0.8, 'spine'], ...two('ta*', [1.0, 2.3, 1.4], 'hips'), ...two('va*', [0.8, 3.95, -0.6], 'chest'), ...two('va*1', [1.35, 3.9, 0.8]),
  ...two('gi*', [0, 2.85, -.65], 'uc'), kiemL: [0, 0, 0], kiemR: [0, 0, 0], luan: [0, 0, 0], hoL: [0, 0, 0], hoR: [0, 0, 0], bui0: [0, 0, 0], bui1: [0, 0, 0], bui2: [0, 0, 0],
  ...Object.fromEntries(Array.from({ length: TAIL }, (_, i) => ['t' + i, [0, 2.68, 2.85 + i * 0.5] as [number, number, number]])),
};
export const HAND: XYZ = [1.42, 0, -1.75], FOOT: XYZ = [1.22, 0, 1.45];
const T: [number, number, number, number][] = [[2.98, 2.55, 0.3, 0.3], [2.62, 2.55, 0.92, 0.9], [1.9, 2.55, 1.16, 1.12], [0.9, 2.72, 1.08, 1.05], [-0.2, 2.86, 1.38, 1.36], [-1.0, 2.94, 1.44, 1.42], [-1.75, 3.0, 1.12, 1.14], [-2.4, 2.95, 0.86, 0.9], [-2.95, 2.9, 0.5, 0.5]];
/** Điểm trên da thân tại lát cắt z, góc a (0 là sống lưng). */
const da = (z: number, a: number, up = 1.01): XYZ => { let i = 0; while (i < T.length - 2 && T[i + 1][0] > z) i++; const p = T[i], q = T[i + 1], k = Math.min(1, Math.max(0, (p[0] - z) / (p[0] - q[0]))), m = (j: number) => p[j] + (q[j] - p[j]) * k; return [Math.sin(a) * m(2) * up, m(1) + Math.cos(a) * m(3) * up, z]; };

function torso(k: Khung) {
  const chain = ['hips', 'spine', 'chest', 'neck', 'head'], o = { at: [0, 0, 0] as XYZ, r: 0.72 }, s = k.part('than', chain, o);
  s.sweep(FUR, T.map(([z, y, w, h]) => [0, y, z, w, h] as [number, number, number, number, number]), [1, 0, 0], 20, 3, 0.03);
  s.sweep(0x974117, [[0, 2.1, 2.3, 0.4, 0.3], [0, 1.95, 1.6, 0.72, 0.56], [0, 2.05, 0.6, 0.72, 0.5], [0, 2.0, -0.4, 0.95, 0.62], [0, 1.95, -1.1, 0.92, 0.6], [0, 2.2, -1.8, 0.7, 0.5], [0, 2.5, -2.3, 0.4]], [1, 0, 0], 12, 2, 0.08);
  const soc = k.part('than', chain, { ...o, light: 'soc' });
  for (const e of SIDES) {
    const c = k.part('than', 'chest', { at: [0, 0, 0] }); buou(c, FUR, [e * 1.0, 2.95, -1.0], [0.72, 1.0, 0.92], [0, 0, -0.2 * e]); buou(c, FUR2, [e * 0.55, 3.62, -0.55], [0.6, 0.5, 0.75], [0.1, 0, -0.4 * e]);
    buou(c, FUR2, [e * 0.52, 1.9, -1.3], [0.56, 0.42, 0.62], [0.2, 0, 0.22 * e]);
    // vằn lưng sườn: nửa trên là vật liệu sáng (nguội thì đen như vằn thường)
    for (let i = 0; i < 10; i++) { const z = 2.35 - i * 0.4, a0 = i % 2 ? 0.05 : 0.28, a1 = 1.5 + (i % 3) * 0.28; van(i % 2 ? s : soc, i % 2 ? MARK : 0xff7a18, [0, 0.25, 0.5, 0.75, 1].map((u) => da(z + 0.16 * Math.sin(u * 3.2) - 0.1 * u, e * (a0 + (a1 - a0) * u))), 0.115, [0, 0, 1]); if (i % 2 === 0) van(s, MARK, [0, 0.5, 1].map((u) => da(z - 0.2 + 0.1 * u, e * (1.35 + 0.7 * u))), 0.07, [0, 0, 1]); }
    // bờm má, bờm cổ trắng cam
    const m = k.part('than', ['chest', 'neck', 'head'], { at: [0, 0, 0], r: 0.55 });
    for (let i = 0; i < 14; i++) { const r = Math.floor(i / 7), a = 0.3 + (i % 7) * 0.42, z = -2.05 + r * 0.5, x = Math.sin(a) * e, y = Math.cos(a), R = 0.98 + r * 0.16; m.sweep(i % 7 > 4 ? BELLY : i % 3 === 1 ? MARK : i % 2 ? FUR2 : FUR, [[x * R * 0.8, 2.96 + y * R * 0.8, z - 0.32, 0.14], [x * R, 2.96 + y * R, z - 0.02, 0.21, 0.13], [x * R * 1.14, 2.96 + y * R * 1.12, z + 0.35, 0.14, 0.09], [x * R * 1.24, 2.96 + y * R * 1.2, z + 0.72, 0.005]], [y, -x, 0], 7, 2, 0.2); }
    for (let i = 0; i < 4; i++) m.sweep(BELLY, [[e * (0.12 + i * 0.16), 2.2 + i * 0.06, -2.25, 0.13], [e * (0.16 + i * 0.19), 1.82 + i * 0.1, -2.15, 0.15], [e * (0.18 + i * 0.2), 1.35 + i * 0.16, -1.9, 0.008]], [1, 0, 0], 6, 2, 0.2);
  }
  const names = Array.from({ length: TAIL }, (_, i) => 't' + i), t = k.part('than', ['hips', ...names], { at: [0, 0, 0], r: 0.22 });
  t.sweep((u) => (u > 0.88 || (Math.floor(u * 17) % 2 && u > 0.08) ? MARK : u > 0.5 ? FUR2 : FUR), [[0, 2.62, 2.6, 0.34], ...names.map((_, i) => [0, 2.68, 2.85 + i * 0.5, 0.25 - i * 0.004] as [number, number, number, number]), [0, 2.68, 2.85 + TAIL * 0.5, 0.2], [0, 2.68, 3.15 + TAIL * 0.5, 0.02]], [1, 0, 0], 10, 4, 0.06);
}

/** Đầu hổ riêng của Dần. Mảng trán, má và ria theo hộp sọ, hàm dưới xoay quanh chốt ở mang tai. */
function dauHo(k: Khung) {
  const h = k.part('than', 'head'), j = k.part('than', 'jaw'), eye = k.part('than', 'head', { light: 'mat' });
  const ivory = 0xffedc5, ink = 0x160d13, amber = 0xf18221, chin = 0x3d1417;
  h.sweep(FUR, [[0,.08,.66,.45,.49],[0,.13,.16,.955,.89],[0,.12,-.45,.94,.81],
    [0,.11,-.79,.77,.59],[0,.02,-1.06,.49,.38],[0,0,-1.22,.18,.15]], [1,0,0],18,3,.045);
  // Sống mũi bè và môi trên sẫm màu.
  h.sweep(amber, [[0,.65,-.72,.21,.13],[0,.29,-1,.255,.16],[0,.08,-1.3,.29,.17],
    [0,-.072,-1.49,.29,.14]], [1,0,0],10,3);
  h.sweep(ink, [[0,.065,-1.48,.29,.1],[0,-.045,-1.525,.26,.11],[0,-.185,-1.55,.095,.058],
    [0,-.36,-1.55,.021]], [1,0,0],9,2);
  h.sweep(0x9a3e31, [[0,.048,-1.561,.23,.044],[0,-.047,-1.62,.19,.036],[0,-.14,-1.6,.012]], [1,0,0],8,2);
  h.sweep(ink, [[0,-.24,-.35,.58,.31],[0,-.36,-.91,.53,.26],[0,-.41,-1.31,.47,.13],
    [0,-.4,-1.49,.31,.079]], [1,0,0],13,2);
  j.sweep(ink, [[0,-.005,.17,.485,.24],[0,-.115,-.44,.44,.23],[0,-.185,-.91,.416,.194],
    [0,-.135,-1.14,.34,.106]], [1,0,0],12,2);
  j.sweep(BELLY, [[0,-.18,.07,.49,.145],[0,-.275,-.48,.43,.186],[0,-.3,-.92,.4,.144],
    [0,-.205,-1.1,.34,.058]], [1,0,0],11,2);
  buou(j, BELLY,[0,-.218,-1.061],[.355,.127,.135],[.12,0,0],11);
  buou(j, ink,[0,-.098,-1.065],[.331,.063,.087],[0,0,0],11);
  j.sweep(0x9f2b32, [[0,.08,-.08,.28,.12],[0,.053,-.57,.28,.086],[0,-.028,-.928,.194,.05]],
    [1,0,0],9,3);
  // Vằn mũi lượn theo rãnh giữa hai mắt.
  for (let i=0; i<3; i++) {
    const y=.119+.069*i, z=-1.458+.053*i;
    h.sweep(0x58241a, [[-.201,y+.033,z+.067,.003],[0,y,z,.015], [.201,y+.033,z+.067,.003]], [0,1,0],5,2);
  }
  // Dấu vương trên trán.
  h.sweep(MARK, [[0,1.04,.01,.067,.04],[0,.928,-.46,.09,.051],[0,.721,-.817,.044,.05],
    [0,.381,-1.115,.008]], [1,0,0],6,3);
  for (const e of SIDES) {
    const tip = e > 0 ? 'R' : 'L';
    for (let i = 0; i < 3; i++) {
      const y = [.96,.822,.639][i], z = [-.38,-.665,-.863][i], w = .68-.132*i;
      h.sweep(MARK, [[0,y,z,.05,.042],[e*w*.41,y+.035,z+.011,.075,.065],
        [e*w*.78,y-.017,z+.109,.055,.054],[e*w,y-.084,z+.27,.004]], [0,1,0],6,2);
    }
    // Tai tròn ép ra sau.
    const ear = k.part('than', 'tai'+tip);
    buou(ear, MARK,[e*.143,.026,.12],[.33,.284,.156],[-.35,-e*.41,-e*.68],12);
    buou(ear, 0x90462d,[e*.14,.015,.018],[.248,.19,.11],[-.32,-e*.41,-e*.68],11);
    buou(ear, BELLY,[e*.153,.081,.247],[.152,.113,.047],[-.35,-e*.45,-e*.68],8);
    // Hốc mắt xếch và hai vệt trắng ôm quanh mày đen.
    h.sweep(ink, [[e*.16,.27,-1.159,.052],[e*.4,.295,-1.044,.222,.157],
      [e*.69,.377,-.83,.189,.165],[e*.91,.53,-.46,.018]], [0,1,0],10,3);
    eye.sweep(HO.eye, [[e*.257,.218,-1.192,.01],[e*.41,.27,-1.193,.077,.06],
      [e*.56,.327,-1.105,.066,.047],[e*.665,.41,-.99,.006]], [0,1,0],8,2);
    buou(h, ink,[e*.428,.279,-1.244],[.034,.076,.022],[0,e*.24,.13*e],9);
    h.sweep(BELLY, [[e*.13,.34,-1.15,.034],[e*.35,.455,-1.083,.156,.111],
      [e*.565,.57,-.929,.118,.1],[e*.81,.66,-.59,.004]], [0,1,0],9,3);
    h.sweep(MARK, [[e*.114,.281,-1.192,.047],[e*.317,.362,-1.19,.081,.076],
      [e*.61,.468,-1.049,.072,.061],[e*.923,.51,-.54,.006]], [0,1,0],7,3);
    h.sweep(FUR2, [[e*.105,.275,-1.195,.025],[e*.256,.397,-1.173,.056,.07],
      [e*.449,.567,-1.01,.052],[e*.556,.69,-.791,.01]], [0,1,0],7,2);
    h.sweep(BELLY, [[e*.29,.162,-1.147,.023],[e*.45,.127,-1.123,.062],
      [e*.666,.23,-.945,.071],[e*.83,.37,-.68,.005]], [0,1,0],7,2);
    // Mõm trắng có đốm chân râu.
    buou(h, BELLY,[e*.266,-.229,-1.27],[.342,.217,.314],[-.14,e*.4,.24*e],13);
    buou(h, ink,[e*.174,-.04,-1.621],[.069,.037,.017],[0,0,-.19*e],8);
    for (let i=0; i<3; i++) {
      const y = .069-.114*i;
      h.sweep(MARK, [[e*.212,y,-1.351,.018],[e*.42,y+.024,-1.281,.047],
        [e*.61,y-.1,-1.14,.054],[e*.711,y-.17,-.831,.006]], [0,1,0],5,2);
    }
    // Lông vằn thành từng lớp dọc quai hàm.
    for (let i=0; i<10; i++) {
      const u=i/9, x=.82+.45*Math.sin(u*2.78+.36), y=.46-u*.995;
      const hue = [MARK,FUR2,MARK,BELLY,FUR2,MARK,BELLY,BELLY,0xa45825,BELLY][i];
      h.sweep(hue, [[e*(.6-.19*u),y,-.83,.123,.134],[e*.813,y-.066,-.64,.149,.156],
        [e*(x-.124),y-.114-u*.175,-.26,.099,.124],
        [e*(x+.081),y+.104-u*.54,.132,.005]], [0,1,0],7,3,.118);
    }
    for(let i=0;i<4;i++) {
      const u=i/3;
      h.sweep(ivory, [[e*.373,-.219-u*.07,-1.532,.011],[e*.66,-.104-.21*u,-1.565,.012],
        [e*1.032,-.037-.28*u,-1.413,.009],[e*(1.47-.24*u),-.112-.469*u,-1.14,.001]], [0,1,0],4,3);
      for (let n=0;n<2;n++) buou(h, 0x452120,[e*(.252+.06*i),-.214-.069*n+.027*i,-1.581+i*.024],[.021,.014,.015],[0,0,0],5);
    }
    // Nanh gốc dày, cong dần vào hàm, chừa khe giữa khi gầm.
    h.sweep(t=>t<.18?0x95613b:t<.49?0xefbd77:ivory,
      [[e*.4,-.384,-1.338,.133,.162],[e*.389,-.629,-1.422,.104,.116],
        [e*.346,-.976,-1.392,.065,.074],[e*.289,-1.228,-1.266,.006]], [1,0,0],10,3);
    j.sweep(BONE, [[e*.29,-.094,-1.022,.085],[e*.31,.047,-1.047,.057],
      [e*.29,.207,-1.03,.007]], [1,0,0],7,2);
    for (let i=0; i<3; i++) {
      const x = e*(.049+.093*i);
      h.sweep(BONE, [[x,-.422,-1.433,.061],[x,-.519,-1.445,.052],[x,-.585-.012*i,-1.421,.011]], [1,0,0],6,1);
      j.sweep(BONE, [[x,-.119,-1.113,.049],[x,-.023,-1.136,.042],[x,.038,-1.14,.011]], [1,0,0],6,1);
    }
    j.sweep(chin,[[e*.318,-.044,-.12,.098],[e*.36,.015,-.592,.064],[e*.246,-.067,-.985,.03]], [0,1,0],6,2);
  }
}
/** Mặt hổ đồng (khoá thắt lưng, mặt giáp vai). */
function matHo(s: Nan, at: XYZ, out: XYZ, up: XYZ, r: number) {
  const n = out, u: XYZ = up, v: XYZ = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], p = (x: number, y: number, z: number): XYZ => [at[0] + (v[0] * x + u[0] * y + n[0] * z) * r, at[1] + (v[1] * x + u[1] * y + n[1] * z) * r, at[2] + (v[2] * x + u[2] * y + n[2] * z) * r];
  tien(s, [[0.02, 0.42 * r], [0.5 * r, 0.36 * r], [0.86 * r, 0.12 * r], [1 * r, -0.05 * r]], (i, q) => (i === 2 ? (Math.floor(q * 12) % 2 ? BRONZE : GOLD) : BRONZE), at, n, 12); buou(s, GILT, p(0, -0.28, 0.42), [0.28 * r, 0.24 * r, 0.24 * r], [0, 0, 0], 8); buou(s, DARK, p(0, -0.6, 0.38), [0.3 * r, 0.16 * r, 0.16 * r], [0, 0, 0], 8);
  for (const e of SIDES) { buou(s, 0xff8107, p(e * 0.38, 0.12, 0.38), [0.14 * r, 0.1 * r, 0.12 * r], [0, 0, 0], 6); s.sweep(GILT, [[...p(e * 0.1, 0.18, 0.46), 0.07 * r], [...p(e * 0.4, 0.34, 0.42), 0.09 * r], [...p(e * 0.8, 0.6, 0.2), 0.01]], u, 5, 2); buou(s, GOLD, p(e * 0.72, 0.78, 0.02), [0.22 * r, 0.24 * r, 0.12 * r], [0, 0, 0], 7); s.sweep(BONE, [[...p(e * 0.2, -0.42, 0.55), 0.07 * r], [...p(e * 0.22, -0.86, 0.56), 0.006]], u, 5, 1); }
}

function dress(k: Khung) {
  // Xâu hạt chạy trong một vòng dây có độ võng.
  const chain = k.part('than', 'hat', { at: [0,0,0] });
  const bead = (i:number): XYZ => {
    const a=i*Math.PI/12, y=Math.cos(a);
    return [Math.sin(a)*1.58,2.89+1.534*y,-1.726+.468*y];
  };
  chain.sweep(RED2,Array.from({length:25},(_,i)=>[...bead(i),.064] as [number,number,number,number]),[0,0,1],6,2);
  for (let i=0; i<24; i++) {
    const p=bead(i);
    buou(chain,i%4===0?GOLD:0x88481e,p,[.18,.179,.181],[0,0,0],10);
    vong(chain,GOLD,.174,.018,p,[Math.cos(i*Math.PI/12),-Math.sin(i*Math.PI/12),0],10,4);
  }
  const s = k.part('than','chest',{at:[0,0,0]});
  s.sweep((t) => (Math.floor(t * 24) % 3 ? RED : RED2), Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [Math.sin(a) * 1.5, 2.98 + Math.cos(a) * 1.44, -0.95 + 0.25 * Math.sin(a * 3) - 0.25 * (1 - Math.cos(a)), 0.3, 0.09] as [number, number, number, number, number]; }), [0, 0, 1], 8, 2, 0.24);
  for (const e of SIDES) { const R = e > 0 ? 'R' : 'L', c = k.part('than', ['va' + R, 'va' + R + '1'], { at: [0, 0, 0], r: 0.6 }); c.sweep((t) => (Math.floor(t * 11) % 3 ? RED : RED2), [[e * 0.5, 4.25, -0.8, 0.2, 0.05], [e * 0.95, 4.3, -0.2, 0.32, 0.04], [e * 1.35, 4.0, 0.75, 0.3, 0.035], [e * 1.7, 4.15, 1.7, 0.34, 0.03], [e * 2.0, 3.7, 2.6, 0.24, 0.025], [e * 2.2, 3.75, 3.3, 0.01, 0.01]], [0.6, 1, 0], 8, 4, 0.12); }
  // váy giáp, khoá mặt hổ: có từ pha 2
  const b = k.part('p2', ['spine', 'hips'], { at: [0, 0, 0], r: 0.4 }); thatLung(b, BRONZE, 0, 2.66, 0.98, 1.2, 1.16, 0.24, 0.1, 0.08); for (const z of [0.72, 1.24]) thatLung(b, GILT, 0, 2.66, z, 1.2, 1.16, 0.05, 0.13, 0.08);
  matHo(k.part('p2', 'spine', { at: [0, 0, 0] }), [0, 1.42, 0.9], [0, -1, 0], [0, 0, -1], 0.62);
  const f = k.part('p2', 'taF', { at: [0, 0, 0] }); for (const x of [-0.42, 0, 0.42]) for (let i = 0; i < 4; i++) tam(f, [x, 1.5 - i * 0.42, 0.92 - Math.abs(x) * 0.2 - i * 0.03], [x * 0.08, -0.5, -0.04], [x * 0.3, 0.1, -1], 0.38, 0.05, [[-0.48, 0], [-0.5, 0.8], [-0.2, 1], [0.2, 1], [0.5, 0.8], [0.48, 0]], (i + (x ? 1 : 0)) % 2 ? BRONZE : DARK, GOLD, 1.3);
  for (const e of SIDES) { const c = k.part('p2', e < 0 ? 'taL' : 'taR'); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) tam(c, [e * (0.2 - Math.abs(j - 1.5) * 0.05 + i * 0.06), 0.1 - i * 0.44, (j - 1.5) * 0.44], [e * 0.07, -0.52, (j - 1.5) * 0.05], [e, 0.12, (j - 1.5) * 0.12], 0.44, 0.06, [[-0.46, 0], [-0.5, 0.8], [0, 1.05], [0.5, 0.8], [0.46, 0]], (i + j) % 2 ? BRONZE : DARK, GOLD, 1.3); for (const z of [-1.05, 0.95]) c.sweep((t) => (Math.floor(t * 8) % 3 ? RED : RED2), [[e * -0.1, 0.0, z, 0.32, 0.04], [e * 0.1, -0.7, z * 1.04, 0.36, 0.035], [e * 0.0, -1.35, z * 0.98, 0.3, 0.03], [e * 0.15, -1.95, z * 1.1, 0.02, 0.01]], [1, 0, 0.3], 7, 3, 0.15); }
}

function weak(k: Khung) {
  // pha 1: đệm chân phải dưới tấm đế đồng
  const n: XYZ = [0, -1, 0], a = k.part('than', 'haR', { light: 'yeu1', at: [1.42, 0, -1.15] }), b = k.part('than', 'fiR', { light: 'yeu1', at: [1.42, 0, -1.15] }); tien(a, [[0.5, -0.24], [0.46, -0.08], [0.02, -0.04]], 0xf26a0c, [0, 0, -0.3], n, 16, 0.8); tien(a, [[0.28, -0.06], [0.24, -0.02], [0.02, 0.0]], 0xffc040, [0, 0, -0.3], n, 12, 0.8);
  for (let i = 0; i < 4; i++) tien(b, [[0.15, -0.16], [0.13, -0.05], [0.02, -0.02]], i % 2 ? 0xffa028 : 0xf26a0c, [(i - 1.5) * 0.28, 0, -0.78 + Math.abs(i - 1.5) * 0.09], n, 9);
  const c = k.part('than', 'nap1', { at: [1.42, 0, -1.15] }); hop(c, BRONZE, 0.92, 0.05, 0.62, [0, 0.03, -0.36]); hop(c, GOLD, 0.98, 0.06, 0.1, [0, 0.04, -0.02]); for (const x of SIDES) { hop(c, GOLD, 0.08, 0.1, 0.66, [x * 0.46, 0.05, -0.34]); bulong(c, [x * 0.3, 0.0, -0.36], n, 0.05, GILT); }
  // pha 2: bả vai trái dưới nắp giáp vai
  const v: XYZ = [-0.24, 0.2, -0.95], d = k.part('g2', 'chest', { light: 'yeu2', at: [-1.2, 2.75, -1.1] }); tien(d, [[0.6, -0.14], [0.52, 0.12], [0.28, 0.24], [0.02, 0.26]], (i, u) => (i === 0 && Math.floor(u * 16) % 2 ? 0xffc040 : i > 1 ? 0xffc040 : 0xf26a0c), [-0.14, 0.14, -0.74], v, 16);
  dai(k.part('g2', 'chest', { at: [-1.2, 2.75, -1.1] }), (i) => (i === 2 ? DARK : FUR2), [-0.12, 0.1, -0.66], v, 0.58, 0.2, 0.07, 14);
  const e = k.part('g2', 'napB', { at: [-1.2, 2.75, -1.1] }); tien(e, [[0.72, -0.02], [0.66, 0.14], [0.4, 0.3], [0.02, 0.36]], (i, u) => [GOLD, Math.floor(u * 10) % 2 ? BRONZE : DARK, BRONZE][i], [-0.14, 0.12, -0.66], v, 14); vong(e, GILT, 0.6, 0.045, [-0.17, 0.16, -0.78], v, 18, 5);
  // pha 3: vệt trắng trên gáy dưới hai mảng bờm
  const g = k.part('than', 'gay', { light: 'yeu3', at: [0, 0, 0] }); tien(g, [[0.52, -0.16], [0.44, 0.04], [0.22, 0.12], [0.02, 0.14]], (i, u) => (i === 0 ? (Math.floor(u * 14) % 2 ? 0xffc040 : 0xf26a0c) : 0xffc040), [0, 4.02, -1.62], [0, 1, -0.06], 14, 1.25);
  for (const x of SIDES) { const h = k.part('than', x < 0 ? 'gayL' : 'gayR', { at: [0, 0, 0] }); for (let i = 0; i < 5; i++) h.sweep(i % 2 ? FUR2 : i === 2 ? MARK : BELLY, [[x * 0.62, 3.78, -2.2 + i * 0.26, 0.13], [x * 0.4, 4.16, -2.14 + i * 0.27, 0.17, 0.1], [x * 0.12, 4.3, -1.98 + i * 0.28, 0.13, 0.08], [x * -0.1, 4.42, -1.72 + i * 0.3, 0.008]], [0, 0, 1], 7, 2, 0.16); }
}

/** Giáp vảy ôm ngực và vai của võ tướng. Các phiến có viền đồng, tán đinh và hoa văn cuộn. */
function voTuong(k: Khung) {
  const coat = k.part('g2','uc'), dark = 0x261e25, copper = 0x69402b;
  const leaf: [number,number][] = [[-.45,0],[-.54,.65],[-.38,.78],[0,1],[.38,.78],[.54,.65],[.45,0]];
  for (const e of SIDES) {
    const n = e > 0 ? 'R' : 'L';
    for (let i=0; i<4; i++) {
      const y = .62-.376*i;
      tam(coat,[e*.58,y,-1.29],[e*-.09,-.76,-.047],[e*.32,.18,-1],1.25-i*.088,.105,leaf,i%2?dark:copper,GOLD);
      may(coat,GILT,[e*.69,y-.315,-1.406],[.91,0,e*.3],[0,1,0],.142,e,.02);
    }
    const p=k.part('g2','gi'+n);
    for (let i=0; i<4; i++) {
      const x = 1.26+.18*i, y=1.13-.348*i;
      for (let j=-1; j<=1; j++) {
        const a=j*.91, sx=Math.cos(a), sz=Math.sin(a);
        tam(p,[e*(x+.36*sx),y,sz*.71],[e*(.73-.05*i)*sx,-.66,sz*.48],
          [e*sx,.87-.09*i,sz],1.02,.118,leaf,i%2?BRONZE:dark,GOLD,1.6,.168);
      }
      tam(p,[e*(x-.02),y-.07,-.69],[e*.374,-.606,-.195],[e*.47,.35,-1],1.05,.1,leaf,i%2?copper:dark,GOLD);
      may(p,GILT,[e*(x+.16),y-.365,-.98],[1,0,e*.35],[0,1,.21],.188,e,.021);
      bulong(p,[e*(x+.462),y-.358,-.854],[e*.5,0,-1],.051,GILT);
    }
    matHo(p,[e*1.494,.66,-.944],[e*.28,0,-.96],[0,1,0],.411);
    for(let i=0;i<3;i++) {
      const x=1.385+i*.32, y=1.02-i*.23;
      p.sweep(u=>u<.39?BRONZE:u<.74?GOLD:GILT,[[e*x,y,-.28,.15],[e*(x+.35),y+.14,-.23,.129],
        [e*(x+.65),y+.38,-.06,.047],[e*(x+.77),y+.614,.08,.004]],[0,0,1],7,3);
    }
    // Hộ tất và mũ giáp gối.
    const leg=k.part('p2','kn'+n);
    for(let i=0;i<3;i++) {
      tam(leg,[e*.021,.27-i*.291,-.485+i*.27],[0,-.48,.298],[0,-.54,-.84],
        .91-.127*i,.089,leaf,i===1?copper:dark,GOLD);
    }
    matHo(leg,[0,.104,-.489],[0,-.18,-.983],[0,.983,-.18],.327);
    // Tà giáp rộng phủ ra ngoài hai bên đùi, gấm rủ ở mép.
    const skirt=k.part('p2','ta'+n);
    for(let i=0;i<3;i++) for(let j=0;j<3;j++) {
      const a=.51*j, x=.402*Math.sin(a)+.15*i;
      tam(skirt,[e*x,-i*.37,-.99+.51*(1-Math.cos(a))],[e*.28,-.704,-.1],
        [e*Math.sin(a),.18,-Math.cos(a)],.69,.091,leaf,(i+j)%2?dark:copper,GOLD);
    }
  }
}

/** Bản đao có sống tối và cạnh mài sáng, chuôi quấn dây đỏ. */
function songDao(w: Nan, e: number) {
  w.sweep(u=>u<.12?GOLD:u<.64?0xa19a88:0xe5c597, [[0,.265,0,.098,.125],
    [0,.54,.01,.216,.094],[-e*.061,1.27,.004,.255,.098],[-e*.134,2.06,0,.205,.078],
    [e*.053,2.84,0,.145,.05],[e*.414,3.48,0,.004]], [1,0,0],7,4);
  for(const z of SIDES) {
    w.sweep(0xffedc2,[[e*.114,.38,z*.046,.044],[e*.19,.81,z*.05,.063],[e*.112,1.6,z*.05,.068],
      [e*.118,2.43,z*.04,.051],[e*.24,3.04,z*.033,.034],[e*.414,3.48,0,.003]], [1,0,0],5,3);
    w.sweep(0x583c32,[[0,.419,z*.081,.018],[-e*.084,1.21,z*.104,.042],
      [-e*.16,1.86,z*.082,.028],[-e*.074,2.7,z*.056,.003]], [1,0,0],5,3);
    w.sweep(GOLD,[[0,.316,0,.111],[z*.21,.351,0,.094],[z*.376,.52,0,.065],[z*.398,.719,0,.004]], [0,0,1],7,2);
  }
  w.sweep(RED2,[[0,-.82,0,.097],[0,.36,0,.096]],[1,0,0],9,2);
  for(let i=0;i<6;i++) vong(w,GOLD,.105,.024,[0,-.74+i*.21,0],[0,1,.15],10,4);
  buou(w,GOLD,[0,-.832,0],[.143,.16,.143],[0,0,0],9);
  buou(w,RED,[0,.357,-.082],[.099,.126,.092],[0,0,0],8);
}

/** Khi hóa Tu La, giáp vai bung ra để lộ vằn và đai chéo đỏ trên ngực. */
function tuLa(k: Khung) {
  const c = k.part('p3','uc'), fire=k.part('p3','uc',{light:'lua'});
  for(const e of SIDES) {
    buou(c, FUR, [e*.61,.01,-.94],[.76,.56,.492],[.11,e*-.18,e*.225]);
    for(let i=0;i<3;i++) {
      const y=.461-.227*i;
      c.sweep(MARK,[[e*1.31,y+.061,-1.033,.027],[e*.995,y,-1.318,.078,.05],
        [e*.7,y-.084,-1.416,.062,.045],[e*.38,y-.193,-1.412,.004]], [0,1,0],6,2);
      fire.sweep(FIRE,[[e*1.255,y+.064,-1.153,.004],[e*.946,y-.054,-1.366,.022],
        [e*.441,y-.186,-1.436,.003]], [0,1,0],4,2);
    }
    c.sweep(t=>Math.floor(t*14)%3?RED:RED2,[[e*1.17,.85,-.61,.16,.09],[e*.835,.49,-1.355,.193,.061],
      [e*.292,-.35,-1.502,.166,.059],[-e*.725,-1.56,-1.244,.224,.041]], [1,-e*.61,0],8,4,.168);
    // Vải đỏ bay tự do từ bên hông.
    const cloth=k.part('p3',e<0?'taL':'taR');
    for(let j=0;j<3;j++) {
      const y=-.12-j*.18;
      cloth.sweep(u=>u<.1?GOLD:Math.floor(u*11)%3?RED:RED2,
        [[e*-.47,y,-1.18,.134,.05],[e*.336,y-.11,-1.21,.177,.064],
          [e*1.42,y-.07-j*.546,-.73,.193,.042],[e*(2.58-.243*j),y+.045-j*.84,.58,.188,.028],
          [e*(3.58-.51*j),y+.73-j*1.19,1.46,.006]], [0,1,0],7,4,.18);
    }
    for (const name of [e>0?'R':'L',e>0?'R2':'L2']) {
      const hand=k.part('p3','fi'+name);
      for(let i=0;i<4;i++) {
        const x = (i-1.5)*.311, z = -.425+.09*Math.abs(i-1.5);
        hand.sweep(t=>t<.23?GOLD:t<.52?0xd5995d:0xffefd0,
          [[x,-.016,z,.097],[x*1.1,.035,z-.208,.11],[x*1.19,.016,z-.435,.078],
            [x*1.17,-.123,z-.625,.049],[x*1.084,-.371,z-.707,.003]], [1,0,0],8,3);
      }
    }
  }
}

/** Hai linh hổ cuộn lên theo hai hướng, màu chuyển từ than tối ra viền lửa. */
function honHo(h: Nan, e: number) {
  const red = 0xae1905, core = 0x611005, hot = 0xff7f0c, white = 0xffdc70;
  h.sweep(t=>t<.46?red:core,[[0,.004,-.675,.138,.107],[0,.088,-.445,.39,.35],
    [0,.129,-.06,.584,.53],[0,.08,.42,.517,.48],[e*.06,-.28,.911,.485,.54],
    [e*.022,-.917,1.22,.39,.31],[-e*.256,-1.56,1.277,.141],[-e*.656,-1.944,1.23,.005]],[1,0,0],10,3,.183);
  buou(h,0x370b0d,[0,-.288,-.237],[.251,.241,.184],[0,0,0],9);
  buou(h,0x49100a,[0,.043,-.708],[.116,.068,.066],[0,0,0],8);
  h.sweep(hot, [[0,-.153,.116,.37,.17],[0,-.377,-.087,.332,.138],
    [0,-.629,-.454,.265,.081],[0,-.646,-.56,.084]], [1,0,0],9,2);
  for(const s of SIDES) {
    h.sweep(0x3b0909, [[s*.046,.143,-.642,.008],[s*.203,.179,-.594,.117,.058],
      [s*.412,.252,-.415,.095],[s*.491,.32,-.138,.014]], [0,1,0],7,2);
    h.sweep(white,[[s*.09,.209,-.61,.028],[s*.242,.308,-.549,.057],[s*.541,.455,-.041,.004]], [0,1,0],6,2);
    buou(h,hot,[s*.362,.485,.004],[.212,.195,.074],[0,-s*.27,-s*.5],7);
    buou(h,core,[s*.362,.479,-.045],[.133,.14,.054],[0,-s*.27,-s*.5],7);
    buou(h,hot,[s*.149,-.049,-.552],[.186,.122,.168],[.2,0,s*.311],9);
    h.sweep(white, [[s*.085,.132,-.64,.008],[s*.224,.187,-.642,.048,.034],[s*.433,.282,-.458,.006]], [0,1,0],7,2);
    h.sweep(white, [[s*.205,-.091,-.622,.071],[s*.204,-.288,-.641,.039],[s*.142,-.469,-.58,.004]], [1,0,0],6,2);
    for(let i=0; i<5; i++) {
      const y=.33-i*.123;
      h.sweep(i%2?FIRE:hot, [[s*.29,y,-.456,.02],[s*.536,y+.027,-.128,.063],
        [s*.553,y+.05,.294,.048],[s*.479,y+.161,.929,.004]], [0,1,0],6,2);
    }
    for(let i=0; i<6; i++) {
      const y=-.085-.225*i;
      h.sweep(i%2?hot:FIRE2,[[s*.12,y,.363+.147*i,.026],[s*(.453-.021*i),y+.076,.58+.103*i,.058],
        [s*(.56-.044*i),y+.099,1+.049*i,.034],[s*(.51-.05*i),y+.01,1.34+.058*i,.004]], [0,1,0],6,2);
    }
  }
  for(let i=0; i<4; i++) {
    const y=.612-i*.081, z=.241-i*.223;
    h.sweep(FIRE, [[-.462,y-.168,z+.04,.017], [0,y+.042,z,.065,.049], [.462,y-.168,z+.04,.017]], [0,1,0],6,2);
  }
}

/** Gân nổi cẳng chân và các tấm chắn trước ống tay. */
function baoVe(k: Khung) {
  const plate: [number,number][] = [[-.48,0],[-.51,.55],[-.31,.92],[0,1.07],[.31,.92],[.51,.55],[.48,0]];
  for (const e of SIDES) {
    const side=e>0?'R':'L';
    const upper = k.part('than','sh'+side);
    for(let i=0;i<4;i++) {
      const y=.35-i*.245;
      upper.sweep(MARK,[[e*-.19,y,-.64,.007],[e*.13,y+.083,-.769,.074,.057],
        [e*.418,y+.014,-.602,.099,.068],[e*.658,y-.172,-.357,.067,.044],
        [e*.716,y-.282,.122,.004]], [0,1,0],6,2);
    }
    for(const name of [side,side+'2']){
      const cuff=k.part(name===side?'than':'tay','el'+name);
      const m= k.bind['ha'+name], n=k.bind['el'+name], dz=m.z-n.z;
      for(const v of [-1,0,1]){
        const x=.404*v, z= v===0?-.572:-.425;
        tam(cuff,[x,-.39,z+.39*dz],[0,-.542,dz*.542],[v*.7,-.414,-1],.494,.064,plate,0x2c2020,GOLD);
        may(cuff,GILT,[x,-.678,z+.72*dz-.089],[1,0,.59*v],[0,1,-dz],.102,e,.017);
      }
    }
    // Lớp lông trắng phủ gốc vuốt, viền ngà tạo cảm giác bàn chân bám đất.
    const foot = k.part('than','fo'+side);
    for(let i=0; i<4;i++){
      const x=(i-1.5)*.257, z=Math.abs(i-1.5)*.083;
      foot.sweep(t=>t<.42?FUR2:BELLY,[[x*.53,-.39,-.19,.138],[x,-.48,z-.399,.158,.142],
        [x*1.12,-.556,z-.658,.119,.096],[x*1.21,-.61,z-.745,.033]], [1,0,0],8,2);
      foot.sweep(t=>t<.29?GOLD:BONE,[[x*1.12,-.526,z-.644,.086],[x*1.19,-.509,z-.82,.067],
        [x*1.218,-.584,z-.997,.046],[x*1.224,-.706,z-1.06,.004]],[1,0,0],7,2);
    }
    const cartouche=k.part('p2','taF');
    for(let i=0; i<3;i++) {
      const y=-.22-i*.41;
      tam(cartouche,[e*.263,y,-.104],[e*.177,-.611,-.081],[e*.18,0,-1],.57,.08,plate,BRONZE,GOLD);
      may(cartouche,GILT,[e*.335,y-.231,-.228],[1,0,0],[0,1,0],.117,e,.018);
    }
  }
}

function phase2(k: Khung) {
  // cặp tay sau, giáp vai bốn lớp, đôi nanh cong
  for (const e of SIDES) {
    const R = e > 0 ? 'R' : 'L'; tayMeo(k, R + '2', e, HO, 'tay');
    songDao(k.part('g2','kiem'+R),e);
  }
}

function phase3(k: Khung) {
  // vòng cổ sắt và khoá k1
  const s = k.part('p3', 'neck', { at: [0, 0, 0] }); thatLung(s, 0x4a4440, 0, 2.92, -2.02, 1.04, 1.12, 0.13, 0.09, 0.1); for (const z of [-2.18, -1.86]) thatLung(s, GILT, 0, 2.92, z, 1.04, 1.12, 0.03, 0.11, 0.1); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; bulong(s, [Math.sin(a) * 1.14, 2.92 + Math.cos(a) * 1.22, -2.02 + Math.cos(a) * 0.1], [Math.sin(a), Math.cos(a), 0], 0.06, GILT); }
  const l = k.part('khoaCo', 'k1'), g = k.part('khoaCo', 'k1', { light: 'k1' }); hop(l, BRONZE, 0.72, 0.42, 0.66, [0, -0.22, -0.02]); hop(l, GOLD, 0.8, 0.08, 0.74, [0, -0.02, -0.02]); hop(l, GOLD, 0.8, 0.08, 0.74, [0, -0.42, -0.02]); for (const e of SIDES) { hop(l, GILT, 0.09, 0.46, 0.09, [e * 0.37, -0.22, -0.35]); tru(l, 0x4a4440, 0.06, 0.06, 0.85, [e * 0.22, 0.3, 0.2], [0, 1, 0.55], 8); }
  tien(g, [[0.28, 0], [0.22, 0.06], [0.02, 0.09]], 0xffa628, [0, -0.22, -0.36], [0, 0, -1], 14); tien(g, [[0.26, 0], [0.2, 0.05], [0.02, 0.07]], 0xffa628, [0, -0.47, -0.02], [0, -1, 0], 14);
  // dây vải tay, bao tay thêm
  for (const e of SIDES) for (const n of [(e > 0 ? 'R' : 'L'), (e > 0 ? 'R' : 'L') + '2']) { const c = k.part('p3', 'sh' + n); thatLung(c, RED, e * 0.16, -0.4, 0.14, 0.6, 0.62, 0.02, 0.02); c.sweep((t) => (Math.floor(t * 14) % 3 ? RED : RED2), Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [e * 0.17 + Math.sin(a) * 0.6, -0.5 + 0.1 * Math.sin(a * 2), 0.18 + Math.cos(a) * 0.66, 0.17, 0.05] as [number, number, number, number, number]; }), [0, 1, 0], 6, 1, 0.2); c.sweep(RED, [[e * 0.6, -0.5, 0.4, 0.16, 0.03], [e * 1.0, -0.8, 0.8, 0.2, 0.025], [e * 1.2, -1.3, 1.2, 0.16, 0.02], [e * 1.5, -1.5, 1.7, 0.01]], [0, 1, 0.4], 6, 3, 0.12); }
  // vòng lửa sau lưng
  const w = k.part('p3', 'luan', { light: 'lua' }), z: XYZ = [0, 0, 1];
  vong(w, FIRE, 1.62, 0.075, [0, 0, 0], z, 40, 6);
  // Trong vành là huy hiệu Mắt Khe rực lửa, hai mặt; quanh vành là mười sáu lưỡi lửa dài ngắn xen kẽ
  for (const d of [1, -1]) carveCrest((a, b, c, h) => w.triangle(a, b, c, h), [0, 0, 0], [0, 0, d], 1.28, { hex: FIRE, eye: 0xffe9a0, th: 0.07 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = Math.sin(a), y = Math.cos(a), m = i % 4 === 0 ? 2.1 : i % 2 ? 0.8 : 1.3; w.sweep(i % 2 ? FIRE : FIRE2, [[x * 1.66, y * 1.66, 0, 0.13, 0.05], [x * (1.66 + 0.18 * m) + y * 0.12, y * (1.66 + 0.18 * m) - x * 0.12, 0, 0.1, 0.04], [x * (1.66 + 0.4 * m) - y * 0.06, y * (1.66 + 0.4 * m) + x * 0.06, 0, 0.004]], [y, -x, 0], 6, 2); }
  for (const e of SIDES) honHo(k.part('p3',e<0?'hoL':'hoR',{light:'hon'}),e);
  // sỏi văng dưới chân bản thật
  for (let i = 0; i < 3; i++) { const c = k.part('bui', 'bui' + i); for (let j = 0; j < 6; j++) { const a = j * 1.05 + i, r = 0.35 + (j % 3) * 0.2; buou(c, j % 2 ? 0x8a7a64 : 0x5a4c40, [Math.sin(a) * r, 0.1 + (j % 4) * 0.16, Math.cos(a) * r], [0.1 + (j % 3) * 0.04, 0.09, 0.1], [j, j * 2, 0], 5); } }
}

let mau: Khung | null = null, bong: Khung | null = null;
export function danHinh(): Khung {
  if (!mau) { const k = new Khung('dan', BONES); torso(k); dauHo(k); for (const e of SIDES) { tayMeo(k, e > 0 ? 'R' : 'L', e, HO); chanMeo(k, e, HO); } dress(k); weak(k); baoVe(k); phase2(k); phase3(k); voTuong(k); tuLa(k); mau = k.done(); }
  return mau.twin();
}
/** Khung bóng hổ lửa (thưa mảnh). */
export function danBong(): Khung {
  if (!bong) { const k = new Khung('dan-bong', BONES); bongMeo(k, HO, 't', TAIL, 0.24, T.map(([z, y, w, h]) => [0, y, z, w, h])); bong = k.done(); }
  return bong;
}

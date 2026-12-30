import { carveCrest } from '../crestCarve';
import type { XYZ } from '../sculpt';
import { buou, bulong, dai, hop, mai, SIDES, span, tam, tru, vong, type Bind, type Khung, type Nan } from './ty_rat_khung';

const COAL=0x211827, STEEL=0x43333c, COPPER=0x854523, GOLD=0xd79742, GILT=0xffdb8a, RED=0xb71922, WINE=0x631426;
const TAU=Math.PI*2;
const plaque:[number,number][]=[[0,0],[-.46,.22],[-.5,.74],[-.39,.95],[0,1.09],[.39,.95],[.5,.74],[.46,.22]];

// Các xương trang phục bám vào khớp thật. Gốc của yếm trùng với cửa lò.
export const gearBones:Bind={
  anDong:[0,4.13,-1.66,'chest'], mien:[0,3.53,-3.79,'head'], vuong:[0,3.53,-3.79,'head'],
  yem:[0,1.62,-.62,'chest'], nhatGiap:[0,1.62,-.62,'chest'], dai:[0,2.95,1.8,'hips'],
};
for(const e of SIDES){
  const n=e<0?'L':'R';
  gearBones['vai'+n]=[e*1.25,3.05,-1.15,'chest'];
  gearBones['canh'+n]=[e*1.25,3.05,-1.15,'chest'];
  gearBones['coTay'+n]=[e*1.5,1.3,-.96,'el'+n];
  gearBones['ung'+n]=[e*1.18,.92,1.95,'fo'+n];
  gearBones['chienBao'+n]=[e*.68,2.95,1.8,'hips'];
  gearBones['thap'+n]=[e*1.12,5.5,0,'tu'+n];
}

/** Khiên trên yên: đáy nhọn, hai vai vểnh. */
const shield:[number,number][]=[[0,0],[-.37,.21],[-.5,.57],[-.46,1.04],[0,.9],[.46,1.04],[.5,.57],[.37,.21]];

/** Lưỡi lửa liếm quanh miệng lò: dài ngắn không đều, ngọn bốc lên trên. */
function flames(s:Nan, r:number, z:number, count:number) {
  for(let j=0;j<count;j++){
    const a=(j+.23*Math.sin(j*2.7))*TAU/count, x=Math.sin(a), y=Math.cos(a), lean=(j%2?1:-1)*(.1+.05*Math.sin(j*1.9));
    const long=(.36+.13*((j*5)%4))*(1+.38*y), at=(u:number,c:number,w:number,h:number):[number,number,number,number,number]=>
      [x*(r+long*u)+y*c,y*(r+long*u)-x*c+long*.34*u*u,z-.05*Math.sin(u*3),w,h];
    s.sweep(j%3===0?RED:j%3===1?GOLD:COPPER,[at(0,0,.125,.055),at(.38,lean,.112,.05),at(.72,lean*.3,.062,.034),at(1,-lean*1.1,.004,.004)],[0,0,1],6,2);
    if(j%2===0)s.sweep(GILT,[at(.04,0,.045,.075),at(.36,lean*.9,.04,.068),at(.66,lean*.35,.004,.01)],[0,0,1],5,2);
  }
}

function chest(k:Khung) {
  const saddle=k.part('p1','anDong');
  tam(saddle,[0,-.72,-.041],[0,1.72,0],[0,0,-1],2.0,.12,shield,COAL,GOLD);
  carveCrest((a,b,c,h)=>saddle.triangle(a,b,c,h),[0,.09,-.165],[0,0,-1],.62,{hex:GILT,eye:0xffd98a,th:.2});
  const bib=k.part('p2','yem'), sun=k.part('p3','nhatGiap');
  for(const e of SIDES){
    for(let i=0;i<3;i++){
      const y=.47-i*.429;
      tam(bib,[e*.947,y-.467,-.023],[e*.136,.932,.04],[e*.331,0,-1],1.223,.126,plaque,
        i===1?STEEL:COAL,GOLD,1.354);
      bib.sweep(GOLD,[[e*.605,y-.316,-.31,.039],[e*.938,y-.224,-.243,.074],
        [e*1.328,y-.042,-.107,.061],[e*1.59,y+.223,.034,.004]],[0,1,0],5,2);
    }
    bib.sweep(COPPER,[[e*.342,.563,-.278,.093],[e*.954,.909,-.153,.163,.076],
      [e*1.466,.993,.114,.118],[e*1.818,.742,.49,.022]],[0,1,0],6,2);
    for(let i=0;i<4;i++){
      const y=.547-i*.342;
      sun.sweep(i%2?WINE:RED,[[e*.619,y,-.331,.047],[e*1.009,y+.102,-.355,.194,.086],
        [e*1.381,y+.301,-.197,.117],[e*1.71,y+.644,-.019,.003]],[0,1,0],6,2);
      sun.sweep(GILT,[[e*.629,y-.097,-.372,.011],[e*1.034,y-.012,-.44,.052],
        [e*1.372,y+.207,-.283,.038],[e*1.699,y+.593,-.045,.004]],[0,1,0],5,2);
    }
  }
  flames(sun,.76,-.44,15);
  for(const r of [.682,.789])vong(sun,GILT,r,.045,[0,0,-.427],[0,0,-1],28,5);
  const ring=k.part('p3','nhatGiap',{light:'lo'});
  vong(ring,0xff830d,.704,.042,[0,0,-.475],[0,0,-1],28,5);
  // Vạt giáp bọc trước đùi. Hàng đinh giữ các phiến độc lập trên nền gấm.
  const belt=k.part('p2','dai');
  for(let i=-3;i<=3;i++){
    const a=i*.326,x=Math.sin(a),z=-Math.cos(a),y=-1.618+.19*Math.abs(i);
    tam(belt,[x*1.55,y,z*1.579],[0,-y,.216],[x,0,z],.51,.069,plaque,i%2?STEEL:COAL,GOLD,1.24);
    tam(belt,[x*1.704,y+.197,z*1.687],[0,-y*.687,.168],[x,0,z],.219,.032,plaque,COPPER,GILT);
    bulong(belt,[x*1.723,y+.416,z*1.686],[x,0,z],.052,GILT);
  }
  tam(belt,[0,-.429,-1.538],[0,.687,0],[0,0,-1],1.696,.138,plaque,WINE,GILT);
  for(const e of SIDES){
    belt.sweep(GOLD,[[e*.04,-.129,-1.75,.069],[e*.321,-.17,-1.77,.103],
      [e*.578,-.051,-1.749,.064],[e*.654,.152,-1.724,.009]],[0,1,0],6,2);
  }
  buou(belt,GILT,[0,-.136,-1.772],[.162,.173,.066]);
}

function crown(k:Khung) {
  const plate=k.part('p2','mien'), crest=k.part('p3','vuong');
  for(const e of SIDES){
    plate.sweep(GOLD,[[e*.036,-.44,-.588,.018],[e*.287,-.136,-.514,.106,.062],
      [e*.752,.177,-.239,.134,.082],[e*1.044,.471,.087,.003]],[0,1,0],6,2);
    for(let j=0;j<3;j++){
      const u=j*.211;
      crest.sweep(j===1?RED:GOLD,[[e*.184,.079,-.424,.035],[e*(.44+u),.393-u*.356,-.367,.187,.093],
        [e*(.618+u*1.24),.903-u*.753,-.222,.132,.067],
        [e*(.669+u*2.18),1.39-u*1.641,.09,.003]],[1,0,0],6,2);
      crest.sweep(GILT,[[e*.187,.068,-.541,.009],[e*(.44+u),.389-u*.359,-.482,.054],
        [e*(.661+u*1.24),.921-u*.798,-.292,.042],[e*(.669+u*2.155),1.367-u*1.66,.077,.003]],[1,0,0],4,2);
    }
  }
}

function temple(k:Khung,n:string,e:number) {
  const tower=k.part('p3','thap'+n), windows=k.part('p3','thap'+n,{light:'lo'});
  // La thành nối điện chính với vọng lâu; rời lưng cùng đúng mảng tường của chiêu F.
  for(let i=0;i<3;i++){
    const x=e*(.306+i*.871), y=.419+.728*i, z=.184*i;
    hop(tower,i%2?STEEL:COAL,.968,1.756,1.324,[x,y-.432,z]);
    for(const side of SIDES){
      tru(tower,COPPER,.092,.084,1.73,[x+side*.434,y-.457,z-.679],[0,1,0],6);
      hop(tower,GOLD,.938,.067,1.372,[x,y-.579+side*.139,z]);
      for(let j=0;j<3;j++){
        const X=x+side*(j-1)*.286,Y=y-1.123;
        tower.sweep(STEEL,[[X*.921,Y+.497,z,.344],[X,Y,z-.136,.362],
          [X+side*.138,Y-.376,z-.209,.183],[X+side*.164,Y-.761-.328*Math.cos(j),z-.06,.009]],[1,0,0],5,1);
      }
    }
    hop(tower,COPPER,1.04,.123,1.327,[x,y+.231,z]);
    for(let j=-1;j<=1;j++) {
      hop(windows,0xff830c,.112,.443,.032,[x+j*.228,y-.123,z-.69]);
      hop(tower,GOLD,.084,.161,.144,[x+j*.349,y+.374,z-.578]);
    }
    if(i<2){ mai(tower,[x,y+.364,z],1.379,1.488,.353,.236,WINE,GOLD); continue; }
    for(let j=0;j<2;j++){
      const w=1.733-.397*j, Y=y+.674*j+.609;
      hop(tower,COAL,w*.616,.876,w*.547,[x,Y,z]);
      for(const s of SIDES){
        for(const a of SIDES)tru(tower,COPPER,.054,.049,.877,[x+w*.269*s,Y,z+w*.284*a],[0,1,0],6);
        hop(windows,0xffa20c,w*.408,.469,.041,[x,Y,z+s*w*.294]);
      }
      mai(tower,[x,Y+.342,z],w,w*.893,.46,.296,WINE,GOLD);
    }
    tru(tower,GILT,.119,.004,.676,[x,y+2.254,z],[0,1,0],8);
  }
}

export function armor(k:Khung){
  chest(k); crown(k);
  for(const e of SIDES){
    const n=e<0?'L':'R', shoulder=k.part('p2','vai'+n), wing=k.part('p3','canh'+n);
    temple(k,n,e);
    // Ba lớp giáp xếp chồng, đầu nhọn vểnh lên ở pha cuối.
    for(let j=0;j<3;j++) {
      const dx=.249+j*.127, y=.77-j*.326, w=.813+.098*j;
      buou(shoulder,j===1?STEEL:COAL,[e*dx,y,0],[w,.496,w*1.064],[0,0,-e*.252]);
      for(const dy of [-.068,.137]) {
        vong(shoulder,dy>0?GOLD:GILT,w,.042,[e*dx,y+dy,0],[e*.26,.99,0],18,5);
      }
      for(let i=0;i<7;i++){
        const a=i*.433-.543;
        bulong(shoulder,[e*(dx+w*Math.sin(a)),y+.031-.212*Math.sin(a),-w*Math.cos(a)],[e*Math.sin(a),0,-Math.cos(a)],.049,GOLD);
      }
      const o=j*.331;
      wing.sweep(j===1?RED:COPPER,[[e*.048,.482-o,-.861,.091],[e*.803,.677-o,-1.088,.251,.153],
        [e*1.421,.853-o,-.644,.23,.11],[e*(2.161-o*.587),1.753-o*1.587,-.236,.003]],[0,1,0],7,2);
      wing.sweep(GILT,[[e*.07,.41-o,-.965,.023],[e*.804,.573-o,-1.222,.079],
        [e*1.446,.792-o,-.756,.068],[e*(2.143-o*.583),1.732-o*1.58,-.266,.003]],[0,1,0],5,2);
    }
    const brace=k.part('p2','coTay'+n), hand=k.part('p3','coTay'+n);
    const ax:XYZ=[.046*e,1,.33];
    for(const dir of SIDES) {
      const y=.426*dir;
      dai(brace,i=>i===2?WINE:GOLD,[0,y,y*.33],ax,.628,.207,.067,14);
      vong(brace,GILT,.701,.025,[0,y,y*.33],ax,14,4);
    }
    for(let i=0;i<8;i++) {
      const a=i*TAU/8, x=Math.sin(a),z=-Math.cos(a);
      const out:XYZ=[x,-z*.33,z];
      tam(brace,[x*.652,-.301-z*.207,z*.621-.095],[0,.626,.216],out,.42,.042,plaque,STEEL,GOLD);
      tam(hand,[x*.709,-.331-z*.218,z*.689-.107],[0,.698,.225],out,.358,.048,plaque,RED,GILT);
    }
    const boot=k.part('p2','ung'+n), shin=k.part('p3','ung'+n);
    dai(boot,i=>i===2?COAL:GOLD,[0,-.089,0],[0,1,.014],.389,.91,.072,14,1,.405);
    for(const dir of SIDES){
      vong(boot,GILT,.479,.036,[0,dir*.366-.065,0],[0,1,0],14,5);
      shin.sweep(GOLD,[[dir*.137,-.368,-.471,.042],[dir*.375,.128,-.382,.14,.064],
        [dir*.456,.554,-.31,.092,.05],[dir*.592,.947,-.202,.004]],[1,0,0],6,2);
    }
    tam(boot,[0,-.531,-.498],[0,1.053,.062],[0,0,-1],.724,.087,plaque,STEEL,GOLD);
    tam(shin,[0,-.477,-.584],[0,1.21,.067],[0,0,-1],.561,.088,plaque,RED,GILT);
    bulong(shin,[0,.133,-.664],[0,0,-1],.099,GOLD);
    for(const side of SIDES){
      boot.sweep(GOLD,[[side*.038,-.401,-.598,.021],[side*.2,-.041,-.621,.034],
        [side*.155,.261,-.613,.032],[side*.024,.426,-.601,.009]],[1,0,0],4,2);
    }
    bulong(boot,[0,.022,-.623],[0,0,-1],.086,GOLD);
    for(let i=0;i<3;i++) {
      const cape=k.part('p3','chienBao'+n);
      const strip=(u:number,border:number):[number,number,number,number,number]=>{
        const w=.13+.326*Math.sin(u*2.888);
        return [e*(.16+.361*i+u*(1.989-.386*i)+.32*Math.sin(4.94*u+i)+w*border),
          .186-.146*i-u*(1.47+.256*i)+.137*Math.sin(6*u+i)+.196*border,
          -.861+.33*i+u*(2.67-.226*i)+.44*Math.sin(5.371*u+i),border?.031:w,border?.019:.057];
      };
      cape.sweep(t=>t>.919?WINE:i===1?0x821324:RED,Array.from({length:12},(_,j)=>strip(j/11,0)),[1,0,0],7,2);
      cape.sweep(GOLD,Array.from({length:12},(_,j)=>strip(j/11,.81)),[1,0,0],4,2);
    }
  }
}

export function fitArmor(k:Khung,t:number,tilt:number,p2:number,p3:number,o2:number,o3:number,fallen:number){
  const B=k.bone, bronze=span(p2,.132,.748), gold=span(p3,.157,.799);
  const fit=(name:string,scale:number)=>B[name].scale.setScalar(Math.max(.001,scale));
  k.nudge('anDong',0,.553,-.811,-.586);
  fit('anDong',1-p2);
  fit('mien',bronze); fit('vuong',gold);
  k.nudge('yem',0,0,0,-1.457); fit('yem',bronze*(1-.253*o3));
  k.nudge('nhatGiap',0,0,0,-1.457); fit('nhatGiap',gold*(1-.077*o3));
  const belt=k.nudge('dai',0,0,0,-tilt*.734); fit('dai',bronze);
  belt.scale.y*=1-.631*fallen;
  for(const e of SIDES){
    const n=e<0?'L':'R';
    const lift=e>0?1-o2:1;
    k.nudge('vai'+n,0,0,0,-tilt); fit('vai'+n,bronze);
    k.nudge('canh'+n,0,0,0,-tilt,0,e*.083*Math.sin(2*t)); fit('canh'+n,gold);
    fit('coTay'+n,bronze*lift); fit('ung'+n,bronze);
    const v=k.nudge('chienBao'+n,0,0,0,-tilt*.832+.15*Math.sin(t*3.382+e),e*.194*Math.cos(2.655*t+e),.078*e);
    fit(v.name,gold);
    v.scale.y*=1-.824*fallen;
    // Tường đã đổi vị trí sau khi giải khớp, tháp phải đi theo cả khi tách khỏi lưng.
    k.hold('thap'+n,'tu'+n);
    fit('thap'+n,gold*B['tu'+n].scale.x*(1-.984*fallen));
  }
}

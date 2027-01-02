import { InstancedMesh, PerspectiveCamera, SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/suu';
import { HERE, HOOF, LAND, OFF, OUT, SMASH, WAY } from '../../src/game/vucDa/bosses/suu_vao';
import { BODY } from '../../src/game/vucDa/bosses/suu.body';
import { RULES } from '../../src/game/vucDa/config';
import { sceneCam, SCENES } from '../../src/game/vucDa/cutscene';
import { film } from '../../src/game/vucDa/films/suu';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';

function buffalo() {
  const model = view();
  const boss: BossPose = {
    kind: 'suu', x: 0, y: 0, z: 0, yaw: 0, phase: 0, state: 'ready', at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 2, beatEnd: 4, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const bone = (name: string) => model.root.getObjectByName(name)!;
  const sparks = bone('luaSuu') as InstancedMesh;
  function draw(state: BossPose['state'], phase: number, end: number, start = 0) {
    for (let n = Math.round(start * 30); n <= Math.round(end * 30); n++) {
      model.update({ ...boss, state, phase, introT: n / 30, frac: [1, .62, .22][phase] }, n / 30, 1 / 30);
    }
    model.root.updateMatrixWorld(true);
  }
  return { model, boss, bone, sparks, draw };
}

describe('Sửu · Ngưu Thần Cõng Núi', () => {
  it('giữ tọa độ và pháp tuyến hữu hạn trên mọi lưới, kể cả viền tháp', () => {
    const { model } = buffalo();
    let count=0;
    model.root.traverse(o => {
      if (!(o instanceof SkinnedMesh)) return;
      for (const id of ['position','normal','skinWeight']) {
        expect(o.geometry.getAttribute(id).array.every(Number.isFinite)).toBe(true);
      }
      count++;
    });
    expect(count).toBeGreaterThan(0);
  });

  it('bỏ ấn đồng khi đứng lên, mặc giáp và khai hỏa theo đúng pha', () => {
    const { bone, sparks, draw } = buffalo();
    const bronze = ['bua','mien','vaiL','yem','dai','coTayR','ungL'];
    const gold = ['vuong','canhR','nhatGiap','chienBaoL','thapL','thapR','nhat'];
    draw('ready',0,1);
    expect(bone('anDong').scale.x).toBe(1);
    for (const n of [...bronze,...gold]) expect(bone(n).scale.x,n).toBeLessThan(.01);
    draw('shift',1,1);
    expect(bone('yem').scale.x).toBeGreaterThan(.1);
    expect(bone('yem').scale.x).toBeLessThan(.99);
    draw('ready',1,1);
    expect(bone('anDong').scale.x).toBeLessThan(.01);
    for (const n of bronze) expect(bone(n).scale.x,n).toBeCloseTo(1);
    for (const n of gold) expect(bone(n).scale.x,n).toBeLessThan(.01);
    draw('shift',2,1.97);
    draw('ready',2,1);
    for (const n of [...bronze,...gold]) expect(bone(n).scale.x,n).toBeGreaterThan(.95);
    expect(bone('nhat').position.y).toBeGreaterThan(bone('den').position.y);
    expect(sparks.count).toBeGreaterThan(150);
    expect(sparks.count).toBeLessThanOrEqual(sparks.instanceMatrix.count);
    expect(sparks.instanceMatrix.array.every(Number.isFinite)).toBe(true);
  });

  it.each([
    {phase:0, joint:'head', point:[-1.22,.38,-.07]},
    {phase:1, joint:'elR', point:[0,-.55,-.21]},
    {phase:2, joint:'chest', point:[0,-1.53,.03]},
  ])('tâm điểm yếu ở $joint nằm trong vùng bắn sau khi mở giáp', ({phase,joint,point}) => {
    const { draw, boss, bone }=buffalo();
    draw('ready',phase,1);
    boss.weak={id:'a',until:5};
    draw('exposed',phase,1.5);
    const box=BODY.phases[phase].weak![0];
    bone(joint).localToWorld(new Vector3(...point)).toArray().forEach((v,i)=>{
      expect(v).toBeGreaterThanOrEqual(box[i]);
      expect(v).toBeLessThanOrEqual(box[i+3]);
    });
    if(phase===0) expect(bone('capA').position.distanceTo(bone('capB').position)).toBeGreaterThan(1);
    if(phase===1) expect(bone('coTayR').scale.x).toBeLessThan(.01);
    if(phase===2) expect(bone('yem').scale.x).toBeLessThan(.8);
  });

  it('chốt trán lộ đúng chỗ và biến mất sau khi vỡ, tháp đi theo tường khi ném', () => {
    const { draw, boss, bone }=buffalo();
    boss.locks.k1='lit';
    draw('solve',2,1.73);
    const box=BODY.phases[2].locks!.k1[0];
    expect(bone('k1').scale.x).toBeGreaterThan(.9);
    bone('k1').getWorldPosition(new Vector3()).toArray().forEach((v,i)=>{
      expect(v).toBeGreaterThanOrEqual(box[i]);
      expect(v).toBeLessThanOrEqual(box[i+3]);
    });
    boss.locks.k1='broken';
    boss.action='F';
    draw('warn',2,1.9);
    expect(bone('k1').scale.x).toBeLessThan(.02);
    draw('active',2,2.31,2);
    expect(bone('thapR').position.z).toBeCloseTo(bone('tuR').position.z);
    draw('recover',2,2.87,2.34);
    expect(bone('thapR').scale.x).toBeLessThan(.02);
    draw('recover',2,3.8,2.9);
    expect(bone('thapR').scale.x).toBeCloseTo(1);
  });

  it('bỏ qua cảnh chạy tới vẫn về đúng gốc khi sân xoay', () => {
    const { model,boss,draw }=buffalo();
    boss.x=8; boss.z=-1; boss.yaw=Math.PI/2;
    draw('intro',0,.72);
    expect(model.root.position.y).toBeGreaterThan(14);   // còn đứng trên mép vách
    expect(Math.hypot(model.root.position.x-8,model.root.position.z+1)).toBeGreaterThan(12);
    draw('ready',0,.033);
    expect(model.root.position.toArray()).toEqual([8,0,-1]);
    expect(model.root.rotation.y).toBeCloseTo(boss.yaw);
  });

  /** Chiếu phim từ lúc mở màn, 60 khung một giây phim; `boast`: đang nói tới phần nào của câu. */
  function play(each:(i:number,bone:(n:string)=>Vector3,view:ReturnType<typeof buffalo>)=>void, from=-4, to=INTRO, boast?:(i:number)=>number) {
    const b=buffalo(), spots=new Map<string,Vector3>();
    const at=(n:string)=>{ if(!spots.has(n)) spots.set(n,new Vector3()); return b.bone(n).getWorldPosition(spots.get(n)!); };
    for(let n=0;n<=Math.round((to-from)*60);n++){
      const i=from+n/60;
      b.model.update({...b.boss,state:'intro',introT:boast?film.calm[0]+.5:i,boast:boast?.(i)},n/60,1/60);
      b.model.root.updateMatrixWorld(true); each(i,at,b);
    }
  }

  it('phim ra mắt: từ sau vách đi vào, không giật, tới đúng chỗ rồi đứng yên', () => {
    const start=WAY.spot(-4), end=WAY.spot(INTRO);
    expect(start.y).toBeGreaterThan(48); expect(start.h).toBeGreaterThan(14);   // ngoài sân, trên vách
    expect([end.x,end.y,end.h]).toEqual([28,40,0]);
    expect(film.stood).toBeGreaterThanOrEqual(HERE);
    const was=new Map<string,Vector3>(), still=new Map<string,Vector3>();
    play((i,at,{model})=>{
      for(const n of ['hips','head','nui','haL','haR','foL','foR']){
        const p=at(n), q=was.get(n), fall=i>OFF&&i<LAND+.1;
        if(q) expect(p.distanceTo(q),n+' giờ '+i.toFixed(2)).toBeLessThan(fall?1.15:.42);
        if(q) q.copy(p); else was.set(n,p.clone());
        if(i<film.calm[0]||i>film.calm[1]) continue;
        const s=still.get(n); if(s) expect(p.distanceTo(s),n+' đứng chờ giờ '+i.toFixed(2)).toBeLessThan(.12); else still.set(n,p.clone());
      }
      if(i>=film.stood) expect(model.root.position.length()).toBeLessThan(1e-6);
      // Núi không rời lưng, đền không đổ.
      expect(at('nui').distanceTo(at('chest'))).toBeLessThan(2.6);
      expect(new Vector3(0,1,0).transformDirection(model.root.getObjectByName('den')!.matrixWorld).y).toBeGreaterThan(.86);
    });
  });

  it('phim ra mắt: móng đã đặt thì ghim tại chỗ, không trượt', () => {
    const held=new Map<number,{t:number;p:Vector3}>();
    play((i,at)=>['haL','haR','foL','foR'].forEach((n,f)=>{
      const l=HOOF[f], k=l.filter(m=>m.t<=i).length-1, next=l[k+1]?.t??99;
      if(i>OFF-.02&&i<LAND+.1||i>HERE||i<l[k].t+.06||i>next-.38){ held.delete(f); return; }
      const h=held.get(f), p=at(n); if(h&&h.t===k) expect(Math.hypot(p.x-h.p.x,p.z-h.p.z),n+' giờ '+i.toFixed(2)).toBeLessThan(.14); else held.set(f,{t:k,p:p.clone()});
    }));
    expect(HOOF.every(l=>l.some(m=>m.t>OUT&&m.t<=HERE+.06))).toBe(true);
  });

  it('lúc nói: gánh, dựng đứng nâng núi, quét sừng, nện hai móng rồi về thế đứng', () => {
    const secs=7.5, seen:Record<string,{head:number;hips:number;nui:number;hoof:number;x:number}>={};
    const was=new Vector3(); let n=0;
    play((i,at,{model})=>{
      const s=i/secs, h=at('head'), key=(Math.round(s*100)/100).toFixed(2);
      seen[key]={head:h.y,hips:at('hips').y,nui:at('nui').y,hoof:Math.min(at('haL').y,at('haR').y),x:h.x};
      if(n++) expect(h.distanceTo(was),'đầu ở '+s.toFixed(3)).toBeLessThan(.75); was.copy(h);
      expect(new Vector3(0,1,0).transformDirection(model.root.getObjectByName('den')!.matrixWorld).y,'đền ở '+s.toFixed(3)).toBeGreaterThan(.86);
    },0,secs,(i)=>i/secs);
    const rest=seen['0.00'];
    expect(seen['0.21'].hips).toBeLessThan(rest.hips-.6);
    for(const k of ['0.38','0.46','0.53']){ expect(seen[k].nui).toBeGreaterThan(rest.nui+1.2); expect(seen[k].hoof).toBeGreaterThan(2); }
    expect(Math.abs(seen['0.62'].x-seen['0.75'].x)).toBeGreaterThan(2);
    expect(seen['0.82'].hoof).toBeGreaterThan(1.5); expect(seen[(SMASH+.01).toFixed(2)].hoof).toBeLessThan(.7);
    expect(Math.abs(seen['1.00'].head-rest.head)).toBeLessThan(.2);
  });

  it('phim ra mắt: mọi máy quay đứng trong sân', () => {
    for(const s of film.scene.shots.filter(v=>v.yard)) for(const [x,y,h] of [s.from,s.to]){
      expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(56); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(48); expect(h).toBeGreaterThan(.15);
    }
  });

  it('buông búa xuống nền, tắt lửa, chơi lại không còn hào quang hay giáp pha 3', () => {
    const { draw, bone, sparks, model }=buffalo();
    draw('ready',2,1);
    draw('dead',2,4.9);
    const bottom=bone('bua').localToWorld(new Vector3(0,2.413+.91,0));
    expect(Math.abs(bottom.y)).toBeLessThan(.025);
    expect(bone('head').position.y).toBeLessThan(1.45);   // mõm tì sát nền; thấp hơn nữa thì hàm cắm xuống dưới (xem bài 'không chìm dưới nền')
    expect(bone('thapL').scale.x).toBeLessThan(.02);
    expect(bone('nhat').scale.x).toBeLessThan(.01);
    expect(sparks.visible).toBe(false);
    model.reset();
    draw('ready',0,.31);
    expect(bone('bua').scale.x).toBeLessThan(.01);
    expect(bone('chienBaoR').scale.x).toBeLessThan(.01);
    expect(bone('anDong').scale.x).toBe(1);
    expect(sparks.visible).toBe(true);
  });

  it('đầu búa tránh mặt khi đứng dậy, ngắm và vận chiêu', () => {
    const {model, boss, bone}=buffalo();
    const face=new Vector3();
    let t=0;
    function play(phase:number,state:BossPose['state'],action:BossPose['action']=''){
      const at=t;
      for(let n=0;n<61;n++){
        t+=1/30;
        model.update({...boss,state,phase,action,at,beatAt:at,beatFire:at+2},t,1/30);
        if(bone('bua').scale.x<.25) continue;
        // Tâm sọ trong hệ tọa độ khối đe, nới thêm khoảng hở quanh hộp.
        bone('head').localToWorld(face.set(0,0,-.36));
        bone('bua').worldToLocal(face);
        const gap=Math.max(Math.abs(face.x)-1.55,Math.abs(face.y-2.413)-.91,Math.abs(face.z)-.91);
        expect(gap,phase+' '+state+' '+action+' nhịp '+n).toBeGreaterThan(.43);
      }
    }
    play(0,'ready');
    play(1,'shift'); play(1,'track','B'); play(1,'warn','B');
    play(1,'recover'); play(1,'warn','E'); play(1,'recover');
    play(2,'shift'); play(2,'track','C'); play(2,'warn','C');
  });

  it('giữ mặt trâu bên phải tiêu đề ở cả hai cảnh', () => {
    const {draw,bone}=buffalo();
    const cam=new PerspectiveCamera(45,16/9,.1,200);
    for(const id of ['suu','chet_suu'] as const){
      const t=SCENES[id].title+.65;
      if(id==='suu') draw('intro',0,t);
      else draw('dead',2,t);
      const c=sceneCam(id,t,{x:0,z:0,yaw:0});
      cam.position.set(c.x,c.y,c.z);
      cam.fov=c.fov; cam.lookAt(c.lx,c.ly,c.lz);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const face=bone('head').localToWorld(new Vector3(0,0,-1.1)).project(cam);
      expect(face.x).toBeGreaterThan(-.05);
      expect(face.x).toBeLessThan(.9);
      expect(Math.abs(face.y)).toBeLessThan(.72);
    }
  });

  it('máy quay và nhịp phim riêng bám theo hướng trâu, giữ thời lượng', () => {
    for (const id of ['suu', 'chet_suu'] as const) {
      const s = SCENES[id];
      expect(s.secs).toBe(id === 'suu' ? INTRO : RULES.slain);
      expect(s.title).toBeLessThan(s.secs);
      expect(s.shots.length).toBeGreaterThanOrEqual(5);
      expect(s.beats.map(b => b.at)).toEqual(s.beats.map(b => b.at).sort((a, b) => a-b));
      for (const { at } of s.shots.filter(v => !v.yard)) {
        const cam = sceneCam(id, at, { x: 0, z: 0, yaw: 0 });
        const rotated = sceneCam(id, at, { x: 4, z: 6, yaw: Math.PI / 2 });
        expect(rotated.x).toBeCloseTo(4 + cam.z);
        expect(rotated.lz).toBeCloseTo(6 - cam.lx);
      }
    }
  });

  /** Đỉnh lưới theo xương nặng nhất, để đo mép thật chứ không chỉ khớp xương. */
  function skin(model: ReturnType<typeof view>, name: RegExp) {
    const out: [SkinnedMesh, number][] = [], v = new Vector3();
    model.root.traverse((e) => {
      if (!(e instanceof SkinnedMesh)) return;
      const w = e.geometry.getAttribute('skinWeight'), j = e.geometry.getAttribute('skinIndex');
      for (let i = 0; i < w.count; i += 3) {
        let k = 0; for (let q = 1; q < 4; q++) if (w.getComponent(i, q) > w.getComponent(i, k)) k = q;
        if (name.test(e.skeleton.bones[j.getComponent(i, k)].name)) out.push([e, i]);
      }
    });
    return { size: out.length, each: (f: (p: Vector3) => void) => { for (const [e, i] of out) f(e.getVertexPosition(i, v).applyMatrix4(e.matrixWorld)); } };
  }

  it('mõm, đuôi và búa không chìm dưới nền lúc mắc sừng, lộ điểm yếu và gục', () => {
    for (const [state, phase, secs] of [['solve', 0, 2], ['exposed', 0, 3], ['exposed', 1, 3], ['exposed', 2, 3], ['dead', 2, 4.9]] as const) {
      const { model, draw } = buffalo(); if (phase) draw('ready', phase, 1); draw(state, phase, secs);
      for (const [name, floor] of [[/^(head|jaw)$/, -0.25], [/^du\d$/, -0.1], [/^bua$/, -0.08]] as const) {
        if (name.source === '^bua$' && !phase) continue;
        const part = skin(model, name); expect(part.size, name.source).toBeGreaterThan(20);
        let low = 9; part.each((p) => { low = Math.min(low, p.y); });
        expect(low, `${state} pha ${phase + 1} ${name.source}`).toBeGreaterThan(floor);
      }
    }
  });

  it('vùng trúng đạn ôm đúng đầu và sừng ở thế đứng lẫn lúc lộ điểm yếu', () => {
    for (const phase of [0, 1, 2]) for (const state of ['ready', 'exposed'] as const) {
      const { model, draw } = buffalo(); draw('ready', phase, 1); draw(state, phase, 3);
      const b = BODY.phases[phase], boxes = (state === 'exposed' ? b.slump! : b.parts).filter(([id]) => id === 'head' || id === 'horn' || id === 'body');
      let all = 0, hit = 0;
      skin(model, /^(head|jaw)$/).each((p) => { all++; if (boxes.some(([, x0, y0, z0, x1, y1, z1]) => p.x >= x0 - 0.15 && p.x <= x1 + 0.15 && p.y >= y0 - 0.15 && p.y <= y1 + 0.15 && p.z >= z0 - 0.15 && p.z <= z1 + 0.15)) hit++; });
      expect(hit / all, `${state} pha ${phase + 1}`).toBeGreaterThan(0.85);
    }
  });

  it('phim gục: đầu trâu không ra khỏi khung lúc búa rơi', () => {
    const { model, boss } = buffalo(), cam = new PerspectiveCamera(45, 16 / 9, 0.1, 200), still = { ...boss, phase: 2, frac: 0.2 };
    let t = 0; for (; t < 2; t += 1 / 30) model.update({ ...still, state: 'recover' }, t, 1 / 30);
    const [, fall, next] = SCENES.chet_suu.shots, at = t, head = skin(model, /^(head|jaw)$/);
    for (let n = 0; n / 30 < next.at; n++) {
      const el = n / 30; model.update({ ...still, state: 'dead', at, frac: 0 }, at + el, 1 / 30); if (el < fall.at || n % 3) continue; model.root.updateMatrixWorld(true);
      // Máy có thể xoay quanh thân để né vật cản nên thử cả hai bên
      for (const yaw of [-0.5, 0, 0.5]) {
        const c = sceneCam('chet_suu', el, { x: 0, z: 0, y: 0, yaw, subjectYaw: 0 }); cam.position.set(c.x, c.y, c.z); cam.fov = c.fov; cam.lookAt(c.lx, c.ly, c.lz); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        let all = 0, seen = 0; head.each((p) => { all++; p.project(cam); if (Math.max(Math.abs(p.x), Math.abs(p.y)) < 1) seen++; });
        expect(seen / all, `đầu giây ${el.toFixed(1)}`).toBeGreaterThan(0.97);
      }
    }
  });
});

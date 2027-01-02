import { InstancedMesh, Matrix4, PerspectiveCamera, SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/mui';
import { BODY } from '../../src/game/vucDa/bosses/mui.body';
import { HOOF } from '../../src/game/vucDa/bosses/mui_hinh';
import { C, LEDGES, M, WAY } from '../../src/game/vucDa/bosses/mui_phim';
import { RULES } from '../../src/game/vucDa/config';
import { sceneCam, SCENES } from '../../src/game/vucDa/cutscene';
import { FILMS } from '../../src/game/vucDa/films';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';

function goat() {
  const model = view();
  const boss: BossPose = {
    kind: 'mui', x: 0, y: 0, z: 0, yaw: 0, phase: 0, state: 'ready', at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 2, beatEnd: 4, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const bone = (name: string) => model.root.getObjectByName(name)!;
  const snow = bone('tuyetMui') as InstancedMesh;
  function draw(state: BossPose['state'], phase: number, end: number, start = 0) {
    for (let n = Math.round(start * 30); n <= Math.round(end * 30); n++) {
      model.update({ ...boss, state, phase, introT: n / 30, frac: [1, .62, .22][phase] }, n / 30, 1 / 30);
    }
    model.root.updateMatrixWorld(true);
  }
  return { model, boss, bone, snow, draw };
}

describe('Mùi · Băng Sơn Hộ Pháp', () => {
  it('giữ tọa độ và pháp tuyến hữu hạn trên mọi lưới, kể cả viền tháp', () => {
    const { model } = goat();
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

  it('từ bốn chân sang trọng giáp, rồi mới dựng băng thành và mặc chiến bào', () => {
    const { bone, snow, draw } = goat();
    const equipment = ['axe','mantleL','skirtR','bracerR','bootL'];
    const frost = ['diadem','wingR','robeL','tower0','tower1','tower2'];
    draw('ready',0,1);
    expect(bone('head').getWorldPosition(new Vector3()).y).toBeLessThan(4);
    for (const n of [...equipment,...frost]) expect(bone(n).scale.x).toBeLessThan(.01);
    draw('shift',1,1.98);
    draw('ready',1,1);
    for (const n of equipment) expect(bone(n).scale.x).toBeCloseTo(1);
    for (const n of frost) expect(bone(n).scale.x).toBeLessThan(.01);
    expect(bone('axe2').getWorldPosition(new Vector3()).y).toBeLessThan(bone('axe').position.y);
    draw('shift',2,1.98);
    draw('ready',2,1);
    for (const n of [...equipment,...frost]) expect(bone(n).scale.x).toBeCloseTo(1);
    expect(bone('axe2').getWorldPosition(new Vector3()).y).toBeGreaterThan(bone('axe').position.y);
    expect(snow.count).toBeGreaterThan(200);
    expect(snow.count).toBeLessThanOrEqual(snow.instanceMatrix.count);
  });

  it.each([
    { phase: 0, name: 'hornC' },
    { phase: 1, name: 'crys' },
    { phase: 2, name: 'seal' },
  ])('giữ tâm $name trong vùng bắn và dọn giáp khi mở', ({ phase, name }) => {
    const { draw, boss, bone } = goat();
    draw('ready',phase,1);
    boss.weak = { id:'a', until:5 };
    draw('exposed',phase,1.5);
    const box=BODY.phases[phase].weak![0];
    expect(bone(name).scale.x).toBeGreaterThan(.9);
    bone(name).getWorldPosition(new Vector3()).toArray().forEach((v,i) => {
      expect(v).toBeGreaterThanOrEqual(box[i]);
      expect(v).toBeLessThanOrEqual(box[i+3]);
    });
    if (phase===0) expect(bone('guardA').rotation.x).toBeGreaterThan(1.45);
    if (phase===1) expect(bone('padR').scale.x).toBeLessThan(.5);
    if (phase===2) expect(bone('lapelR').scale.x).toBeLessThan(.15);
  });

  it('chốt mặt nạ vỡ khi bị phá, tháp rời lưng theo chiêu F', () => {
    const { boss, draw, bone } = goat();
    boss.action='C'; boss.locks.k1='lit';
    draw('warn',2,1.63);
    expect(bone('frost').scale.x).toBeGreaterThan(.6);
    expect(bone('mask0').scale.x).toBe(1);
    boss.locks.k1='broken';
    draw('active',2,2.55,1.66);
    expect(bone('mask0').scale.x).toBeLessThan(.01);
    boss.action='F';
    draw('warn',2,1.93);
    for (let i=0;i<3;i++) expect(bone('tower'+i).position.y).toBeGreaterThan(5.5);
  });

  // Codex 2026-12-30 chỉ chỉnh thế cầm rìu cho `ready`, trạng thái chỉ có lúc vừa ra mắt và vừa hóa pha: cả trận lưỡi rìu cắm vào mặt.
  it('lưỡi rìu không cắm vào mặt lúc hóa pha, nghỉ, ngắm và vận chiêu C', () => {
    const { model, boss, bone } = goat(), v = new Vector3(), inv = new Matrix4(), axe: [SkinnedMesh, number][] = [], skull: number[][] = [];
    const main = (e: SkinnedMesh, i: number) => { const w = e.geometry.getAttribute('skinWeight'), j = e.geometry.getAttribute('skinIndex'); let k = 0; for (let q = 1; q < 4; q++) if (w.getComponent(i, q) > w.getComponent(i, k)) k = q; return e.skeleton.bones[j.getComponent(i, k)].name; };
    const local = (e: SkinnedMesh, i: number) => e.getVertexPosition(i, v).applyMatrix4(e.matrixWorld).applyMatrix4(inv);
    let t = 0; const play = (phase: number, state: BossPose['state'], secs: number, action: BossPose['action'] = '', look: () => void = () => {}) => { const at = t; for (let n = 0; n < secs * 30; n++) { t += 1 / 30; model.update({ ...boss, phase, state, action, at }, t, 1 / 30); look(); } };
    play(0, 'recover', 1); model.root.updateMatrixWorld(true); inv.copy(bone('head').matrixWorld).invert();
    model.root.traverse((e) => { if (e instanceof SkinnedMesh) for (let i = 0; i < e.geometry.getAttribute('position').count; i++) { const n = main(e, i); if (n === 'axe' || n === 'axe2') axe.push([e, i]); else if (n === 'head') skull.push(local(e, i).toArray()); } });
    // Ruột đầu: hộp chứa phần giữa của các điểm trên đầu, bỏ tai và lông ở rìa
    const box = [0, 1, 2].map((k) => { const q = skull.map((p) => p[k]).sort((a, b) => a - b); return [q[Math.floor(q.length * 0.15)], q[Math.floor(q.length * 0.85)]]; });
    let sum = 0, frames = 0; const look = () => { model.root.updateMatrixWorld(true); inv.copy(bone('head').matrixWorld).invert(); let n = 0; for (const [e, i] of axe) { const p = local(e, i).toArray(); if (box.every(([lo, hi], k) => p[k] > lo && p[k] < hi)) n++; } sum += n / axe.length; frames++; };
    const seen: Record<string, number> = {}, watch = (name: string, ...a: [number, BossPose['state'], number, BossPose['action']?]) => { sum = frames = 0; play(a[0], a[1], a[2], a[3], look); seen[name] = +(sum / frames).toFixed(4); };
    watch('hóa pha 2', 1, 'shift', 2); watch('nghỉ 2', 1, 'recover', 2); watch('ngắm 2', 1, 'track', 1); watch('vận B', 1, 'track', 1, 'B'); play(1, 'recover', 2);
    watch('hóa pha 3', 2, 'shift', 2); watch('nghỉ 3', 2, 'recover', 2); watch('vận C', 2, 'track', 1, 'C');
    // Phần rìu nằm trong đầu, tính trung bình theo thời gian (bản lỗi: hóa pha 2 0,036; vận B 0,040; hóa pha 3 0,0065; nghỉ 3 0,0022; vận C 0,013)
    const most: Record<string, number> = { 'hóa pha 2': 0.012, 'nghỉ 2': 0.0005, 'ngắm 2': 0.0005, 'vận B': 0.015, 'hóa pha 3': 0.004, 'nghỉ 3': 0.0005, 'vận C': 0.003 };
    for (const [name, n] of Object.entries(seen)) expect(n, name).toBeLessThan(most[name]);
  });

  it('từ đỉnh vách ngoài sân nhảy từng gờ rồi vượt cả sân tới đúng chỗ, không khung nào nhảy chỗ', () => {
    const { model, boss, bone }=goat(), first=WAY.spot(M.walk), last=WAY.spot(M.land);
    expect(first.x<-10 && first.h>20).toBe(true);
    expect([last.x,last.y,last.h]).toEqual([26,40,0]);
    const limbs=['aF','bF','cF','dF'].map(bone), was=limbs.map(()=>new Vector3()), at=new Vector3(), old=new Vector3();
    const from=Math.round(M.walk*60), jumps:string[]=[];
    for (let n=from;n<=M.stood*60;n++) {
      model.update({...boss,state:'intro',introT:n/60},n/60+9,1/60);
      model.root.updateMatrixWorld(true);
      if (n>from) expect(model.root.position.distanceTo(old)).toBeLessThan(.75);
      expect(model.root.position.y).toBeGreaterThan(-.001);
      old.copy(model.root.position);
      limbs.forEach((o,k)=>{ o.getWorldPosition(at); if (n>from+1 && at.distanceTo(was[k])>1.1) jumps.push(`${o.name} ${(n/60).toFixed(2)}: ${at.distanceTo(was[k]).toFixed(2)}`); was[k].copy(at); });
    }
    expect(model.root.position.length()).toBeCloseTo(0);
    expect(model.root.rotation.y).toBeCloseTo(0);
    expect(jumps).toEqual([]);
  });

  it('móng đúng mặt gờ lúc đáp, sừng cắm sát đất trước khi thân sau sập xuống', () => {
    const { model, boss, bone }=goat(), at=new Vector3();
    const play=(a:number,b:number)=>{ for (let n=Math.round(a*60);n<=Math.round(b*60);n++) model.update({...boss,state:'intro',introT:n/60},n/60+9,1/60); model.root.updateMatrixWorld(true); };
    let t:number=M.walk;
    for (const l of LEDGES) {
      play(t,l.on+.08); t=l.on+.08;
      expect(model.root.position.y).toBeCloseTo(l.h);
      for (const k of ['cF','dF']) expect(Math.abs(bone(k).getWorldPosition(at).y-l.h-HOOF)).toBeLessThan(.2);
    }
    play(t,M.land+.02);
    expect(model.root.position.length()).toBeLessThan(.6);
    expect(bone('head').getWorldPosition(at).y).toBeLessThan(1.9);
    expect(bone('cF').getWorldPosition(at).y).toBeGreaterThan(1.2);
    play(M.land+.02,M.down+.05);
    expect(bone('cF').getWorldPosition(at).y).toBeLessThan(.7);
    play(M.down+.05,M.free+.02);
    expect(bone('head').getWorldPosition(at).y).toBeGreaterThan(3.6);
  });

  it('lúc nói đứng nguyên một chỗ: đập tay trái, tay phải, đứng thẳng dậy rồi bổ cả hai tay xuống', () => {
    const { model, boss, bone }=goat(), film=FILMS.mui, at=new Vector3(), y=(k:string)=>bone(k).getWorldPosition(at).y;
    const go=(a:number,b:number)=>{
      for (let n=Math.round(a*150);n<=Math.round(b*150);n++) {
        model.update({...boss,state:'intro',introT:film.calm[0]+.3,boast:n/150},20+n/30,1/30);
        expect(model.root.position.length()).toBeCloseTo(0);
      }
      model.root.updateMatrixWorld(true);
    };
    go(0,C.hitL-.04); expect(y('aF')).toBeGreaterThan(y('bF')+1.5);
    go(C.hitL-.04,C.hitL+.02); expect(y('aF')).toBeLessThan(1.1);
    go(C.hitL+.02,C.hitR-.045); expect(y('bF')).toBeGreaterThan(y('aF')+1.5);
    go(C.hitR-.045,C.hitR+.02); expect(y('bF')).toBeLessThan(1.1);
    const low=y('head');
    go(C.hitR+.02,C.tall+.06); expect(y('head')).toBeGreaterThan(low+1.5);
    expect(Math.abs(bone('bF').getWorldPosition(at).x-bone('aF').getWorldPosition(new Vector3()).x)).toBeGreaterThan(5);
    go(C.tall+.06,C.crash+.015); expect(y('head')).toBeLessThan(2.4); expect(y('aF')).toBeLessThan(1.1); expect(y('bF')).toBeLessThan(1.1);
    go(C.crash+.015,1);
    for (let n=0;n<=99;n++) model.update({...boss,state:'intro',introT:M.hush+n/60},27+n/60,1/60);
    model.root.updateMatrixWorld(true);
    const end=bone('head').getWorldPosition(new Vector3());
    model.update({...boss,state:'ready'},28.7,1/60); model.root.updateMatrixWorld(true);
    expect(bone('head').getWorldPosition(at).distanceTo(end)).toBeLessThan(.25);
  });

  it('máy quay của phim luôn đứng trong sân, tiếng và cú đánh lấy đúng mốc của thân', () => {
    const { scene, cues, hits }=FILMS.mui;
    for (const v of scene.shots) for (const [x,y,h] of [v.from,v.to]) expect(x>0 && x<52 && y>0 && y<48 && h>.3).toBe(true);
    for (const t of [M.go,M.l1,M.l2,M.l3,M.k3,M.free]) expect(cues.some(c=>c[0]===t)).toBe(true);
    expect(cues.some(c=>c[1]==='d' && Math.abs(c[0]-M.land)<.05)).toBe(true);
    expect(hits).toEqual([C.hitL,C.hitR,C.crash]);
  });

  it('bỏ qua phim trả đúng vị trí trong sân', () => {
    const { draw, boss, model }=goat();
    boss.x=8; boss.z=-1; boss.yaw=Math.PI/2;
    draw('intro',0,.77);
    expect(model.root.position.distanceTo(new Vector3(8,0,-1))).toBeGreaterThan(20);
    draw('ready',0,.033);
    expect(model.root.position.toArray()).toEqual([8,0,-1]);
    expect(model.root.rotation.y).toBeCloseTo(boss.yaw);
    expect(model.root.rotation.x).toBe(0);
  });

  it('đầu rìu gãy, băng tan và tuyết ngừng khi gục, chơi lại không sót chiến bào', () => {
    const { draw, bone, snow, model }=goat();
    draw('ready',2,1);
    draw('dead',2,4.9);
    expect(bone('axe2').getWorldPosition(new Vector3()).y).toBeLessThan(.41);
    expect(bone('tower1').scale.x).toBeLessThan(.01);
    expect(bone('hornL').scale.x).toBeLessThan(.01);
    expect(bone('pool').scale.x).toBeCloseTo(1);
    expect(snow.visible).toBe(false);
    model.reset();
    draw('ready',0,.31);
    expect(bone('pool').scale.x).toBeLessThan(.01);
    expect(bone('robeL').scale.x).toBeLessThan(.01);
    expect(bone('hornR').scale.x).toBeGreaterThan(.8);
    expect(snow.visible).toBe(true);
  });

  it('phim gục: đầu và sừng không ra khỏi khung lúc rìu rơi, rìu không lún xuống nền', () => {
    const { model, boss } = goat(), cam = new PerspectiveCamera(45, 16 / 9, 0.1, 200), v = new Vector3(), head: [SkinnedMesh, number][] = [], axe: [SkinnedMesh, number][] = [];
    const dead = 0.2, still = { ...boss, phase: 2, frac: dead }; let t = 0; for (; t < 2; t += 1 / 30) model.update({ ...still, state: 'recover' }, t, 1 / 30);
    model.root.traverse((e) => { if (!(e instanceof SkinnedMesh)) return; const w = e.geometry.getAttribute('skinWeight'), j = e.geometry.getAttribute('skinIndex'); for (let i = 0; i < w.count; i += 3) { let k = 0; for (let q = 1; q < 4; q++) if (w.getComponent(i, q) > w.getComponent(i, k)) k = q; const n = e.skeleton.bones[j.getComponent(i, k)].name; if (/^(head|jaw|horn)/.test(n)) head.push([e, i]); else if (n === 'axe2') axe.push([e, i]); } });
    expect(head.length).toBeGreaterThan(100); expect(axe.length).toBeGreaterThan(50);
    const [, fall, next] = SCENES.chet_mui.shots, at = t;
    for (let n = 0; n / 30 < next.at; n++) {
      const el = n / 30; model.update({ ...still, state: 'dead', at, frac: 0 }, at + el, 1 / 30); if (n % 3) continue; model.root.updateMatrixWorld(true);
      for (const [e, i] of axe) expect(e.getVertexPosition(i, v).applyMatrix4(e.matrixWorld).y, `rìu giây ${el.toFixed(1)}`).toBeGreaterThan(-0.05);
      if (el < fall.at) continue;
      // Máy có thể xoay quanh thân để né vật cản nên thử cả hai bên
      for (const yaw of [-0.5, 0, 0.5]) {
        const c = sceneCam('chet_mui', el, { x: 0, z: 0, y: 0, yaw, subjectYaw: 0 }); cam.position.set(c.x, c.y, c.z); cam.fov = c.fov; cam.lookAt(c.lx, c.ly, c.lz); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        for (const [e, i] of head) { e.getVertexPosition(i, v).applyMatrix4(e.matrixWorld).project(cam); expect(Math.max(Math.abs(v.x), Math.abs(v.y)), `đầu giây ${el.toFixed(1)}`).toBeLessThan(1); }
      }
    }
  });

  it('máy quay và nhịp phim riêng bám theo hướng dê, giữ thời lượng', () => {
    for (const id of ['mui', 'chet_mui'] as const) {
      const s = SCENES[id];
      expect(s.secs).toBe(id === 'mui' ? INTRO : RULES.slain);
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
});

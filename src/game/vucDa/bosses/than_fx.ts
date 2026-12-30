import * as THREE from 'three';
import type { BossPose } from '../zodiac';
import { bump, clamp, mix, rnd, span, TAU, type Rig } from './ngo_khung';

const matrix = new THREE.Matrix4(), pos = new THREE.Vector3(), scale = new THREE.Vector3();
const rot = new THREE.Quaternion(), spin = new THREE.Euler(), color = new THREE.Color();

/** Vành sét đặt sau lưng. Các tia phân nhánh theo hướng bán kính, tan từng đoạn khi tuột cột. */
function lightning() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, power: { value: 0 }, broken: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float time, power, broken;
      float hash(vec2 v) {
        vec3 q = fract(v.xyx*vec3(.1031,.103,.0973));
        q += dot(q, q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 a=floor(p), f=fract(p);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y)-.5;
      }
      float arc(float d){
        d = abs(d);
        return 3.4*exp(-d*265.) + .83*exp(-d*94.) + .35*exp(-d*23.);
      }
      void main() {
        float r=length(p);
        if(r>.998 || r<.47) discard;
        vec2 d=p/r;
        float t=time*2.3;
        float wave=noise(d*5.2+t*.47);
        float cut=smoothstep(-.35,.13, wave+.42-broken);
        float bolt=wave*.11+.049*noise(d*23.-t)+.038*noise(p*66.+t)+.015*noise(p*153.-2.*t);
        float a=arc(r-.725+bolt);
        float b=arc(r-.735-bolt*.68-.19*noise(p*6.3-t));
        float branch=arc(r-.731+bolt+.36*noise(p*7.+t*.4));
        float strength=(a+.64*b+.49*branch)*power*cut;
        gl_FragColor=vec4(vec3(1.,.374,.053)*strength+vec3(.37,.55,.44)*max(0.,strength-1.65),
          smoothstep(.47,.57,r)*(1.-smoothstep(.87,.998,r)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mat.forceSinglePass = true;
  return new THREE.Mesh(new THREE.PlaneGeometry(2,2), mat);
}

/** Hạt lửa và đá chỉ chạy quanh các điểm va chạm hoặc dọc vành sét. */
export class ThanFx {
  private readonly ring = lightning();
  private readonly sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({
    transparent: true, fog: false, blending: THREE.AdditiveBlending, depthWrite: false,
  }), 100);
  private readonly rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({
    color: 0x514037, flatShading: true,
  }), 32);

  constructor(root: Rig['root']) {
    this.ring.name = 'loiHoan';
    this.sparks.name = 'tiaLua';
    this.rocks.name = 'daVo';
    this.sparks.setColorAt(0, color.setRGB(1, 1, 1));   // có màu từng mảnh ngay từ đầu: gắn sau thì shader đổi loại, dịch lại giữa trận
    for (const mesh of [this.rocks,this.sparks]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,4,0),14);
    }
    for (const o of [this.ring,this.sparks,this.rocks]) {
      o.visible = false;
      o.userData.noBulletHoles = true;
      root.add(o);
    }
  }

  private ember(x: number, y: number, z: number, radius: number, angle: number, light: number) {
    const m = this.sparks, i = m.count++;
    rot.setFromEuler(spin.set(0,0,angle));
    m.setMatrixAt(i,matrix.compose(pos.set(x,y,z),rot,scale.set(radius,radius*4,radius)));
    m.setColorAt(i,color.setRGB(2.6,.44+.52*rnd(i),.055).multiplyScalar(light));
  }

  private impact(x: number, z: number, age: number) {
    if (age < 0 || age > 1.24) return;
    const m = this.rocks;
    for (let i=0; i<46; i++) {
      const a = i*2.4, f = rnd(i,x), t = age - .075*rnd(i);
      const h = t*(4.3+7.2*f-10.4*t);
      if (h < 0) continue;
      const r = (.084+t)*(.68+rnd(i,7)*4.54);
      const dx = x+Math.cos(a)*r, dz = z+Math.sin(a)*r;
      if (i < 15) {
        const radius = (.065+.13*rnd(i,3))*clamp(h*3);
        rot.setFromEuler(spin.set(t*6,a,t*5));
        m.setMatrixAt(m.count++,matrix.compose(pos.set(dx,h*.66,dz),rot,scale.set(radius,radius*.72,radius*.81)));
      } else this.ember(dx,h,dz,.012+f*.024,-Math.cos(a)*(.43+t),1-span(age,.31,1.15));
    }
  }

  update(b: BossPose, t: number, phase: number, rage: number, falling: boolean[]) {
    const { ring, sparks, rocks } = this, dead = b.state === 'dead', el = t-b.at;
    const breaking = dead ? span(el,.21,1.28) : 0;
    const awake = span(phase,.27,.87)*(1-breaking);
    sparks.count = rocks.count = 0;
    ring.visible = awake > .001 && !b.weak && b.state !== 'exposed';
    if (ring.visible) {
      const u = ring.material.uniforms;
      u.time.value = t;
      u.broken.value = breaking;
      u.power.value = awake*(.66+.48*clamp(rage));
      ring.position.set(0,4.22,1.12);
      ring.rotation.z = -.38*t;
      ring.scale.setScalar((5.37+.08*Math.sin(t*3))*(1+.23*breaking));
      for (let i=0;i<34;i++) {
        const angle = t*(.63+.3*rnd(i)) + 2.4*i, r = 3.72+.77*rnd(i,2)+1.36*breaking;
        this.ember(r*Math.cos(angle),4.22+r*Math.sin(angle),.46+Math.sin(i*5),
          .011+.018*rnd(i,3),angle,awake);
      }
    }
    if (b.state === 'intro') {
      for (const side of [-1,1]) this.impact(side*1.25,-1.86,b.introT-2.46);
    } else if (dead) {
      if (falling[0]) this.impact(-4.05,-.68,el-1.04);
      if (falling[1]) this.impact(4.05,-.68,el-1.26);
    }
    const flare = b.state === 'intro' ? bump(b.introT,4.14,4.61,5.26,6.29)
      : b.state === 'shift' ? bump(el,.25,.65,1.21,1.92) : 0;
    if (flare>0) for(let i=0;i<43;i++) {
      const u=(rnd(i)+t*.63)%1, a=TAU*rnd(i,7), r=mix(1.93,3.83,u);
      this.ember(Math.cos(a)*r,u*6.5,Math.sin(a)*r,.018+.016*rnd(i,3),.25*Math.cos(a),flare*Math.sin(u*Math.PI));
    }
    for (const mesh of [sparks,rocks]) {
      mesh.visible = mesh.count>0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
    if (sparks.instanceColor && sparks.visible) sparks.instanceColor.needsUpdate = true;
  }
}

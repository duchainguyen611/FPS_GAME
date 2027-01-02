import * as THREE from 'three';
import { bump, rnd, TAU, type Rig } from './ngo_khung';
import { T } from './ngo_phim';

const HOOVES = ['aF', 'bF', 'cF', 'dF'];

/** Vó nung, vệt gió nóng và hai vành thái dương cùng dùng một lưới, tọa độ theo thân. */
export class NgoFx {
  private readonly p = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  readonly sparks = new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      varying float power;
      varying float gold;
      void main(){
        vec4 p = modelViewMatrix * vec4(instanceMatrix[0].xyz,1.);
        vec3 dir = mat3(modelViewMatrix) * instanceMatrix[1].xyz;
        float w = instanceMatrix[0].w;
        power = instanceMatrix[1].w;
        gold = instanceMatrix[2].x;
        vec2 a = normalize(dir.xy+vec2(.00001,0.));
        p.xy += w*(a*position.x+vec2(-a.y,a.x)*position.y)+dir.xy*position.x;
        vUv=position.xy;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying float power;
      varying float gold;
      void main(){
        float a=max(0.,1.-length(vUv));
        float core=pow(a,5.);
        vec3 col=mix(vec3(1.,.034,.001),vec3(1.,.45,.04),gold);
        col=mix(col,vec3(1.,.91,.52),core);
        gl_FragColor=vec4(col,power*(.68*a*a+core));
        #include <colorspace_fragment>
      }`,
  }), 360);

  constructor(private readonly rig: Rig) {
    const m=this.sparks;
    m.name='tanLuaNgo';
    m.frustumCulled=false;
    m.userData.noBulletHoles=true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    rig.root.add(m);
    this.reset();
  }

  reset() { this.sparks.visible=false; this.sparks.count=0; }

  private glow(w:number, power:number, gold=0, dx=0, dy=0, dz=0) {
    if(power<.008) return;
    const {x,y,z}=this.p;
    this.matrix.set(x,dx,gold,0, y,dy,0,0, z,dz,1,0, w,power,0,1);
    this.sparks.setMatrixAt(this.sparks.count++,this.matrix);
  }

  update(t:number, intro:number, death:number, burn:number, run:number, p2:number, p3:number, open:number) {
    this.reset();
    if(burn<.01 && death>4) return;
    const {p, d, rig, sparks}=this;
    const impact=Math.max(bump(intro,T.land,T.land+.09,T.land+.15,T.land+.6),bump(intro,T.touch,T.touch+.12,T.stop-.1,T.stop+.45),bump(death,1.19,1.46,1.62,2.4));
    for(const k of [-1,1]){
      p.set(k*.499,-.248,-.598).applyMatrix4(rig.mat('head'));
      this.glow(.402,.92*burn);
      this.glow(.148,1.58*burn,.67,.051*k,.035,.013);
      const wheel=rig.b[k<0?'wheelL':'wheelR'];
      if(wheel.scale.x>.03){
        const s=wheel.scale.x;
        for(let i=0;i<36;i++) {
          const u=TAU*i/36;
          p.set(k*.14,1.56*Math.cos(u),1.56*Math.sin(u)).multiplyScalar(s).applyQuaternion(wheel.quaternion).add(wheel.position);
          this.glow(.58*s,burn*(.39+.11*Math.sin(t*11+i)));
          this.glow(.104*s,.7*burn,.41,0,.027,0);
        }
        p.copy(wheel.position);
        this.glow(1.7*s,.31*burn);
      }
    }
    for(let i=0;i<4;i++) {
      const foot=rig.b[HOOVES[i]];
      const hot=burn*(1-open*(i===3 ? .99 : .79));
      d.set(0,-.35,-.036).applyQuaternion(foot.quaternion).add(foot.position);
      p.copy(d);
      this.glow(.96,hot);
      for(let j=0;j<14;j++) {
        const a=j*2.4, f=(rnd(j,i)+t*(1.22+rnd(i,j)))%1, r=.414+.136*f;
        p.set(Math.sin(a)*r,-.379,Math.cos(a)*r).applyQuaternion(foot.quaternion).add(foot.position);
        this.glow(.34,.76*hot,.19,0,.061,0);
        p.y+=f*(.34+.47*rnd(i,j));p.z+=f*(.17+run*.57);
        this.glow(.116,hot*(1-f),.57,.042*Math.sin(a),.223,.057+run*.22);
      }
    }
    for(let i=0;i<24;i++){
      const u=i/24, side=i%2?1:-1;
      p.set(side*(.42+.92*u),.72+.109*Math.sin(i+8*t)-.83*u,.38+1.98*u).applyMatrix4(rig.mat('head'));
      this.glow(.82,p2*burn*.34);
    }
    for(let j=0;j<64;j++){
      const a=j*2.4, f=(t*(.39+rnd(j,9)*.53)+rnd(j,7))%1;
      const high=j%3===0 && p2>0 && death<0 && impact===0;
      const reach=(high?2.8:1.13)+f*(impact*4.4+1.24), y=high?3+p3*1.41+f*4.3:.09+f*(.47+rnd(j,5)*1.84+impact);
      p.set(Math.sin(a)*reach,y,Math.cos(a)*reach+f*run*2.63);
      this.glow(.047,(burn*.87+impact)*Math.sin(Math.PI*f),.66,.068*Math.sin(a),.049+.06*impact,.051+.13*run);
    }
    sparks.visible=sparks.count>0;
    sparks.instanceMatrix.needsUpdate=true;
  }
}

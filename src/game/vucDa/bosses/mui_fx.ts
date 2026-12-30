import * as THREE from 'three';
import { bump, rnd, TAU, type Rig } from './ngo_khung';

/** Tia sáng bám các khớp, tuyết cuốn quanh thân và băng vụn khi tiếp đất. */
export class MuiFx {
  private readonly p=new THREE.Vector3();
  private readonly matrix=new THREE.Matrix4();
  private readonly snow = new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 uv0;
      varying vec2 tint;
      void main(){
        vec4 p=modelViewMatrix*vec4(instanceMatrix[0].xyz,1.);
        vec3 dir=mat3(modelViewMatrix)*instanceMatrix[1].xyz;
        vec2 axis=normalize(dir.xy+vec2(.00001,0.));
        p.xy+=instanceMatrix[0].w*(axis*position.x+vec2(-axis.y,axis.x)*position.y)+dir.xy*position.x;
        tint=vec2(instanceMatrix[1].w,instanceMatrix[2].x);
        uv0=position.xy;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 uv0;
      varying vec2 tint;
      void main(){
        float d=max(0.,1.-length(uv0));
        float core=d*d*d*d;
        vec3 col=tint.y<0.?vec3(1.,.18,.005):mix(vec3(.014,.281,1.),vec3(.339,.923,1.),tint.y);
        gl_FragColor=vec4(mix(col,vec3(1.),core),tint.x*(.823*d*d+core));
        #include <colorspace_fragment>
      }`,
  }),320);

  constructor(private readonly rig:Rig){
    const m=this.snow;
    m.name='tuyetMui';
    m.frustumCulled=false;
    m.userData.noBulletHoles=true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.reset();
    rig.root.add(m);
  }

  reset(){this.snow.visible=false;this.snow.count=0;}

  private flake(radius:number,light:number,tint=0,dx=0,dy=0,dz=0){
    if(light<.008)return;
    const {x,y,z}=this.p;
    // Ba cột chứa tâm, hướng và màu. Hai phần tử cuối cột là bán kính và cường độ.
    this.matrix.set(x,dx,tint,0, y,dy,0,0, z,dz,1,0, radius,light,0,1);
    this.snow.setMatrixAt(this.snow.count++,this.matrix);
  }

  update(t:number,intro:number,death:number,p2:number,p3:number,light:number,rage:number,open:number){
    this.reset();
    if(death>=4.12)return;
    const {rig,p,snow}=this;
    const impact=Math.max(bump(intro,1.94,2.106,2.241,2.842),bump(intro,5.211,5.416,5.582,6.29),
      bump(death,.693,1.046,1.17,1.534),bump(death,2.089,2.32,2.48,3.247));
    const shine=light*(1+.57*rage)*(1-.69*open);
    for(let k=-1;k<=1;k+=2){
      p.set(.464*k,.421,-.964).applyMatrix4(rig.mat('head'));
      this.flake(.356,shine*.634,-1);
      this.flake(.071,shine*.57,-1,k*.083,.037,.073);
      const horn=rig.mat(k<0?'hornL':'hornR');
      for(let j=0;j<24;j++){
        const u=j/28, a=.19+u*9.93, r=.979-.878*u**.883;
        p.set(k*(.912-Math.cos(a)*r),.306+Math.sin(a)*r,-.346-.343*u-.116*Math.cos(a)).applyMatrix4(horn);
        this.flake(.594-.337*u,shine*(.17+.048*Math.cos(t*4-j)),.086);
        this.flake(.094,shine*(.165+.143*Math.sin(j+t*6)),.73);
      }
      if(p2>.017){
        for(let j=0;j<=20;j++){
          const y=j/10-1;
          p.set(k*(1.904-.824*y*y),1.1+1.477*y,-.033).applyMatrix4(rig.mat('axe2'));
          this.flake(.4,p2*shine*.275,.23);
          this.flake(.084,p2*shine*.564,.85);
        }
      }
    }
    if(p3>.001){
      for(let i=0;i<3;i++){
        const o=rig.b['tower'+i];
        p.set((i-1)*2.051,i===1?4.21:3.02,.12).applyMatrix4(rig.mat(o.name));
        this.flake(1.589,.514*shine*o.scale.x,.35);
      }
    }
    const spin=p3*.64+rage*.536, n=68+Math.round(48*p3);
    for(let j=0;j<n;j++){
      const u=(t*(.142+.161*rnd(j,8))+rnd(j,2))%1;
      const a=t*(.32+spin)*(.5+rnd(j,1))+j*2.4;
      const splash=j%2===1 && impact>.01;
      const h=splash?.139+.84*Math.sin(u*Math.PI)*impact:(1-u)*(5.116+p2*2.49+p3*1.71);
      const r=1.89+1.494*rnd(j,7)+.919*Math.sin(3*u)+(splash?impact*u*3.22:0);
      p.set(Math.sin(a)*r,h,Math.cos(a)*r-.742);
      const drift=splash?.235*impact:.024+spin*.057;
      this.flake(.041+.075*rnd(j),(.941*light+impact)*Math.sin(u*Math.PI),.831,drift*Math.cos(a),-.033,-drift*Math.sin(a));
    }
    if(impact>.01){
      for(let i=0;i<43;i++){
        const a=i*TAU/43, r=1.3+3.8*(1-impact);
        p.set(r*Math.sin(a),.126,r*Math.cos(a)-1.98);
        this.flake(.54,.319*impact,.31,.243*Math.cos(a),0,-.243*Math.sin(a));
      }
    }
    snow.visible=snow.count>0;
    snow.instanceMatrix.needsUpdate=true;
  }
}

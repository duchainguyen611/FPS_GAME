import * as THREE from 'three';
import { bump, rnd, TAU } from './ngo_khung';

import type { Khung } from './ty_rat_khung';
import type { BossPose } from '../zodiac';

// Vân lửa tính trong không gian mặt trời, bám khối cầu khi mặt trời mọc trên nóc đền.
const fire = `
  varying vec3 sunLocal;
  uniform float uSuuTime;
  float hashSuu(vec3 q){
    q=fract(q*vec3(.1031,.103,.0973));
    q+=dot(q,q.yxz+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noiseSuu(vec3 p) {
    vec3 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    vec3 a=vec3(1.,0.,0.), b=a.yxy, c=a.yyx;
    return mix(mix(mix(hashSuu(i),hashSuu(i+a),f.x),mix(hashSuu(i+b),hashSuu(i+a+b),f.x),f.y),
               mix(mix(hashSuu(i+c),hashSuu(i+c+a),f.x),mix(hashSuu(i+c+b),hashSuu(i+1.),f.x),f.y),f.z);
  }
  vec3 solar(){
    vec3 p=normalize(sunLocal)*3.6-vec3(0.,uSuuTime*.51,0.);
    float wave=noiseSuu(p);
    p+=wave*1.63;
    float heat=wave*.32+noiseSuu(p*2.65)*.43+noiseSuu(p*6.3)*.25;
    return mix(vec3(1.,.037,.002),vec3(1.6,.93,.21),smoothstep(.24,.78,heat));
  }`;

/** Hơi thở, lửa búa, tàn than và tia va chạm dùng chung một lần vẽ. */
export class SuuFx {
  private readonly clock={value:0};
  private readonly p=new THREE.Vector3();
  private readonly matrix=new THREE.Matrix4();
  private readonly flame = new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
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
        vec3 col=tint.y<0.?vec3(.76,.57,.43):mix(vec3(1.,.019,.001),vec3(1.,.59,.038),tint.y);
        gl_FragColor=vec4(mix(col,vec3(1.,.844,.42),core*max(0.,tint.y)),tint.x*(.823*d*d+core));
        #include <colorspace_fragment>
      }`,
  }),448);

  constructor(private readonly rig:Khung){
    const sun=rig.lights.nhatHoa;
    sun.customProgramCacheKey=()=>'suu-mat-troi';
    sun.onBeforeCompile=(s)=>{
      s.uniforms.uSuuTime=this.clock;
      s.vertexShader='varying vec3 sunLocal;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n sunLocal = position - vec3(0.,6.1,0.);');
      s.fragmentShader=fire+'\n'+s.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight = solar()*diffuse.r;\n #include <opaque_fragment>');
    };
    const m=this.flame;
    m.name='luaSuu';
    m.frustumCulled=false;
    m.userData.noBulletHoles=true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.reset();
    rig.root.add(m);
  }

  reset(){this.flame.visible=false;this.flame.count=0;}

  private glow(radius:number,light:number,tint=0,dx=0,dy=0,dz=0){
    if(light<.008)return;
    const {x,y,z}=this.p;
    // Ba cột chứa tâm, hướng và màu. Hai phần tử cuối cột là bán kính và cường độ.
    this.matrix.set(x,dx,tint,0, y,dy,0,0, z,dz,1,0, radius,light,0,1);
    this.flame.setMatrixAt(this.flame.count++,this.matrix);
  }

  private at(name:string,x:number,y:number,z:number) {
    const joint=this.rig.bone[name];
    return this.p.set(x,y,z).multiply(joint.scale).applyQuaternion(joint.quaternion).add(joint.position);
  }

  private impact(el:number,x:number,z:number,size:number){
    if(el<0||el>.794)return;
    for(let i=0;i<68;i++){
      const a=i*2.4, u=Math.min(1,el*(1.26+rnd(i,1)));
      const d=size*(.23+u*(.75+rnd(i,2))), dx=Math.cos(a), dz=Math.sin(a);
      this.p.set(x+d*dx,.04+size*u*(1-u)*rnd(i,3)*1.48,z+d*dz);
      if(i%3===0) this.glow(size*(.18+u*.44),.236*(1-u),-1);
      else this.glow(.046+.061*rnd(i,4),1-u,.87,dx*.116,.091*(1-2*u),dz*.116);
    }
  }

  update(b:BossPose,t:number,gold:number,dim:number,open:number){
    const {flame,p}=this, {bone}=this.rig;
    this.clock.value=t;
    flame.count=0;
    const intro=b.state==='intro'?b.introT:-1, dead=b.state==='dead'?t-b.at:-1;
    const snort=Math.max(bump(intro,.753,.984,1.321,1.789),bump(intro,3.326,3.611,3.914,4.522),
      bump(intro,5.48,5.852,6.327,6.998),b.state==='warn'&&(b.action==='A'||b.action==='D')?1:0);
    const heat=dim*(1-.68*open), fire=gold*heat;
    for(const side of [-1,1]){
      this.at('head',.688*side,.224,-1.21);
      this.glow(.486,(.663+.103*Math.sin(t*6))*heat,.034,.108*side,.064,0);
      for(let i=0;i<13;i++){
        const u=(t*1.69+i/13)%1, v=(.98+snort)*u;
        this.at('head',side*(.312+.398*v),-.41-.49*v,-2.292-.983*v);
        p.y+=u*u*.452+.074*Math.sin(i*31+t*9);
        this.glow(.143+u*(.39+.36*snort),(.065+.131*snort)*Math.sin(u*Math.PI)*heat,-1);
      }
      if(fire<.01) continue;
      const tower=side<0?'thapL':'thapR';
      if(bone[tower].scale.x<.08)continue;
      for(let i=0;i<38;i++){
        const u=(t*(.367+.81*rnd(i,3))+rnd(i,1))%1;
        this.at(tower,(.127+2*rnd(i,2))*side,.417+.71*rnd(i,3),-.737);
        p.y+=u*(.9+2*rnd(i,4));
        p.x+=.23*Math.sin(u*4+i);
        this.glow(i%4===0?.069:.58*(1-u),.643*fire*(1-u),i%4===0?.75:.04,0,.136,0);
      }
    }
    if(fire>.01){
      this.at('nhatGiap',0,0,-.576);
      this.glow(1.738,fire*.624,.069);
      this.glow(.613,fire*.881,.84);
      const r=bone.nhat.scale.x;
      for(let i=0;i<51;i++){
        const a=TAU*i/51, x=Math.cos(a),y=Math.sin(a), h=.236+.123*Math.sin(t*3+13*a);
        this.at('nhat',x*.956,y*.956,-.416);
        this.glow(.59*r,.294*fire,.092,x*h*r,y*h*r,0);
      }
    }
    const hammer=bone.bua.scale.x*heat;
    if(hammer>.01){
      for(let i=0;i<109;i++){
        const u=(t*(.734+.889*rnd(i,7))+rnd(i,10))%1, side=i%2?1:-1;
        const spark=i%3===0;
        if(!spark&&gold<.01)continue;
        this.at('bua',side*(1.28+.323*rnd(i,5)),1.73+1.49*rnd(i,3),1.711*(rnd(i,2)-.5));
        p.y+=u*(spark?2.57:1.59); p.x+=Math.sin(u*6+i)*.217*u;
        if(spark)this.glow(.077,hammer*(.42+gold)*(1-u),.891,.012,.061,0);
        else this.glow(.568*(1-u),hammer*gold*.847*(1-u),u*.36,0,.226*(1-u),0);
      }
    }
    if(b.state==='shift'){
      const el=t-b.at;
      if(gold>0) this.impact(el-.446,0,-5.534,2.233);
      else {
        const forge=bump(el,.679,.953,1.302,1.654);
        if(forge>.01)for(let i=0;i<72;i++){
          const a=i*2.4+el*5, radius=.19+rnd(i,4)*1.33;
          const u=(el*1.24+rnd(i,2))%1;
          this.at('bua',0,2.413,0);
          p.lerp(bone.tang.position,u);
          p.x+=radius*Math.cos(a); p.y+=radius*Math.sin(a);
          this.glow(.069+.156*rnd(i,3),forge*(1-u),.618,-.084*Math.sin(a),.088*Math.cos(a),0);
        }
      }
    }
    if(intro>=0){
      this.impact(intro-.713,bone.haR.position.x,bone.haR.position.z,1.26);
      this.impact(intro-2.666,0,-2.942,2.1);
      this.impact(intro-5.783,bone.haR.position.x,bone.haR.position.z,2.27);
    }
    if(dead>=0){
      this.impact(dead-1.278,3.23,-3.81,2.071);
      this.impact(dead-2.879,0,-3.848,2.89);
    }
    flame.visible=flame.count>0;
    if(flame.visible)flame.instanceMatrix.needsUpdate=true;
  }
}

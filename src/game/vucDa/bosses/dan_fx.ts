import * as THREE from 'three';
import { bump, rnd, TAU } from './ngo_khung';
import { SIDES, span, type Khung } from './ty_rat_khung';

/** Ánh mắt, tàn lửa và hào quang dùng chung một lệnh vẽ. Tọa độ theo khung xương, kể cả khi chuyển pha. */
export class DanFx {
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();

  readonly embers = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `
      varying vec2 uvArc;
      varying float power;
      varying float spot;
      varying float heat;
      void main() {
        // Hai cột đầu chứa điểm đầu, điểm cuối, bề rộng và cường độ.
        vec4 a = modelViewMatrix * vec4(instanceMatrix[0].xyz, 1.);
        vec4 b = modelViewMatrix * vec4(instanceMatrix[1].xyz, 1.);
        float w = instanceMatrix[0].w;
        power = instanceMatrix[1].w;
        spot = instanceMatrix[2].x;
        heat = instanceMatrix[2].y;
        vec2 dir = normalize(b.xy - a.xy + vec2(.00001,0.));
        vec4 p = mix(a, b, .5 + position.x * .5);
        p.xy += w * (vec2(-dir.y,dir.x) * position.y + dir * position.x * mix(.13,1.,spot));
        uvArc = position.xy;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 uvArc;
      varying float power;
      varying float spot;
      varying float heat;
      void main() {
        float d = mix(abs(uvArc.y), length(uvArc), spot);
        float v = max(0., 1. - d);
        float core = pow(v, 13.);
        vec3 light = mix(vec3(1.,.066,.001),vec3(1.,.246,.016),heat);
        light = mix(light,mix(vec3(1.,.84,.27),vec3(1.,.97,.68),heat),pow(v,5.));
        gl_FragColor = vec4(light, power * (.62 * v*v*v + core));
        #include <colorspace_fragment>
      }`,
  }), 256);

  constructor(private readonly rig: Khung) {
    const m = this.embers;
    m.name = 'tanLuaDan'; m.frustumCulled = false; m.visible = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.userData.noBulletHoles = true;
    rig.root.add(m);
  }

  private draw(a: THREE.Vector3, b: THREE.Vector3, w: number, power: number, heat = 0) {
    if (power <= 0.005) return;
    this.matrix.set(a.x, b.x, a === b ? 1 : 0, 0, a.y, b.y, heat, 0, a.z, b.z, 1, 0, w, power, 0, 1);
    this.embers.setMatrixAt(this.embers.count++, this.matrix);
  }

  private at(v: THREE.Vector3, name: string, x: number, y: number, z: number) {
    const bone = this.rig.bone[name];
    return v.set(x,y,z).multiply(bone.scale).applyQuaternion(bone.quaternion).add(bone.position);
  }

  update(t: number, intro: number, death: number, fire: number, eyes: number, visible: boolean) {
    const { a, b, embers, rig } = this;
    embers.count = 0;
    embers.visible = visible;
    if (!visible) return;
    const roar = bump(intro, 4.9, 5.29, 6.08, 6.73);
    for (const e of SIDES) {
      this.at(a,'head',e*.457,.283,-1.269);
      this.at(b,'head',e*.848,.42,-.79);
      this.draw(a,b,.072,.59*eyes,1);
      this.draw(a,a,.36+.14*roar,.67*eyes,1);
    }

    // Ba vệt cào bám mặt sân, cháy dần theo đường quật của chân phải.
    const cut = bump(intro,2.44,2.63,3.16,4.5);
    if (cut > 0) for (let j=-1; j<=1; j++) {
      for(let i=0; i<=10; i++) {
        const u = i/10 * span(intro,2.43,2.75);
        b.set(2.29-2.54*u+j*.175,.071,-1.83-u*1.65+j*.234+.36*u*u);
        if (i) this.draw(a,b,.073+.119*Math.sin(u*Math.PI),cut,1);
        a.copy(b);
      }
    }
    const land = bump(intro,1.8,1.9,2.04,2.63), fall = bump(death,2.68,2.91,3,3.69);
    const impact = Math.max(land, fall, roar);
    if (impact > 0) {
      const age = fall ? death-2.68 : roar ? intro-4.9 : intro-1.8;
      for (let i=0; i<54; i++) {
        const u = i*2.4, v = .9+rnd(i,3)*1.45, r = (1.2+age*2.92)*v;
        const y = Math.max(.065,.1+age*(1+rnd(i,4)*3.72-2.5*age));
        a.set(r*Math.cos(u),y,-2+r*Math.sin(u)*.68);
        b.set(a.x*.875,y*.8,-2+(a.z+2)*.875);
        this.draw(a,b,.041,impact*.83);
      }
    }
    if (fire > 0) {
      const wheel = rig.bone.luan.scale.x;
      if (wheel > .08) {
        for (let i=0;i<48;i++) {
          const u=i*TAU/48, x=Math.sin(u), y=Math.cos(u);
          this.at(a,'luan',1.66*x,1.66*y,-.04);
          this.at(b,'luan',1.94*x,1.94*y,-.04);
          this.draw(a,b,.129,fire*.49);
          this.draw(a,a,.652*wheel,fire*.344);
        }
      }
      for (const bone of ['hoL','hoR']) {
        const v=rig.bone[bone].scale.x;
        if(v<.04) continue;
        for(const e of SIDES) {
          this.at(a,bone,e*.235,.207,-.621);
          this.draw(a,a,.48*v,1.15,1);
          for(let i=0;i<9;i++) {
            const u=i/8;
            this.at(a,bone,e*(.49-.11*u),.24-1.45*u,.06+1.11*u);
            this.draw(a,a,.68*v,.34+.104*Math.sin(t*5.7+i));
          }
        }
      }
    }
    const fade = death >= 0 ? 1-span(death,2.9,4.86) : fire > 0 ? .85 : intro >= 0 ? .66 : 0;
    if (fade>0) for (let i=0;i<44;i++) {
      const u = (rnd(i,11)+t*(.23+.14*rnd(i,8)))%1, r=1.31+3.1*rnd(i,7), angle=i*2.4+.69*u;
      a.set(r*Math.sin(angle),u*(fire>0?10.6:4.74),r*Math.cos(angle)-1.06);
      b.copy(a); b.y+=.045+.147*rnd(i,9);
      this.draw(a,b,.042,fade*Math.sin(u*Math.PI),1);
    }
    embers.visible = embers.count > 0;
    embers.instanceMatrix.needsUpdate = true;
  }
}

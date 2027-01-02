import * as THREE from 'three';
import { bump, rnd, span, TAU, type Rig } from './ngo_khung';
import { FLOCK } from './dau_hinh';
import { M } from './dau_phim';

/** Ánh mắt, tàn lửa và hào quang dùng chung một lệnh vẽ. Tọa độ theo khung xương, kể cả khi chuyển pha. */
export class DauFx {
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();

  readonly embers = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `
      varying vec2 uvArc;
      varying float power;
      varying float spot;
      varying float jade;
      void main() {
        // Hai cột đầu chứa điểm đầu, điểm cuối, bề rộng và cường độ.
        vec4 a = modelViewMatrix * vec4(instanceMatrix[0].xyz, 1.);
        vec4 b = modelViewMatrix * vec4(instanceMatrix[1].xyz, 1.);
        float w = instanceMatrix[0].w;
        power = instanceMatrix[1].w;
        spot = instanceMatrix[2].x;
        jade = instanceMatrix[2].y;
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
      varying float jade;
      void main() {
        float d = mix(abs(uvArc.y), length(uvArc), spot);
        float v = max(0., 1. - d);
        float core = pow(v, 13.);
        vec3 light = mix(vec3(1.,.066,.001),vec3(.012,.82,1.),jade);
        light = mix(light,mix(vec3(1.,.84,.27),vec3(.66,1.,.91),jade),pow(v,5.));
        gl_FragColor = vec4(light, power * (.62 * v*v*v + core));
        #include <colorspace_fragment>
      }`,
  }), 224);

  constructor(private readonly rig: Rig) {
    const m = this.embers;
    m.name = 'tanLuaDau'; m.frustumCulled = false; m.visible = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.userData.noBulletHoles = true;
    rig.root.add(m);
  }

  private draw(a: THREE.Vector3, b: THREE.Vector3, w: number, power: number, jade = 0) {
    if (power <= 0.005) return;
    this.matrix.set(a.x, b.x, a === b ? 1 : 0, 0, a.y, b.y, jade, 0, a.z, b.z, 1, 0, w, power, 0, 1);
    this.embers.setMatrixAt(this.embers.count++, this.matrix);
  }

  update(t: number, intro: number, death: number, phoenix: number, rage: number, open: number, blade: number) {
    const { rig, a, b, embers } = this;
    const dying = death >= 0, live = dying ? 1 - span(death, .81, 1.46) : 1;
    const impact = bump(intro, M.land - .02, M.land + .06, M.land + .14, M.land + .8);
    const burst = bump(death, .68, 1.11, 1.22, 1.82);
    embers.count = 0;
    if (live > .001) {
      for (const k of [-1, 1]) {
        rig.carry('head', a.set(k*.393, 5.61, -1.07), a);
        this.draw(a, a, .37, live * (.99 + .44 * rage));
        rig.carry('head', b.set(k*.64, 5.7, -.68), b);
        this.draw(a, b, .053, live * (.48 + rage));
      }
      if (blade > 0) {
        const dao = rig.b.dao;
        for (let i = 0; i <= 16; i++) {
          const u = i / 16;
          b.set(0, 2 + u * 2.42, -.23 + .8*u**3 - .6*Math.sin(Math.PI*u))
            .multiply(dao.scale).applyQuaternion(dao.quaternion).add(dao.position);
          if (i) this.draw(a, b, .31, .33 + .22 * rage, 1);
          if (i % 4 === 0) this.draw(b, b, .59, .32 * blade, 1);
          a.copy(b);
        }
      }
      const sun = phoenix * live * (1 - open);
      if (sun > .001) {
        rig.carry('hub', a.set(0, 3.65, -1.65), a);
        this.draw(a, a, 1.62, sun * (1.27 + .28 * Math.sin(t * 6)));
        for (let i = 0; i < 8; i++) {
          const angle = i * Math.PI / 4, r = i % 2 ? .82 : 1.38;
          rig.carry('hub', b.set(Math.cos(angle)*r, 3.65 + Math.sin(angle)*r, -1.63), b);
          this.draw(a, b, .084, sun);
        }
        for (let i = 0; i < 32; i++) {
          const u = i * TAU / 32;
          rig.carry('halo', a.set(Math.cos(u)*1.65, 4.7+Math.sin(u)*1.65, .91), a);
          this.draw(a, a, .77, sun*.41);
        }
        for (const side of ['L','R']) for (let j=0; j<3; j++) {
          const bone = 'wb' + j + side, k = side === 'R' ? 1 : -1;
          for (let i=0; i<9; i++) {
            const u = i/8, s = [1.08, 1, .86][j];
            rig.carry(bone, a.set(k*(.62+(1.76+3.88*u)*s), [4.5,4.05,3.5][j]+(-1.19+1.61*u**3)*s,.58), a);
            this.draw(a, a, 1.12, sun*(.51+.14*Math.sin(t*8+i+j)));
          }
        }
      }
    }
    if (impact > 0 || burst > 0) {
      const power = Math.max(impact, burst), u = dying ? death-.7 : Math.max(0, intro-M.land);
      a.set(0, dying ? 3.85 : .13, 0);
      this.draw(a, a, dying ? 6 : 4, power*(dying ? 1.67 : .71));
      for (let i=0; i<60; i++) {
        const angle = i*2.4, d = (.66 + u*5) * (.55 + rnd(i,6)*.72);
        a.set(Math.sin(angle)*d, dying ? 3.86+d*(rnd(i,3)-.32) : .12+u*rnd(i,3)*2, Math.cos(angle)*d);
        b.copy(a).multiplyScalar(.86);
        this.draw(a,b,.045,power);
      }
    }
    if (dying) {
      if (death > .7 && death < 3.6) for (let i=0; i<FLOCK; i++) {
        const bird = rig.b['chim'+i];
        this.draw(bird.position, bird.position, 1.6, .96*bird.scale.z);
      }
      if (death > .9) {
        const feather = rig.b.long;
        for (let i=0; i<=10; i++) {
          a.set(.06,.145,-1.44+.28*i).applyQuaternion(feather.quaternion).add(feather.position);
          this.draw(a,a,.54,.31+.06*Math.sin(t*6+i));
        }
      }
    }
    // Tàn lửa bốc lên quanh cánh và chiếc lông rơi.
    const fire = dying ? 1 - span(death, 3.3, 5) : intro > -99 ? .85*span(intro, M.land, M.land + .5) : .65*phoenix;
    if (fire > 0) for (let i=0; i<40; i++) {
      const u=(rnd(i,7)+t*(.28+.17*rnd(i,2)))%1, theta=i*2.4+.43*u;
      const r=.59+rnd(i,17)*(dying ? 2.15 : 4.83);
      a.set(r*Math.sin(theta)+.13*Math.cos(t*3+i), u*(dying?3.73:7.9), r*Math.cos(theta));
      b.copy(a); b.y+=.05+.14*rnd(i,3);
      this.draw(a,b,.042,fire*Math.sin(u*Math.PI));
    }
    embers.visible = embers.count > 0;
    embers.instanceMatrix.needsUpdate = true;
  }
}

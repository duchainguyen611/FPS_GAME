import * as THREE from 'three';
import { mix, span, type Khung } from './ty_rat_khung';
import type { BossPose } from '../zodiac';

const spot = new THREE.Vector3(), matrix = new THREE.Matrix4();
const tint = new THREE.Color();

/** Vành nhật thực dùng chung mặt trăng với pha gương. Bóng đi qua mặt trăng khi đổi pha. */
function moon() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { eclipse: { value: 0 }, time: { value: 0 }, energy: { value: 1 } },
    vertexShader: `
      varying vec2 disk;
      void main() {
        disk = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float time, eclipse, energy;
      varying vec2 disk;
      float hash(vec2 p) {
        vec3 q = fract(p.xyx*vec3(.1031,.103,.0973));
        q += dot(q, q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float clouds(vec2 p) {
        vec2 a = floor(p), b = fract(p);
        b *= b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
                   mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
      }
      void main() {
        float r = length(disk);
        if (r>1.78) discard;
        vec2 d = disk/max(.001,r);
        float shadow = 1.-smoothstep(.976,1.014,length(disk-vec2(2.14*(1.-eclipse),.025)));
        float crater = clouds(disk*5.)*.62 + clouds(disk*13.)*.26 + clouds(disk*49.)*.12;
        float rays = clouds(13.*d + 1.7*time + 3.*r) + .47*clouds(36.*d - 2.*time + 8.*r);
        float edge = abs(1.-r);
        float fire = exp(-edge*mix(14.,4.,smoothstep(.48,1.32,rays))) * energy;
        float ring = 1.-smoothstep(.004,.021,abs(r-1.));
        vec3 surface = mix(vec3(.23,.09,.41),vec3(.95,.79,1.23),smoothstep(.18,.71,crater));
        vec3 dark = vec3(.015,.003,.036)*(crater+.31)+vec3(.16,.012,.24)*pow(min(1.,r),6.);
        vec3 color = mix(surface,dark,shadow);
        vec3 purple = vec3(.68,.09,1.85);
        color = mix(color,purple,smoothstep(.993,1.007,r));
        color += fire*purple*.71+vec3(1.65,1.27,2.)*(ring+.76*exp(-edge*41.));
        float alpha = max(1.-smoothstep(1.,1.014,r),min(1.,fire*1.54))*(1.-smoothstep(1.4,1.78,r));
        gl_FragColor = vec4(color,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mat.forceSinglePass = true;
  return new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), mat);
}

/** Hào quang mắt và bụi sao cùng một lượt vẽ. Tâm đặt trong hệ trục thân, mặt luôn hướng về máy. */
function sparks() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `
      varying vec2 p;
      varying vec3 colorStar;
      void main() {
        p = position.xy;
        colorStar = instanceColor;
        vec4 center = modelViewMatrix * vec4(instanceMatrix[3].xyz,1.);
        center.xy += p*vec2(instanceMatrix[0].x, instanceMatrix[1].y);
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying vec3 colorStar;
      void main() {
        float r = dot(p,p);
        float glow = exp(-r*5.) + .88*exp(-r*18.) + .47*exp(-abs(p.y)*44.-abs(p.x)*3.);
        gl_FragColor = vec4(colorStar,glow*(1.-smoothstep(.6,1.,r)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), mat, 64);
  m.setColorAt(0, tint);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4, 0), 15);
  return m;
}

export class MaoFx {
  private readonly disk = moon();
  private readonly dust = sparks();

  constructor(private readonly k: Khung) {
    this.disk.name = 'trangMao'; this.dust.name = 'saoMao';
    for (const m of [this.disk, this.dust]) {
      m.visible = false; m.userData.noBulletHoles = true; m.renderOrder = m === this.disk ? 1 : 2;
      k.root.add(m);
    }
  }

  private glow(p: THREE.Vector3, w: number, h: number, strength: number, hex = 0x9c31ff) {
    const i = this.dust.count++;
    this.dust.setMatrixAt(i, matrix.makeScale(w, h, 1).setPosition(p));
    this.dust.setColorAt(i, tint.setHex(hex).multiplyScalar(strength));
  }

  update(b: BossPose, t: number, m2: number, m3: number, eyes: number, pose: { th: number; tr: number; tc: number }) {
    const { th: power, tr: lift, tc: size } = pose;
    const { disk, dust } = this, B = this.k.bone;
    const dead = b.state === 'dead', intro = b.state === 'intro', age = t - b.at;
    const full = dead ? span(age, 0.39, 1.52) : 0, drain = dead ? span(age, 2.11, 3.52) : 0;
    const fade = dead ? 1 - span(age, 3.2, 3.6) : 1, rise = dead ? 1 : span(m2, 0.19, 0.99);
    const y = mix(8.15, 9.85, m3) + lift + 0.11 * Math.sin(t * 0.9);
    disk.visible = rise > 0.001 && fade > 0;
    if (disk.visible) {
      const u = disk.material.uniforms;
      u.time.value = t; u.eclipse.value = (dead ? 1 : m3) * (1 - full); u.energy.value = power;
      disk.scale.setScalar(1.24 * size * rise * (1 - drain * 0.92) * fade);
      disk.position.set(0, y - 3 * (1 - rise), 1.72);
      if (dead) {
        const bell = spot.set(0, -0.68, -0.24).applyQuaternion(B.chuong.quaternion).add(B.chuong.position);
        disk.position.set(2.8 * full, mix(y, 4, full), 1.72 - full * 4.5).lerp(bell, drain);
        disk.position.z -= 0.94 * Math.sin(Math.PI * drain);
      }
    }

    dust.count = 0;
    for (const eye of [B.matL, B.matR]) {
      spot.set(0, 0, -0.11).applyQuaternion(eye.quaternion).add(eye.position);
      this.glow(spot, 0.49, 0.263, eyes * 0.36);
      if (intro) this.glow(spot, 1.26, 0.081, 0.46 * eyes * (1 - span(b.introT, 0.51, 1.05)), 0xe986ff);
    }
    // Bốn điểm loé bám đầu vuốt phải khi quét ngang ống kính.
    if (intro && b.introT > 4.74 && b.introT < 5.56) {
      const amount = span(b.introT, 4.74, 5.07) - span(b.introT, 5.27, 5.56);
      for (let i = 0; i < 4; i++) {
        spot.set((i - 1.5) * 0.352, -0.207, -1.052 + Math.abs(i - 1.5) * 0.09)
          .applyQuaternion(B.fiR.quaternion).add(B.fiR.position);
        this.glow(spot, 0.37, 0.18, 1.3 * amount, 0xb265ff);
      }
    }
    const burst = intro ? span(b.introT, 2.43, 2.65) - span(b.introT, 2.7, 3.5) : 0;
    const field = Math.max(m2, burst, dead ? 1 : 0);
    if (field && fade) {
      for (let i = 0; i < 48; i++) {
        const u = (i * 0.618 + t * 0.183) % 1, a = 2.23 * i + t * 0.43;
        const r = 3.54 + 1.09 * Math.sin(i * 7.3 + t) + burst * 1.8;
        spot.set(Math.cos(a) * r, (0.86 + u * y) * (1 - burst * 0.88), Math.sin(a) * r * 0.63 + 1);
        if (dead) spot.lerp(disk.position, drain);
        const w = field * fade * (0.04 + 0.092 * Math.sin(u * Math.PI));
        this.glow(spot, w, w * 1.5, 0.94 * Math.sin(Math.PI * u), i % 3 ? 0xc781ff : 0xffe6ff);
      }
    }
    if (dead && age > 3.06 && age < 4.19) {
      spot.set(0, -0.64, -0.51).applyQuaternion(B.chuong.quaternion).add(B.chuong.position);
      this.glow(spot, 1.66, 1.04, span(age, 3.06, 3.53) - span(age, 3.53, 4.19), 0xffcc8a);
    }
    dust.visible = dust.count > 0;
    dust.instanceMatrix.needsUpdate = true; dust.instanceColor!.needsUpdate = true;
  }
}

import * as THREE from 'three';
import { mix, span, type Khung } from './ty_rat_khung';

const N = 44, ACROSS = 6;
const p = new THREE.Vector3(), anchor = new THREE.Vector3(), m = new THREE.Matrix4();

/** Một dải mỗi bên mang, chia nhánh ở đuôi. Dùng chung lưới qua các pha. */
function sheet(skin: boolean) {
  const pos = [], uv = [], idx = [];
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i <= N; i++) for (let j = 0; j <= ACROSS; j++) {
      const n = pos.length / 3;
      pos.push(0, 0, 0); uv.push(i / N, j / ACROSS);
      if (i && j) idx.push(n - ACROSS - 2, n - 1, n, n - ACROSS - 2, n, n - ACROSS - 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 10);
  const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  mat.forceSinglePass = true;
  mat.customProgramCacheKey = () => skin ? 'xa-lot' : 'xa-lua';
  mat.onBeforeCompile = shader => {
    shader.defines = { ...shader.defines, USE_UV: 1 };
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float u = vUv.x, v = vUv.y;
      float fray = .043 * sin(u*61.) + .028*sin(u*108.);
      float hem = min(v,1.-v) - fray;
      float ends = .88 + .13 * sin(17. * v) + .07 * sin(46. * v);
      if (u > ends || hem < .0) discard;
      float fold = .5 + .38 * sin(v*10.+4.*sin(u*9.)) + .12 * sin(v*24.-u*11.);
      ${skin ? `
        vec2 tile = vec2(19.*u+v, 3.5*v + sin(19.*u)*.29);
        vec2 veins = abs(fract(vec2(tile.x+tile.y, tile.x-tile.y))-.5);
        float vein = smoothstep(.41,.5,max(veins.x,veins.y));
        outgoingLight = mix(vec3(.32,.62,.46), vec3(1.,1.23,1.05), max(vein,fold));
        diffuseColor.a *= .115 + .16*fold + .32*vein + .47*(1.-smoothstep(.01,.08,hem));
      ` : `
        outgoingLight = mix(vec3(.054,.002,.008),vec3(.298,.016,.026),fold);
        outgoingLight += vec3(.49,.26,.065) * (1.-smoothstep(.0,.028,abs(hem-.09))) * (.4+.6*fold);
      `}
      #include <opaque_fragment>
    `);
  };
  const mesh = new THREE.Mesh(geo, mat); mesh.userData.noBulletHoles = true; mesh.renderOrder = 2;
  return mesh;
}

export class XaFx {
  private readonly silk = sheet(false);
  private readonly shed = sheet(true);
  private readonly drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5),
    new THREE.MeshBasicMaterial({ color: 0x66ff28, fog: false }), 24);
  private readonly ripples = new THREE.InstancedMesh(new THREE.RingGeometry(0.974, 1, 80).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x89ffc2, transparent: true, depthWrite: false, opacity: 0.39 }), 5);

  constructor(private k: Khung) {
    for (const mesh of [this.drops, this.ripples]) {
      mesh.userData.noBulletHoles = true;
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 11);
      mesh.count = 0;
    }
    k.root.add(this.silk, this.shed, this.drops, this.ripples);
  }

  update(t: number, m2: number, m3: number, open: number, intro: number, dead: number, low: number, power: number) {
    const B = this.k.bone, fold = span(dead, 1.28, 2.33);
    const skin = span(m2, 0, 0.54) * (1 - span(m3, 0, 0.63)), silk = 1 - span(m2, 0, 0.65) + span(m3, 0.32, 0.98);
    for (const mesh of [this.silk, this.shed]) {
      const white = mesh === this.shed, strength = white ? skin : silk;
      mesh.visible = strength > 0.01;
      if (!mesh.visible) continue;
      mesh.material.opacity = strength * (1 - open * 0.74);
      const pos = mesh.geometry.getAttribute('position');
      let index = 0;
      for (const d of [-1, 1]) {
        const hood = B[d < 0 ? 'bL' : 'bR'];
        anchor.set(d * 1.69, -0.96, -0.15).multiply(hood.scale).applyQuaternion(hood.quaternion).add(hood.position);
        for (let i = 0; i <= N; i++) {
          const u = i / N, a = u * 6.62 - 0.32 * Math.sin(t * 2) + 0.84 * m3;
          const wave = Math.sin(u * 8.7 - t * 2.86 + d) * 0.21 * u;
          const r = 1.16 + 1.78 * Math.cos(u * 3.76) ** 2 + wave;
          const peel = span(u, 0, 0.21) * strength;
          let x = anchor.x + d * (u * (2.23 + wave) * strength);
          let y = anchor.y - u * (1.56 + 0.36 * m3) + wave + Math.sin(u * 7 + t) * u * 0.23;
          let z = anchor.z + u * (0.72 + d * 0.4) + 0.45 * wave;
          if (white) {
            x = mix(anchor.x, d * r * Math.cos(a) + 0.19, peel);
            z = mix(anchor.z, -0.56 - d * r * Math.sin(a), peel);
            y = anchor.y - u * (anchor.y - 0.51) + wave + 0.36 * Math.sin(a) * d * peel;
            x += d * (1 - strength) * 1.61 * u;
            y += m3 * 3.6 * u;
          }
          const width = (white ? 0.262 : 0.166) * (0.21 + Math.sin(u * 2.93)) * strength;
          for (let j = 0; j <= ACROSS; j++) {
            const f = j * 2 / ACROSS - 1, w = width * f;
            const curl = Math.sin(f * 5 + 2.6 * Math.sin(8 * u - t)) * width * 0.33;
            pos.setXYZ(index++, x + d * w * 0.62, Math.max(0.08, mix(y + w, 0.14 + curl, fold)), z + curl + fold * (w + u));
          }
        }
      }
      pos.needsUpdate = true;
    }

    // Gốc giọt bám hàm, trục rơi luôn thẳng đứng dù đầu nghiêng.
    let count = 0;
    const flow = (1 - span(dead, 0.38, 1.25)) * (1 - open) * (intro < 0 ? 1 : span(intro, 1.6, 2.67));
    if (flow > 0.02) {
      for (let i = -1; i <= 1; i++) {
        const bone = i ? B.head : B.jaw;
        if (i) p.set(i * 0.282, -0.792, -1.229);
        else p.set(0, -0.109, -1.326);
        p.applyQuaternion(bone.quaternion).add(bone.position);
        const age = (t * 1.57 + 1.33 + i * 0.29) % 1;
        const length = (i ? 0.105 : 0.42) * (0.57 + age * 0.57) * flow;
        const size = (i ? 0.019 : 0.037) * flow;
        for (let j = 0; j < 5; j++) {
          const u = j / 5, r = size * (1.45 - u);
          m.makeScale(r, length * 0.15, r).setPosition(p.x, p.y - u * length, p.z);
          this.drops.setMatrixAt(count++, m);
        }
        const y = p.y - length - 2.4 * age * age;
        if (y > 0.16) {
          m.makeScale(size, size * 2.4, size).setPosition(p.x, y, p.z);
          this.drops.setMatrixAt(count++, m);
        }
      }
    }
    this.drops.material.color.setRGB(0.19, 1.77 * power, 0.034);
    this.drops.count = count; this.drops.instanceMatrix.needsUpdate = true;
    const time = intro >= 0 ? intro : dead;
    count = 0;
    if (time > 0 && this.k.root.position.y + low < 0.2) {
      for (let i = 0; i < 5; i++) {
        const age = time - (intro >= 0 ? 0.16 : 1.55) - 0.31 * i;
        if (age <= 0 || age > 1.96) continue;
        const r = 0.48 + age * 1.95;
        m.makeScale(r, 1, r * 0.83).setPosition(intro >= 0 ? 0 : i < 2 ? -1.73 : 1.3, low + 0.186, intro >= 0 ? -1.7 : -3.15);
        this.ripples.setMatrixAt(count++, m);
      }
    }
    this.ripples.count = count; this.ripples.instanceMatrix.needsUpdate = true;
  }
}

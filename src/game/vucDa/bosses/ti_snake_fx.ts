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

/** Thân rắn lúc này: tâm và bán kính từng đốt, để lụa trượt trên da chứ không đâm qua. */
export interface ThanRan { p: readonly THREE.Vector3[]; r: ArrayLike<number> }
/** Khoảng hở ngoài mặt vảy: phần theo bán kính và phần cố định (m), đủ vượt vảy vểnh và đai vàng. */
const HO = 1.13, SAT = 0.05;
const cu = new THREE.Vector3(), moi = new THREE.Vector3(), buoc = new THREE.Vector3(), phap = new THREE.Vector3(), truc = new THREE.Vector3();
const gan: number[] = [], _w = new THREE.Vector3(), q = new THREE.Vector3(), AXES = ['x', 'y', 'z'] as const;

/** Đẩy `q` ra khỏi thân theo hướng xa trục đốt. `list`: các đốt cần xét; `day`: 0…1 phần khoảng hở đang áp. Trả về có chạm không, hướng ra ở `phap`. */
function neThan(q: THREE.Vector3, T: ThanRan, list: readonly number[] | null, day: number): boolean {
  let cham = false; const n = list ? list.length : T.p.length - 1;
  for (let k = 0; k < n; k++) {
    const i = list ? list[k] : k, a = T.p[i], b = T.p[i + 1]; truc.subVectors(b, a); const L = truc.lengthSq() || 1, f = Math.max(0, Math.min(1, (q.x - a.x) * truc.x / L + (q.y - a.y) * truc.y / L + (q.z - a.z) * truc.z / L));
    const x = q.x - a.x - truc.x * f, y = q.y - a.y - truc.y * f, z = q.z - a.z - truc.z * f, r = (mix(T.r[i], T.r[i + 1], f) * HO + SAT) * day, d = Math.hypot(x, y, z);
    if (d >= r) continue; cham = true; if (d < 1e-3) phap.set(0, 1, 0); else phap.set(x / d, y / d, z / d); q.addScaledVector(phap, r - d);
  }
  return cham;
}

export class XaFx {
  private readonly silk = sheet(false);
  private readonly shed = sheet(true);
  private readonly drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5),
    new THREE.MeshBasicMaterial({ color: 0x66ff28, fog: false }), 24);
  private readonly ripples = new THREE.InstancedMesh(new THREE.RingGeometry(0.974, 1, 80).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x89ffc2, transparent: true, depthWrite: false, opacity: 0.39 }), 5);

  /** Vải có đà: chỗ từng khúc lụa so với khuyên buộc ở khung trước và vận tốc của nó. Hình muốn có đổi phắt thì lụa vẫn bay sang từ từ. */
  private readonly vai = [new Float32Array((N + 1) * 12), new Float32Array((N + 1) * 12)];
  private luc = NaN;

  constructor(private k: Khung) {
    for (const mesh of [this.drops, this.ripples]) {
      mesh.userData.noBulletHoles = true;
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 11);
      mesh.count = 0;
    }
    k.root.add(this.silk, this.shed, this.drops, this.ripples);
  }

  /** `bo`: hướng khúc cổ lúc đang bò trong phim; `vuot`: lụa vuốt theo thân mấy phần (1 đang bò, 0 đứng), gốc hình đang cao hơn sàn `cao` mét. */
  update(t: number, m2: number, m3: number, open: number, intro: number, dead: number, power: number, than: ThanRan, bo: THREE.Quaternion, vuot: number, cao: number) {
    let san = 0.1; const dt = t - this.luc, lien = dt >= 0 && dt < 0.25; this.luc = t;
    const B = this.k.bone, fold = span(dead, 1.28, 2.33);
    const skin = span(m2, 0, 0.54) * (1 - span(m3, 0, 0.63)), silk = 1 - span(m2, 0, 0.65) + span(m3, 0.32, 0.98);
    for (const mesh of [this.silk, this.shed]) {
      const white = mesh === this.shed, strength = white ? skin : silk;
      mesh.visible = strength > 0.01;
      const vai = this.vai[+white]; if (!mesh.visible) { vai[0] = NaN; continue; }
      const moc = !lien || Number.isNaN(vai[0]); let o = 0;
      mesh.material.opacity = strength * (1 - open * 0.74);
      const pos = mesh.geometry.getAttribute('position');
      let index = 0;
      for (const d of [-1, 1]) {
        anchor.copy(B[d < 0 ? 'kL2' : 'kR2'].position);   // khuyên dưới cùng trên viền mang
        moi.copy(anchor); cu.copy(anchor); san = mix(0.1, Math.min(0.1, anchor.y + cao + 0.5), vuot) - cao;   // lặn xuống thì lụa chìm theo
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
          if (vuot > 0) { _w.set(mix(anchor.x, x, 0.3), mix(anchor.y, y, 1.9), z).sub(anchor).applyQuaternion(bo).add(anchor); x = mix(x, _w.x, vuot); y = mix(y, _w.y, vuot); z = mix(z, _w.z, vuot); }
          const width = (white ? 0.262 : 0.166) * (0.21 + Math.sin(u * 2.93)) * strength;
          // Đi từng bước theo hình muốn có; chạm thân thì trượt dọc mặt da, giữ nguyên độ dài dải
          const day = span(u, 0, 0.14); y = mix(y, 0.14, fold); z += fold * u;
          buoc.set(x, y, z).sub(cu); cu.set(x, y, z); const dai = buoc.length();
          if (i) {
            _w.copy(moi).add(buoc);
            if (neThan(_w, than, null, day)) { buoc.addScaledVector(phap, -buoc.dot(phap)); buoc.x += d * 0.012; buoc.y += 0.006; if (buoc.lengthSq() > 1e-8) buoc.setLength(dai); moi.add(buoc); for (let k = 0; k < 3 && neThan(moi, than, null, day); k++); } else moi.copy(_w);
          } else moi.copy(cu);
          moi.y = Math.max(san, moi.y);
          // Lò xo tắt dần quanh hình muốn có: gốc bám sát khuyên, đuôi trễ hơn
          const w2 = 2 / (0.05 + 0.2 * u), e = w2 * dt, giam = 1 / (1 + e + 0.48 * e * e + 0.235 * e * e * e); q.copy(moi).sub(anchor);
          for (const a of AXES) { const muon = q[a]; if (moc) { vai[o] = muon; vai[o + 3] = 0; } else { const lech = vai[o] - muon, g = (vai[o + 3] + w2 * lech) * dt; vai[o + 3] = (vai[o + 3] - w2 * g) * giam; vai[o] = muon + (lech + g) * giam; } q[a] = vai[o++]; }
          q.add(anchor);
          // Chạm thân thì trượt quanh mặt da từ phía đang ở, không chui qua sang bên kia: khung sau nối tiếp từ chỗ đã đẩy ra
          for (let k = 0; k < 2 && neThan(q, than, null, day); k++) { const v = vai[o] * phap.x + vai[o + 1] * phap.y + vai[o + 2] * phap.z; if (v < 0) { vai[o] -= v * phap.x; vai[o + 1] -= v * phap.y; vai[o + 2] -= v * phap.z; } }
          q.y = Math.max(san, q.y); vai[o - 3] = q.x - anchor.x; vai[o - 2] = q.y - anchor.y; vai[o - 1] = q.z - anchor.z; o += 3;
          gan.length = 0; for (let k = 0; k < than.p.length - 1; k++) if (q.distanceTo(than.p[k]) < than.r[k] * HO + 1.1) gan.push(k);
          for (let j = 0; j <= ACROSS; j++) {
            const f = j * 2 / ACROSS - 1, w = width * f;
            const curl = Math.sin(f * 5 + 2.6 * Math.sin(8 * u - t)) * width * 0.33;
            _w.set(q.x + d * w * 0.62, q.y + w * (1 - fold) + curl * fold, q.z + curl + fold * w); neThan(_w, than, gan, day); neThan(_w, than, gan, day);
            pos.setXYZ(index++, _w.x, Math.max(san - 0.02, _w.y), _w.z);
          }
        }
      }
      pos.needsUpdate = true;
    }

    // Gốc giọt bám hàm, trục rơi luôn thẳng đứng dù đầu nghiêng.
    let count = 0;
    const flow = (1 - span(dead, 0.38, 1.25)) * (1 - open) * (intro < 0 ? 1 : span(intro, 4.4, 4.9));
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
    const time = intro >= 0 ? 0 : dead;
    count = 0;
    if (time > 0) {
      for (let i = 0; i < 5; i++) {
        const age = time - 1.55 - 0.31 * i;
        if (age <= 0 || age > 1.96) continue;
        const r = 0.48 + age * 1.95;
        m.makeScale(r, 1, r * 0.83).setPosition(i < 2 ? -1.73 : 1.3, 0.186, -3.15);
        this.ripples.setMatrixAt(count++, m);
      }
    }
    this.ripples.count = count; this.ripples.instanceMatrix.needsUpdate = true;
  }
}

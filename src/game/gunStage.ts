import * as THREE from 'three';
import { fpModel, weaponFile } from './assets';
import { LIGHTING, viewModelEnvironment } from './graphics';
import { WEAPONS, type WeaponId } from './weapons';

/**
 * Bục xem súng của màn Bộ sưu tập (ui/gunGallery.ts): vẽ khẩu súng góc nhìn thứ nhất (bản nét nhất) đã bỏ tay, bằng chính bộ vẽ của game, rồi
 * chép sang canvas 2D của giao diện. Cảnh có đúng số đèn và ảnh môi trường của tay súng trong trận nên dùng lại shader đã biên dịch ở màn hình
 * chờ, đổi khẩu không khựng. Chỉ vẽ khi có thay đổi: đứng yên thì không tốn gì.
 */

/** Góc nhìn lúc mới chọn: nòng quay sang phải, hơi chếch về phía người xem. */
const HOME = { yaw: 1.2, pitch: 0.13 };
const VIEW = {
  fov: 24, /** Súng chiếm tối đa chừng này bề ngang, bề cao khung. */ fillX: 0.84, fillY: 0.66,
  zoom: [0.8, 4] as const, pitch: 1.35, /** Radian mỗi phần bề ngang khung khi kéo chuột. */ drag: 4.2,
  /** Vòng quay vào khi đổi khẩu: giây, và lệch bao nhiêu radian lúc bắt đầu. */ turn: 0.5, from: 0.9, /** Đà sau khi thả chuột tắt dần (1/giây). */ damp: 5.5,
};
/** Nền sau khẩu súng: màu gốc (khớp gunGallery.css) và độ sáng của quầng màu. */
const BACK = '#0e1217';

const BLIT_VERT = /* glsl */ 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BLIT_FRAG = /* glsl */ `
  uniform sampler2D map; uniform float gun; uniform vec3 back; uniform vec3 tint; varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * vec2(2.1, 2.3);
    float glow = max(0.0, 1.0 - dot(p, p)); glow *= glow;   // tắt hẳn trước mép khung nên không lộ hình chữ nhật
    vec3 bg = back + (tint * 0.3 + vec3(0.085, 0.09, 0.1)) * glow;
    bg += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;   // khử vệt chia bậc của quầng tối
    vec4 g = texture2D(map, vUv) * gun;
    gl_FragColor = vec4(g.a > 0.0 ? g.rgb / g.a : vec3(0.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor = vec4(mix(bg, gl_FragColor.rgb, min(1.0, g.a)), 1.0);
  }`;

interface Shown { root: THREE.Group; size: THREE.Vector3 }

export class GunStage {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(VIEW.fov, 1, 0.01, 50);
  private pivot = new THREE.Group();
  private blitScene = new THREE.Scene();
  private blitCam = new THREE.Camera();
  private blit: THREE.ShaderMaterial;
  private rt: THREE.WebGLRenderTarget | null = null;
  private made = new Map<WeaponId, Shown | null>();
  private shown: Shown | null = null;
  private yaw = HOME.yaw; private pitch = HOME.pitch; private zoom = 1; private pan = new THREE.Vector2();
  private spin = new THREE.Vector2();
  private held = false;
  /** Thời điểm bắt đầu vòng quay vào (ms), hoặc quay về góc đầu; 0: không quay. */
  private turnAt = 0; private turnFrom = { yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0 };
  private last = 0;
  private dirty = false;
  /** Bật khi màn đang mở. */
  active = false;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private canvas: HTMLCanvasElement) {
    const gain = 0.88 / LIGHTING.exposure;
    // Cùng LOẠI và SỐ đèn với cảnh tay súng (Game: trời + mặt trời, ViewModel: đèn lóe nòng) thì mới dùng lại được shader; độ mạnh và hướng tùy ý
    const sky = new THREE.HemisphereLight(0xfdf4e6, 0x5b5f68, 1.75 * gain), key = new THREE.DirectionalLight(0xffeeda, 2.3 * gain), rim = new THREE.PointLight(0x9fc4ff, 5 * gain, 0, 2);
    key.position.set(-1.2, 2, 2.4); rim.position.set(1.1, 0.7, -1.3);
    this.scene.add(sky, key, rim, this.pivot);
    this.blit = new THREE.ShaderMaterial({
      vertexShader: BLIT_VERT, fragmentShader: BLIT_FRAG, depthTest: false, depthWrite: false,
      uniforms: { map: { value: null }, gun: { value: 1 }, back: { value: new THREE.Color().setStyle(BACK, THREE.LinearSRGBColorSpace) }, tint: { value: new THREE.Color() } },
    });
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const quad = new THREE.Mesh(tri, this.blit); quad.frustumCulled = false;
    this.blitScene.add(quad);
  }

  /** Lấy khẩu súng ra khỏi mô hình tay cầm: bỏ tay, đặt thẳng, tâm ở gốc; súng đôi thì hai khẩu so le trước sau cho thấy đủ cả hai. */
  private model(id: WeaponId): Shown | null {
    if (this.made.has(id)) return this.made.get(id)!;
    const a = fpModel('police', id) ?? fpModel('thief', id);
    if (!a) return null;   // chưa tải xong: lần sau thử lại
    const file = weaponFile(id), root = new THREE.Group(), take = (name: string) => {
      const o = a.scene.getObjectByName(name);
      if (!o) return null;
      a.scene.updateMatrixWorld(true);
      const scale = o.getWorldScale(new THREE.Vector3());
      o.removeFromParent(); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.copy(scale);
      root.add(o);
      return o;
    };
    const right = take('Weapon_' + file), left = take(`Weapon_${file}_L`);
    if (!right) { this.made.set(id, null); return null; }
    const box = new THREE.Box3().setFromObject(right), size = box.getSize(new THREE.Vector3());
    if (left) { left.position.set(-size.x * 0.9, -size.y * 0.16, size.z * 0.52); right.position.set(size.x * 0.9, size.y * 0.16, -size.z * 0.52); }
    root.updateMatrixWorld(true);
    box.setFromObject(root); box.getSize(size);
    root.position.copy(box.getCenter(new THREE.Vector3())).negate();
    const shown = { root: new THREE.Group().add(root), size };
    this.made.set(id, shown);
    return shown;
  }

  /** Đổi khẩu đang xem. `tint`: màu quầng sáng phía sau. Trả về false nếu mô hình chưa tải xong. */
  show(id: WeaponId, tint: string, turn = true): boolean {
    const next = this.model(id);
    if (this.shown) this.pivot.remove(this.shown.root);
    this.shown = next;
    if (next) this.pivot.add(next.root);
    (this.blit.uniforms.tint.value as THREE.Color).setStyle(tint, THREE.LinearSRGBColorSpace);
    this.yaw = HOME.yaw; this.pitch = HOME.pitch; this.zoom = 1; this.pan.set(0, 0); this.spin.set(0, 0);
    this.turnAt = 0;
    if (turn && !this.calm.matches) { this.yaw -= VIEW.from; this.home(); }
    this.dirty = true;
    return !!next || WEAPONS[id].slot === 'bomb';
  }
  /** Quay êm về góc nhìn đầu. */
  home() {
    this.spin.set(0, 0);
    this.yaw = HOME.yaw + Math.atan2(Math.sin(this.yaw - HOME.yaw), Math.cos(this.yaw - HOME.yaw));   // về theo đường ngắn
    if (this.calm.matches) { this.yaw = HOME.yaw; this.pitch = HOME.pitch; this.zoom = 1; this.pan.set(0, 0); } else {
      this.turnFrom = { yaw: this.yaw, pitch: this.pitch, zoom: this.zoom, x: this.pan.x, y: this.pan.y };
      this.turnAt = performance.now();
    }
    this.dirty = true;
  }
  /** Kéo chuột: `dx`, `dy` tính theo phần bề ngang khung; `dt`: giây kể từ lần kéo trước, để tính đà. */
  drag(dx: number, dy: number, dt: number) {
    this.turnAt = 0;
    this.yaw += dx * VIEW.drag; this.pitch += dy * VIEW.drag;
    const k = Math.min(1, dt * 18), s = Math.max(dt, 0.004);
    this.spin.set(THREE.MathUtils.lerp(this.spin.x, (dx * VIEW.drag) / s, k), THREE.MathUtils.lerp(this.spin.y, (dy * VIEW.drag) / s, k));
    this.dirty = true;
  }
  hold(on: boolean, idle = false) { this.held = on; if (on || idle || this.calm.matches) this.spin.set(0, 0); this.dirty = true; }
  /** Phóng to quanh điểm đang trỏ (`x`, `y` từ −1 tới 1, lên và phải là dương). */
  zoomAt(steps: number, x: number, y: number) {
    this.turnAt = 0;
    const was = this.zoom, now = this.zoom = THREE.MathUtils.clamp(was * 1.16 ** steps, ...VIEW.zoom);
    this.pan.x += x * (1 / was - 1 / now); this.pan.y += y * (1 / was - 1 / now);
    const room = Math.max(0, 1 - 1 / now);
    this.pan.clampScalar(-room, room);
    this.dirty = true;
  }
  /** Khung đổi cỡ: vẽ lại. */
  refresh() { this.dirty = true; }

  private step(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.turnAt) {
      const t = Math.min(1, Math.max(0, (now - this.turnAt) / (VIEW.turn * 1000))), k = 1 - (1 - t) ** 3, f = this.turnFrom, L = THREE.MathUtils.lerp;
      this.yaw = L(f.yaw, HOME.yaw, k); this.pitch = L(f.pitch, HOME.pitch, k); this.zoom = L(f.zoom, 1, k); this.pan.set(L(f.x, 0, k), L(f.y, 0, k));
      if (t >= 1) this.turnAt = 0;
      this.dirty = true;
    } else if (!this.held && this.spin.lengthSq() > 0) {
      this.yaw += this.spin.x * dt; this.pitch += this.spin.y * dt;
      this.spin.multiplyScalar(Math.exp(-VIEW.damp * dt));
      if (this.spin.length() < 0.02) this.spin.set(0, 0);
      this.dirty = true;
    }
    this.pitch = THREE.MathUtils.clamp(this.pitch, -VIEW.pitch, VIEW.pitch);
  }

  /** Gọi cuối mỗi khung của game khi ở sảnh. `hdr`: hậu kỳ đang bật, tức shader tay súng được biên dịch cho bộ đệm tuyến tính. */
  paint(renderer: THREE.WebGLRenderer, hdr: boolean) {
    if (!this.active) return;
    this.step(performance.now());
    if (!this.dirty) return;
    const cv = this.canvas, dpr = Math.min(devicePixelRatio || 1, 2), src = renderer.domElement, cw = cv.clientWidth, ch = cv.clientHeight;
    if (cw < 8 || ch < 8 || renderer.getContext().isContextLost()) return;
    this.dirty = false;
    const k = Math.min(dpr, src.width / cw, src.height / ch), w = Math.floor(cw * k), h = Math.floor(ch * k);
    this.draw(renderer, hdr, w, h);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    cv.getContext('2d', { alpha: false })!.drawImage(src, 0, src.height - h, w, h, 0, 0, w, h);
  }

  /** Đích vẽ khẩu súng khi đồ họa có hậu kỳ. */
  private target(renderer: THREE.WebGLRenderer, w: number, h: number) {
    if (this.rt) { this.rt.setSize(w, h); return this.rt; }
    const ext = renderer.extensions, float = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float');
    return this.rt = new THREE.WebGLRenderTarget(w, h, { type: float ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 });
  }

  /**
   * Giao một lượt shader của mọi khẩu `ids` cho card dịch song song (mỗi khẩu một hoa văn, một shader). Chờ card xong rồi mới gọi
   * {@link warm}: vẽ thử ngay thì trình duyệt phải chờ từng cái một, sảnh đứng cả phút.
   */
  compile(renderer: THREE.WebGLRenderer, hdr: boolean, ids: readonly WeaponId[]) {
    const all = new THREE.Group();
    for (const id of ids) { const m = this.model(id); if (m && m !== this.shown) all.add(m.root); }
    this.scene.environment = viewModelEnvironment(renderer);
    this.pivot.add(all);
    const back = renderer.getRenderTarget();
    renderer.setRenderTarget(hdr ? this.target(renderer, 64, 36) : null);
    try { renderer.compile(this.scene, this.camera); } finally { renderer.setRenderTarget(back); this.pivot.remove(all); all.clear(); }
  }

  private draw(renderer: THREE.WebGLRenderer, hdr: boolean, w: number, h: number) {
    const s = this.shown, cam = this.camera, u = this.blit.uniforms;
    this.scene.environment = viewModelEnvironment(renderer);
    this.pivot.rotation.set(this.pitch, this.yaw, 0);
    cam.aspect = w / h;
    const ty = Math.tan((VIEW.fov * Math.PI) / 360), tx = ty * cam.aspect, size = s?.size ?? new THREE.Vector3(1, 1, 1);
    const dist = Math.max(size.z / 2 / (tx * VIEW.fillX), size.y / 2 / (ty * VIEW.fillY)) + size.x / 2;
    // Phóng to bằng cách thu góc nhìn (không tiến lại gần): nòng chĩa về phía người xem cũng không đâm qua ống kính
    cam.position.set(0, 0, dist); cam.near = Math.max(0.01, dist - size.length()); cam.far = dist + size.length() + 0.5;
    const t = ty * cam.near, zx = 1 / this.zoom;
    cam.projectionMatrix.makePerspective((this.pan.x - zx) * t * cam.aspect, (this.pan.x + zx) * t * cam.aspect, (this.pan.y + zx) * t, (this.pan.y - zx) * t, cam.near, cam.far);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

    const back = { rt: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), view: renderer.getViewport(new THREE.Vector4()) };
    const pr = renderer.getPixelRatio();
    if (hdr) {
      renderer.setRenderTarget(this.target(renderer, w, h));
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      if (s) renderer.render(this.scene, cam);
      renderer.setClearColor(back.color, back.alpha);
    }
    u.map.value = hdr ? this.rt!.texture : null; u.gun.value = hdr ? 1 : 0;
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, w / pr, h / pr);
    renderer.render(this.blitScene, this.blitCam);
    if (!hdr && s) { renderer.clearDepth(); renderer.render(this.scene, cam); }   // mức Thấp: tay súng trong trận cũng vẽ thẳng ra màn hình
    renderer.setViewport(back.view);
    renderer.setRenderTarget(back.rt);
  }

  /** Dựng sẵn mô hình và vẽ thử ở màn hình chờ, để lần mở đầu tiên và mỗi lần đổi khẩu không khựng. */
  warm(renderer: THREE.WebGLRenderer, hdr: boolean, id: WeaponId) {
    const was = this.shown;
    if (was) this.pivot.remove(was.root);
    this.shown = this.model(id);
    if (this.shown) { this.pivot.add(this.shown.root); this.draw(renderer, hdr, 64, 36); this.pivot.remove(this.shown.root); }
    this.shown = was;
    if (was) this.pivot.add(was.root);
  }

  /** Rời màn: thôi vẽ, trả bộ đệm vẽ. Mô hình chỉ mượn hình khối và vật liệu của tay súng nên giữ lại không tốn thêm bộ nhớ card. */
  sleep() {
    this.active = false; this.held = false; this.spin.set(0, 0); this.turnAt = 0;
    this.rt?.dispose(); this.rt = null;
    this.canvas.width = this.canvas.height = 1;
  }
}

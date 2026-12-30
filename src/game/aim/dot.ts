import * as THREE from 'three';

/** Chấm dẫn của bài ghìm súng: luôn hiện trên cùng, cỡ trên màn hình không đổi theo khoảng cách. */
export function guideDot(): THREE.Mesh {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 64;
  g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fillStyle = 'rgba(6, 18, 34, 0.85)'; g.fill();
  g.beginPath(); g.arc(32, 32, 20, 0, Math.PI * 2); g.fillStyle = '#2ea4ff'; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, name: 'aim-cham' }));
  m.renderOrder = 50; m.frustumCulled = false; m.userData.noBulletHoles = true; m.name = 'aim-cham';
  return m;
}
/** Đặt chấm theo hướng [ngang, dọc] nhìn từ máy quay. */
export function placeDot(m: THREE.Mesh, camera: THREE.PerspectiveCamera, [yaw, pitch]: [number, number]) {
  const D = 8, cp = Math.cos(pitch);
  m.position.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp).multiplyScalar(D).add(camera.position);
  m.quaternion.copy(camera.quaternion);
  m.scale.setScalar(D * Math.tan(camera.fov * Math.PI / 360) * 0.034);
}

import * as THREE from 'three';

/**
 * Vật vừa trong suốt vừa hai mặt chỉ vẽ một lượt. Mặc định three vẽ hai lượt (mặt sau rồi mặt trước) và mỗi lượt đặt
 * `needsUpdate`, tức là soạn lại tham số shader của vật đó ở MỌI khung hình: vây cá, phù hiệu tay áo, khói, vệt chiêu… có lúc
 * hơn 50 vật cùng hiện (đo 2026-12-30). Trong game này toàn là hình phẳng hoặc hình phát sáng nên một lượt nhìn như nhau.
 * Đặt ở lớp gốc để vật liệu tạo giữa trận cũng theo; phải nạp trước khi tạo vật liệu đầu tiên.
 */
Object.defineProperty(THREE.Material.prototype, 'forceSinglePass', { configurable: true, get: () => true, set: () => {} });

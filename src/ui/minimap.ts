import type { Character } from '../game/character';
import type { MapData } from '../world/mapData';
import type { NavGrid } from '../world/nav';
import { marks, ROOMS } from '../world/kheVong/layout';
import { drawBombIcon, forwardXZ, showBombCarrier } from './mapView';
import { minimapBridges } from './minimapBridge';
import { minimapCover } from './minimapCover';
import { barriers, openToWalls } from './minimapOpen';

const OUTLINE = '#172429';
export const SOLO_COLOR = '#50ebc5';
/** Khung và mũi hướng súng của chính mình trên cả hai bản đồ; đồng đội giữ màu phe. */
export const SELF_COLOR = '#ffffff';
const FLOOR = ['transparent', '#79797b', '#939395', '#68686c', '#4b5c68'];
/** Cầu bắc qua nước: mặt cầu sáng hơn bờ, lan can trắng hai bên, vạch ván ngang mỗi `every` mét. */
const BRIDGE_INK = { deck: '#a6a6a9', plank: 'rgba(52,58,64,.55)', every: 2 };
/** Vật che: cùng tông xám, sáng hơn sàn một chút, viền mảnh hơn viền tường (theo Valorant). */
const COVER_INK = { fill: '#8c8c90', edge: 'rgba(227,227,229,.75)', width: .5 };
export const MINIMAP_SIZE = 280;
/** Tam giác ánh nhìn dài chừng này trên khung minimap; bản đồ lớn chiếu xa bằng đúng số mét đó. */
export const VISION_PX = 46;
/** Chữ khu bom A, B, C trên cả hai bản đồ. */
export const SITE_INK = { fill: '#29292b', outline: 'rgba(253,248,194,.65)' };
/** Số góc xoay xét khi tìm tâm bản đồ. */
const TURNS = 360;
/** Nhà và khoảng trống nằm lọt giữa các lối đi: phủ tối mờ cho cảnh phía sau dịu đi, lối đi nổi lên (theo Valorant, người dùng 2027-01-02). Ngoài rìa bản đồ vẫn trong suốt. */
const HOLE_INK = 'rgba(16,20,24,.58)';
export const FRIEND_MARGIN = 14; // chừa chỗ cho mũi tên khi cầm bom

/** Lưới 1 m chung cho nét viền và tia nhìn. Ô 0 là khoảng trống, không tô nền. */
export interface MinimapFloor {
  origin: number;
  size: number;
  cells: Uint8Array;
  /** Cao độ mặt sàn thấp nhất đi tới được ở từng ô (m). */
  level?: Float32Array;
  /** Cao độ mặt sàn cao nhất đi tới được (m), và ô có nước lội được. */
  top?: Float32Array;
  wet?: Uint8Array;
  /** Đi thẳng được sang ô bên phải (1), ô bên dưới (2): bậc thang, dốc không bị nhận nhầm là vách. */
  linked?: Uint8Array;
}

/** Chỉ lấy mặt sàn nối tới điểm xuất phát. Lưới còn có đất bằng bên ngoài tường bao.
 * Duyệt theo nút để giữ cầu, hầm và đường một chiều ở đúng tầng, rồi mới chiếu xuống 2D. */
export function minimapFloor(map: Pick<MapData, 'id' | 'spawns' | 'radar' | 'boxes'>, nav: NavGrid): Required<MinimapFloor> {
  const { origin, n: size } = nav;
  const { nodeCell, nodeY, wet, edgeStart, edgeTo } = nav.save();
  const cells = new Uint8Array(size * size), level = new Float32Array(size * size).fill(Infinity), top = new Float32Array(size * size).fill(-Infinity);
  const seen = new Uint8Array(nodeCell.length), linked = new Uint8Array(size * size);
  const queue: number[] = [];
  const add = (u: number) => {
    if (u >= 0 && !seen[u]) { seen[u] = 1; queue.push(u); }
  };
  // Các sân của Vực Đá ngăn bởi cửa đóng, mỗi sân có điểm vào riêng.
  const spawns = map.id === 'khe_vong' ? ROOMS.flatMap(r => marks(r.id, 'P')) : [...map.spawns.attack, ...map.spawns.defend];
  for (const p of spawns) add(nav.nodeAt(nav.nearestFree(p.x, p.z, p.y), p.y));
  const levels = spawns.map(p => p.y ?? 0).sort((a, b) => a - b);
  const ground = levels[Math.floor(levels.length / 2)] ?? 0;
  for (let i = 0; i < queue.length; i++) {
    const u = queue[i], cell = nodeCell[u];
    level[cell] = Math.min(level[cell], nodeY[u]);
    top[cell] = Math.max(top[cell], nodeY[u]);
    if (nodeY[u] >= ground + 1.5) cells[cell] = 2;
    else if (!cells[cell]) cells[cell] = wet[cell] ? 4 : 1;
    for (let e = edgeStart[u]; e < edgeStart[u + 1]; e++) {
      add(edgeTo[e]);
      const to = nodeCell[edgeTo[e]], step = Math.abs(to - cell);
      if (step === 1) linked[Math.min(cell, to)] |= 1; else if (step === size) linked[Math.min(cell, to)] |= 2;
    }
  }
  for (const r of map.radar?.covered ?? []) {
    const x0 = Math.max(0, Math.round(r.minX - origin)), x1 = Math.min(size, Math.round(r.maxX - origin));
    const z0 = Math.max(0, Math.round(r.minZ - origin)), z1 = Math.min(size, Math.round(r.maxZ - origin));
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      if (cells[z * size + x] === 1) cells[z * size + x] = 3;
    }
  }
  const floor = { origin, size, cells, level, top, wet: Uint8Array.from(wet), linked };
  openToWalls(floor, map.boxes);
  return floor;
}

/**
 * Tâm và bán kính cố định khi xoay để đồng đội cuối đường vẫn ở đúng vị trí. Tâm là điểm Steiner của hình bao: xoay góc nào
 * thì hai bên cũng cách vòng tròn gần bằng nhau; lấy giữa khung chữ nhật thì chỉ cân lúc không xoay (người dùng 2027-01-02).
 */
export function minimapBounds({ cells, size, origin }: MinimapFloor) {
  const ends: [number, number][] = [];   // hai đầu từng hàng ô là đủ dựng hình bao
  for (let row = 0; row < size; row++) {
    const at = row * size;
    let first = 0, last = size - 1;
    while (first < size && !cells[at + first]) first++;
    if (first === size) continue;
    while (!cells[at + last]) last--;
    ends.push([first, row], [first, row + 1], [last + 1, row], [last + 1, row + 1]);
  }
  let x = ends.length ? 0 : size / 2, z = x;
  for (let i = 0; i < TURNS && ends.length; i++) {
    const c = Math.cos(i / TURNS * 2 * Math.PI), s = Math.sin(i / TURNS * 2 * Math.PI);
    let reach = -Infinity;
    for (const [px, pz] of ends) reach = Math.max(reach, px * c + pz * s);
    x += reach * c * 2 / TURNS; z += reach * s * 2 / TURNS;
  }
  let r2 = 0;
  for (let i = 0; i < cells.length; i++) if (cells[i]) {
    const dx = Math.abs(i % size + .5 - x) + .5, dz = Math.abs(Math.floor(i / size) + .5 - z) + .5;
    r2 = Math.max(r2, dx * dx + dz * dz);
  }
  return { x: origin + x, z: origin + z, radius: Math.sqrt(r2) || size / 2 };
}

/** Ô trống bị lối đi và vật che vây kín: không ra được tới mép lưới. */
export function minimapHoles(size: number, filled: (i: number) => boolean): Uint8Array {
  const holes = new Uint8Array(size * size).fill(1), queue: number[] = [];
  const visit = (i: number) => { if (holes[i] && !filled(i)) { holes[i] = 0; queue.push(i); } };
  for (let k = 0; k < size; k++) { visit(k); visit((size - 1) * size + k); visit(k * size); visit(k * size + size - 1); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], x = i % size;
    if (x) visit(i - 1);
    if (x < size - 1) visit(i + 1);
    if (i >= size) visit(i - size);
    if (i < size * (size - 1)) visit(i + size);
  }
  for (let i = 0; i < holes.length; i++) if (filled(i)) holes[i] = 0;
  return holes;
}

const line = (p: Path2D, x0: number, z0: number, x1: number, z1: number) => { p.moveTo(x0, z0); p.lineTo(x1, z1); };

/** Chỉ dựng khi đổi bản đồ. Vẽ liền các ô cùng loại để không lộ lưới khi xoay. */
export function buildMinimap(map: MapData, nav: NavGrid) {
  const floor = minimapFloor(map, nav);
  const bounds = minimapBounds(floor);
  const fit = (MINIMAP_SIZE / 2 - FRIEND_MARGIN) / bounds.radius;
  const scale = Math.min(fit, (map.radarZoom ?? Infinity) * MINIMAP_SIZE / 200);
  const { cells, size, origin } = floor;
  const canvas = document.createElement('canvas');
  const px = 6;
  canvas.width = canvas.height = size * px;
  const g = canvas.getContext('2d')!;
  g.scale(px, px);
  const cover = minimapCover(floor, map.boxes), { deck, bridges } = minimapBridges(floor);
  // edge: viền ngoài; wall: vách, lan can nằm giữa hai ô đều có hình; thin: viền vật che
  const edge = new Path2D(), wall = new Path2D(), thin = new Path2D();
  // 0: trong suốt, 1: lối đi, 2: vật che (cả vật đứng giữa mặt cầu)
  const kind = (x: number, z: number) => { const i = z * size + x; return x < 0 || z < 0 || x >= size || z >= size ? 0 : deck[i] === 2 ? 2 : cells[i] ? 1 : cover[i] ? 2 : 0; };
  /** Cạnh giữa mặt cầu và mặt nước: lan can. */
  const rail = (a: number, b: number) => (deck[a] === 1 && !deck[b] && cells[b] === 4) || (deck[b] === 1 && !deck[a] && cells[a] === 4);
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const here = kind(x, z);
    const i = z * size + x;
    if (here) { g.fillStyle = here === 2 ? COVER_INK.fill : deck[i] ? BRIDGE_INK.deck : FLOOR[cells[i]]; g.fillRect(x, z, 1, 1); }
    // Mỗi cạnh chung chỉ xét một lần: viền đậm giáp chỗ trong suốt, viền mảnh quanh vật che
    for (const [dx, dz] of [[1, 0], [0, 1]]) {
      const next = kind(x + dx, z + dz);
      if (here !== next || (here && rail(i, i + dx + dz * size))) line(here && next ? (here !== next ? thin : wall) : edge, x + dx, z + dz, x + 1, z + 1);
    }
    if (here && !x) line(edge, 0, z, 0, z + 1);
    if (here && !z) line(edge, x, 0, x + 1, 0);
  }
  for (const { c, down, tall } of barriers(floor, map.boxes)) {
    const x = c % size, z = Math.floor(c / size);
    if (deck[c] !== 2 && deck[c + (down ? size : 1)] !== 2) line(tall ? wall : thin, x + (down ? 0 : 1), z + (down ? 1 : 0), x + 1, z + 1);
  }
  const planks = new Path2D();
  for (const b of bridges) for (let z = b.minZ; z < b.maxZ; z++) for (let x = b.minX; x < b.maxX; x++) {
    if (deck[z * size + x] !== 1 || ((b.alongZ ? z - b.minZ : x - b.minX) % BRIDGE_INK.every)) continue;
    if (b.alongZ) line(planks, x, z + .5, x + 1, z + .5); else line(planks, x + .5, z, x + .5, z + 1);
  }
  g.lineCap = 'butt'; g.strokeStyle = BRIDGE_INK.plank; g.lineWidth = .45; g.stroke(planks);
  g.globalCompositeOperation = 'source-atop';
  if (!map.bombless) for (const k of map.sites) {
    const r = map.bombsites[k];
    g.fillStyle = 'rgba(239,224,130,.38)';
    g.fillRect(r.minX - origin, r.minZ - origin, r.maxX - r.minX, r.maxZ - r.minZ);
  }
  const width = map.id === 'khe_vong' ? .54 : 1.42 / scale;
  g.lineCap = 'square';
  g.strokeStyle = COVER_INK.edge; g.lineWidth = width * COVER_INK.width; g.stroke(thin);
  g.strokeStyle = '#e3e3e5'; g.lineWidth = width; g.stroke(wall);
  // Từ đây vẽ xuống dưới hình đã có: viền ngoài chỉ ló ra phía nhà nên khe hẹp giữ đủ bề rộng (người dùng 2027-01-02: lối giữa sang B Phố Biển nhìn như không có)
  g.globalCompositeOperation = 'destination-over';
  g.lineWidth = width * 2; g.stroke(edge);
  const holes = minimapHoles(size, (i) => !!cells[i] || !!cover[i]), dim = new Path2D();
  for (let i = 0; i < holes.length; i++) if (holes[i]) dim.rect(i % size, Math.floor(i / size), 1, 1);
  g.fillStyle = HOLE_INK; g.fill(dim);
  return { floor, canvas, frame: { x: bounds.x, z: bounds.z, scale, radius: bounds.radius } };
}

/** Bắn tia theo hướng mặt và độ lệch ngang. Độ dài đo dọc trục nhìn để đáy nón luôn thẳng. */
export function viewDepth(floor: MinimapFloor, x: number, z: number, dx: number, dz: number, range: number) {
  x -= floor.origin;
  z -= floor.origin;
  // DDA: chỉ xét điểm cắt mép ô tiếp theo, không nhảy qua góc tường mỏng.
  let col = Math.floor(x), row = Math.floor(z);
  const stepX = Math.sign(dx), stepZ = Math.sign(dz);
  const deltaX = Math.abs(1 / dx), deltaZ = Math.abs(1 / dz);
  let nextX = dx ? (dx > 0 ? col + 1 - x : x - col) * deltaX : Infinity;
  let nextZ = dz ? (dz > 0 ? row + 1 - z : z - row) * deltaZ : Infinity;
  while (nextX < range || nextZ < range) {
    const d = Math.min(nextX, nextZ);
    if (nextX === d) { col += stepX; nextX += deltaX; }
    if (nextZ === d) { row += stepZ; nextZ += deltaZ; }
    if (col < 0 || col >= floor.size || row < 0 || row >= floor.size || !floor.cells[row * floor.size + col]) return d;
  }
  return range;
}

/** Vẽ dưới các dấu người, trong hệ tọa độ thế giới đã xoay cùng nền. */
export function drawVision(g: CanvasRenderingContext2D, floor: MinimapFloor, pos: { x: number; z: number }, yaw: number, range: number) {
  const { x, z } = pos, f = forwardXZ(yaw);
  g.beginPath();
  g.moveTo(x, z);
  for (let ray = -24; ray <= 24; ray++) {
    const lateral = ray / 32; // ±37°
    const dx = f.x - lateral * f.z, dz = f.z + lateral * f.x;
    const depth = viewDepth(floor, x, z, dx, dz, range);
    g.lineTo(x + dx * depth, z + dz * depth);
  }
  g.closePath();
  const light = g.createLinearGradient(x, z, x + f.x * range, z + f.z * range);
  light.addColorStop(0, 'rgba(255,255,255,.78)');
  light.addColorStop(.55, 'rgba(255,255,255,.46)');
  light.addColorStop(1, 'rgba(255,255,255,.12)');
  g.fillStyle = light;
  g.fill();
}

/** Nền của minimap và bản đồ lớn, vẽ trong hệ tọa độ thế giới đã xoay. Ánh nhìn chỉ phủ trên lối đi. Gọi khi khung vẽ còn trống. */
export function drawGround(g: CanvasRenderingContext2D, { floor, canvas }: Pick<ReturnType<typeof buildMinimap>, 'floor' | 'canvas'>, lookers: readonly { pos: { x: number; z: number }; yaw: number }[], range: number) {
  g.globalAlpha = .93;
  g.drawImage(canvas, floor.origin, floor.origin, floor.size, floor.size);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-atop';
  for (const c of lookers) drawVision(g, floor, c.pos, c.yaw, range);
  g.globalCompositeOperation = 'source-over';
}

/** Địch đã lộ và chấm của lựu mồi có cùng kiểu, không lộ hướng súng. */
export function drawContact(g: CanvasRenderingContext2D, x: number, y: number, color: string) {
  g.fillStyle = color;
  g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = OUTLINE; g.lineWidth = 1.5; g.stroke();
}

/** Bản thân và đồng đội dùng chung chân dung tròn và mũi chỉ hướng súng. */
export function drawFriendly(g: CanvasRenderingContext2D, c: Character, me: Character, x: number, y: number, viewYaw: number, color: string, portrait?: HTMLImageElement) {
  const bomb = showBombCarrier(c, me);
  g.save();
  g.translate(x, y);
  if (bomb) drawBombIcon(g, 0, 0, 4.6, 'carried', viewYaw);
  else {
    g.beginPath(); g.arc(0, 0, 4.7, 0, Math.PI * 2);
    g.fillStyle = OUTLINE; g.fill();
    if (portrait?.complete && portrait.naturalWidth) {
      g.save(); g.clip(); g.drawImage(portrait, -5, -5, 10, 12); g.restore();
    }
    g.strokeStyle = OUTLINE; g.lineWidth = 3; g.stroke();
    g.strokeStyle = color; g.lineWidth = 1.8; g.stroke();
  }
  g.rotate(c === me ? 0 : viewYaw - c.yaw);
  g.lineJoin = 'round';
  g.beginPath();
  const offset = bomb ? 8 : 5;
  g.moveTo(0, -offset - 6); g.lineTo(3.6, -offset); g.lineTo(0, -offset - 1); g.lineTo(-3.6, -offset);
  g.closePath();
  g.strokeStyle = OUTLINE; g.lineWidth = 1.8; g.stroke();
  g.fillStyle = color; g.fill();
  g.restore();
}

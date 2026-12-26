import type { MapId } from './mapData';
import { leafTexture, pineTexture } from './coLang/leaves';
import { skin3 } from './coLang/skins';
import { atlas } from './coLang/textures';
import { boardTexture, markTexture } from './kheVong/atlas';
import { material as mineMaterial, CRETE, GRIT, IRON, SOIL, TIN, WOOD } from './kheVong/parts';
import { cliffMaterials } from './kheVong/rockTextures';
import { foliageMap } from './saPa/foliage';
import { coverMap, skin } from './saPa/skins';

/**
 * Vẽ trước ảnh bề mặt của các bản đồ dựng bằng mã, mỗi bước một ảnh. Ảnh nào cũng có kho dùng lại theo tên,
 * nên lúc dựng hình chỉ việc lấy ra: việc dồn cục ~1 giây được chia thành nhiều bước ngắn giữa các khung hình.
 * Thiếu một ảnh ở đây không sai hình, chỉ là ảnh đó được vẽ lúc dựng.
 */
const STEPS: Partial<Record<MapId, (() => unknown)[]>> = {
  co_lang: [
    ...(['ashlar', 'block', 'slab', 'vo', 'lime', 'court', 'turf', 'floor', 'chest', 'son', 'tile', 'clay', 'verdigris', 'bark'] as const).map((id) => () => skin3(id)),
    leafTexture, pineTexture, atlas,
  ],
  sa_pa: [
    ...(['paving', 'dirt', 'snow', 'rock', 'stone', 'clay', 'planks', 'tiles', 'ceramic', 'straw', 'bark', 'burlap'] as const).map((id) => () => skin(id)),
    coverMap, foliageMap,
  ],
  khe_vong: [
    ...(['stone', 'dirt', 'granite', SOIL, GRIT, CRETE, TIN, IRON, WOOD] as const).map((l) => () => mineMaterial(l)),
    boardTexture, markTexture, cliffMaterials,
  ],
};

/** Các bước vẽ ảnh bề mặt của bản đồ này (rỗng với bản đồ lấy hình từ .glb). */
export const skinSteps = (id: MapId): readonly (() => unknown)[] => STEPS[id] ?? [];

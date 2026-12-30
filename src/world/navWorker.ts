/** Luồng phụ: tính lưới đường đi của một bản đồ rồi gửi về (navWarm.ts). */
import { computeNav } from './mapAuto';
import type { MapId } from './mapData';

self.onmessage = (e: MessageEvent<MapId>) => self.postMessage(computeNav(e.data));

/**
 * Tải và chuẩn bị đúng một trận (người dùng 2026-12-31: vào game chỉ tải sảnh, chơi chế độ nào mới tải chế độ đó, tải xong thì
 * trong trận phải mượt). Hai chặng: tải file song song, rồi dựng bản đồ + chạy nháp (Game.readyMatch). Lần chơi sau của cùng
 * chế độ và bản đồ bỏ qua cả hai. Màn hình che phía trên: src/ui/matchLoading.ts.
 */
import type { MapId } from '../world/mapData';
import { photosReady, releasePhotos } from '../world/kheVong/skins';
import { navReady, warmNavs } from '../world/navWarm';
import { loadCreatures, loadMapModel, loadMatchAssets, mapReady, setHeavyRest } from './assets';
import type { AimConfig } from './aim/config';
import type { Game, OnlineMode } from './game';
import { tierOf } from './vucDa/config';
import { CREATURE_FILES } from './vucDa/lines';
import type { RestNote } from '../ui/restNote';
import { Ahead, fetchRest, mayFetchAhead } from './prepareAhead';

export type MatchKind = 'bomb' | 'deathmatch' | 'gungame' | 'teamdeathmatch' | 'infection' | 'vucda' | 'aim';
export const KIND_OF: Record<OnlineMode, MatchKind> = { bomb: 'bomb', dm: 'deathmatch', gg: 'gungame', tdm: 'teamdeathmatch', inf: 'infection', vd: 'vucda' };

/** Không nhận thêm dữ liệu chừng này (ms) thì coi là kẹt mạng, mời thử lại. */
const STUCK = 45_000;
/** Vượt ải: chờ ảnh đất, đá tối đa chừng này (ms), quá thì vào trận với vách trơn, ảnh hiện dần. */
const PHOTO_WAIT = 8000;
/** Tải file xong thì thanh tiến độ tới đâu; phần còn lại là dựng và chạy nháp. */
const FILES = 0.5;

export type Show = (text: string, k: number) => void;
/** Một nhóm file: `mb` là cỡ ước chừng, để thanh tiến độ chạy đều theo dung lượng. */
interface Part { text: string; mb: number; run: (onProgress: (k: number) => void) => Promise<unknown> }

/** Những nhóm file mà chế độ `kind` ở bản đồ `map` cần tới. */
export function partsOf(kind: MatchKind, map: MapId, mapName: string, audio: Pick<Game['audio'], 'preloadGuns' | 'preloadCries'>): Part[] {
  const parts: Part[] = [
    { text: `Đang tải bản đồ ${mapName}`, mb: 14, run: async (on) => { await loadMapModel(map, on); if (!mapReady(map)) throw new Error('Không tải được bản đồ'); } },
    { text: 'Đang tải súng', mb: 22, run: loadMatchAssets },
    { text: 'Đang tải âm thanh', mb: 1, run: () => audio.preloadGuns() },
  ];
  if (kind === 'infection') parts.push({ text: 'Đang tải quái vật', mb: 27, run: loadCreatures });
  if (kind === 'vucda') parts.push({ text: 'Đang tải tiếng quái vật', mb: 3, run: () => audio.preloadCries(CREATURE_FILES) });
  return parts;
}

/** Tải mọi nhóm cùng lúc; dòng chữ theo nhóm nặng nhất còn dở. Lỗi mạng hoặc kẹt quá {@link STUCK} thì ném lỗi. */
export async function loadParts(parts: readonly Part[], show: Show, stuckMs = STUCK): Promise<void> {
  const got = parts.map(() => 0), total = parts.reduce((s, p) => s + p.mb, 0);
  let movedAt = performance.now(), over = false;   // over: đã xong hoặc đã báo lỗi, nhóm tải dở không được ghi đè dòng chữ nữa
  const paint = () => {
    if (over) return;
    const left = parts.map((p, i) => ({ p, rest: p.mb * (1 - got[i]) })).sort((a, b) => b.rest - a.rest)[0];
    show(left.p.text, parts.reduce((s, p, i) => s + p.mb * got[i], 0) / total);
  };
  const on = (i: number, k: number) => { if (k <= got[i]) return; got[i] = k; movedAt = performance.now(); paint(); };
  let watch: ReturnType<typeof setInterval> | undefined;
  const stuck = new Promise<never>((_, reject) => { watch = setInterval(() => { if (performance.now() - movedAt > stuckMs) reject(new Error('Mạng đang quá chậm')); }, 500); });
  paint();
  try { await Promise.race([Promise.all(parts.map((p, i) => p.run((k) => on(i, k)).then(() => on(i, 1)))), stuck]); } finally { over = true; clearInterval(watch); }
}

/** Vào trận chơi đơn của chế độ `kind`; cũng là hàm chạy nháp ở màn hình tải (cả khi sắp chơi online). */
export function startSolo(game: Game, kind: MatchKind, map: MapId, aim: AimConfig) {
  switch (kind) {
    case 'aim': game.startAim(aim); break;
    case 'gungame': game.startGunGame(map); break;
    case 'teamdeathmatch': game.startTeamDeathmatch(map); break;
    case 'infection': game.startInfection(map); break;
    case 'vucda': game.startVucDa(tierOf(game.settings.difficulty), map); break;
    case 'deathmatch': game.startDeathmatch(map); break;
    case 'bomb': game.settings.map = map; game.startMatch(); break;
  }
}

/** Chế độ dùng ảnh bề mặt chụp thật (src/world/kheVong/skins.ts). */
const PHOTO_KINDS: readonly MatchKind[] = ['aim', 'vucda'];
const photos = () => Promise.race([photosReady(), new Promise<void>((r) => setTimeout(r, PHOTO_WAIT))]);

/** Lượt chuẩn bị đang chạy: lượt sau chờ lượt trước dừng hẳn, hai trận không dựng chồng lên nhau. */
let line: Promise<unknown> = Promise.resolve();
/**
 * Chuẩn bị trận. `alive()` trả false (người chơi đã bỏ, phòng đã đóng) thì dừng ở chặng kế. Ném lỗi khi không tải được file;
 * gọi lại thì chỉ tải phần còn thiếu.
 */
export function prepareMatch(game: Game, kind: MatchKind, map: MapId, mapName: string, aim: AimConfig, show: Show, alive: () => boolean): Promise<void> {
  const job = line.then(async () => {
    // Đang chuẩn bị trước ở sảnh: đúng bản đồ này thì giục làm nốt, bản đồ khác thì dừng lại
    if (ahead) {
      const a = ahead;
      if (a.map === map) a.hurry((k) => show('Đang dựng bản đồ', FILES * k)); else a.stop();
      await a.done;
    }
    if (!alive() || game.matchReadied(kind, map)) return;
    if (PHOTO_KINDS.includes(kind)) releasePhotos();
    warmNavs([map]);   // lưới đường đi tính ở luồng phụ, song song với việc tải
    await loadParts(partsOf(kind, map, mapName, game.audio), (text, k) => show(text, k * FILES));
    if (!alive()) return;
    show('Đang dựng bản đồ', FILES);
    await navReady(map);
    if (kind === 'aim') await photos();   // bãi Luyện aim dựng từ lúc ở sảnh, ảnh phải có trước lượt chạy nháp
    if (!alive()) return;
    await game.readyMatch(kind, map, () => startSolo(game, kind, map, aim), (k) => show(k < 0.6 ? 'Đang dựng bản đồ' : 'Đang chuẩn bị trận', FILES + (1 - FILES) * 0.98 * k));
    // Ảnh đất, đá được gọi tới lúc dựng bản đồ: chờ về đủ kẻo vào trận thấy vách trơn rồi mới hiện vân
    if (kind === 'vucda') await photos();
  });
  line = job.catch(() => { /* lượt sau vẫn chạy */ });
  return job;
}

/** Lượt chuẩn bị trước đang chạy ở sảnh (nếu có). */
let ahead: Ahead | null = null;
/** `name`: tên bản đồ (màn hình tải); `label`: tên người chơi đang chọn (bản đồ ở Đặt lõi, chế độ ở phần khác). */
export interface Wish { kind: MatchKind; map: MapId; name: string; label: string }
/** Trận đang chọn phải đứng yên chừng này (ms) mới bắt đầu chuẩn bị (người chơi còn lướt qua các chế độ). */
const SETTLE = 800;
/** Tải hỏng thì chừng này (ms) sau mới thử lại. */
const RETRY = 30_000;

/**
 * Ở sảnh: chuẩn bị trước trận `wish()` đang chọn mỗi khi người chơi ngơi tay, xong thì tải nốt file các chế độ khác (`root`: gốc
 * trang có manifest.json; null: launcher, đã có đủ file). `wish` trả null khi đang vào trận, đang ở phòng online.
 */
export function watchAhead(game: Game, wish: () => Wish | null, idle: () => number, root: URL | null, weak: boolean, note: RestNote = () => {}) {
  const did = new Set<string>();
  let last = '', since = 0, notBefore = 0, rest = !root;
  setInterval(() => {
    const now = performance.now();
    if (ahead || game.running || document.hidden || now < notBefore || !mayFetchAhead()) return;
    const w = wish();
    if (!w) { last = ''; return; }
    const key = `${w.kind}|${w.map}|${game.settings.quality}`;
    if (key !== last) { last = key; since = now; return; }
    if (now - since < SETTLE || idle() < SETTLE) return;
    if (!did.has(key) && !game.matchReadied(w.kind, w.map)) {
      const a: Ahead = ahead = new Ahead(w.map, idle, async (pause, step) => {
        const tell = (k: number) => { step(k); note(w.label, Math.min(k, 0.99)); };
        warmNavs([w.map]);
        // Bị gọi dừng thì mô hình đang tải dở vẫn làm cho xong, không tính là tải hỏng
        setHeavyRest(() => pause(true).catch(() => {}));
        await loadParts(partsOf(w.kind, w.map, w.name, game.audio), (_, k) => tell(k * 0.3));
        // Máy yếu: chỉ tải file, phần dựng để lúc bấm vào trận (làm ở sảnh thì sảnh giật)
        if (weak && !a.rushing) return;
        await navReady(w.map);
        await game.prepareAhead(w.map, { rest: pause, rushing: () => a.rushing }, (k) => tell(0.3 + 0.7 * k));
      });
      void a.done.then((ok) => { ahead = null; setHeavyRest(); note(null); if (ok) { did.add(key); performance.mark('tran-san-sang'); } else notBefore = performance.now() + (a.stopped ? 0 : RETRY); });
      return;
    }
    if (!rest && root) { rest = true; void fetchRest(root, () => {
        const free = !game.running && !ahead && !!wish();
        if (!free) note(null);   // đang nghỉ (trong phòng online…): không để ô đứng im một chỗ
        return free;
      }, (k) => note('các chế độ khác', k)); }
  }, 300);
}

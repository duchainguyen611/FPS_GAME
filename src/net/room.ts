import Peer, { type DataConnection } from 'peerjs';

/**
 * Phòng chơi online kiểu "phòng bạn bè": một người tạo phòng (máy chủ phòng chạy trận đấu), những người khác
 * vào bằng mã phòng. Kết nối thẳng giữa các máy qua WebRTC (PeerJS); máy chủ PeerJS công cộng chỉ dùng để
 * các máy tìm thấy nhau lúc vào phòng.
 */

/** Đổi khi giao thức mạng thay đổi: máy khác phiên bản không vào chung phòng được. */
export const NET_VERSION = 11;
const PREFIX = 'diemnong-p1-';
/** Mã phòng: bỏ các chữ dễ nhầm (0/O, 1/I/L). */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function makeCode(len = 5) {
  let s = '';
  for (let i = 0; i < len; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}

/** Chuẩn hoá mã người chơi gõ: chữ hoa, bỏ khoảng trắng / gạch. */
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

function errText(e: unknown): string {
  const type = (e as { type?: string })?.type;
  if (type === 'peer-unavailable') return 'Không tìm thấy phòng (sai mã hoặc phòng đã đóng)';
  if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') return 'Không kết nối được máy chủ tìm phòng — kiểm tra mạng';
  if (type === 'browser-incompatible') return 'Trình duyệt không hỗ trợ chơi online (WebRTC)';
  return (e as Error)?.message || String(e);
}

function openPeer(id?: string): Promise<Peer> {
  return new Promise((resolve, reject) => {
    const peer = id ? new Peer(id, { debug: 1 }) : new Peer({ debug: 1 });
    const timer = setTimeout(() => { peer.destroy(); reject(new Error('Hết thời gian kết nối máy chủ tìm phòng')); }, 12000);
    peer.once('open', () => { clearTimeout(timer); resolve(peer); });
    peer.once('error', (e) => { clearTimeout(timer); peer.destroy(); reject(e); });
  });
}

/** Máy chủ phòng. */
export class HostRoom {
  readonly conns = new Map<string, DataConnection>();
  onJoin: (key: string) => void = () => {};
  onMessage: (key: string, msg: any) => void = () => {};
  onLeave: (key: string) => void = () => {};
  /** Mất kết nối tới máy chủ tìm phòng (người mới không vào được nữa, người đang chơi vẫn chơi tiếp). */
  onLostSignal: () => void = () => {};

  private constructor(private peer: Peer, readonly code: string) {
    peer.on('connection', (conn) => {
      conn.on('open', () => {
        this.conns.set(conn.peer, conn);
        this.onJoin(conn.peer);
      });
      conn.on('data', (d) => this.onMessage(conn.peer, d));
      const gone = () => {
        if (this.conns.get(conn.peer) !== conn) return;
        this.conns.delete(conn.peer);
        this.onLeave(conn.peer);
      };
      conn.on('close', gone);
      conn.on('error', gone);
    });
    peer.on('disconnected', () => { this.onLostSignal(); try { peer.reconnect(); } catch { /* bỏ qua */ } });
  }

  /** Tạo phòng với mã ngẫu nhiên (trùng mã thì thử mã khác). */
  static async create(): Promise<HostRoom> {
    let last: unknown = null;
    for (let i = 0; i < 4; i++) {
      const code = makeCode();
      try {
        const peer = await openPeer(PREFIX + code);
        return new HostRoom(peer, code);
      } catch (e) {
        last = e;
        if ((e as { type?: string })?.type !== 'unavailable-id') break;
      }
    }
    throw new Error(errText(last));
  }

  send(key: string, msg: unknown) {
    const c = this.conns.get(key);
    if (c?.open) c.send(msg);
  }

  broadcast(msg: unknown) {
    for (const c of this.conns.values()) if (c.open) c.send(msg);
  }

  kick(key: string) { this.conns.get(key)?.close(); }

  close() {
    for (const c of this.conns.values()) c.close();
    this.conns.clear();
    this.peer.destroy();
  }
}

/** Người vào phòng. */
export class ClientRoom {
  onMessage: (msg: any) => void = () => {};
  onClose: () => void = () => {};
  private closed = false;

  private constructor(private peer: Peer, private conn: DataConnection) {
    conn.on('data', (d) => this.onMessage(d));
    const gone = () => { if (this.closed) return; this.closed = true; this.onClose(); };
    conn.on('close', gone);
    conn.on('error', gone);
  }

  static async join(code: string): Promise<ClientRoom> {
    let peer: Peer;
    try { peer = await openPeer(); } catch (e) { throw new Error(errText(e)); }
    return new Promise((resolve, reject) => {
      const conn = peer.connect(PREFIX + normalizeCode(code), { reliable: true, serialization: 'json' });
      const timer = setTimeout(() => { peer.destroy(); reject(new Error('Không vào được phòng: hết thời gian chờ (mạng của hai máy có thể chặn kết nối trực tiếp)')); }, 15000);
      conn.once('open', () => { clearTimeout(timer); resolve(new ClientRoom(peer, conn)); });
      peer.once('error', (e) => { clearTimeout(timer); peer.destroy(); reject(new Error(errText(e))); });
    });
  }

  send(msg: unknown) { if (this.conn.open) this.conn.send(msg); }

  close() {
    this.closed = true;
    this.conn.close();
    this.peer.destroy();
  }
}

"""Tiếng động phim Vượt ải, làm như hậu kỳ phim thật (người dùng 2027-01-01: "nghe tiếng lồng vào mà chối quá, bạn không biết gì về âm thanh tự nhiên à").

Luật: chỉ dùng bản thu thật, không một nốt nào do máy tính tạo ra; tiếng nào cũng ứng với một thứ thấy trên hình; không tiếng đệm lúc hiện tên hay lúc múa tay.
Mỗi phim ra một dải liền mạch hai kênh, dài đúng bằng phim: tiếng nền của sân, rồi từng động tác đặt đúng giây, đúng bên trái phải, xa thì nhỏ và đục, vang theo hẻm đá.

    python -I tools/creature-voices/tieng_phim.py <thư mục bản thu .raw 48 kHz mono 16 bit> <gio.json> <thư mục ra .wav> [chỉ các phim, cách dấu phẩy]

gio.json: tools/creature-voices/gio_phim.mjs xuất ra; có thêm `path` (máy quay cách boss bao xa, lệch bên nào) thì tiếng chạy theo boss. Nén .wav thành .ogg: nen_ogg.mjs.
Nguồn bản thu: public/assets/audio/creatures/phim/NGUON.txt.
"""
import json, os, sys, wave
import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d
sys.stdout.reconfigure(encoding='utf-8')
R = 48000
SRC, GIO, DST = sys.argv[1:4]; ONLY = sys.argv[4].split(',') if len(sys.argv) > 4 else None
G = json.load(open(GIO, encoding='utf-8'))
_raw, _on = {}, {}


def raw(k):
    if k not in _raw: _raw[k] = np.fromfile(os.path.join(SRC, k + '.raw'), dtype='<i2').astype(np.float32) / 32768
    return _raw[k]


def onset(k, t, within=.35):
    """Lúc tiếng bật lên rõ nhất quanh giây `t` của bản thu: cắt đúng chỗ thì tiếng vào gọn, không lẫn tiếng trước."""
    key = (k, t)
    if key not in _on:
        i = max(0, int((t - within) * R)); x = raw(k)[i:int((t + within) * R)]; h = 96; n = len(x) // h
        e = np.log(np.sqrt((x[:n * h].reshape(n, h) ** 2).mean(1)) + 2e-4); d = e[6:] - e[:-6]; _on[key] = i / R + (int(np.argmax(d)) + 3) * h / R
    return _on[key]


def filt(x, lo=None, hi=None):
    if lo: x = signal.sosfilt(signal.butter(2, lo, 'hp', fs=R, output='sos'), x)
    if hi and hi < R / 2 - 500: x = signal.sosfilt(signal.butter(2, hi, 'lp', fs=R, output='sos'), x)
    return x


def level(x):
    """Đưa quãng 20 ms to nhất về mức 1: mọi miếng so độ to với nhau bằng dB."""
    w = 960
    if len(x) < w: return x / (np.sqrt((x ** 2).mean()) + 1e-9)
    c = np.cumsum(np.concatenate([[0.], x ** 2])); return x / np.sqrt((c[w:] - c[:-w]).max() / w + 1e-12)


def P(k, at, dur, rate=1., lo=None, hi=None, a=.004, r=.35, hit=True, rev=False):
    """Một miếng bản thu. `rate` dưới 1: vật to và nặng hơn. `hit`: cú va, tự dò đúng lúc chạm; không thì cắt đúng giây `at`. `a`, `r`: vào (giây), ra (phần)."""
    s = onset(k, at) - .006 if hit else at
    i = max(0, int(s * R)); x = raw(k)[i:i + int(dur * rate * R) + 2].astype(float)
    if rate != 1.: x = signal.resample_poly(x, 100, max(1, int(round(rate * 100)))) if rate >= 1 else np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    if rev: x = x[::-1]
    x = filt(x, lo, hi); n = len(x); i, o = max(1, min(n, int(a * R))), max(1, int(r * n)); w = np.ones(n)
    w[:i] = np.sin(np.linspace(0, np.pi / 2, i)) ** 2; w[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
    return level(x * w)


def db(v): return 10 ** (v / 20)


def mix(*l):
    """Xếp lớp: (giây, tiếng, dB)."""
    n = max(int(a * R) + len(x) for a, x, g in l); o = np.zeros(n)
    for a, x, g in l: i = int(a * R); o[i:i + len(x)] += x * db(g)
    return o


# ───────── Ngăn kéo: những miếng sạch trong từng bản thu, lấy lần lượt cho không miếng nào lặp liền nhau ─────────
SACK = ('R28-56', [7.1, 8.82, 10.55, 11.2, 12.2, 12.5]); HOLLOW = ('R28-55', [.51, 2.67, 3.39, 9.17, 12.07])   # bao cát rơi, nện lên mặt gỗ rỗng lớn
AXE = ('R15-11', [1.54, 4.77, 7.54, 9.25, 10.84]); PICK = ('R28-57', [5.7, 11.0, 12.7, 14.3, 16.03, 17.78, 21.3, 23.2, 24.9, 26.64, 28.27])   # rìu bập, cuốc chim bổ đá
TAP = ('R26-21', [2.3, 4.8, 7.7, 10.7, 17.3, 20.18, 23.3]); BRICK = ('R26-22', [3.85, 7.6, 11.5, 15.4, 19.2, 24.2, 28.0, 32.1]); DROP = ('R27-17', [3.27, 6.68, 9.96, 12.71, 15.47])   # sắt gõ đá, đồ vỡ trên tường đá, vật rơi nền cứng
HOOF = ('R13-17', [4.85, 5.69, 6.49, 7.3, 8.05, 8.85, 9.65, 10.1]); PAW = ('R13-06', [11.0, 13.5, 15.15, 16.2, 19.07, 19.61, 20.04]); DIRT = ('R19-19', [2.0, 4.4, 6.0, 9.2, 10.3, 15.4, 18.28])   # vó trên đá, vó cào, bước trên đất dày
BIGWHOOSH = ('R26-31', [3.95, 5.95, 7.95, 10.0, 12.05, 13.95, 15.85, 17.95]); WHOOSH = ('R26-28', [2.46, 4.65, 8.9, 11.6, 14.44, 17.22, 19.95])   # gươm lớn, gươm nhỏ vung
FLAP = ('R26-10', [4.0, 5.0, 6.1, 9.0, 10.3, 11.5]); FIREWAVE = ('R27-33', [1.9, 3.85, 6.2, 9.5, 12.2, 15.3]); FIREBALL = ('R28-08', [7.4, 12.2, 15.2, 18.4, 22.4, 25.2])   # vải nặng rũ, đuốc vung, chai cháy bùng
CHAIN = ('R16-33', [3.15, 6.45, 12.4, 14.7, 16.6, 18.5]); CLANK = ('R27-37', [1.3, 3.6, 7.9, 9.5, 14.3, 15.3, 19.5, 24.6]); RING = ('R26-33', [14.1, 18.4, 23.3, 27.3, 31.8, 41.4]); STAB = ('R26-30', [4.1, 5.8, 7.7, 9.8, 12.1, 14.4, 16.6, 19.0])
STICK = ('R27-14', [3.9, 6.3, 9.4, 11.5, 14.0, 17.3, 19.9, 24.3]); WOOD = ('R22-32', [7.0, 11.1, 16.2, 21.3, 23.5, 26.6]); GLASS = ('R28-10', [2.3, 6.2, 9.2]); SCRAPE = ('R04-50', [1.2, 1.9, 2.85, 4.05, 5.1, 6.25])
_turn = {}


def pick(d, i=None):
    k, l = d
    if i is None: i = _turn[k] = _turn.get(k, -1) + 1
    return k, l[i % len(l)]


def one(d, dur, rate=1., **o): k, t = pick(d); return P(k, t, dur, rate, **o)


rng = np.random.default_rng(7)


def jit(v=.06): return float(1 + rng.uniform(-v, v))


def body(w=1.):
    """Sức nặng của một thân vài tấn chạm đất: bao cát và mặt gỗ rỗng, thu thật, hạ trầm theo cỡ `w` (1: cỡ chuột, 2: cỡ trâu)."""
    return mix((0, one(SACK, .5, .95 / w ** .55 * jit(), hi=2600), 0), (.004, one(HOLLOW, .7, .9 / w ** .6 * jit(), hi=900), -3))


def tumble(n, secs, size=1., lo=150):
    """Đá vỡ lăn xuống: từng hòn một, hòn đầu dày, sau thưa và nhỏ dần."""
    o = []
    for u in np.sort(rng.uniform(0, 1, n)) ** 1.6: o.append((u * secs, one([TAP, DROP, PICK][int(rng.integers(3))], .22, rng.uniform(.75, 1.5) / size, lo=lo, r=.7), -rng.uniform(4, 14) - 9 * u))
    return mix((0, P('R10-10', rng.choice([8.5, 9.1, 25.6]), secs * .8, .85 / size ** .4, lo=lo, hit=False, a=.03, r=.7), -11), *o)


def gravel(dur=.3, rate=.9): return P('R17-11', rng.choice([10.69, 14.7, 15.4, 16.36, 36.6, 40.6]), dur, rate * jit(), lo=180, r=.6)
def crack(size=1.): return mix((0, one(PICK, .35, .8 / size * jit(), r=.6), 0), (.012, one(BRICK, .5, .8 / size * jit(), r=.6), -7))
def claws(n=3, gap=.022): return mix(*[(i * gap * jit(.3), one(TAP, .16, 1.15 * jit(.12), lo=300, r=.7), -2. * i) for i in range(n)])
def scrape(dur, rate=1.): return P('R26-21', rng.uniform(12.3, 14.9), dur, rate, lo=200, hit=False, a=.02, r=.4)
def swing(rate=.7, d=BIGWHOOSH): return one(d, .6, rate * jit(), a=.02, r=.4)
def wing(rate=.62, dur=.9): return mix((0, one(FLAP, dur, rate * jit(), a=.02, r=.5), 0), (.02, one(BIGWHOOSH, dur, rate * .75, hi=1600, a=.05, r=.5), -6))
def shatter(size=1., dur=1.4): return mix((0, one(GLASS, dur, .72 / size * jit(), r=.5), 0), (0, one(BRICK, .5, .7 / size), -5), (.03, P('R04-38', rng.uniform(4.5, 8), dur, .8, lo=300, hit=False, a=.01, r=.7), -9))
def chains(dur=.9, rate=.8): k, t = pick(CHAIN); return P(k, t, dur, rate * jit(), a=.01, r=.45)
def clank(rate=.62, dur=.45): return one(CLANK, dur, rate * jit(), r=.6)
def splash(size=1., dur=1.2): return mix((0, P('R27-11', rng.choice([4.1, 17.8]), dur * .8, .72 / size, r=.5), 0), (.02, P('R23-45', rng.choice([1.05, 4.65]), dur * 1.3, .7 / size, hit=False, a=.03, r=.6, hi=3500), -5))
def drips(dur): return P('R27-11', 21.3, dur, .9, lo=500, hit=False, a=.15, r=.6)
def drag(dur, rate=.8): return mix((0, P('R18-34', rng.uniform(10.2, 15), dur, rate, lo=120, hit=False, a=dur * .3, r=.45), 0), (0, P('R10-52', rng.uniform(1, 24), dur, rate * .8, lo=90, hi=4200, hit=False, a=dur * .3, r=.5), -5))
def fire(dur, rate=.8, db2=-4): return mix((0, one(FIREWAVE, dur, rate * jit(), a=.02, r=.5), 0), (.02, one(FIREBALL, dur * 1.1, rate, a=.04, r=.55), db2))
def boom(k='R22-13', at=7.3, dur=4., rate=1., hi=None): return P(k, at, dur, rate, hi=hi, r=.55)
def hoof(w=1.5, i=None): return mix((0, one(PAW, .3, .78 / w ** .4 * jit()), 0), (0, one(HOOF, .18, .7 * jit(), r=.6), -5), (.003, one(SACK, .4, .9 / w ** .5, hi=1200), -2))


def quake(w=2., stones=10, secs=1.8):
    """Cả thân bổ xuống đá: thân nặng, đá nứt, đá văng rồi rơi lại."""
    return mix((0, body(w), 0), (0, one(HOLLOW, .9, .42, hi=420), 0), (.006, crack(1.3), -4), (.05, P('R29-04', 2.2, .9, .6, lo=70, hit=False, a=.01, r=.7), -12), (.14, tumble(stones, secs, 1.1), -13))


# ───────── Phòng thu: đặt tiếng vào không gian ─────────
def _room():
    """Vang của hẻm đá: vài tiếng dội từ vách cách mười tới ba mươi mét, rồi đuôi tán xạ tắt dần, âm cao tắt trước."""
    g = np.random.default_rng(3); n = int(1.9 * R); t = np.arange(n) / R; o = []
    for c in range(2):
        x = g.normal(size=n); lo = filt(x, 120, 900) * np.exp(-t * 3.4); mid = filt(x, 900, 2800) * np.exp(-t * 5); hi = filt(x, 2800, 6500) * np.exp(-t * 9)
        y = (lo * 1.2 + mid + .6 * hi) * np.minimum(1, t / .05); y /= np.sqrt((y ** 2).sum())
        for d, v in zip(np.sort(g.uniform(.045, .17, 5)), [.5, -.4, .34, .28, -.22]): y[int(d * R)] += v * g.uniform(.7, 1)
        o.append(filt(y, None, 5200))
    return o


ROOM = _room()


class Film:
    def __init__(s, id):
        s.id, s.f = id, G['films'][id]; s.k = id.replace('chet_', ''); s.secs = s.f['secs']; s.n = int(s.secs * R); s.dry = np.zeros((2, s.n + 4 * R)); s.far = np.zeros(s.n + 4 * R); s.bed = np.zeros((2, s.n))
        s.clock = np.array(G['clock'].get(id, [[0, 0], [9, 9]]), float); s.path = np.array(G.get('path', {}).get(id) or [[0, 14, 0], [99, 14, 0]], float); s.log = []

    def real(s, t): return float(np.interp(t, s.clock[:, 0], s.clock[:, 1]))

    def put(s, at, x, g, far=None, pan=None, wet=0.):
        """Đặt tiếng ở giây thật `at`. Không ghi `far`, `pan` thì theo chỗ boss đang đứng trong khung hình."""
        far = float(np.interp(at, s.path[:, 0], s.path[:, 1])) if far is None else far; pan = float(np.interp(at, s.path[:, 0], s.path[:, 2])) if pan is None else pan
        i = int(at * R)
        if i < 0: x = x[-i:]; i = 0
        x = x[:max(0, s.dry.shape[1] - i)]
        if not len(x): return
        x = filt(x, None, 20000 * np.exp(-max(0, far - 8) / 42)); v = db(g - 13 * np.log10(max(far, 9) / 12)); p = np.clip(pan, -1, 1) * .62; L, r = np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4); late = int(abs(p) * .00045 * R)
        for c, w in ((0, L), (1, r)): d = late if (c == 0) == (p > 0) else 0; m = min(len(x), s.dry.shape[1] - i - d); s.dry[c, i + d:i + d + m] += x[:m] * v * w
        s.far[i:i + len(x)] += x * v * db(-15 + min(8, far / 7) + wet); s.log.append((at, g))

    def air(s, k, a, b, g, lo=None, hi=None, rate=1., shape=None):
        """Tiếng nền suốt phim: hai tai nghe hai khúc khác nhau của cùng một bản thu nên rộng như ngoài trời. `shape`: [(giây, dB)]."""
        src = filt(raw(k)[int(a * R):int(b * R)].astype(float), lo, hi)
        if rate != 1.: src = np.interp(np.arange(0, len(src) - 1, rate), np.arange(len(src)), src)
        src = src / (np.sqrt((src ** 2).mean()) + 1e-9); f = int(.8 * R)
        for c in range(2):
            o, at = np.zeros(s.n + f), (0 if c == 0 else -len(src) // 2)
            while at < s.n:   # các khúc gối lên nhau, không nghe ra chỗ nối
                w = np.ones(len(src)); w[:f] = np.sin(np.linspace(0, np.pi / 2, f)); w[-f:] = np.cos(np.linspace(0, np.pi / 2, f)); y = src * w; i = max(0, at); m = min(len(y) - (i - at), len(o) - i)
                if m > 0: o[i:i + m] += y[i - at:i - at + m]
                at += len(src) - f
            e = np.interp(np.arange(s.n) / R, *zip(*shape)) if shape else 0.
            s.bed[c] += o[:s.n] * db(g + e + 6)

    def done(s):
        wet = [signal.fftconvolve(s.far, r)[:s.dry.shape[1]] for r in ROOM]; x = (s.dry + np.array(wet))[:, :s.n]
        t = np.arange(s.n) / R; say, hush = s.f['say'], s.f['hush']; duck = np.interp(t, [say - .3, say, hush - .1, hush + .5], [0, 1, 1, 0]) if say > 0 else np.interp(t, [hush - .1, hush + .4], [1, 0])
        x = x * db(-5.5 * duck) + s.bed * db(-3 * duck); x = np.array([filt(c, 32) for c in x])
        m = np.sqrt(np.maximum(0, uniform_filter1d((x ** 2).mean(0), int(.4 * R)))); loud = np.percentile(m, 97); x = x * (db(-17.5) / loud)
        # Chặn đỉnh êm: nhìn trước 4 ms, chỉ hạ đúng lúc quá to
        pk = np.abs(x).max(0); need = np.minimum(1, .82 / np.maximum(pk, 1e-9)); q = int(.004 * R); need = np.minimum.reduce([np.roll(need, d) for d in range(-q, q + 1, 16)]); rel = np.exp(-1 / (.09 * R)); g = np.empty(s.n); v = 1.
        nl = need.tolist()
        for i, c in enumerate(nl): v = c if c < v else c + (v - c) * rel; g[i] = v
        x = x * uniform_filter1d(g, 97)
        e = int(.35 * R); x[:, -e:] *= np.cos(np.linspace(0, np.pi / 2, e)) ** 2; b = int(.25 * R); x[:, :b] *= np.sin(np.linspace(0, np.pi / 2, b)) ** 2
        y = np.clip(x, -.98, .98); os.makedirs(DST, exist_ok=True)
        with wave.open(os.path.join(DST, s.id + '.wav'), 'wb') as o: o.setnchannels(2); o.setsampwidth(2); o.setframerate(R); o.writeframes((y.T * 32767).astype('<i2').tobytes())
        h = R // 10; ms = np.sqrt((y[:, :s.n // h * h] ** 2).mean(0).reshape(-1, h).mean(1)); print(f"{s.id:22s} {s.secs:5.1f}s · đỉnh {np.abs(y).max():.2f} · nền {20 * np.log10(np.percentile(ms, 8) + 1e-9):4.0f} · giữa {20 * np.log10(np.median(ms) + 1e-9):4.0f} · to nhất {20 * np.log10(ms.max()):4.0f} dB · hạ đỉnh {20 * np.log10(g.min()):.1f} dB", flush=True)


def rush(f, at, g=-10, rate=.42):
    """Thân lớn lao xuống rẽ gió: dồn dần rồi tắt ngay trước lúc chạm đất."""
    x = mix((0, one(BIGWHOOSH, .55, rate, hi=2600, a=.3, r=.25), 0), (.1, P('R28-07', rng.choice([12.2, 14.2]), .8, .8, hi=1800, hit=False, a=.5, r=.25), -4)); f.put(at - len(x) / R + .05, x, g)


def wind(f, g=-37, k='R22-15', a=1, b=42, **o): f.air(k, a, b, g, **o)


# Người dùng 2027-01-02: "tiếng bước chân của các con mà chạy nghe rõ và uỳnh uỵch nghe ngầu hơn": con nào chạy bằng chân thì mỗi bước có thêm một cú nện; số là sức nặng
STEP = 0.; LAND = {'dan': -4, 'ty_rat': -6, 'mao': -6, 'suu': -5, 'ngo': -5, 'than': -7, 'tuat': -7, 'thiet_giac': -6, 'mui': -6}   # độ to của bước chạy và của cú đáp
def thud(pitch=1., low=3, slap=1):
    """Cú nện của bàn chân con vật vài tấn: tiếng "uỳnh" rỗng và trầm của nền đất (`low` dB), tiếng "uỵch" của bàn chân (`slap` dB). `pitch` càng nhỏ con vật càng nặng."""
    return mix((0, one(HOLLOW, .75, .5 * pitch * jit(.05), hi=560), low), (0, one(SACK, .5, .58 * pitch * jit(.05), hi=2400), slap), (.002, one(PAW, .28, .66 * pitch * jit(.05)), slap - 5))
# Mỗi con một chất trên nền cú nện đó, để nhắm mắt cũng biết con nào đang chạy
STOMP = {
    'ty_rat': lambda: mix((0, thud(1.6, -2, 2), 0), (0, claws(4, .018), 3), (.03, gravel(.2, 1.2), -7)),                                      # vuốt cào đá, nhanh và gọn
    'suu': lambda: mix((0, thud(.78, 6, 0), 0), (.01, one(WOOD, .5, .5 * jit(), hi=1800, r=.6), 2), (.07, bricks(2, .25, 1.1), -9)),        # nền đất rền, xà gỗ của ngôi đền trên lưng dội
    'dan': lambda: mix((0, thud(1., -1, 5), 0), (.02, leaves(.3, 1.), -4), (.04, gravel(.3, .8), -7)),                                       # đệm thịt to, lá rừng dạt
    'mao': lambda: mix((0, thud(1.35, 0, 2), 0), (.004, crack(.85), 1), (.05, one(BRICK, .3, 1.2 * jit(), r=.7), -6)),                     # nhẹ hơn, ngói vỡ dưới chân
    'ngo': lambda: mix((0, thud(1.1, 2, -1), 0), (0, one(HOOF, .22, .62 * jit(), r=.6), 5), (.03, fire(.45, 1.1, -3), -6)),               # móng cứng gõ cộp, lửa phụt
    'mui': lambda: mix((0, thud(.9, 4, 0), 0), (.004, one(DIRT, .4, .75 * jit(), lo=120, r=.5), 2), (.01, ice(3, .35), -3)),                # tuyết lún, băng nứt
    'than': lambda: mix((0, thud(.85, 3, 2), 0), (.003, P('R15-07', rng.choice([3.3, 4.9, 8.2, 13.9]), .5, .6 * jit(), r=.6), 3)),         # giáp tấm dập xuống
    'tuat': lambda: mix((0, thud(1.15, 2, 3), 0), (.004, claws(3, .025), -3), (.03, chains(.55, .9), 0)),                                    # vuốt và xích kéo theo
    'thiet_giac': lambda: mix((0, thud(.7, 5, 1), 0), (.004, clank(.5, .5), 2), (.06, chuff(int(rng.integers(8))), -5)),                     # khối thép, hơi nước xì theo bước
}
# Nó còn ở ngoài tường, chưa vào hình: nghe bước chạy từ xa dồn tới trước khi thấy (giây thật)
COMING = {'ngo': [.55, .78, .98], 'than': [.25, .5, .75, 1., 1.25], 'thiet_giac': [.5, .76, 1.02, 1.28, 1.52, 1.72], 'tuat': [.92, 1.14]}


def score(f, table, falls=()):
    """Đi qua từng động tác của phim; bảng ghi mã → hàm(film, giây, độ to, lần thứ mấy, động tác). Mã có dấu * là lúc đang nói."""
    seen = {}
    for i, at in enumerate(COMING.get(f.id, ())): f.put(at, filt(STOMP[f.id](), None, 900 + 350 * i), STEP - 9 + 1.3 * i, far=22 - 1.5 * i, wet=4)
    for c in f.f['cues']:
        key = c['note'] + ('*' if c['part'] in ('nói', 'đòn', 'trống') else ''); n = seen[key] = seen.get(key, -1) + 1; do = table.get(key)
        if (c['note'], n) in falls and c['part'] == 'vào': rush(f, c['at'])
        if do: do(c['at'], 8 * np.log10(c['gain']) if c['gain'] > 0 else -60, n, c)
        if c['note'] == 'd' and c['part'] == 'vào' and f.id in STOMP:   # cả thân rơi xuống thì phải nặng hơn một bước chạy
            far = float(np.interp(c['at'], f.path[:, 0], f.path[:, 1])); f.put(c['at'], mix((0, thud(.72, 7, 3), 0), (.03, thud(.9, 3, 2), -3), (.06, tumble(6, .9, 1.1), -12)), LAND[f.id], far=10 + .35 * max(0, far - 10), wet=4)
        if c['note'] == 's' and f.id in STOMP and c['gain'] > 0:   # xa vẫn phải nghe rõ từng bước nên khoảng cách chỉ tính một phần
            far = float(np.interp(c['at'], f.path[:, 0], f.path[:, 1]))
            f.put(c['at'], STOMP[f.id](), STEP + 5 * np.log10(c['gain']) - 1.5 * (n % 2), far=10 + .35 * max(0, far - 10), wet=2)
        elif key not in table: print('  ! chưa có tiếng cho', f.id, key)


FILMS = {}
def film(fn): FILMS[fn.__name__] = fn; return fn


# ───────── Chuột: đào đá, vuốt sắc, thân nhỏ mà nhanh ─────────
@film
def ty_rat(f):
    wind(f, -39); f.air('R17-11', 2, 9, -52, lo=400)
    def dig(at, g, n, c): f.put(at + .15, P('R26-21', 12.3, 2.6, .8, hi=1500, hit=False, a=.3, r=.4), -15, wet=3); f.put(at + .9, tumble(5, 1.3, .8), -23)
    def punch(at, g, n, c): f.put(at, mix((0, crack(1.), 0), (.1, tumble(7, 1., .8), -10)), [-12, -6, -4][min(n, 2)] if n < 3 else -14)
    def blast(at, g, n, c):
        if n == 0: f.put(at, mix((0, crack(1.5), 0), (.05, crack(1.2), -2), (.12, crack(1.), -3), (0, body(1.8), -1), (.03, P('R29-04', .6, 2.6, .72, lo=60, hit=False, a=.01, r=.6), -5), (.25, tumble(22, 2.3, 1.1), -7)), 1)
        else: f.put(at, mix((0, body(1.25), 0), (.01, claws(4), -7), (.03, gravel(.6), -9)), -4)
    def step(at, g, n, c): f.put(at, mix((0, body(.85), -4), (.006, claws(2, .018), -5), (.02, gravel(.18, 1.1), -9)), -9 + g)
    def kick(at, g, n, c): f.put(at, mix((0, gravel(.4), -6), (.01, swing(.85), -3)), -9)
    def poke(at, g, n, c): f.put(at, swing(1.25, WHOOSH), -15) if n < 3 else f.put(at, mix((0, body(1.), -2), (.01, claws(3), -5)), -9)
    def mark(at, g, n, c):
        if n < 4: f.put(at - .05, mix((0, swing(1.05, WHOOSH), -8), (.05, scrape(.34, 1.05), 0), (.06, one(SCRAPE, .3, .9, lo=400), -9)), -7)
    score(f, {'m': dig, 'k': punch, 'd': blast, 'r': lambda at, g, n, c: f.put(at, mix((0, claws(5, .05), 0), (.1, tumble(6, 1.1, .8), -6)) if n == 0 else gravel(.7, .7), -13 - 6 * n),
              's': step, 'v': kick, 't*': lambda at, g, n, c: f.put(at, mix((0, gravel(.5, .8), 0), (.1, claws(2, .07), -4)), -15), 's*': poke,
              'v*': lambda at, g, n, c: f.put(at, swing(.75), -12), 'u*': lambda at, g, n, c: f.put(at, quake(1.5, 9, 1.3), 1), 'hit*': mark}, [('d', 2)])


@film
def chet_ty_rat(f):
    wind(f, -39)
    score(f, {'a': lambda at, g, n, c: f.put(at, mix((0, scrape(.6, .9), 0), (.25, body(1.), -4), (.3, claws(4, .05), -5)), -8), 'k': lambda at, g, n, c: f.put(at, mix((0, body(1.), -1), (.02, crack(.9), -6), (.1, tumble(5, .9, .8), -9)), -7 - 5 * n),
              'e': lambda at, g, n, c: f.put(at, mix((0, one(RING, .8, .55), -4), (.03, clank(.7), 0), (.3, chains(.6), -6)), -12),
              'c': lambda at, g, n, c: f.put(at, mix((0, quake(1.5, 10, 1.6), 0), (.18, claws(4, .06), -12), (.35, body(.9), -9)), 0)})


# ───────── Trâu: vó tấn, tháp gạch trên lưng cọ và rơi gạch ─────────
def creak(dur=1.2, rate=.72): return P('R26-05', rng.choice([1.05, 13.55, 21.05, 29.8]), dur, rate * jit(.04), lo=70, hit=False, a=.12, r=.4)
def bricks(n, secs, size=1.): return mix(*[(u * secs, one(BRICK, .45, rng.uniform(.7, 1.15) / size, r=.6), -rng.uniform(0, 9)) for u in np.sort(rng.uniform(0, 1, n))])


@film
def suu(f):
    wind(f, -38, 'R22-11', 10, 46)
    def climb(at, g, n, c):
        f.put(at, mix((0, hoof(2.3), 0), (.005, body(2.1), -2), (.02, gravel(.4, .7), -11)), -6 + 1.2 * min(n, 7) * .6)
        if n < 7: f.put(at + .12, tumble(5, 1., 1.), -19); f.put(at + .1, creak(.55), -23)
    score(f, {'m': lambda at, g, n, c: f.put(at, mix((0, body(2.9), 0), (.01, one(HOLLOW, .9, .4, hi=420), -1), (.05, gravel(.4, .7), -15 + 1.2 * n), (.1, tumble(3 + n, 1.), -17 + 1.2 * n), (.14, bricks(1 + n // 2, .4, .9), -20 + 1.5 * n)), -13 + 1.6 * n, far=17 - 1.5 * n, wet=4),   # đất rung từng nhịp, mỗi nhịp một gần
              's': climb, 'k': lambda at, g, n, c: f.put(at, mix((0, creak(1.1), 0), (.3, bricks(2, .5, .9), -9)), -14),
              'v': lambda at, g, n, c: f.put(at - .05, mix((0, scrape(.5, .6), -7), (.05, swing(.42), 0), (.25, creak(.9, .6), -9)), -7),
              'd': lambda at, g, n, c: f.put(at, mix((0, quake(2.6, 20, 2.4), 0), (.02, P('R29-04', .5, 2.4, .6, lo=55, hit=False, a=.01, r=.65), -6), (.16, bricks(8, 1.3), -8), (.1, hoof(2.3), -6)), 3) if n == 0 else f.put(at, mix((0, hoof(2.3), 0), (0, body(2.2), -1), (.05, gravel(.5, .7), -10)), -6),
              'r': lambda at, g, n, c: f.put(at, mix((0, creak(1.3), 0), (.1, bricks(5, 1.1), -5), (.2, tumble(8, 1.4), -9)), -12),
              't*': lambda at, g, n, c: (f.put(at, mix((0, creak(1.5, .6), 0), (.1, gravel(.5, .6), -8)), -11), f.put(at + .35, bricks(16, 2.0), -12)),
              's*': lambda at, g, n, c: f.put(at, mix((0, hoof(2.3), 0), (0, body(2.2), -1), (.04, gravel(.5, .7), -10)), -4),
              'v*': lambda at, g, n, c: f.put(at, swing(.4), -8), 'r*': lambda at, g, n, c: f.put(at, mix((0, swing(.38), 0), (.05, creak(.7), -10)), -7), 'u*': lambda at, g, n, c: f.put(at, mix((0, quake(2.6, 16, 2.), 0), (.1, bricks(5, 1.), -9)), 4), 'hit*': None}, [('d', 0)])


@film
def chet_suu(f):
    wind(f, -38, 'R22-11', 10, 46)
    score(f, {'b': lambda at, g, n, c: f.put(at, mix((0, hoof(2.3), 0), (.16, hoof(2.3), -3), (.05, creak(.8), -9)), -6), 'k': lambda at, g, n, c: f.put(at, mix((0, hoof(2.3), -2), (0, body(2.2), 0), (.05, bricks(3, .5), -9)), -5 - 7 * n),
              'c': lambda at, g, n, c: f.put(at, quake(2.5, 14, 2.), 3), 'e': lambda at, g, n, c: f.put(at, mix((0, bricks(18, 1.7), 0), (0, P('R29-04', .5, 2.2, .7, lo=60, hit=False, a=.02, r=.6), -4), (.2, tumble(12, 1.8), -7)), -4),
              'd': lambda at, g, n, c: f.put(at, mix((0, body(2.3), 0), (.01, one(DROP, .5, .5), -5), (.06, tumble(6, 1.2), -10)), -2)})


# ───────── Hổ: đệm chân êm mà nặng, lá và thân trúc, vuốt xé đất ─────────
def leaves(dur=.8, rate=.95): return P('R22-38', rng.choice([5.6, 9.6, 14.7]), dur, rate * jit(), lo=350, hit=False, a=.05, r=.5)
def bamboo(): return P('R29-30', rng.choice([9.5, 10.5, 11.5, 13.2, 24.2, 28.8]), .4, .95 * jit(), lo=150, r=.6)
def pad(w=1.5): return mix((0, body(w), 0), (.008, one(DIRT, .28, .8 * jit(), hi=5000, r=.6), -6))


@film
def dan(f):
    wind(f, -40); f.air('R18-06', 1, 22, -45, lo=500, rate=.8)
    score(f, {'m': lambda at, g, n, c: (f.put(at, leaves(1.3, .85), -16), f.put(at + .7, mix((0, bamboo(), 0), (.18, bamboo(), -5)), -22)), 'k': lambda at, g, n, c: f.put(at, mix((0, one(STICK, .25), 0), (.05, leaves(.6), -6)), -17) if n != 2 else f.put(at, mix((0, scrape(.55, .85), 0), (.05, gravel(.6), -4)), -9),
              's': lambda at, g, n, c: f.put(at, mix((0, pad(1.5), 0), (.015, leaves(.25, 1.1), -9), (.03, gravel(.25, .8), -10)), -10 + .5 * n),
              'v': lambda at, g, n, c: f.put(at, mix((0, swing([.6, .6, .48][min(n, 2)]), 0), (0, leaves(.5), -8)), -10),
              'd': lambda at, g, n, c: f.put(at, [mix((0, pad(1.7), 0), (.005, one(WOOD, .5, .6), -3), (.04, leaves(.7), -7)), mix((0, pad(1.7), 0), (.01, claws(3), -8), (.08, tumble(6, 1.1), -11)), mix((0, quake(2., 9, 1.5), 0), (.05, pad(1.8), -4))][min(n, 2)], [-5, -5, 1][min(n, 2)]),
              'r': lambda at, g, n, c: f.put(at, leaves(1.2, .8), -20), 's*': lambda at, g, n, c: f.put(at, pad(1.5), -10), 't*': lambda at, g, n, c: f.put(at, mix((0, scrape(.85, .72), 0), (.02, one(SCRAPE, .5, .68, lo=250), -8), (.08, gravel(.6, .72), -3), (.34, gravel(.5, .7), -7)), -4),
              'v*': lambda at, g, n, c: f.put(at, mix((0, swing(.55), 0), (0, gravel(.3), -8)), -8), 'hit*': lambda at, g, n, c: f.put(at - .06, mix((0, swing(.95, WHOOSH), 0), (.05, swing(.7), -4)), -5), 'u*': lambda at, g, n, c: f.put(at, mix((0, quake(1.9, 9, 1.4), 0), (.03, scrape(.45, .8), -6)), 1)}, [('d', 2)])


@film
def chet_dan(f):
    wind(f, -40); f.air('R18-06', 1, 22, -45, lo=500, rate=.8)
    score(f, {'b': lambda at, g, n, c: f.put(at, mix((0, swing(.7), 0), (.1, pad(1.5), -3)), -7), 'd': lambda at, g, n, c: f.put(at, mix((0, pad(1.7), 0), (.12, pad(1.5), -4), (.05, leaves(.5), -8)), -4), 'k': lambda at, g, n, c: f.put(at, mix((0, one(STICK, .25, .85), 0), (.12, bamboo(), -4)), -9),
              'e': lambda at, g, n, c: f.put(at, mix((0, P('R29-30', 9.3, 2.4, .9, lo=120, hit=False, a=.01, r=.5), 0), (.1, leaves(1.1), -8)), -6), 'c': lambda at, g, n, c: f.put(at, mix((0, quake(2., 9, 1.5), 0), (.2, pad(1.6), -7), (.05, leaves(1.3, .8), -9)), 1), 'm': lambda at, g, n, c: f.put(at, leaves(1.2, .75), -18)})


# ───────── Mèo: đêm yên, dế kêu rồi im bặt, chuông nhỏ, đệm chân gần như không tiếng ─────────
def bell(g2=-8): return mix((0, P('R04-36', rng.choice([5.26, 6.28, 7.66, 8.26]), .7, .9 * jit(.02), lo=900, r=.6), 0), (.14, P('R04-36', rng.choice([5.65, 6.02]), .5, .9, lo=900, r=.6), g2))
def paw(): return mix((0, one(SACK, .22, 1.2 * jit(), hi=1500, r=.6), 0), (.01, one(DIRT, .16, 1.1 * jit(), lo=250, r=.7), -7))


@film
def mao(f):
    wind(f, -44); t = f.real(-1.1); f.air('R01-42', 2, 36, -38, lo=1500, shape=[(0, 0), (t, 0), (t + .25, -30), (f.secs - 4, -30), (f.secs, -14)])
    score(f, {'m': lambda at, g, n, c: f.put(at + .3, tumble(2, .5, .7), -27), 'k': lambda at, g, n, c: f.put(at, bell(), -19), 's': lambda at, g, n, c: f.put(at, mix((0, paw(), 0), (.03, gravel(.15, 1.2), -11)), -17 + (4 if n > 5 else 0)),
              'r': lambda at, g, n, c: f.put(at, mix((0, gravel(.4, 1.1), 0), (.1, tumble(3, .8, .7), -5)), -21), 'v': lambda at, g, n, c: f.put(at, mix((0, swing(.62), 0), (.05, bell(), -12)), -13),
              'd': lambda at, g, n, c: f.put(at, mix((0, pad(1.15), 0), (.05, pad(1.1), -3), (.03, bell(), -13), (.04, gravel(.4), -9)), -7),
              't*': lambda at, g, n, c: f.put(at, swing(.8, WHOOSH), -12), 'k*': lambda at, g, n, c: f.put(at, mix((0, swing(.55), 0), (.1, bell(), -8)), -14), 'v*': lambda at, g, n, c: f.put(at, mix((0, swing(.5), 0), (.22, swing(.55), -3), (.1, gravel(.5), -10)), -9),
              'hit*': lambda at, g, n, c: f.put(at - .06, mix((0, swing(1., WHOOSH), 0), (.06, scrape(.3, 1.1), -3), (.06, one(PICK, .25, 1.), -5), (.12, tumble(4, .7, .8), -12)), -4), 'u*': None}, [('d', 0)])


@film
def chet_mao(f):
    wind(f, -44); f.air('R01-42', 2, 36, -42, lo=1500, shape=[(0, -30), (3.8, -30), (5, 0)])
    score(f, {'v': lambda at, g, n, c: f.put(at, mix((0, swing(.65), 0), (.05, bell(), -12)), -12), 'd': lambda at, g, n, c: f.put(at, mix((0, pad(1.1), 0), (.1, pad(1.), -4), (.04, bell(), -12)), -8),
              'c': lambda at, g, n, c: f.put(at, mix((0, body(1.4), 0), (.16, body(1.1), -6), (.03, gravel(.6), -9), (.08, bell(), -12)), -2), 'e': lambda at, g, n, c: f.put(at, mix((0, P('R28-10', 6.15, 1.5, 1., r=.5), 0), (.5, P('R28-10', 10.3, .8, 1.1, lo=800, r=.6), -8)), -9)})


# ───────── Rồng: cánh da quạt gió, lửa trong ngực, đá giếng vỡ ─────────
def rumble(dur, rate=.9): return P('R27-29', rng.uniform(6, 44), dur, rate, hit=False, a=.3, r=.5)


@film
def hac_long_dia_tam(f):
    wind(f, -38); f.air('R09-60', 1, 14, -42, hi=700)
    big = lambda: mix((0, wing(.45, 1.1), 0), (.04, P('R28-07', rng.choice([11.6, 14.2, 20.6]), 1., .6, hi=1400, hit=False, a=.2, r=.5), -7))
    talon = lambda: mix((0, crack(1.4), 0), (.01, body(2.2), -1), (.05, claws(4, .03), -8), (.12, tumble(8, 1.3), -9))
    score(f, {'m': lambda at, g, n, c: (f.put(at, rumble(2.2), -17, wet=2), f.put(at + .7, wing(.42, 1.2), -16, wet=3)), 's': lambda at, g, n, c: f.put(at - .1, big(), -7 + g), 'v': lambda at, g, n, c: f.put(at - .1, mix((0, swing(.34), 0), (.05, P('R28-07', 12.2, 1.5, .55, hi=2200, hit=False, a=.3, r=.5), -3)), -6),
              'k': lambda at, g, n, c: f.put(at, mix((0, fire(1., .8), 0), (.1, P('R09-65', 4, 1.2, .9, lo=700, hit=False, a=.1, r=.5), -6)), -10), 'd': lambda at, g, n, c: f.put(at, mix((0, quake(2.6, 20, 2.2), 0), (.04, rumble(2.4), -3)), 2) if n == 0 else f.put(at, talon(), -2),
              'r': lambda at, g, n, c: f.put(at, mix((0, tumble(8, 1.2), -3), (.05, scrape(.6, .6), -2), (.15, rumble(1.4), -5)), -10) if n == 0 else f.put(at, mix((0, big(), 0), (.35, one(FLAP, .9, .6), -3), (.2, tumble(6, 1.2), -9)), -7),
              'k*': lambda at, g, n, c: f.put(at, mix((0, fire(1.1, .75), 0), (.1, P('R09-65', 5, 1.3, .9, lo=700, hit=False, a=.1, r=.5), -6)), -9), 's*': lambda at, g, n, c: f.put(at - .1, big(), -7), 'hit*': lambda at, g, n, c: f.put(at, mix((0, crack(1.2), 0), (.02, scrape(.5, .65), -3), (.1, tumble(5, 1.), -10)), -5),
              't*': lambda at, g, n, c: f.put(at, P('R28-07', 8.0, 1., .7, hi=3000, hit=False, a=.7, r=.15), -9), 'u*': lambda at, g, n, c: f.put(at, mix((0, fire(1.9, .6, -1), 0), (.1, P('R28-02', 2, 2.1, .7, hit=False, a=.25, r=.5), -1), (.05, P('R09-60', 2, 2.1, .7, hit=False, a=.15, r=.5), -1)), 1)}, [('d', 0)])


@film
def chet_hac_long_dia_tam(f):
    wind(f, -38); f.air('R09-60', 1, 14, -42, hi=700, shape=[(0, 0), (1.3, 0), (2.6, -12), (5, -24)])
    score(f, {'a': lambda at, g, n, c: f.put(at, mix((0, wing(.45, 1.), 0), (.3, body(2.), -4)), -7), 'k': lambda at, g, n, c: f.put(at, fire(.7, .8), -11), 'e': lambda at, g, n, c: f.put(at, mix((0, fire(1.3, .6), 0), (.5, P('R19-39', .4, 1.2, .7, hit=False, a=.3, r=.6), -10)), -7),
              'c': lambda at, g, n, c: f.put(at, mix((0, quake(2.7, 18, 2.), 0), (.28, body(2.3), -5), (.1, one(FLAP, 1., .5), -6), (.05, rumble(1.9), -4)), 3), 'm': lambda at, g, n, c: f.put(at, mix((0, P('R09-65', 3, 1., .9, lo=600, hit=False, a=.1, r=.6), 0), (0, tumble(4, .9), -4)), -16)})


# ───────── Rắn: nước kênh, thân ướt kéo lê trên đá ─────────
@film
def ti_snake(f):
    f.air('R18-25', 2, 38, -39, lo=150, hi=3800); f.air('R23-05', 1, 14, -46)
    lash = lambda: mix((0, P('R19-39', .3, .9, 1.15, lo=2500, hit=False, a=.18, r=.55), 0))   # luồng hơi khè qua kẽ răng
    score(f, {'m': lambda at, g, n, c: (f.put(at, P('R27-11', 13.1, 1.6, .9, lo=500, hit=False, a=.02, r=.3), -25), f.put(at + .4, drag(1.1, .7), -20)), 's': lambda at, g, n, c: f.put(at, mix((0, drag(1.15, .68), 0), (.25, tumble(4, .7, .9), -14)), -9 + g),
              'd': lambda at, g, n, c: f.put(at, splash(1.1, .9), -9) if n == 0 else f.put(at, mix((0, splash(1.9, 1.9), 0), (.02, body(2.4), -5), (.1, P('R27-12', 2.5, 2., .75, hit=False, a=.05, r=.6), -5), (.9, drips(3.2), -12)), 2),
              'v': lambda at, g, n, c: f.put(at, P('R27-12', 18, 1.9, .7, hit=False, a=.6, r=.4), -7), 'k': lambda at, g, n, c: f.put(at, lash(), -15), 'r': lambda at, g, n, c: f.put(at, mix((0, drips(2.), 0), (0, drag(1.2), -4)), -14),
              't*': lambda at, g, n, c: f.put(at, mix((0, drag(1.4, .7), 0), (.1, lash(), -8)), -12), 's*': lambda at, g, n, c: f.put(at, drag(1.3, .72), -11), 'b*': lambda at, g, n, c: f.put(at, mix((0, P('R23-10', 11.5, .5, .8), 0), (.1, P('R13-57', 3.6, 1., .9, hit=False, a=.05, r=.6), -4)), -13),
              'm*': lambda at, g, n, c: f.put(at, P('R13-57', 6, 1.7, .85, hit=False, a=.2, r=.5), -14), 'u*': lambda at, g, n, c: f.put(at - .05, mix((0, swing(.6), 0), (.05, drag(.5, 1.), -4)), -3), 'hit*': lambda at, g, n, c: f.put(at, mix((0, body(2.), 0), (.01, one(DROP, .3, .6), -7), (.03, splash(1.2, .9), -7)), -1)})


@film
def chet_ti_snake(f):
    f.air('R18-25', 2, 38, -39, lo=150, hi=3800)
    score(f, {'a': lambda at, g, n, c: f.put(at, mix((0, swing(.5), 0), (.1, P('R27-12', 20, 1., .85, hit=False, a=.1, r=.5), -4)), -7), 'e': lambda at, g, n, c: f.put(at, mix((0, one(DROP, .5, 1.), 0), (.14, one(DROP, .4, 1.15), -4), (.26, clank(.95, .3), -6)), -9), 'm': lambda at, g, n, c: f.put(at, P('R13-57', 2, 1.1, .8, hit=False, a=.1, r=.5), -13),
              'c': lambda at, g, n, c: f.put(at, mix((0, splash(2., 2.), 0), (.01, body(2.4), -3), (.15, P('R27-12', 4, 2., .7, hit=False, a=.05, r=.6), -5)), 3), 'd': lambda at, g, n, c: f.put(at, splash(1.3, 1.1), -6), 'k': lambda at, g, n, c: f.put(at, drips(1.2), -18)})


# ───────── Ngựa: vó sắt trên đá, bờm lửa phần phật ─────────
@film
def ngo(f):
    wind(f, -41); f.air('R28-02', 1, 11, -43, lo=300, shape=[(0, -6), (f.real(.4), -4), (f.real(2), 2), (f.secs, 2)])
    def step(at, g, n, c): f.put(at, mix((0, hoof(1.25), 0), (.01, one(FIREWAVE, .25, 1.15, a=.01, r=.6), -11)), -8 + g)
    slam = lambda: mix((0, hoof(1.7), 0), (.035, hoof(1.6), -2), (0, body(1.8), -1), (.03, fire(1.1, .8), -4), (.08, tumble(6, 1.1), -12))
    score(f, {'m': lambda at, g, n, c: f.put(at, P('R22-11', 20, 2., .9, hit=False, a=.8, r=.5), -24), 'r': lambda at, g, n, c: f.put(at, fire(1.2, .75), -14, wet=2) if n == 0 else f.put(at, mix((0, P('R27-32', 9, 1.1, .8, hit=False, a=.1, r=.5), 0), (.05, fire(.8, .9), -4)), -12),
              's': step, 'v': lambda at, g, n, c: f.put(at, mix((0, swing(.5), 0), (.02, fire(.9, .85), -3)), -8), 'd': lambda at, g, n, c: f.put(at, mix((0, slam(), 0), (.05, gravel(.6), -8)), -2) if n == 0 else f.put(at, mix((0, slam(), 0), (.06, P('R10-10', 8.5, 1.5, .85, lo=120, hit=False, a=.03, r=.6), -3), (.08, scrape(1., .8), -7)), 0),
              'k': lambda at, g, n, c: f.put(at - .05, fire(1.3, .85, -1), -8), 't*': lambda at, g, n, c: f.put(at, mix((0, swing(.5), 0), (.05, fire(.8, .9), -4)), -10), 's*': lambda at, g, n, c: f.put(at, hoof(1.25), -9 + g),
              'hit*': lambda at, g, n, c: f.put(at, slam(), 0) if n == 0 else None, 'u*': lambda at, g, n, c: f.put(at, mix((0, slam(), 0), (.02, fire(1.8, .65, -1), -1)), 1)}, [('d', 1)])


@film
def chet_ngo(f):
    wind(f, -41); f.air('R28-02', 1, 11, -43, lo=300, shape=[(0, 2), (2.8, 0), (4, -16), (5, -24)])
    score(f, {'b': lambda at, g, n, c: f.put(at, mix((0, hoof(1.4), 0), (.13, hoof(1.3), -2), (.31, hoof(1.3), -3)), -6), 'v': lambda at, g, n, c: f.put(at, mix((0, swing(.5), 0), (.05, fire(.7, .9), -5)), -9), 'd': lambda at, g, n, c: f.put(at, mix((0, hoof(1.7), 0), (.06, hoof(1.6), -2)), -4),
              'c': lambda at, g, n, c: f.put(at, mix((0, quake(2., 9, 1.6), 0), (.1, P('R10-10', 8.6, 1.1, .8, lo=120, hit=False, a=.03, r=.6), -6), (.3, hoof(1.3), -10)), 2), 'e': lambda at, g, n, c: f.put(at, mix((0, fire(1., .75), 0), (.35, P('R19-39', .3, 1.4, .8, hit=False, a=.25, r=.7), -6)), -11), 'k': lambda at, g, n, c: f.put(at, tumble(3, .6), -20)})


# ───────── Dê: gió đỉnh núi, tuyết lún, băng nứt rồi vỡ ─────────
def snow(w=1.2): return mix((0, one(DIRT, .4, .85 * jit(), lo=120, r=.5), 0), (.005, body(w), -4))
def ice(n=4, dur=.6): return mix((0, one(STICK, .2, .8), 0), *[(rng.uniform(.02, dur * .6), one(STICK, .18, rng.uniform(.8, 1.3), lo=500, r=.7), -rng.uniform(4, 12)) for _ in range(n)], (0, P('R04-38', rng.uniform(4.5, 8), dur, .85, lo=700, hit=False, a=.01, r=.6), -8))


@film
def mui(f):
    f.air('R27-28', 4, 58, -36, hi=4500)
    ledge = lambda: mix((0, hoof(1.7), 0), (.005, ice(5, .7), -3), (.06, shatter(1.1, 1.1), -6), (.15, tumble(6, 1.1, .9), -11))
    score(f, {'m': None, 'k': lambda at, g, n, c: f.put(at, ice(5, .8) if n == 0 else mix((0, shatter(1.1, 1.2), 0), (0, crack(1.2), -2), (.1, tumble(7, 1.2, .9), -8)), -13 if n == 0 else -6),
              's': lambda at, g, n, c: f.put(at, snow(1.3), -13 + g) if n < 4 else f.put(at, ledge(), -4) if n < 7 else f.put(at, mix((0, body(2.), 0), (.01, snow(1.5), -3)), -4) if n == 7 else f.put(at, snow(1.5), -10),
              'v': lambda at, g, n, c: f.put(at, mix((0, swing(.5), 0), (0, ice(3, .4), -7)), -8 + 2 * n), 'd': lambda at, g, n, c: f.put(at, mix((0, quake(2.5, 12, 1.8), 0), (.01, P('R28-10', 14.53, 2., .66, r=.5), -2), (.02, ice(8, 1.1), -5)), 3),
              'r': lambda at, g, n, c: f.put(at, mix((0, P('R18-14', 8, 1., .8, lo=150, hit=False, a=.05, r=.5), 0), (.1, one(FLAP, .7, .85), -5)), -13), 't*': None,
              'hit*': lambda at, g, n, c: f.put(at, mix((0, quake(1.8, 6, 1.), 0), (.02, shatter(1.15, 1.3), -4), (.05, ice(12, 1.3), -3)), -2) if n < 2 else None, 'r*': lambda at, g, n, c: f.put(at, mix((0, P('R28-03', 24, 1.6, .7, lo=90, hit=False, a=.4, r=.5), 0), (.3, ice(5, 1.2), -4)), -13),
              'u*': lambda at, g, n, c: f.put(at, mix((0, quake(2.5, 10, 1.6), 0), (.02, P('R28-10', 14.53, 1.9, .7, r=.5), -3), (.04, ice(14, 1.5), -3)), 2)}, [('d', 0)])


@film
def chet_mui(f):
    f.air('R27-28', 4, 58, -36, hi=4500)
    score(f, {'a': lambda at, g, n, c: f.put(at, mix((0, ice(5, .6), 0), (0, snow(1.4), -3)), -8), 'b': lambda at, g, n, c: f.put(at, swing(.5), -9), 'd': lambda at, g, n, c: f.put(at, mix((0, body(2.1), 0), (.01, snow(1.6), -3), (.03, ice(4, .6), -6)), -3),
              'c': lambda at, g, n, c: f.put(at, mix((0, quake(2.4, 9, 1.6), 0), (.03, one(DIRT, .8, .6), -4), (.04, shatter(1.2, 1.4), -5)), 3), 'e': lambda at, g, n, c: f.put(at, mix((0, P('R28-10', 14.53, 1.7, .78, r=.5), 0), (.03, ice(10, 1.3), -4)), -6), 'm': None})


# ───────── Khỉ: chân nện cầu thép, xích kéo lê, nắm đấm nện ngực ─────────
def plate(w=1.5): return mix((0, P('R15-07', rng.choice([3.3, 4.9, 8.2, 13.9, 16.7, 20.1]), .5, .62 * jit(), r=.6), 0), (.003, body(w), -1), (.02, clank(.55, .4), -9))


@film
def than(f):
    wind(f, -39); f.air('R16-42', 15, 38, -55, hi=1200, rate=.6)
    score(f, {'s': lambda at, g, n, c: (f.put(at, plate(1.6), -7 + .6 * n), f.put(at + .1, chains(.3, .9), -18)), 'm': lambda at, g, n, c: f.put(at, mix((0, plate(1.8), 0), (.15, P('R26-05', 29.9, 1., .8, hit=False, a=.1, r=.5), -11), (.1, chains(.8), -9)), -5),
              'k': lambda at, g, n, c: f.put(at, chains(.7, .75), -19) if n == 0 else f.put(at, mix((0, chains(1.5, .75), 0), (.1, clank(.6), -5)), -7), 'v': lambda at, g, n, c: f.put(at, mix((0, plate(2.), 0), (.03, swing(.5), -3), (.15, chains(.8), -8)), -4),
              'd': lambda at, g, n, c: f.put(at, mix((0, quake(2.3, 16, 2.), 0), (.03, one(HOLLOW, .8, .5), -3)), 3), 'r': lambda at, g, n, c: f.put(at, mix((0, chains(1.3, .8), 0), (.1, gravel(.7, .7), -5)), -12),
              'trong*': lambda at, g, n, c: f.put(at, mix((0, one(SACK, .35, .8, hi=2600), 2), (0, one(HOLLOW, .7, .72, hi=900), 4), (.002, one(PAW, .25, .8), -3), (.004, P('R15-07', 4.9, .35, .6, r=.6), -11)), 3 + .6 * min(n, 5), far=11, wet=3), 'hit*': lambda at, g, n, c: f.put(at - .05, mix((0, swing(.6), 0), (.05, chains(.9, .9), -4), (.05, one(RING, .9, .5), -9)), 1)}, [('d', 0)])


@film
def chet_than(f):
    wind(f, -39)
    score(f, {'b': lambda at, g, n, c: f.put(at, mix((0, swing(.55), 0), (.1, body(1.8), -4)), -7), 'e': lambda at, g, n, c: f.put(at, mix((0, clank(.65, .5), 0), (.05, chains(1.1, .8), -2), (.1, one(RING, .7, .5), -10)), -8), 'd': lambda at, g, n, c: f.put(at, mix((0, body(1.9), 0), (.05, gravel(.4), -9)), -4 - 5 * n),
              'c': lambda at, g, n, c: f.put(at, mix((0, quake(2.3, 12, 1.8), 0), (.2, body(1.8), -5), (.1, chains(1., .75), -8)), 3), 'k': lambda at, g, n, c: f.put(at, chains(1.1, .8), -15)})


# ───────── Gà: cánh thép quạt gió, lông thép leng keng khẽ, cựa chẻ đá ─────────
def quill(n=4): return mix(*[(rng.uniform(0, .16), one(STAB, .3, rng.uniform(.95, 1.25), lo=900, r=.6), -rng.uniform(0, 8)) for _ in range(n)])
def steel(rate=.6, dur=.9): return mix((0, wing(rate, dur), 0), (.06, quill(4), -14))


@film
def dau(f):
    wind(f, -40)
    score(f, {'m': lambda at, g, n, c: f.put(at, P('R22-11', 24, 1.6, 1., hit=False, a=.5, r=.5), -25), 'k': lambda at, g, n, c: f.put(at, mix((0, one(STAB, .5, .8), 0), (.004, one(PICK, .3, 1.1), -5), (.01, one(RING, 1., .8), -13)), -11) if n == 0 else f.put(at, quill(6), -15),
              's': lambda at, g, n, c: f.put(at - .08, steel([.8, .55, .55, .58, .5][min(n, 4)], 1.), [-16, -6, -7, -8, -5][min(n, 4)]), 'v': lambda at, g, n, c: f.put(at, mix((0, swing(.4), 0), (.05, P('R28-07', 12.2, 1.4, .8, hi=3500, hit=False, a=.35, r=.4), -4)), -7),
              'd': lambda at, g, n, c: f.put(at, mix((0, quake(1.7, 9, 1.3), 0), (.01, claws(4, .03), -5), (.05, scrape(.8, .8), -4)), 0), 'r': lambda at, g, n, c: f.put(at, mix((0, steel(.75, .7), 0), (.18, steel(.8, .6), -3)), -7),
              't*': lambda at, g, n, c: f.put(at, steel(.5, 1.2), -8), 's*': lambda at, g, n, c: f.put(at - .05, steel(.75, .6), -8) if n == 0 else None,
              'hit*': lambda at, g, n, c: f.put(at - .05, mix((0, swing(1., WHOOSH), 0), (.05, one(STAB, .35, .9), -5)), -4) if n < 2 else f.put(at, mix((0, body(1.5), 0), (.01, claws(3), -7), (.03, gravel(.4), -9)), -4) if n == 2 else None,
              'u*': lambda at, g, n, c: f.put(at - .05, mix((0, swing(.6), -2), (.05, one(RING, 1.3, .62), -4), (.055, clank(.8), -6), (.07, quill(7), -9)), 0)}, [('d', 0)])


@film
def chet_dau(f):
    wind(f, -40)
    score(f, {'a': lambda at, g, n, c: f.put(at, steel(.6, .9), -7), 'k': lambda at, g, n, c: f.put(at, quill(6), -14), 'c': lambda at, g, n, c: f.put(at, mix((0, quake(1.9, 9, 1.4), 0), (.05, clank(.7, .5), -8), (.1, quill(8), -11)), 1), 'v': lambda at, g, n, c: f.put(at, steel(.6, .9), -8),
              'b': lambda at, g, n, c: f.put(at, steel(.8, .6), -12 - 5 * n), 'e': lambda at, g, n, c: f.put(at, mix((0, one(DROP, .4, 1.1), 0), (.16, one(DROP, .35, 1.25), -5), (.3, quill(4), -7)), -13)})


# ───────── Chó: giông, sấm theo từng tia sét, xích đứt kéo lê ─────────
@film
def tuat(f):
    wind(f, -33, hi=5000); f.air('R27-29', 5, 50, -46)
    run = lambda: mix((0, pad(1.4), 0), (.01, claws(2, .015), -8), (.05, chains(.28, 1.), -9))
    score(f, {'m': lambda at, g, n, c: f.put(at, boom('R30-30', .8, 3.6, .9, 700), -12 + 2 * n, wet=2), 'k': lambda at, g, n, c: f.put(at, [mix((0, boom('R30-28', .5, 3., 1.05), 0)), mix((0, one(BRICK, .6, .8), 0), (0, body(1.5), -2), (.08, tumble(5, .9), -10)), mix((0, chains(1.1, .9), 0), (.2, one(FLAP, .5, .9), -6)), mix((0, chains(.7, .95), 0), (.45, one(DROP, .4, .8), -3), (.5, chains(.5, 1.), -4))][min(n, 3)], [-4, -4, -9, -7][min(n, 3)]),
              's': lambda at, g, n, c: f.put(at, run(), -10 + .6 * min(n, 7)), 'r': lambda at, g, n, c: f.put(at, mix((0, boom('R22-13', 7.3, 4.2), 0), (0, P('R30-28', .5, 1.2, 1.2, r=.6), -2)), 2), 'v': lambda at, g, n, c: f.put(at, mix((0, swing(.5), 0), (.1, chains(.7), -8)), -8),
              'd': lambda at, g, n, c: f.put(at, mix((0, quake(2.1, 12, 1.7), 0), (.02, boom('R22-13', 14.0, 3.6, .9), -4), (.06, chains(.9), -9)), 2), 't*': lambda at, g, n, c: f.put(at, swing(.55), -9), 'hit*': lambda at, g, n, c: f.put(at - .02, mix((0, one(WOOD, .2, 1.05, r=.7), 0), (0, one(SACK, .25, 1.2), -3), (0, swing(.9, WHOOSH), -6)), -2) if n < 5 else None,
              'u*': lambda at, g, n, c: f.put(at, mix((0, one(WOOD, .3, .8, r=.7), -2), (0, body(1.9), 0), (.03, one(WOOD, .25, .95, r=.7), -4), (.05, chains(.7), -8)), 0)}, [('d', 0)])


@film
def chet_tuat(f):
    wind(f, -33, hi=5000)
    score(f, {'b': lambda at, g, n, c: f.put(at, mix((0, pad(1.6), 0), (.14, pad(1.5), -3), (.05, chains(.6), -7)), -6), 'k': lambda at, g, n, c: f.put(at, chains(1., .85), -10 - 5 * n), 'e': lambda at, g, n, c: f.put(at, boom('R22-13', 20.7, 3.6, 1.), 0), 'c': lambda at, g, n, c: f.put(at, mix((0, quake(2.1, 10, 1.6), 0), (.2, body(1.7), -5), (.1, chains(.9), -8)), 3),
              'd': lambda at, g, n, c: f.put(at, mix((0, body(1.7), 0), (.05, gravel(.4), -8)), -6)})


# ───────── Lợn: đầu máy hơi nước biết chạy: xì hơi, tôn thép, nện móng ─────────
def steam(dur=1.2, rate=.9): return P('R20-41', .35, dur, rate, lo=120, hit=False, a=.03, r=.55)
def chuff(i): return P('R20-44', [16.4, 17.9, 19.3, 20.6, 21.8, 22.8, 23.7, 24.6][i % 8], .45, .95, r=.6, a=.02)
def iron(w=1.7): return mix((0, hoof(w), 0), (.004, body(w * 1.1), -2), (.012, clank(.55, .4), -7))


@film
def thiet_giac(f):
    wind(f, -41); f.air('R17-34', 1, 16, -45, lo=150)
    crash = lambda: mix((0, P('R29-28', 7.35, 2.6, .8, r=.5), 0), (0, P('R20-33', 1.1, 1.6, .7, hit=False, a=.01, r=.5), -3))
    score(f, {'m': lambda at, g, n, c: (f.put(at, mix((0, chuff(n), 0), (.45, chuff(n + 1), 1)), -15 + 3 * n, wet=2)), 's': lambda at, g, n, c: (f.put(at, iron(1.7), -8 + .5 * n if n < 8 else -4), f.put(at + .05, chuff(n + 2), -15 + .5 * min(n, 8)) if n < 8 else None) if n < 10 else f.put(at, mix((0, P('R29-04', 1.2, 1.9, .65, lo=60, hit=False, a=.02, r=.6), 0), (.1, tumble(14, 1.8, 1.1), -3)), -3),
              'v': lambda at, g, n, c: f.put(at, mix((0, P('R28-07', 6.55, 1.8, .8, hit=False, a=.05, r=.5), 0), (.05, swing(.4), -2)), -6), 'k': lambda at, g, n, c: f.put(at, steam(1.2), -11) if n == 0 else f.put(at, mix((0, clank(.7), 0), (.3, steam(1.), -5)), -14),
              'd': lambda at, g, n, c: f.put(at, mix((0, quake(2.5, 14, 2.), 0), (.01, crash(), -5)), 2) if n == 0 else f.put(at, mix((0, crash(), 0), (0, quake(2.2, 12, 1.8), 0)), 3), 'r': lambda at, g, n, c: f.put(at, mix((0, P('R20-41', 2.45, 1.7, .95, hit=False, a=.05, r=.5), 0), (.1, clank(.6), -7)), -12),
              't*': lambda at, g, n, c: f.put(at, mix((0, P('R10-52', 6, .9, .7, lo=90, hit=False, a=.08, r=.4), 0), (.05, one(SCRAPE, .7, .6), -5)), -8), 's*': lambda at, g, n, c: f.put(at, mix((0, P('R10-52', 12, .9, .7, lo=90, hit=False, a=.08, r=.4), 0), (.05, one(SCRAPE, .7, .62), -5)), -7) if n == 0 else f.put(at, tumble(6, 1.1), -14),
              'k*': lambda at, g, n, c: f.put(at, mix((0, P('R26-14', 9.12, 1.1, .62, r=.6), 0), (0, crack(1.3), -1), (.1, tumble(5, .9), -11)), -4), 'v*': lambda at, g, n, c: f.put(at, mix((0, P('R16-42', 3, 1.1, .7, lo=80, hit=False, a=.15, r=.4), 0), (.1, tumble(8, 1.1), -4), (.3, steam(.8), -6)), -9), 'hit*': None, 'u*': lambda at, g, n, c: f.put(at, mix((0, quake(2.5, 13, 1.7), 0), (.02, clank(.5, .6), -5)), 3)}, [('d', 0)])


@film
def chet_thiet_giac(f):
    wind(f, -41)
    crash = lambda: mix((0, P('R29-28', 16.4, 2.6, .8, r=.5), 0), (0, P('R20-33', 1.1, 1.6, .7, hit=False, a=.01, r=.5), -4))
    score(f, {'b': lambda at, g, n, c: f.put(at, mix((0, iron(1.8), 0), (.05, steam(.9), -6)), -5), 'd': lambda at, g, n, c: f.put(at, mix((0, iron(1.9), 0), (.17, iron(1.7), -3)), -4), 'c': lambda at, g, n, c: f.put(at, mix((0, quake(2.5, 12, 1.8), 0), (.02, crash(), -3)), 3),
              'e': lambda at, g, n, c: f.put(at, mix((0, P('R20-41', .35, 2., .85, hit=False, a=.15, r=.7), 0), (.3, P('R17-34', 5, 2.2, .9, lo=800, hit=False, a=.3, r=.6), -5)), -10), 'k': lambda at, g, n, c: f.put(at, clank(.62, .5), -13 - 5 * n)})


# ───────── Bước chân trong trận: đúng tiếng bước lúc đang chạy trong phim của từng con, tách riêng ba bước ─────────
class Steps(Film):
    """Phim giả chỉ có bước chân, không gió, không tiếng nền."""
    def air(s, *a, **k): pass
    def done(s):
        x = s.dry.sum(0)
        for i in range(3):
            a = int((1 + 1.5 * (i + 9) - .09) * R); y = filt(x[a:a + int(.95 * R)], 34); m = np.abs(y); a = max(0, int(np.argmax(m > m.max() * .12)) - int(.004 * R)); y = y[a:a + int(.7 * R)].copy()
            y[:96] *= np.linspace(0, 1, 96); e = int(.3 * R); y[-e:] *= np.cos(np.linspace(0, np.pi / 2, e)) ** 2
            y = signal.resample_poly(y, 1, R // 24000); y = np.tanh(y / np.abs(y).max() * 1.5); y *= .8 / np.abs(y).max()
            with wave.open(os.path.join(DST, f'{s.id}_{i}.wav'), 'wb') as o: o.setnchannels(1); o.setsampwidth(2); o.setframerate(24000); o.writeframes((y * 32767).astype('<i2').tobytes())
        print(f'{s.id:12s} ba bước, mỗi bước {len(y) / 24000:.2f}s')


if __name__ == '__main__':
    if ONLY == ['buoc']:   # lấy bước thứ 10 tới 12: lúc đó con nào cũng đã chạy hết sức
        for id in STOMP:
            G['films'][id] = {'secs': 24., 'say': 0, 'hush': 99, 'cues': [{'at': 1 + 1.5 * i, 'note': 's', 'part': 'vào', 'gain': 1} for i in range(13)]}; G['clock'].pop(id, None); G.get('path', {}).pop(id, None)
            rng = np.random.default_rng(len(id) * 7 + ord(id[0])); _turn.clear(); f = Steps(id); FILMS[id](f); f.done()
        sys.exit()
    for id in ONLY or G['films']:
        import zlib
        rng = np.random.default_rng(zlib.crc32(id.encode())); _turn.clear(); f = Film(id); FILMS[id](f); f.done()

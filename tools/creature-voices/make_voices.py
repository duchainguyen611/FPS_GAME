"""Dựng tiếng loài vật của 12 ải Vượt ải (quái con kêu lúc ra khỏi hang).

Người dùng 2026-12-29: "mỗi boss 1 tiếng kêu riêng", "nghe nó ngầu, nguy hiểm và đúng loài vật"; zombie Đại Dịch kêu kiểu khác, con nào cũng giống nhau.
Cách làm: lấy bản ghi thú thật (nguồn và giấy phép: README.md cạnh file này), hạ giọng cho ra con to, đệm hơi gầm trầm bám theo
độ to của tiếng thật, rồi cho vang trong hang. Không hát bằng họa âm: đã thử với mèo, chuột, tiếng sủa và nghe ra đàn điện tử.

Chạy: python -I tools/creature-voices/make_voices.py <thư mục WAV nguồn> [tên boss …]
Ghi ra public/assets/audio/creatures/<boss>_gam.wav (gầm) và <boss>_gu.wav (gừ ngắn).
"""
import os
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, istft, resample, resample_poly, sosfiltfilt, stft

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public', 'assets', 'audio', 'creatures')
SR, OUT_SR = 44100, 24000
SRC = ''
rng = np.random.default_rng(12)


# ───────── Công cụ ─────────
def band(x, lo=None, hi=None, order=2):
    if lo: x = sosfiltfilt(butter(order, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfiltfilt(butter(order, min(hi, SR * 0.49), 'low', fs=SR, output='sos'), x)
    return x


def line(n, pts):
    """Đường gấp khúc theo giây: [(giây, giá trị), …]."""
    t = np.arange(n) / SR
    return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])


def fade(x, a=0.01, b=0.06):
    x = x.copy(); i, o = max(1, int(a * SR)), max(1, int(b * SR))
    x[:i] *= np.linspace(0, 1, i) ** 1.5; x[-o:] *= np.linspace(1, 0, o) ** 1.5
    return x


def unit(x): return x / (np.abs(x).max() + 1e-9)


def denoise(x, k=1.6, floor=0.06):
    """Bớt ồn nền: trừ phổ của các khung im nhất."""
    f, t, Z = stft(x, SR, nperseg=2048, noverlap=1536)
    M = np.abs(Z); quiet = np.argsort(M.sum(0))[:max(3, M.shape[1] // 10)]
    g = np.clip(1 - k * M[:, quiet].mean(1, keepdims=True) / (M + 1e-9), floor, 1)
    return istft(Z * g, SR, nperseg=2048, noverlap=1536)[1][:len(x)]


def cut(name, a, b, clean=0.0, lo=70, hi=None, out=0.06):
    sr, x = wavfile.read(os.path.join(SRC, name + '.wav'))
    assert sr == SR, name
    x = x.astype(np.float64) / 32768
    if clean: x = denoise(x[int(max(0, a - 1.5) * SR):int((b + 1.5) * SR)], clean); a, b = min(a, 1.5), min(a, 1.5) + b - a
    return unit(fade(band(x[int(a * SR):int(b * SR)], lo, hi), 0.012, out))


def deep(x, r):
    """Hạ giọng r lần (r < 1 trầm hơn và dài ra), như con vật to hơn."""
    return resample(x, int(len(x) / r))


def drift(n, step, sd):
    """Trôi ngẫu nhiên êm quanh 0: cổ họng thật không bao giờ đều tăm tắp."""
    at = np.arange(0, n + step, step)
    return np.interp(np.arange(n), at, rng.normal(0, sd, len(at)))


def rough(x, hz, depth):
    """Rung thô trong họng, không đều."""
    return x * (1 - depth * 0.5 * (1 + np.sin(2 * np.pi * np.cumsum(hz * (1 + drift(len(x), 2205, 0.18))) / SR)))


def follow(x, ms=35):
    k = int(ms * SR / 1000); return np.sqrt(np.maximum(0, fftconvolve(x * x, np.hanning(k) / np.hanning(k).sum(), 'same')))


def noise(n, lo, hi): return unit(band(rng.normal(0, 1, n), lo, hi))


def throat(x, f0, amount, bright=1.0):
    """Hơi gầm trầm dưới họng, to nhỏ theo x: làm con vật nghe nặng và dữ mà vẫn giữ giọng thật ở trên."""
    n = len(x); ph = np.cumsum(f0 * (1 + drift(n, 900, 0.09))) / SR
    pulse = (np.exp(-14 * (ph % 1)) - 0.07) * (1 + 1.2 * rng.normal(0, 1, n))
    v = 0
    for f, q, g in ((95, 0.5, 1), (230, 0.45, 0.8), (520, 0.4, 0.45 * bright), (1150, 0.35, 0.22 * bright)): v = v + g * unit(band(pulse, f * (1 - q), f * (1 + q)))
    return x + amount * unit(v * unit(follow(x)))


def put(total, *parts):
    """Xếp các lớp: (giây bắt đầu, độ to, tiếng)."""
    out = np.zeros(int(total * SR))
    for at, g, x in parts:
        i = int(at * SR); m = min(len(x), len(out) - i)
        if m > 0: out[i:i + m] += g * x[:m]
    return out


def cave(x, wet, secs=1.0, dark=2600):
    n = int(secs * SR); t = np.arange(n) / SR
    ir = band(rng.normal(0, 1, n) * np.exp(-5.2 * t / secs), 120, dark)
    for d, g in ((0.031, 9), (0.052, 7), (0.083, 5)): ir[int(d * SR)] += g * np.abs(ir).max()
    w = fftconvolve(np.concatenate([x, np.zeros(int(secs * 0.7 * SR))]), ir / np.sqrt((ir ** 2).sum()))[:len(x) + int(secs * 0.7 * SR)]
    return np.concatenate([x, np.zeros(len(w) - len(x))]) + wet * w * np.sqrt((x ** 2).mean() / (w ** 2).mean() + 1e-12)


def finish(x, grit=1.6, wet=0.15, secs=0.8, level=0.24):
    """Bão hòa nhẹ, vang hang, cân cùng một độ to nghe được cho mọi con."""
    x = np.tanh(grit * unit(band(x, 38))) / np.tanh(grit)
    x = cave(x, wet, secs)
    loud = follow(band(x, 250, 6000, 1), 350).max()
    x = x * level / loud
    over = np.abs(x) > 0.7
    x[over] = np.sign(x[over]) * (0.7 + 0.27 * np.tanh((np.abs(x[over]) - 0.7) / 0.27))
    live = np.nonzero(follow(x, 20) > 0.004)[0]
    return fade(x[max(0, live[0] - 200):live[-1] + 1], 0.004, 0.18)


def save(name, x):
    y = resample_poly(x, OUT_SR // 300, SR // 300)
    y *= min(1, .97 / np.abs(y).max())
    os.makedirs(OUT, exist_ok=True)
    wavfile.write(os.path.join(OUT, name + '.wav'), OUT_SR, (np.clip(y, -1, 1) * 32767).astype(np.int16))
    print(f'{name:22s} {len(y) / OUT_SR:4.2f} s  đỉnh {np.abs(y).max():.2f}')


# ───────── Từng con ─────────
# Mức hạ giọng dò bằng ear.mjs: hạ quá là máy (và người) nghe ra xe cộ, còi, nhạc cụ chứ không còn ra con vật.
def gnash(d, hz=17):
    """Răng nghiến lách cách."""
    out = np.zeros(int(d * SR)); t = 0.0
    while t < d - .03: k = int(.022 * SR); i = int(t * SR); out[i:i + k] += noise(k, 1500, 7500) * np.exp(-np.arange(k) / (k * .22)) * rng.uniform(.5, 1); t += rng.uniform(.75, 1.25) / hz
    return out


def snort(d, flutter=24, lo=180, hi=2600):
    """Phì mũi."""
    n = int(d * SR); return unit(noise(n, lo, hi) * (.35 + .65 * np.abs(np.sin(np.pi * flutter * np.arange(n) / SR)) ** .7) * line(n, [(0, 0), (.03, 1), (d * .5, .7), (d, 0)]))


def hiss(d, lo=2200, hi=9500, rise=.12):
    n = int(d * SR); return unit((noise(n, lo, hi) + .35 * noise(n, 900, 2600)) * line(n, [(0, 0), (d * rise, 1), (d * .6, .75), (d, 0)]))


def under(x, d, g, ms=30):
    """Giọng trầm d nằm dưới x và chỉ to khi x to. Nối vòng chồng mép: lặp lại từ đầu thì nghe ra tiếng chó sủa."""
    n, k = len(x), int(.12 * SR); out, w = np.zeros(n + len(d)), np.ones(len(d)); w[:k] = np.linspace(0, 1, k) ** .5; w[-k:] = np.linspace(1, 0, k) ** .5
    for f, i in enumerate(range(0, n, len(d) - k)): out[i:i + len(d)] += (d if f % 2 == 0 else d[::-1]) * w
    d = unit(out[:n]); return x + g * fade(unit(d / (follow(d, 60) + .12) * (.12 + .88 * unit(follow(x, ms)))), .01, .12)


def plain(name, a, b, clean, lo, hi=None, out=.1):
    """Bản thu thật để nguyên: chỉ cắt, bớt ồn nền và cân độ to. Người dùng 2026-12-29: tiếng chuột, khỉ, rắn con phải tự nhiên, không pha giọng quái."""
    x = cut(name, a, b, clean, lo, hi, out); x = x * .24 / follow(band(x, 250, 6000, 1), 350).max()
    return x * min(1, .95 / np.abs(x).max())


def ty_rat():
    # Chuột: chuột lang rít thật
    return plain('cl_wheek', 1.8, 3.42, 1, 250), plain('cl_wheek', .95, 2.12, 1, 250)


def suu():
    # Trâu: "ò" trầm kéo dài chồng lên bò rừng rống, kết bằng tiếng phì mũi
    moo, elk = cut('goats', 13.47, 14.55, 1.4, 160), cut('nps_elk_1', 2.0, 3.7, 1.0, 200)
    b = cut('nps_bison_1', 1.55, 2.85, 1.0, 60)
    roar = put(3.6, (0, 1, deep(moo, .56)), (.1, .8, deep(elk, .52)), (.35, .7, deep(b, .8)), (3.0, .3, snort(.5, 19)))
    growl = put(1.5, (0, .35, snort(.35, 22)), (.2, 1, deep(cut('goats', 13.47, 14.3, 1.4, 160), .64)), (.25, .5, deep(cut('nps_bison_1', 5.55, 6.25, 1.0, 60), .8)))
    return finish(throat(roar, 44, .15), 1.7, .16, .9), finish(growl, 1.5, .1, .5)


def dan():
    # Hổ: tiếng hổ giận thật, gầm hai nấc
    r1, r2 = cut('tiger', 26.0, 28.3, .6, 75), cut('tiger', 11.0, 12.35, .6, 75)
    roar = put(3.6, (0, .9, deep(r2, .9)), (.95, 1, deep(r1, .87)))
    growl = put(1.2, (0, 1, deep(cut('tiger', 26.0, 26.95, .6, 75), .92)))
    return finish(roar, 1.8, .16, .9), finish(growl, 1.6, .1, .5)


def mao():
    # Mèo: gào ré như mèo đánh nhau ban đêm, rồi khè. Bản ghi là khỉ mũ hét, hạ 0,35–0,4 lần thì nghe ra đúng mèo gào
    y = lambda a, b, r, lo: deep(cut('khi_het', a, b, .6, lo, out=.06), r)
    roar = put(3.1, (0, 1, y(1.9, 2.8, .35, 900)), (2.45, .12, hiss(.6)))
    growl = put(1.9, (0, 1, y(2.6, 3.3, .4, 300)))
    return finish(roar, .5, .03, .4), finish(growl, .5, .03, .4)


def hac_long_dia_tam():
    # Rồng: bò rừng hạ rất trầm làm thân, cá sấu rống và hổ gầm ở trên, vang rộng hơn mọi con
    moo, b, g = cut('bison', .02, 2.3, 1.0, 60), cut('nps_bison_1', 1.55, 2.85, 1.0, 60), cut('gator', .82, 2.4, .8, 40)
    roar = put(4.4, (0, 1, deep(moo, .54)), (.1, .8, deep(b, .55)), (.2, .5, deep(g, .8)), (1.0, .5, deep(cut('tiger', 26.0, 28.3, .6, 75), .82)))
    growl = put(2.0, (0, 1, deep(cut('gator', 4.82, 6.4, .8, 40), .92)), (.03, .5, deep(cut('bison', .02, 1.0, 1.0, 60), .56)))
    return finish(throat(roar, 33, .1), 2.0, .24, 1.5), finish(growl, 1.7, .1, .6)


def ti_snake():
    # Rắn: đuôi chuông thật
    return plain('rattle', 2, 3.5, 0, 700, None, .3), plain('rattle', 2.3, 3.4, 0, 700, None, .3)


def ngo():
    # Ngựa: hí thật, kèm chính tiếng ấy trầm hơn cho ra ngựa quỷ, kết bằng tiếng phì mũi
    w = cut('whinny', 18.12, 20.38, 0, 150)
    roar = put(3.4, (0, 1, deep(w, .85)), (.04, .35, deep(w, .7)), (2.6, .35, snort(.6, 26)))
    growl = put(1.5, (0, .35, snort(.38, 27)), (.3, 1, deep(cut('whinny', 5.55, 6.6, 0, 150), .87)))
    return finish(throat(roar, 50, .08), 1.6, .15, .8), finish(growl, 1.4, .1, .5)


def mui():
    # Dê: be thật hai con chồng nhau, kèm giọng quỷ trầm bên dưới
    a, b = cut('goats', 39.22, 40.2, 1.4, 160), cut('goats', 13.47, 14.55, 1.4, 160)
    roar = put(2.6, (0, 1, deep(b, .86)), (.85, 1, rough(deep(a, .84), 11, .3)), (.05, .35, deep(b, .56)), (.9, .4, deep(a, .55)))
    growl = put(1.2, (0, 1, rough(deep(cut('goats', 13.47, 14.4, 1.4, 160), .9), 12, .3)), (0, .3, deep(cut('goats', 13.47, 14.1, 1.4, 160), .6)))
    return finish(throat(roar, 47, .1), 1.7), finish(growl, 1.5, .1, .5)


def than():
    # Khỉ: khỉ mũ hét thật
    return plain('khi_het', 1.95, 3.25, 1, 450, 6500), plain('khi_het', 1.12, 2.35, 1, 450, 6500)


def dau():
    # Gà trống: gáy thật, giọng to xác hơn, kèm một giọng rách trầm bên dưới
    c, s = cut('rooster_s', 2.66, 4.15, 1.2, 280), cut('rooster_s', 2.66, 3.32, 1.2, 280)
    roar = put(2.5, (0, 1, deep(c, .8)), (.02, .4, rough(deep(c, .74), 34, .6)), (.04, .25, deep(c, .55)))
    growl = put(1.0, (0, 1, rough(deep(s, .82), 30, .35)))
    return finish(throat(roar, 60, .06), 1.5), finish(growl, 1.4, .1, .5)


def tuat():
    # Chó ba đầu: gầm gừ thật (hai cổ họng nhỏ chồng rất khẽ), rồi một đầu tru dài
    roar = put(4.2, (0, 1, deep(cut('growl6', .6, 2.75, 0, 60), .82)), (.2, .22, deep(cut('growl6', .2, 1.8, 0, 60), .7)), (1.75, .8, deep(cut('wolf', 3.2, 5.1, 1.0, 230, 3500, .3), .75)))
    growl = put(1.7, (0, 1, deep(cut('growl6', .2, 1.45, 0, 60), .8)))
    return finish(roar, 1.4, .1, .8), finish(growl, 1.4, .05, .4)


def thiet_giac():
    # Lợn rừng: ụt ịt thật, ré lên, rồi rống
    p, q = cut('pig', 0, .66, 0, 90), cut('lon_rit0', 0, .66, 0, 200)
    roar = put(2.9, (0, .9, deep(p, .82)), (.72, .8, deep(q, .72)), (1.5, 1, deep(p, .64)), (1.5, .4, deep(cut('nps_bison_1', 1.55, 2.4, 1.0, 60), .8)))
    growl = put(1.6, (0, 1, deep(p, .8)), (.75, .8, deep(p, .88)))
    return finish(throat(roar, 45, .08), 1.7), finish(growl, 1.5, .1, .5)


def bend(x, pts):
    """Kéo cao độ theo thời gian: [(giây, tỉ lệ), …]; vút lên rồi đổ xuống thì tiếng gầm mới có đà."""
    n = int(pts[-1][0] * SR); ph = np.cumsum(line(n, pts)); ph = ph[ph < len(x) - 1]
    return np.interp(ph, np.arange(len(x)), x)


def fry(x, hz, depth):
    """Họng rách: chuỗi xung không đều nhân vào tiếng."""
    ph = np.cumsum(hz * (1 + drift(len(x), 600, .22))) / SR
    return x * (1 - depth + depth * 1.6 * np.exp(-5 * (ph % 1)))


def crush(x, g): return np.tanh(g * unit(x))


def shine(x, g):
    """Phần rít, rách ở trên: làm méo riêng dải cao rồi trộn lại, không có thì tiếng nghe đục và cũ."""
    return unit(x) + g * unit(band(np.tanh(5 * unit(band(x, 900))), 1700, 7000))


def boom(d, a, b):
    """Cú nện trầm mở đầu."""
    t = np.arange(int(d * SR)) / SR
    return np.sin(2 * np.pi * np.cumsum(b + (a - b) * np.exp(-t * 14)) / SR) * np.exp(-t * 7)


# Zombie Đại Dịch: kiểu zombie bắn súng hiện đại (người dùng 2026-12-29, lấy Đột Kích Zombie V4 làm hướng, không lấy âm gốc):
# rít chói vút lên rồi đổ xuống gầm khàn. Một giọng chung cho cả bầy, chỉ kêu lúc bùng dịch và lúc cào người thành quái vật nên không có tiếng gừ.
def zombie_parts():
    return cut('tiger', 26.0, 28.3, .6, 75), cut('nps_elk_1', 1.95, 4.95, 1.2, 250), cut('man_pain', 25.88, 26.9, .4, 90)


def zombie():
    """Bản 1, đang dùng: thú gầm làm nền, tiếng thét đè lên ở đỉnh, giọng người rách họng ở giữa."""
    g, e, h = zombie_parts()
    x = put(2.3, (0, 1, shine(fry(crush(bend(g, [(0, .62), (.25, 1.0), (.8, .86), (2.0, .5)]), 2), 27, .45), .4)),
            (.1, .6, shine(fry(crush(bend(e, [(0, .7), (.22, 1.35), (.7, 1.15), (1.6, .55)]), 1.8), 44, .45), .5) * line(int(1.6 * SR), [(0, .3), (.15, 1), (.8, .7), (1.5, 0)])),
            (.02, .6, shine(fry(crush(bend(h, [(0, .58), (.18, .92), (.6, .76), (1.3, .44)]), 2.8), 39, .6), .4)), (0, .6, boom(.45, 95, 36)))
    return finish(x * line(len(x), [(0, .8), (.08, 1), (1.0, .95), (1.7, .5), (2.3, 0)]), 1.8, .22, 1.5, .28), None


def zombie_2():
    """Bản 2: thét quỷ, chói và cao, giọng nai sừng hú làm chính."""
    g, e, h = zombie_parts()
    x = put(2.2, (0, 1, shine(rough(bend(e, [(0, .85), (.2, 1.45), (.9, 1.3), (1.5, .95), (2.1, .7)]), 74, .35), .5)),
            (.02, .8, shine(crush(bend(h, [(0, .7), (.15, 1.1), (.5, .95), (1.1, .55)]), 2.2), .45)), (.05, .45, bend(g, [(0, .7), (.3, 1.0), (2.0, .6)])))
    return finish(x * line(len(x), [(0, .7), (.06, 1), (.8, .95), (1.5, .5), (2.2, 0)]), 1.8, .2, 1.4, .28), None


def zombie_3():
    """Bản 3: xé họng, giọng người hai quãng gằn mạnh, nghe ra người đang hoá quái."""
    g, e, h = zombie_parts()
    say = lambda k: bend(h, [(0, .72 * k), (.12, 1.05 * k), (.5, .85 * k), (1.4, .5 * k)])
    x = put(1.9, (0, 1, shine(rough(crush(say(1), 2.2), 62, .4), .5)), (.012, .7, rough(crush(say(.62), 2.2), 41, .4)), (.04, .6, bend(g, [(0, .7), (.25, .95), (1.7, .55)])),
            (.08, .3, shine(bend(e, [(0, 1.0), (.2, 1.4), (1.3, .8)]), .4)))
    return finish(x * line(len(x), [(0, .8), (.05, 1), (.7, .95), (1.3, .5), (1.9, 0)]), 1.8, .2, 1.3, .28), None


BOSSES = [ty_rat, suu, dan, mao, hac_long_dia_tam, ti_snake, ngo, mui, than, dau, tuat, thiet_giac]
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    SRC = sys.argv[1]
    # `--thu <thư mục> [quai]`: ghi các bản để nghe chọn, không đụng tệp của game
    if '--thu' in sys.argv:
        i = sys.argv.index('--thu'); OUT, want = sys.argv[i + 1], sys.argv[i + 2:] or ['quai']
        for kind, name, make, k in (('quai', '1_gam_va_thet', zombie, 12), ('quai', '2_thet_quy', zombie_2, 12), ('quai', '3_xe_hong', zombie_3, 12)):
            if kind in want: rng = np.random.default_rng(100 + k); save(name, make()[0])
        sys.exit()
    for k, make in enumerate(BOSSES):
        if len(sys.argv) > 2 and make.__name__ not in sys.argv[2:]: continue
        rng = np.random.default_rng(100 + k)
        roar, growl = make()
        save(make.__name__ + '_gam', roar)
        if growl is not None: save(make.__name__ + '_gu', growl)

"""
Tiếng cận chiến của Đại Dịch: ba Chiến Giáp chém, tám quái vật cào (người dùng 2027-01-02: "đúng logic, nghe ngầu, không chói tai, không ồn").
Chỉ dùng bản thu thật, "Red Library" của USC / Sunset Editorial trên archive.org (CC0): gươm vung, rìu bập, cào đá, xé vải, bao cát.
  python -X utf8 tools/creature-voices/tieng_can_chien.py <thư mục .raw 48 kHz> <thư mục .wav ra> src/audio/meleeClips.json
  node tools/creature-voices/nen_ogg.mjs <thư mục .wav> public/assets/audio/can_chien
Ra một dải can_chien.wav gồm mọi miếng nối nhau, và bảng [bắt đầu, dài, lúc mạnh nhất] (giây): game canh lúc mạnh nhất đúng lúc lưỡi quét tới.
"""
import json, os, sys, wave, zlib
import numpy as np
SRC, DST, TABLE = sys.argv[1:4]; HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.argv = ['tieng_phim.py', SRC, os.path.join(HERE, 'gio_phim.json') if os.path.exists(os.path.join(HERE, 'gio_phim.json')) else os.devnull, DST]
import builtins; _load = json.load; json.load = lambda f, *a, **k: {'films': {}, 'clock': {}} if getattr(f, 'name', '') == os.devnull else _load(f, *a, **k)
import tieng_phim as T
from tieng_phim import P, R, BIGWHOOSH, WHOOSH, SACK, HOLLOW, AXE, PICK, TAP, BRICK, CLANK, RING, STAB, FLAP, db, filt, jit, mix, one, gravel, body

TARP = ('R24-18', [4.60, 8.52]); CHOP = ('R19-36', [.69, 1.39, 2.92, 3.70, 4.40, 5.93]); PAD = ('R15-20', [3.15, 4.97, 5.80, 6.94, 8.77, 9.59]); DEEP = ('R15-14', [1.58, 4.98, 6.96, 10.34])
SLIDE = ('R28-04', [4.55, 9.15, 16.45, 22.80]); HIT = ('R26-32', [.90, 3.45, 6.28, 15.32, 19.88, 28.04]); RIP = ('R20-12', [7.60]); WHITTLE = ('R22-41', [4.33, 6.55, 12.39, 13.01]); DRIVER = ('R16-36', [7.88, 10.83, 12.85, 13.57])
ONWOOD = ('R19-45', [5.78, 9.30, 11.74, 22.26]); DOOR = ('R27-18', [1.26, 11.62, 19.81]); SCRATCH = ('R26-21', [12.3, 12.8, 13.3, 13.84, 14.3])


def top(x):
    """Lúc mạnh nhất tai nghe ra (mẫu): bỏ tiếng ù trầm."""
    return int(np.argmax(np.convolve(filt(x, 300) ** 2, np.ones(720) / 720, 'same')))


BIG = ('R26-31', [4.04, 6.00, 7.93, 10.01, 11.96, 13.89, 15.75, 17.85]); SMALL = ('R26-28', [2.50, 4.71, 14.50, 17.27, 20.01, 22.97]); MID = ('R26-27', [2.97, 5.57, 8.24, 10.17, 11.97, 14.01, 16.41, 19.43]); KEEN = ('R26-29', [7.17, 9.00, 10.82, 12.65, 14.69, 18.87])   # gươm lớn, gươm nhỏ, gươm vừa, gươm rít thanh


def W(d, rate, pre=.13, post=.22, lo=230, hi=None):
    """Một nhát vung: cắt quanh đúng lúc lưỡi lướt qua micro, `pre` giây lấy đà và `post` giây tan, tính theo giờ đã kéo chậm."""
    k, t = T.pick(d); x = T.raw(k); a = int((t - .12) * R); c = a + top(x[a:a + int(.24 * R)].astype(float)); rate *= jit(.04)
    y = x[max(0, c - int(pre * rate * R)):c + int(post * rate * R)].astype(float); y = np.interp(np.arange(0, len(y) - 1, rate), np.arange(len(y)), y); y = filt(y, lo, hi); n = len(y); u = np.arange(n) / n; m = top(y) / n
    return T.level(y * np.where(u < m, np.sin(np.pi / 2 * np.minimum(1, u / m)) ** 1.5, np.cos(np.pi / 2 * np.clip((u - m) / (1 - m), 0, 1)) ** 1.3))


def meet(*l):
    """Xếp lớp cho các đỉnh trùng nhau: (tiếng, dB, trễ giây)."""
    at = [(x, g, int((late[0] if late else 0) * R) - top(x)) for x, g, *late in l]; a = min(i for _, _, i in at); o = np.zeros(max(i - a + len(x) for x, _, i in at))
    for x, g, i in at: o[i - a:i - a + len(x)] += x * db(g)
    return o


def soft(x, hi=5200, dip=4.5):
    """Bớt gắt: hạ quãng 2,5–5 kHz, chỗ tai nhạy nhất, rồi cắt dần âm cao."""
    f = np.fft.rfftfreq(len(x), 1 / R); k = 10 ** (-dip * np.exp(-(np.log2(np.maximum(f, 1) / 3600) / .62) ** 2) / 20)
    return filt(np.fft.irfft(np.fft.rfft(x) * k, len(x)), 45, hi)


# ───────── Vung: gươm thật vung qua micro, hạ trầm theo cỡ vũ khí; thêm khối không khí bị đẩy đi ─────────
def sweep(d, rate, pre, post, air=-9, steel=-14):
    """Lưỡi lướt qua: thân tiếng là bản thu gươm thật, `air` là khối gió bị đẩy, `steel` là nét rít thanh của mép lưỡi."""
    l = [(W(d, rate, pre, post), 0), (W(BIG, rate * .75, pre * 1.2, post * 1.3, 90, 700), air)]
    if steel > -40: l.append((W(KEEN, min(1.05, rate * 1.15), pre * .7, post * .8, 700, 5200), steel, .01))
    return meet(*l)


def sparks(dur=.3, low=-3):
    """Tia sét: tiếng nổ lách tách thật được gọt cho rời từng tiếng, trên một cú sấm trầm ngắn."""
    k = T.rng.choice([1.3, 2.85, 4.1, 5.2, 5.55]); x = P('R18-06', k, dur, 1.25 * jit(), lo=700, hi=4800, hit=False, a=.004, r=.7); e = np.sqrt(np.convolve(x ** 2, np.ones(96) / 96, 'same')); x = T.level(x * (e / (e.max() + 1e-9)) ** 1.3)
    return mix((0, x, 0), (0, P('R30-28', .5, dur * 1.5, 1.3 * jit(), hi=900, r=.7), low))


def rake(rate, fingers=3, gap=.014, arm=.8, heft=-6, pre=.09, post=.17, hi=4600, d=KEEN):
    """Vuốt cào không khí: ba bốn móng rít lệch nhau một chút, cánh tay đẩy gió ở dưới."""
    l = [(W(d, rate * (1.06 - .08 * i), pre, post, 350, hi), -2. * i, gap * i) for i in range(fingers)]
    return meet(*l, (W(BIG, arm, pre * 1.3, post * 1.3, 110, 1300), heft, gap))


# ───────── Trúng: nặng ở dưới, nét ở trên vừa đủ nghe ra là lưỡi thép hay móng vuốt ─────────
def cut(w=1., blade=-3, deep=-4):
    return mix((0, one(CHOP, .16, .82 / w ** .5 * jit(), lo=120, r=.6), 0), (.002, one(PAD, .28, .95 / w ** .5 * jit(), lo=140, hi=2800, r=.6), -4), (.004, one(DEEP, .36, .95 / w ** .4 * jit(), hi=600, r=.6), deep - 3), (.004, W(KEEN, .72 / w ** .25, .02, .17, 600, 4600), blade), (.002, P('R26-30', T.rng.choice([7.72, 9.77, 12.09, 16.64, 21.14]), .22, .9 / w ** .3 * jit(), lo=600, hi=4400, hit=False, a=.01, r=.6), blade - 1))


def tear(w=1.):
    """Móng xé áo: ba đường xé ngắn nối nhau trên một cú đập mềm."""
    rip = lambda i: P('R20-12', 7.58 + .035 * i, .15, .78 * jit(.08), lo=500, hi=3800, hit=False, a=.006, r=.7)
    return mix((0, one(PAD, .28, .95 / w ** .5 * jit(), lo=130, hi=2800, r=.6), 0), (.002, one(DEEP, .34, 1. / w ** .4 * jit(), hi=600, r=.6), -6), *[(.006 + .022 * i, rip(i), -1 - 1.5 * i) for i in range(3)])


def grate(w=1.):
    """Móng quệt trên giáp thép: cú nện rỗng của tấm giáp, tiếng quệt ngắn đã bớt the."""
    return mix((0, one(HOLLOW, .32, 1.1 / w ** .5 * jit(), lo=110, hi=1500, r=.6), -2), (0, one(CLANK, .22, .74 * jit(), lo=250, hi=3000, r=.7), -3), *[(.008 + .02 * i, one(DRIVER, .15, .74 * jit(.08), lo=500, hi=3200, r=.7), -3 - 1.5 * i) for i in range(3)])


def score_stone(rate=1., n=3): return mix(*[(.016 * i, one(SCRATCH, .34, rate * jit(.1), lo=250, hi=3800, hit=False, a=.006, r=.8), -1.5 * i) for i in range(n)], (.01, gravel(.3, 1.), -5), (0, one(PAD, .2, 1. * jit(), hi=1200, r=.6), -4))


def bite(ring, rate, hi, dur, w=1.): return mix((0, one(BRICK, .36, .85 / w * jit(), hi=3600, r=.6), 0), (0, one(ring, dur, rate * jit(.04), lo=300, hi=hi, r=.65), -6), (.03, gravel(.3, .95), -9), (0, one(PAD, .22, .8 / w * jit(), hi=900, r=.6), -2))


# tên: (số bản, cách dựng, độ to: 20 ms to nhất, dBFS)
MAKE = {
    # Hộ Vệ, đại kiếm: nặng, chậm, trầm mà vẫn rõ tiếng xé gió
    'guardian_light': (3, lambda: sweep(BIG, .84, .16, .26, -10, -10), -19), 'guardian_heavy': (2, lambda: sweep(BIG, .68, .24, .36, -8, -9), -16.5), 'guardian_e': (2, lambda: meet((sweep(BIG, .62, .28, .42, -8, -8), 0), (W(MID, .6, .2, .4, 250, 2600), -5, .09)), -16),
    # Lưỡi Kiếm, song kiếm: nhanh, gọn, thanh
    'blade_light': (4, lambda: sweep(MID, 1.04, .08, .13, -16, -5), -20.5), 'blade_heavy': (4, lambda: sweep(MID, .92, .10, .16, -13, -4), -19.5), 'blade_e': (4, lambda: meet((sweep(MID, .96, .10, .16, -10, -4), 0), (W(SMALL, .9, .08, .15), -4, .035)), -19),
    # Lôi Kích, song rìu: đầu rìu bè, ít nét rít, có tia sét bám theo
    'thunder_light': (3, lambda: meet((sweep(SMALL, .80, .12, .18, -6, -40), 0), (sparks(.2, -12), -11, .05)), -19), 'thunder_heavy': (2, lambda: meet((sweep(SMALL, .60, .2, .3, -4, -40), 0), (sparks(.3, -9), -9, .06)), -16.5), 'thunder_e': (2, lambda: meet((sweep(SMALL, .66, .18, .26, -4, -40), 0), (sparks(.34, -6), -6, .05)), -16),
    # Lưỡi vào thân quái vật
    'guardian_hit': (3, lambda: cut(1.8, -2, -2), -15), 'blade_hit': (4, lambda: cut(.85, 0, -9), -17), 'thunder_hit': (3, lambda: mix((0, one(AXE, .26, .9 * jit(), lo=130, hi=3400, r=.6), 0), (0, cut(1.3, -8, -4), -1), (.008, sparks(.22, -9), -7)), -15.5),
    # Lưỡi chạm tường, gỗ, sắt
    'guardian_stone': (2, lambda: bite(RING, .72, 3600, .46, 1.3), -18), 'blade_stone': (3, lambda: bite(HIT, .80, 3800, .24, .9), -19.5), 'thunder_stone': (2, lambda: mix((0, one(PICK, .4, .8 * jit(), hi=3600, r=.6), 0), (0, bite(CLANK, .7, 2800, .3, 1.2), -2)), -18),
    'sword_wood': (3, lambda: mix((0, one(ONWOOD, .36, .95 * jit(), lo=150, hi=4000, r=.6), 0), (0, one(DOOR, .26, 1. * jit(), lo=160, hi=3600, r=.6), 0)), -18.5), 'sword_metal': (3, lambda: mix((0, one(CLANK, .4, .68 * jit(), hi=3200, r=.65), 0), (0, one(HOLLOW, .4, .9 * jit(), hi=900, r=.6), 0), (0, one(RING, .4, .7, lo=300, hi=3200, r=.7), -9)), -19.5),
    # Tám quái vật: gầy thì rít mảnh, to thì nặng tay
    'mutant_light': (2, lambda: rake(1.08, 3, .013, .95, -8), -21), 'mutant_heavy': (2, lambda: rake(.92, 3, .020, .80, -5, .12, .22), -18.5),
    'armored_light': (2, lambda: rake(.76, 3, .017, .66, -1, .12, .2, 3600, MID), -20), 'armored_heavy': (2, lambda: rake(.66, 3, .026, .55, 0, .17, .28, 3400, MID), -17.5),
    'shade_light': (2, lambda: rake(1.0, 3, .010, 1.0, -9, .08, .14, 2600, SMALL), -25), 'shade_heavy': (2, lambda: rake(.88, 3, .016, .9, -6, .1, .18, 2400, SMALL), -22.5),
    'healer_light': (2, lambda: meet((rake(.90, 3, .015, .84, -5), 0), (one(FLAP, .26, 1.15, lo=250, hi=2200, a=.03, r=.6), -8, .02)), -21), 'healer_heavy': (2, lambda: meet((rake(.80, 3, .022, .7, -3, .13, .23), 0), (one(FLAP, .34, .95, lo=220, hi=2000, a=.03, r=.6), -6, .03)), -18.5),
    'mist_light': (2, lambda: meet((rake(.84, 3, .020, .85, -4, .11, .2, 2400, MID), 0), (W(BIG, 1.1, .16, .24, 300, 1800), -4, .05)), -21.5), 'mist_heavy': (2, lambda: meet((rake(.74, 3, .028, .72, -2, .15, .26, 2200, MID), 0), (W(BIG, .9, .2, .34, 260, 1600), -2, .06)), -19),
    'ape_light': (2, lambda: meet((rake(.82, 3, .016, .68, 0, .12, .2, 4000, MID), 0), (one(FLAP, .28, .9, lo=200, hi=1700, a=.03, r=.6), -6, .02)), -19.5), 'ape_heavy': (2, lambda: meet((rake(.70, 3, .024, .56, 1, .18, .28, 3600, MID), 0), (one(FLAP, .36, .75, lo=180, hi=1500, a=.03, r=.6), -4, .03)), -17),
    'frenzy_light': (2, lambda: rake(1.0, 4, .020, .84, -6, .09, .18), -20.5), 'frenzy_heavy': (2, lambda: rake(.84, 4, .030, .70, -3, .13, .25), -18),
    'boss_light': (2, lambda: meet((rake(.72, 4, .019, .60, 0, .14, .24, 4000), 0), (sparks(.22, -9), -10, .05)), -18.5), 'boss_heavy': (3, lambda: meet((rake(.62, 4, .028, .50, 1, .2, .34, 3800), 0), (sparks(.3, -7), -7, .06)), -16.5),
    # Vuốt trúng người, trúng Chiến Giáp, và cào lên tường
    'claw_body': (4, lambda: tear(1.1), -16.5), 'claw_armour': (4, lambda: grate(1.1), -17), 'claw_stone': (3, lambda: score_stone(.95), -20), 'claw_wood': (3, lambda: mix(*[(.018 * i, one(WHITTLE, .2, .62 * jit(.08), lo=250, hi=2800, hit=False, a=.015, r=.6), -1.5 * i) for i in range(3)], (0, one(DOOR, .22, 1.05 * jit(), hi=1500, r=.6), -3)), -20),
    'claw_metal': (3, lambda: mix((0, one(HOLLOW, .3, 1.1 * jit(), lo=120, hi=1400, r=.6), -2), *[(.018 * i, one(DRIVER, .22, .68 * jit(.08), lo=350, hi=3000, r=.7), -2 - 1.5 * i) for i in range(3)]), -20.5),
    # Nện xuống đất, sét, gạt đòn, gió của kỹ năng
    'slam': (2, lambda: mix((0, body(1.6), 0), (.004, one(BRICK, .45, .85 * jit(), lo=150, hi=3800, r=.7), 0), (.03, gravel(.4, .9), -11)), -15.5), 'slam_sky': (2, lambda: mix((0, body(1.9), 0), (0, P('R30-28', .5, .9, 1.05 * jit(), hi=1600, r=.7), -2), (.02, sparks(.35, -5), -9), (.03, gravel(.4, .9), -9)), -14.5),
    'spark': (3, lambda: sparks(.24, 0), -21), 'spark_big': (2, lambda: mix((0, sparks(.4, 1), 0), (0, P('R30-28', .5, .8, 1.1 * jit(), hi=1100, r=.7), 1)), -17.5),
    'parry': (2, lambda: mix((0, one(RING, .55, .70 * jit(.03), lo=250, hi=3800, r=.7), -2), (0, one(CLANK, .34, .66 * jit(), hi=2800, r=.65), -1), (0, one(PAD, .2, .8, hi=1400, r=.6), -1), (0, one(HOLLOW, .22, 1., hi=900, r=.6), -3), (.01, sparks(.25, -6), -12)), -15.5), 'gust': (3, lambda: W(BIG, .86, .16, .28, 200, 2600), -22),
}
if __name__ == '__main__':
    strip, table, at = [], {}, .05
    for name, (n, f, lv) in MAKE.items():
        T.rng = np.random.default_rng(zlib.crc32(name.encode())); table[name] = []
        for i in range(n):
            x = soft(f()); x = T.level(x) * db(lv); cap = db(lv + 9.5); x = np.tanh(x / cap) * cap; m = np.abs(x); on = np.nonzero(m > m.max() * .012)[0]; x = x[max(0, on[0] - 96):on[-1] + 1].copy(); x[:96] *= np.linspace(0, 1, 96); e = min(len(x) // 3, int(.05 * R)); x[-e:] *= np.cos(np.linspace(0, np.pi / 2, e)) ** 2
            table[name].append([round(at, 4), round(len(x) / R, 4), round(top(x) / R, 4)]); gap = int(.04 * R); strip += [x, np.zeros(gap)]; at += (len(x) + gap) / R
    y = np.concatenate([np.zeros(int(.05 * R)), *strip]); os.makedirs(DST, exist_ok=True)
    with wave.open(os.path.join(DST, 'can_chien.wav'), 'wb') as o: o.setnchannels(2); o.setsampwidth(2); o.setframerate(R); o.writeframes((np.repeat(y[:, None], 2, 1) * 32767).astype('<i2').tobytes())
    with open(TABLE, 'w', encoding='utf-8', newline='\n') as o: o.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in table.items()) + '\n}\n')
    print(f'{sum(len(v) for v in table.values())} miếng, {at:.1f} giây, đỉnh {np.abs(y).max():.2f}')

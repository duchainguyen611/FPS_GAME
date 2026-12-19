"""Báo cáo cân bằng map từ dữ liệu scripts/balance-study.mjs.

Chạy: python tools/balance/balance_report.py <nhãn> [nhãn_so_sánh]
Đọc production/qa/balance/raw/<nhãn>/*.json, ghi production/qa/balance/<nhãn>/report.md + heatmap PNG.
Khi có nhãn so sánh: thêm bảng trước/sau.
"""
import glob, json, math, os, sys
from collections import Counter, defaultdict
from statistics import median
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = 'production/qa/balance'
MAPS = ['hue', 'ha_noi', 'sai_gon', 'da_nang']
MAP_VI = {'hue': 'Huế', 'ha_noi': 'Hà Nội', 'sai_gon': 'Sài Gòn', 'da_nang': 'Đà Nẵng'}
COARSE = 2          # gộp 2×2 ô 2 m → ô 4 m khi tìm chỗ mạnh
MIN_KILLS = 25      # ô phải có ít nhất ngần này lượt hạ mới xét
CAMP_KD = 4.0       # hạ / (chết + 1) từ mức này: chỗ đứng quá mạnh
ONEWAY_MIN = 20
ONEWAY_RATE = 0.6   # tỉ lệ hạ mà nạn nhân không trả đòn và không nhìn về phía kẻ bắn


def load(label):
    out = {}
    for m in MAPS:
        fs = sorted(glob.glob(f'{ROOT}/raw/{label}/{m}_*.json'))
        if not fs:
            continue
        acc = None
        for f in fs:
            d = json.load(open(f, encoding='utf-8'))
            if acc is None:
                acc = d
                acc['grids'] = {k: np.array(v, dtype=float) for k, v in d['grids'].items()}
            else:
                acc['rounds'] += d['rounds']
                acc['deaths'] += d['deaths']
                acc['matches'] += d['matches']
                for k, v in d['grids'].items():
                    acc['grids'][k] += np.array(v, dtype=float)
        out[m] = acc
    return out


def ci(p, n):
    return 1.96 * math.sqrt(max(p * (1 - p), 1e-9) / max(n, 1))


def pct(x):
    return f'{100 * x:.1f}%'


def q(vals):
    vals = sorted(v for v in vals if v is not None)
    if not vals:
        return '—'
    p = lambda k: vals[min(len(vals) - 1, int(k * (len(vals) - 1) + 0.5))]
    return f'{median(vals):.1f} s ({p(0.25):.0f}–{p(0.75):.0f})'


def namer(d):
    cs = d['callouts']
    def f(x, z):
        best = min(cs, key=lambda c: (c[1] - x) ** 2 + (c[2] - z) ** 2)
        return best[0]
    return f


def coarse(gr, n):
    a = gr.reshape(n, n)
    m = n // COARSE * COARSE
    return a[:m, :m].reshape(m // COARSE, COARSE, m // COARSE, COARSE).sum(axis=(1, 3))


def cell_center(d, i, j, size_cells):
    s = d['cell'] * size_cells
    return d['origin'] + (i + 0.5) * s, d['origin'] + (j + 0.5) * s


def analyse(d):
    R = d['rounds']
    nm = namer(d)
    res = {'map': d['map'], 'matches': d['matches'], 'rounds': len(R)}
    atk = sum(r['winSide'] == 'attack' for r in R)
    res['atk'] = atk / len(R)
    res['ci'] = ci(res['atk'], len(R))
    # Theo đội (blue/orange) để thấy hai đội tương đương: đổi phe giữa hiệp
    by_team = defaultdict(lambda: [0, 0])
    for r in R:
        w = r['atkTeam'] if r['winSide'] == 'attack' else ('orange' if r['atkTeam'] == 'blue' else 'blue')
        by_team[w][0] += 1
    res['team'] = {t: by_team[t][0] / len(R) for t in ('blue', 'orange')}
    res['plant'] = sum(r['plantT'] is not None for r in R) / len(R)
    res['reasons'] = Counter(f"{r['winSide']}:{r['reason']}" for r in R)
    # Thời gian tiếp cận
    res['arrive'] = {k: q([r['arrive'].get(k) for r in R]) for k in d['sites'] + ['mid', 'midDef']}
    res['arriveN'] = {k: sum(k in r['arrive'] for r in R) for k in d['sites'] + ['mid', 'midDef']}
    res['fc'] = q([r['firstContact'] for r in R])
    res['fcPlace'] = Counter(nm(r['fcX'], r['fcZ']) for r in R if r['fcX'] is not None).most_common(5)
    # Theo lối đánh, theo kiểu thủ, theo tuyến đường (tuyến của đa số bot Công trong vòng)
    def wr(key):
        c = defaultdict(lambda: [0, 0])
        for r in R:
            k = key(r)
            if k is None:
                continue
            c[k][1] += 1
            c[k][0] += r['winSide'] == 'attack'
        return sorted(((k, v[0] / v[1], v[1]) for k, v in c.items()), key=lambda x: -x[2])
    res['play'] = wr(lambda r: r['atkPlay'])
    res['defPlay'] = wr(lambda r: r['defPlay'])
    res['route'] = wr(lambda r: max(r['routes'].items(), key=lambda kv: kv[1])[0] if r['routes'] else None)
    res['siteWin'] = wr(lambda r: r['plantSite'])
    # Xoay về sau khi bom đặt
    rot = [t for r in R for t in r['rotTimes']]
    fails = sum(r['rotFail'] for r in R)
    res['rot'] = q(rot)
    res['rotOk'] = len(rot) / max(1, len(rot) + fails)
    res['rotBySite'] = {s: q([t for r in R if r['plantSite'] == s for t in r['rotTimes']]) for s in d['sites']}
    # Chỗ chết, chỗ giao tranh (theo tên khu)
    dA = Counter(nm(x[0], x[1]) for x in d['deaths'] if x[2] == 0)
    dD = Counter(nm(x[0], x[1]) for x in d['deaths'] if x[2] == 1)
    res['deathAtk'] = dA.most_common(6)
    res['deathDef'] = dD.most_common(6)
    n = d['n']
    fights = d['grids']['fights'].reshape(n, n)
    fp = Counter()
    for i in range(n):
        for j in range(n):
            if fights[i, j]:
                x, z = cell_center(d, i, j, 1)
                fp[nm(x, z)] += fights[i, j]
    tot = sum(fp.values()) or 1
    res['fights'] = [(k, v / tot) for k, v in fp.most_common(6)]
    # Chỗ đứng quá mạnh: ô 4 m có nhiều lượt hạ mà ít người chết ở đó
    camps = []
    for side, kf, de in (('Thủ', 'killFromDef', 'deathDef'), ('Công', 'killFromAtk', 'deathAtk')):
        K = coarse(d['grids'][kf], n)
        D = coarse(d['grids'][de], n)
        for i, j in zip(*np.nonzero(K >= MIN_KILLS)):
            kd = K[i, j] / (D[i, j] + 1)
            if kd >= CAMP_KD:
                x, z = cell_center(d, i, j, COARSE)
                camps.append((side, nm(x, z), round(x, 1), round(z, 1), int(K[i, j]), int(D[i, j]), kd, K[i, j] / len(R)))
    camps.sort(key=lambda c: -c[7])
    res['camps'] = camps[:8]
    # Góc một chiều (ước tính): kẻ bắn đứng yên, nạn nhân không trả đòn và không nhìn về phía kẻ bắn
    cellsz = d['cell'] * COARSE
    ow = defaultdict(lambda: [0, 0])
    for x in d['deaths']:
        if x[4] is None:
            continue
        k = (int((x[4] - d['origin']) // cellsz), int((x[5] - d['origin']) // cellsz), x[2])
        ow[k][1] += 1
        if x[6] and not x[7] and not x[8]:
            ow[k][0] += 1
    oneway = []
    for (i, j, vs), (a, b) in ow.items():
        if b >= ONEWAY_MIN and a / b >= ONEWAY_RATE:
            x, z = cell_center(d, i, j, COARSE)
            oneway.append(('Thủ' if vs == 0 else 'Công', nm(x, z), round(x, 1), round(z, 1), b, a / b))
    oneway.sort(key=lambda o: -o[4] * o[5])
    res['oneway'] = oneway[:8]
    return res


# ---------- Bản đồ nhiệt ----------
def font(sz):
    for f in ('C:/Windows/Fonts/segoeui.ttf', 'C:/Windows/Fonts/arial.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, sz)
    return ImageFont.load_default()


def heat(d, gr, title, path, cmap):
    n, PX = d['n'], 1000
    sc = PX / d['size']
    W = lambda x: (x - d['origin']) * sc
    im = Image.new('RGB', (PX, PX + 40), (24, 26, 30))
    dr = ImageDraw.Draw(im, 'RGBA')
    for b in d['shapes']:
        dr.rectangle([W(b[0]), W(b[1]), W(b[2]), W(b[3])], fill=(70, 74, 82, 255))
    a = gr.reshape(n, n).astype(float)
    if a.max() > 0:
        from scipy.ndimage import gaussian_filter
        a = gaussian_filter(a, 1.0)
        a = a / np.percentile(a[a > 0], 99)
        a = np.clip(a, 0, 1)
        lay = np.zeros((n, n, 4), np.uint8)
        c = np.array(cmap, float)
        lay[..., :3] = (c[0] + (c[1] - c[0]) * a[..., None]).astype(np.uint8)
        lay[..., 3] = (np.sqrt(a) * 220).astype(np.uint8) * (a > 0.03)
        L = Image.fromarray(lay.transpose(1, 0, 2), 'RGBA').resize((PX, PX), Image.BILINEAR)
        im.paste(L, (0, 0), L)
    f, fs = font(16), font(13)
    for s, r in d['bombsites'].items():
        dr.rectangle([W(r['minX']), W(r['minZ']), W(r['maxX']), W(r['maxZ'])], outline=(255, 70, 60), width=3)
        dr.text((W(r['minX']) + 4, W(r['minZ']) + 2), s, fill=(255, 90, 80), font=font(26))
    if d['mid']:
        r = d['mid']
        dr.rectangle([W(r['minX']), W(r['minZ']), W(r['maxX']), W(r['maxZ'])], outline=(120, 200, 255), width=2)
    for nmx, x, z in d['callouts']:
        dr.text((W(x), W(z)), nmx, fill=(230, 230, 230, 200), font=fs, anchor='mm')
    dr.text((10, PX + 10), title, fill=(240, 240, 240), font=f)
    im.save(path)


def write(label, cmp_label=None):
    data = load(label)
    base = load(cmp_label) if cmp_label else {}
    od = f'{ROOT}/{label}'
    os.makedirs(od, exist_ok=True)
    L = [f'# Báo cáo cân bằng map — `{label}`', '']
    tot_m = sum(d['matches'] for d in data.values())
    tot_r = sum(len(d['rounds']) for d in data.values())
    L += [f'Mô phỏng bot đấu bot, độ khó Thường, cả hai đội cùng trình độ, đổi phe sau 12 vòng. '
          f'**{tot_m} trận, {tot_r} vòng** (5 hạt giống × 50 trận mỗi map). Mục tiêu: mỗi phe thắng 45–55%.', '']
    A = {m: analyse(d) for m, d in data.items()}
    B = {m: analyse(d) for m, d in base.items()}
    L += ['## Tổng quan', '', '| Map | Trận | Vòng | Công thắng | Thủ thắng | Đội Xanh / Cam | Đặt bom | Đạt 45–55%? |' + (' Trước khi sửa |' if B else ''),
          '|---|---|---|---|---|---|---|---|' + ('---|' if B else '')]
    for m, r in A.items():
        ok = '✅' if 0.45 <= r['atk'] <= 0.55 else '❌'
        extra = f" Công {pct(B[m]['atk'])} |" if m in B else (' — |' if B else '')
        L.append(f"| {MAP_VI[m]} | {r['matches']} | {r['rounds']} | {pct(r['atk'])} ± {100 * r['ci']:.1f} | {pct(1 - r['atk'])} | "
                 f"{pct(r['team']['blue'])} / {pct(r['team']['orange'])} | {pct(r['plant'])} | {ok} |{extra}")
    L.append('')
    for m, r in A.items():
        d = data[m]
        L += [f'## {MAP_VI[m]}', '']
        L += ['**Cách vòng kết thúc:** ' + ', '.join(f'{k} {v}' for k, v in r['reasons'].most_common()), '']
        L += ['| Chỉ số | Trung vị (khoảng 25–75%) | Số vòng có |', '|---|---|---|']
        for k in d['sites']:
            L.append(f"| Công tới khu {k} lần đầu | {r['arrive'][k]} | {r['arriveN'][k]} |")
        L.append(f"| Công tới Giữa lần đầu | {r['arrive']['mid']} | {r['arriveN']['mid']} |")
        L.append(f"| Thủ tới Giữa lần đầu | {r['arrive']['midDef']} | {r['arriveN']['midDef']} |")
        L.append(f"| Chạm trán đầu tiên | {r['fc']} | {r['rounds']} |")
        L.append(f"| Thủ xoay về sau khi bom đặt | {r['rot']} | tới kịp {pct(r['rotOk'])} |")
        for s, v in r['rotBySite'].items():
            L.append(f'| · xoay về khu {s} | {v} | |')
        L += ['', '**Chạm trán đầu tiên ở đâu:** ' + ', '.join(f'{k} ({v})' for k, v in r['fcPlace']), '']
        L += ['**Tỉ lệ thắng của Công theo tuyến đường** (tuyến của đa số bot Công):', '', '| Tuyến | Công thắng | Số vòng |', '|---|---|---|']
        L += [f'| {k} | {pct(w)} | {n} |' for k, w, n in r['route'] if n >= 15]
        L += ['', '**Theo lối đánh của Công:**', '', '| Lối đánh | Công thắng | Số vòng |', '|---|---|---|']
        L += [f'| {k} | {pct(w)} | {n} |' for k, w, n in r['play']]
        L += ['', '**Theo kiểu giữ của Thủ:**', '', '| Kiểu giữ | Công thắng | Số vòng |', '|---|---|---|']
        L += [f'| {k} | {pct(w)} | {n} |' for k, w, n in r['defPlay']]
        L += ['', '**Đặt bom ở khu nào thì Công thắng bao nhiêu:** ' + ', '.join(f'{k} {pct(w)} ({n})' for k, w, n in r['siteWin']), '']
        L += ['**Chỗ Công chết nhiều nhất:** ' + ', '.join(f'{k} ({v})' for k, v in r['deathAtk']), '',
              '**Chỗ Thủ chết nhiều nhất:** ' + ', '.join(f'{k} ({v})' for k, v in r['deathDef']), '',
              '**Khu giao tranh nhiều nhất** (phần trăm lượt trúng đạn): ' + ', '.join(f'{k} {pct(v)}' for k, v in r['fights']), '']
        L += [f'**Chỗ đứng quá mạnh** (ô 4 m, ≥{MIN_KILLS} lượt hạ, hạ/(chết+1) ≥ {CAMP_KD}):', '']
        if r['camps']:
            L += ['| Phe | Gần | Toạ độ (x, z) | Hạ từ đây | Chết ở đây | Hạ/(chết+1) | Hạ mỗi vòng |', '|---|---|---|---|---|---|---|']
            L += [f'| {c[0]} | {c[1]} | ({c[2]}, {c[3]}) | {c[4]} | {c[5]} | {c[6]:.1f} | {c[7]:.2f} |' for c in r['camps']]
        else:
            L.append('Không có ô nào vượt ngưỡng.')
        L += ['', f'**Góc bắn một chiều (ước tính)** — kẻ bắn đứng yên, nạn nhân không bắn trả và không nhìn về phía kẻ bắn, ≥{ONEWAY_MIN} lượt hạ, tỉ lệ ≥ {pct(ONEWAY_RATE)}:', '']
        if r['oneway']:
            L += ['| Phe bắn | Gần | Toạ độ (x, z) | Lượt hạ | Tỉ lệ một chiều |', '|---|---|---|---|---|']
            L += [f'| {o[0]} | {o[1]} | ({o[2]}, {o[3]}) | {o[4]} | {pct(o[5])} |' for o in r['oneway']]
        else:
            L.append('Không có ô nào vượt ngưỡng.')
        L.append('')
        hm = [('deaths_atk', d['grids']['deathAtk'], 'Công chết', [(60, 0, 0), (255, 60, 30)]),
              ('deaths_def', d['grids']['deathDef'], 'Thủ chết', [(0, 30, 80), (60, 170, 255)]),
              ('fights', d['grids']['fights'], 'Giao tranh (lượt trúng đạn)', [(80, 60, 0), (255, 230, 60)]),
              ('kills_def', d['grids']['killFromDef'], 'Thủ bắn hạ từ đây', [(0, 60, 40), (60, 255, 160)]),
              ('kills_atk', d['grids']['killFromAtk'], 'Công bắn hạ từ đây', [(70, 0, 60), (255, 90, 230)])]
        L.append('| ' + ' | '.join(t for _, _, t, _ in hm) + ' |')
        L.append('|' + '---|' * len(hm))
        cells = []
        for key, gr, t, cm in hm:
            fn = f'{m}_{key}.png'
            heat(d, gr, f'{MAP_VI[m]} · {t} · {label}', f'{od}/{fn}', cm)
            cells.append(f'![{t}]({fn})')
        L += ['| ' + ' | '.join(cells) + ' |', '']
    open(f'{od}/report.md', 'w', encoding='utf-8').write('\n'.join(L))
    json.dump({m: {k: v for k, v in r.items() if k in ('atk', 'ci', 'plant', 'team', 'camps', 'oneway', 'route')} for m, r in A.items()},
              open(f'{od}/summary.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1, default=str)
    print('\n'.join(L[:12 + len(A)]))


if __name__ == '__main__':
    write(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)

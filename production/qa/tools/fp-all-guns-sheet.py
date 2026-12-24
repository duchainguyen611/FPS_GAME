# Ghép ảnh fp-all-guns thành sheet theo nhóm: mỗi hàng một khẩu, cột = 8 pha nạp + 3 rút + 3 khoe.
# Chạy: python production/qa/tools/fp-all-guns-sheet.py [thief|police]
import json, os, sys
from PIL import Image, ImageDraw
team = sys.argv[1] if len(sys.argv) > 1 else 'thief'
d = f'production/qa/evidence/fp-clip-check/all-guns/{team}'
idx = json.load(open(f'{d}/index.json', encoding='utf8'))
cols = [f'nap{p:02d}' for p in (8, 20, 35, 50, 60, 75, 82, 95)] + [f'rut{p}' for p in (30, 60, 90)] + [f'khoe{p}' for p in (25, 50, 75)]
W, H = 264, 156
groups = {}
for e in idx: groups.setdefault(e['kind'], []).append(e['id'])
for kind, ids in groups.items():
    sh = Image.new('RGB', (80 + W * len(cols), 20 + H * len(ids)), (40, 40, 40)); dr = ImageDraw.Draw(sh)
    for j, c in enumerate(cols): dr.text((80 + j * W + 4, 4), c, fill='white')
    for i, g in enumerate(ids):
        dr.text((4, 20 + i * H + H // 2), g, fill='white')
        for j, c in enumerate(cols):
            p = f'{d}/{g}_{c}.png'
            if os.path.exists(p): sh.paste(Image.open(p).resize((W, H)), (80 + j * W, 20 + i * H))
    sh.save(f'{d}/sheet-{kind}.png'); print('sheet', kind, len(ids))

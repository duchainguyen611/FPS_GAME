# Ghép ảnh nạp đạn: mỗi súng 1 hàng x 8 pha. python fp-reload-ps-sheet.py <thư mục phe> <súng,…> <tên sheet>
import sys, os
from PIL import Image, ImageDraw
d, guns, name = sys.argv[1], sys.argv[2].split(','), sys.argv[3]
FR = [8, 20, 35, 50, 60, 75, 82, 95]; W, H = 240, 150
sh = Image.new('RGB', (W * 8, H * len(guns)))
for r, g in enumerate(guns):
    for i, f in enumerate(FR):
        p = f'{d}/{g}_{f:02d}.png'
        if not os.path.exists(p): continue
        im = Image.open(p); w, h = im.size
        im = im.crop((int(w * 0.3), int(h * 0.25), w, h)).resize((W, H))
        ImageDraw.Draw(im).text((4, 4), f'{g} {f}%', fill=(255, 255, 0))
        sh.paste(im, (i * W, r * H))
sh.save(f'{d}/{name}.png')

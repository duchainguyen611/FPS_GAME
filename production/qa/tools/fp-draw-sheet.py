# Ghép ảnh fp-draw: mỗi súng 2 hàng (trước/sau) x các pha (mỗi 8%). python fp-draw-sheet.py <thư mục phe>
import sys, glob, os, re
from PIL import Image, ImageDraw
d = sys.argv[1]
guns = sorted({os.path.basename(p).split('_')[0] for p in glob.glob(d + '/*_sau_*.png')})
for g in guns:
    fr = sorted({int(re.search(r'_(\d+)\.png$', p).group(1)) for p in glob.glob(f'{d}/{g}_sau_*.png')})
    W, H = 300, 169
    sh = Image.new('RGB', (W * 6, H * 4))
    for r, m in enumerate(['truoc', 'sau']):
        for i, f in enumerate(fr):
            # crop nửa dưới-phải (chỗ tay súng) cho dễ soi
            im = Image.open(f'{d}/{g}_{m}_{f}.png'); w, h = im.size
            im = im.crop((w * 0.25, h * 0.2, w, h)).resize((W, H))
            ImageDraw.Draw(im).text((4, 4), f'{m} {f}%', fill=(255, 255, 0))
            sh.paste(im, ((i % 6) * W, (r * 2 + i // 6) * H))
    sh.save(f'{d}/sheet-{g}.png')

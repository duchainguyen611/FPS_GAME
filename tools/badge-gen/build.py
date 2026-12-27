"""Dựng cả 4 huy hiệu và xuất vào public/assets/ui/infection: python build.py [thư mục tạm]"""
import os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageEnhance, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'assets', 'ui', 'infection')
TMP = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()
BLENDER = 'D:/Blender/blender.exe'


def make(name):
    npz, png = f'{TMP}/{name}.npz', f'{TMP}/{name}_goc.png'
    subprocess.run([sys.executable, f'{HERE}/relief.py', name, npz, '1400'], check=True)
    subprocess.run([BLENDER, '--background', '--factory-startup', '--python-exit-code', '3', '--python', f'{HERE}/render_blender.py', '--', npz, png, '1024', '128'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    im = Image.open(png).convert('RGBA').resize((512, 512), Image.LANCZOS)
    a = im.getchannel('A')
    rgb = ImageEnhance.Contrast(im.convert('RGB')).enhance(1.08).filter(ImageFilter.UnsharpMask(1.1, 70, 2))
    rgb.putalpha(a)
    rgb.save(f'{OUT}/{name}.webp', quality=92, method=6, exact=False)
    print(name, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB', flush=True)


os.makedirs(OUT, exist_ok=True)
with ThreadPoolExecutor(2) as ex:
    list(ex.map(make, ('kill', 'headshot', 'blade', 'claw')))

import sys, glob, os
from preview import *
from PIL import Image, ImageDraw
def sheet(files, out, eye_fn, cols=4, size=(360,240)):
    ims=[]
    for f in files:
        j,b=load(f); validate(j,b)
        T,C=triangles(j,b)
        lo,hi=T.reshape(-1,3).min(0),T.reshape(-1,3).max(0); c=(lo+hi)/2; r=np.linalg.norm(hi-lo)
        eye,tgt=eye_fn(c,r)
        p=render(T,C,eye,tgt,size=size,out='/tmp/_s.png')
        im=Image.open(p).convert('RGB'); d=ImageDraw.Draw(im); d.text((8,6),os.path.basename(f),fill=(20,20,20)); ims.append(im)
    rows=(len(ims)+cols-1)//cols
    S=Image.new('RGB',(cols*size[0],rows*size[1]),(255,255,255))
    for i,im in enumerate(ims): S.paste(im,((i%cols)*size[0],(i//cols)*size[1]))
    S.save(out); print(out)
if __name__=='__main__':
    fs=sorted(glob.glob('/home/claude/out/weapons/*.glb'))
    sheet(fs,'/home/claude/out/preview_weapons.png',lambda c,r:(c+np.array([-1.0,0.35,0.15])*r*1.25,c))

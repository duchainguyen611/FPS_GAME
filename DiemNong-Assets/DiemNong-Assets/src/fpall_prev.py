import sys
from preview import *
from PIL import Image, ImageDraw
def shot(path, anim, t, size=(400,250)):
    j,b=load(path); validate(j,b)
    T,C=triangles(j,b,anim,t)
    p=render(T,C,(0,0,0),(0,-0.05,-1),size=size,fov=54,out='/tmp/fpx.png',bg=(0.8,0.85,0.9))
    return Image.open(p)
def sheet(items, out, cols=3, size=(400,250)):
    ims=[]
    for path,anim,t in items:
        im=shot(path,anim,t,size); ImageDraw.Draw(im).text((6,6),f"{path.split('/')[-2]}/{path.split('/')[-1][:-4]} {anim} t={t}",fill=(0,0,0)); ims.append(im)
    rows=(len(ims)+cols-1)//cols
    S=Image.new('RGB',(cols*size[0],rows*size[1]),'white'); [S.paste(im,((i%cols)*size[0],(i//cols)*size[1])) for i,im in enumerate(ims)]; S.save(out)
if __name__=='__main__':
    P='/home/claude/out/fp/'
    sheet([(P+'thief/ak47.glb','Idle',0),(P+'thief/ak47.glb','Reload',0.9),(P+'police/awp.glb','Fire',0.6),
           (P+'police/nova.glb','ReloadShell',0.3),(P+'police/nova.glb','Fire',0.45),(P+'thief/dual_berettas.glb','Idle',0),
           (P+'thief/r8.glb','Idle',0),(P+'police/m249.glb','Idle',0),(P+'police/m249.glb','Reload',1.2)],'/tmp/fpall.png')

import sys
from preview import *
from PIL import Image, ImageDraw
def with_weapon(j,b,anim,t,wpath,socket='WeaponSocket'):
    T,C=triangles(j,b,anim,t)
    if wpath:
        W=world_mats(j,sample(j,b,anim,t))
        si=[i for i,n in enumerate(j['nodes']) if n['name']==socket][0]
        wj,wb=load(wpath); WT,WC=triangles(wj,wb)
        P=np.c_[WT.reshape(-1,3),np.ones(len(WT)*3)]@W[si].T
        T=np.concatenate([T,P[:,:3].reshape(-1,3,3)]); C=np.concatenate([C,WC])
    return T,C
if __name__=='__main__':
    f=sys.argv[1]; out=sys.argv[2]
    j,b=load(f); validate(j,b)
    R='/home/claude/out/weapons/kim_ung.glb'; P='/home/claude/out/weapons/ong_vo_ve.glb'
    shots=[('Idle_Rifle',0.0,(1.6,1.6,3.2),R),('Idle_Rifle',0.0,(-2.8,1.5,1.2),R),('Walk_Rifle',0.25,(-2.8,1.2,1.5),R),('Run_Rifle',0.17,(-3,1.3,0.8),R),
       ('CrouchIdle_Rifle',0,(1.8,1.3,2.8),R),('Reload_Rifle',0.8,(1.6,1.5,2.8),R),('Idle_Pistol',0,(1.6,1.5,3.0),P),('Plant',0.3,(2.2,1.4,2.2),R),('Death',1.4,(2.8,2.0,1.5),None)]
    W,H=300,360; ims=[]
    for a,t,eye,wp in shots:
        T,C=with_weapon(j,b,a,t,wp)
        p=render(T,C,eye,(0,0.9,0.1),size=(W,H),fov=38,out='/tmp/c.png')
        im=Image.open(p); ImageDraw.Draw(im).text((6,6),f'{a} t={t}',fill=(0,0,0)); ims.append(im)
    S=Image.new('RGB',(W*3, H*3),'white')
    for i,im in enumerate(ims): S.paste(im,((i%3)*W,(i//3)*H))
    S.save(out)

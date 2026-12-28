"""Regenerate the original overhead kit with Python, NumPy and Pillow.
Only the finished WebP is needed for normal builds. Coordinates match viewer.js.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S=5
rng=np.random.default_rng(42)
canvas=Image.new('RGB',(340*S,120*S),'#0e1115')
draw=ImageDraw.Draw(canvas)

def coords(*args):
    return tuple(round(x*S) for x in args)

def oval(x,y,a,b,color):
    draw.ellipse(coords(x-a,y-b,x+a,y+b),color)

def rod(x,y,u,v,r=1.8):
    for offset,width,color in [(0,r+1.3,'#050708'),(0,r,'#535965'),(-.3*r,r*.32,'#d7e1e9')]:
        dx,dy=(offset,0) if abs(v-y)>abs(x-u) else (0,offset)
        draw.line(coords(x+dx,y+dy,u+dx,v+dy),color,max(1,round(width*S)))

def shadow(x,y,a,b,blur=4):
    mask=Image.new('L',canvas.size)
    ImageDraw.Draw(mask).ellipse(coords(x-a,y-b,x+a,y+b),215)
    canvas.paste((1,2,4),mask=mask.filter(ImageFilter.GaussianBlur(blur*S)))

def texture(x,y,a,b,shader):
    w,h=coords(2*a,2*b)
    Y,X=np.mgrid[-1:1:complex(h),-1:1:complex(w)]
    R=np.hypot(X,Y)
    A=np.arctan2(Y,X)
    pixels=shader(R,A,X,Y)
    img=Image.fromarray(np.uint8(np.clip(pixels,0,255)))
    canvas.paste(img,coords(x-a,y-b),Image.fromarray(np.uint8(R<=1)*255))

def chrome(r,t,x,y):
    light=106+71*np.sin(5*t)+38*np.sin(13*t)+26*np.cos(29*t)+52*np.sin(96*r)
    light+=110*(np.cos(8*t)>.92)
    return light[...,None]*[.94,1,1.08]

def bolt(x,y,size=1.3):
    oval(x,y+.35,size+.5,size+.4,'#0b0c0f')
    oval(x,y,size,size,'#87949e')
    oval(x-.22,y-.3,size*.7,size*.65,'#e3eaec')
    oval(x,y,size*.38,size*.38,'#35363a')

def drum(x,y,a,b,depth,snare=False):
    shadow(x+3,y+depth+2,a+3,b+1)
    texture(x,y+depth,a,b,chrome)
    for i in range(-int(a*S),int(a*S)):
        f=i/(a*S)
        l=27+16*np.cos(f*9)+56*np.exp(-((f+.5)*7)**2)+rng.normal(0,4)
        if snare: l*=1.8
        top=b*np.sqrt(1-f*f)
        draw.line(coords(x+i/S,y,x+i/S,y+depth+top-1.6),tuple(int(max(0,l*k)) for k in (.72,.86,1)),2)
    for t in np.arange(10)*np.pi/5:
        if np.sin(t)>0:
            u=x+a*np.cos(t)
            v=y+b*np.sin(t)
            rod(u,v,u,v+depth,2.4)
    oval(x,y,a+.8,b+.8,'#080b0f')
    texture(x,y,a,b,chrome)
    oval(x,y,a-1.45,b-1.45,'#0c1012')
    def skin(r,t,u,v):
        grain=rng.normal(0,5,r.shape)
        if snare:
            level=203-18*u-13*v-40*np.exp(-((r-.98)*15)**2)+grain
            level-=rng.uniform(0,34,r.shape)*np.exp(-5*r*r)
        else:
            level=92-23*u+32*v+grain*.7+14*np.cos(t*2)*r
            level+=64*np.exp(-((u+.42*v+.78)*6)**2)
            level-=46*(r>.9)+29*np.exp(-((r-.89)*21)**2)
            level+=32*(abs(r-.82)<.009)
        return level[...,None]*([.99,1,1.015] if snare else [.82,.93,1.05])
    texture(x,y,a-2.4,b-2.4,skin)
    for t in np.arange(10)*np.pi/5:
        bolt(x+(a-.6)*np.cos(t),y+(b-.6)*np.sin(t),1)
    for f in [-1,0,1]:
        draw.line(coords(x+f*1.4-1,y-b+7,x+f*1.4,y-b+5),'#22262a',3)

def cymbal(x,y,a,b,angle,hat=False):
    shadow(x+3,y+6,a+2,b+1)
    if hat: oval(x,y+3,a,b,'#896129')
    oval(x,y+1,a+.3,b,'#67421e')
    def bronze(r,t,u,v):
        # Directional reflections across the turned grooves and hammered surface.
        t=t+angle+.055*np.sin(23*r)+rng.normal(0,.034,r.shape)
        l=112+50*np.cos(2*t)+22*np.sin(6*t)+14*np.cos(10*t)
        l+=100*np.maximum(0,np.cos(2*t))**24+42*np.maximum(0,np.sin(4*t))**22
        l+=rng.normal(0,12,r.shape)+11*np.cos(200*r)+7*np.cos(315*r)
        l+=rng.normal(0,10,600)[(r*390).astype(int)]
        l+=np.where(r<.26,52*np.cos(t+2)-15,0)
        l-=39*np.exp(-((r-.26)*44)**2)
        l+=70*(r>.985)
        c=l[...,None]*[1.21,.90,.51]+np.maximum(l[...,None]-159,0)*[0,.21,.56]
        return c
    texture(x,y,a,b,bronze)
    oval(x+.7,y,3.8,2.9,'#171615')
    oval(x,y-1,2.8,2.2,'#303033')
    rod(x,y-1,x,y-(8 if hat else 4),1.5)
    rod(x-2,y-3,x+2,y-4,1)

# Crossbars, cymbal booms, stand legs and the kick shell behind the rack toms.
for x,y,u,v in [(8,83,100,17),(14,40,103,63),(56,110,93,15),(35,37,48,108),
                (73,50,253,50),(178,49,288,6),(213,86,320,58),(248,14,319,105),
                (240,113,280,32),(261,21,331,54),(274,43,331,96),(76,100,116,43)]:
    rod(x,y,u,v,2.6)
for x,y in [(68,48),(54,74),(97,50),(257,52),(281,47),(302,74)]:
    bolt(x,y,3)
for i in range(-34*S,34*S):
    f=i/(34*S)
    level=int(28+17*np.cos(f*11)+34*np.exp(-((f+.5)*6)**2))
    draw.line(coords(170+i/S,6,170+i/S,66),(level-6,level,level+9))
for y in [6,9,55,59]:
    rod(136,y,204,y,2)
oval(170,69,34,21,'#040608')
texture(170,68,33,20,chrome)
oval(170,68,30,18,'#181c22')
oval(170,68,27,16,'#282e33')
rod(154,93,185,93,3)
for x in [158,180]:
    oval(x,69,7,6,'#151616')
    rod(x,80,x,94,3)
    bolt(x,83)
    oval(x,103,7,15,'#59616a')
    oval(x,103,5.6,14,'#191c20')
    for i in range(5): rod(x-4,99+i*3,x+4,99+i*3,.6)
    rod(x,92,x,70,2)
    oval(x,70,4.7,5.4,'#050606')
    oval(x,69,4,4,'#d6cebe')
drum(235,80,35,27,10)
drum(140,32,25,20,8)
drum(198,32,28,22,9)
drum(112,84,34,26,6,True)
drum(301,87,20,15,7)
cymbal(28,36,21,15,1.4)
cymbal(80,31,37,26,.76)
cymbal(275,34,45,30,1.06)
cymbal(44,81,31,22,.58,True)

# Fade the stand ends into the panel.
yy,xx=np.mgrid[:canvas.height,:canvas.width]
fade=np.clip(np.minimum.reduce([xx,canvas.width-xx,yy,canvas.height-yy])/(S*6),0,1)[...,None]
canvas=Image.fromarray(np.uint8(np.asarray(canvas)*fade+[14,17,21]*(1-fade)))
canvas.resize((1020,360),Image.Resampling.LANCZOS).save(Path(__file__).resolve().parents[1]/'web/kit.webp',quality=94,method=6)

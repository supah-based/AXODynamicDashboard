"""Build the AXO runner GLB with Blender 4.5 in factory-startup background mode.
Authoring coordinates are x-right, y-up, z-forward. One metre = 300 units.
Only geometry, bone weights and vertex paint are generated here.
"""
import bpy
import math
import random
import sys
from pathlib import Path
from math import sin, cos, pi, tau, exp, sqrt
from mathutils import Vector as V, Euler
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'outputs' / 'axo-pet'
SMALL = '--low' in sys.argv
TEST = '--draft' in sys.argv
random.seed(74)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = 300
def coords(p):
    return V((p[0], -p[2], p[1])) / S

def sat(t):
    return min(1., max(0., t))

def smooth(t):
    t = sat(t)
    return t*t*(3-2*t)

def blend(a,b,t):
    return a*(1-t)+b*t

def mix(a,b,t):
    return {a:1-sat(t),b:sat(t)}

def cat(points,t,closed=False):
    x = sat(t)*(len(points) if closed else len(points)-1)
    i = int(x)
    f = x-i
    def p(k):
        return points[k%len(points) if closed else min(len(points)-1,max(0,k))]
    return tuple(b+.5*f*((c-a)+f*((2*a-5*b+4*c-d)+f*(3*(b-c)+d-a)))
                 for a,b,c,d in zip(p(i-1),p(i),p(i+1),p(i+2)))

def color(s):
    if not isinstance(s,str):
        return s
    def convert(i):
        x = int(s[i:i+2],16)/255
        return x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4
    return tuple(convert(i) for i in [0,2,4])

def fade(c,s):
    return tuple(k*s for k in color(c))

def tint(c,d,t):
    return tuple(blend(x,y,sat(t)) for x,y in zip(color(c),color(d)))

def square(x,k):
    return math.copysign(abs(x)**k,x)

def rot(v):
    return Euler(v,'XYZ').to_matrix()

bones = {}
def bone(name,parent,p,tip=None):
    bones[name]=(parent,V(p),V(tip) if tip else V(p)+V((0,21,0)))
bone('Pelvis',None,(0,363,0))
bone('Spine','Pelvis',(0,419,0))
bone('Skull','Spine',(0,605,27))
bone('Mouth','Skull',(0,692,183))
bone('Tail','Pelvis',(0,365,-69))
bone('TailEnd','Tail',(0,277,-235))
bone('Pendant','Pelvis',(65,464,121))
for a,L in [(-1,'L'),(1,'R')]:
    bone('Hip'+L,'Pelvis',(a*76,364,0))
    bone('Knee'+L,'Hip'+L,(a*76,240,0))
    bone('Ankle'+L,'Knee'+L,(a*76,111,0))
    bone('Arm'+L,'Spine',(a*121,556,0))
    bone('Elbow'+L,'Arm'+L,(a*139,451,0))
    bone('Paw'+L,'Elbow'+L,(a*144,361,9))
    bone('Frill'+L,'Skull',(a*157,779,-37))
    bone('Eyes'+L,'Skull',(a*77,737,182))

# Mesh islands share an armature and draw call per surface type.
parts = {}
WHITE='ffffff'
def grid(name,joint,paint,fn,n,k,closed=True,loop=False,seal=True,reverse=False,flat=False):
    vs,ws,cs,fs,ss = parts.setdefault(name,([],[],[],[],[]))
    n,k=max(3,n),max(1,k)
    cols=n if closed else n+1
    rows=k if loop else k+1
    base=len(vs)
    for r in range(rows):
        for j in range(cols):
            u,v=j/n,r/k
            p=fn(u,v)
            vs.append(coords(p))
            c=paint(u,v,p) if callable(paint) else paint
            cs.append(color(c))
            w=joint(u,v,p) if callable(joint) else joint
            ws.append({w:1} if isinstance(w,str) else w)
    def face(indices):
        fs.append(indices[::-1] if reverse else indices)
        ss.append(not flat)
    for r in range(k):
        a,b=base+cols*r,base+cols*((r+1)%rows)
        for i in range(n):
            j=(i+1)%cols
            face((a+i,b+i,b+j,a+j))
    if closed and not loop and seal:
        face(tuple(base+j for j in range(n)))
        face(tuple(base+k*cols+j for j in reversed(range(n))))

def loft(name,joint,paint,profile,n=28,k=None,power=1,wave=None,turn=None,center=(0,0,0),flat=False):
    # y, half-width, half-depth, centre z and centre x
    def point(u,v):
        y,w,d,z,x=cat(profile,v)
        t=u*tau
        f=wave(t,v,y) if wave else 0
        xyz=(x+(w+f)*square(cos(t),power),y,z+(d+f)*square(sin(t),power))
        return V(center)+turn@V(xyz) if turn else xyz
    grid(name,joint,paint,point,n,k or (len(profile)-1)*(1 if SMALL else 2),flat=flat)

def oval(name,joint,paint,p,size,angles=(0,0,0),n=14,k=9,power=1):
    m=rot(angles)
    def point(u,v):
        t=tau*u
        a=(v-.5)*3.102
        q=square(cos(a),power)
        return V(p)+m@V((size[0]*q*square(cos(t),power),size[1]*square(sin(a),power),size[2]*q*square(sin(t),power)))
    grid(name,joint,paint,point,n,k)

def block(name,joint,paint,p,size,angles=(0,0,0)):
    oval(name,joint,paint,p,tuple(k*.5 for k in size),angles,8 if SMALL else 12,6,.265)

def tube(name,joint,paint,path,r,steps=12,sides=7,loop=False,up=(0,0,1),flat=False):
    # Parallel-transport the section along the curve without twisting its seam.
    if SMALL:
        steps=max(3,int(steps*.68))
        sides=max(5,int(sides*.7))
    frames=[]
    normal=V(up)
    for j in range(steps+1):
        t=j/steps
        p=V(cat(path,t,loop))
        def at(x):
            return V(cat(path,x%1 if loop else sat(x),loop))
        d=(at(t+.0001)-at(t-.0001)).normalized()
        normal=normal-d*normal.dot(d)
        if normal.length<.0001:
            normal=d.orthogonal()
        normal.normalize()
        frames.append((p,normal.copy(),normal.cross(d)))
    def point(u,v):
        p,h,w=frames[round(v*steps)]
        q=r(v) if callable(r) else r
        a,b=q if isinstance(q,tuple) else (q,q)
        return p+h*(a*cos(tau*u))+w*(b*sin(tau*u))
    grid(name,joint,paint,point,sides,steps,loop=loop,flat=flat)

def stitch(joint,path,c,n=16,width=1.45,closed=False):
    for j in range(n):
        tube('Trim',joint,c,[cat(path,(j+x)/n,closed) for x in [.12,.83]],width,1,5)

def buckle(joint,pos,w,h,a=0,paint='d4a654'):
    m=rot((0,0,a))
    path=[V(pos)+m@V((x*w*.5,y*h*.5,0)) for x,y in
          [(-.91,-.97),(.91,-.97),(1,-.8),(1,.8),(.91,.97),(-.91,.97),(-1,.8),(-1,-.8)]]
    tube('Metal',joint,paint,path,3,24,7,True)
    tube('Metal',joint,paint,[V(pos)+m@V((-w*.5,0,2)),V(pos)+m@V((w*.5,0,2))],2.65,2)

def weighted(lo,hi,y0,y1):
    return lambda u,v,p:mix(lo,hi,smooth((p[1]-y0)/(y1-y0)))

# A broad axolotl jaw, high cheek pads, sculpted eye sockets and a short snout.
def bell(x,y,cx,cy,w,h):
    return exp(-((abs(x)-cx)/w)**2-((y-cy)/h)**2)

def muzzle(x,y):
    t=sat((abs(x)-30)/91)
    ridge=737+16*t+sin(pi*t)**.86*(32+5*t)
    brow=bell(x,y,abs(x),ridge,1,16 if y<ridge else 26)
    lift=brow*smooth((abs(x)-16)/22)*smooth((131-abs(x))/30)
    return (28*bell(x,y,0,696,58,24) + 21*bell(x,y,0,665,65,35) + 16*lift
          + 23*bell(x,y,90,694,61,39) - 12*bell(x,y,75,741,49,27)
          + 3*bell(x,y,69,777,54,27))

def facez(x,y):
    return 78 + 125*sqrt(max(.001,1-(x/151)**2-((y-744)/119)**2)) + muzzle(x,y)

def face(u,v):
    a=(v-.5)*3.12
    x=151*cos(a)*sin(u*tau)
    y=744+119*sin(a)
    z=78+125*cos(a)*cos(u*tau)+muzzle(x,y)*smooth(cos(u*tau)*3)
    return (x,y,z)

def cheeks(u,v,p):
    x,y,z=p
    shade=bell(x,y,96,702,45,21)
    c=tint('fff0d6','ff9577',.82*shade+.33*bell(x,y,0,837,125,35))
    c=tint(c,'bc5c44',.46*bell(x,y,73,735,49,29)+.25*bell(x,y,0,669,52,22))
    return fade(c,.78+.22*smooth((z-80)/125))

grid('Skin','Skull',cheeks,face,78 if SMALL else 156,42 if SMALL else 82,reverse=True)
oval('Skin','Spine','edba8a',(0,616,45),(62,63,59))
for side,L in [(-1,'L'),(1,'R')]:
    def eye(u,v):
        x=32+89*u
        height=sin(pi*u)**.52
        y=725+20*u+height*blend(-32-5*u,24+13*u,v)
        z=facez(x,y)+2+17*(sin(pi*u)*sin(pi*v))**.59
        z-=5*smooth((v-.59)/.41)*smooth((126-x)/60)
        z+=4*sin(pi*u)*smooth((.37-v)/.37)
        return (side*x,y,z)

    def epaint(u,v,p):
        return tint('fffbf6','996157',.75*(v**5)+.28*(1-sin(pi*u)))
    grid('Eyes','Eyes'+L,epaint,eye,22 if SMALL else 42,12 if SMALL else 22,
         closed=False,seal=False,reverse=side==1)
    # The upper lid is part of the skin, with the crease recessed underneath it.
    tube('Trim','Eyes'+L,'491e19',[eye(j/18,1) for j in range(19)],
         lambda t:1+1.6*sin(t*pi),32,7)
    tube('Skin','Eyes'+L,'ffddbd',[eye(j/12,0) for j in range(13)],
         lambda t:.65+2.4*sin(t*pi),24,6)
    oval('Smile','Skull','8f4635',(side*15,696,facez(15,696)+1),(3.3,1.9,1.35),
         (.1,side*.35,side*.49),10,6)
    for j in range(12 if SMALL else 30):
        x=random.uniform(63,123)
        y=random.uniform(684,703)+.21*(x-90)
        r=random.uniform(.6,1.63)
        oval('Skin','Skull',random.choice(['fc956a','db7955','feaf84']),
             (side*x,y,facez(x,y)+.4),(r,r,r),n=6,k=4)

def grin(u,v):
    x=(u-.5)*87
    y=686+5*(u*2-1)**2-(1-v)*34*sin(pi*u)**.82
    return (x,y,facez(x,y)+2)
grid('Smile','Mouth',lambda u,v,p:tint('94382b','3c1513',v+.25),grin,32,12,
     closed=False,seal=False,reverse=True)
def tongue(u,v):
    x,y,z=grin(.16+u*.58,.07+.43*sin(u*pi)**.7*v)
    return (x,y,z+1)
grid('Smile','Mouth',lambda u,v,p:tint('fca080','df594e',v),tongue,22,6,
     closed=False,seal=False,reverse=True)
for a in [-1,1]:
    x=a*29
    z=facez(x,687)
    loft('Skin','Mouth','fff8db',[(680,1.5,2,z-3,x-a*2),(683,4,4,z-1,x),(689,5,4,z+1,x)],10)
    oval('Skin','Skull','d18564',(a*43,690,facez(43,690)),(2,2,2),n=8,k=5)

# Hood sections run from the rear peak through the visor to a folded lining.
hood=[
[(0,850,-143),(48,825,-161),(80,792,-174),(96,739,-173),(85,673,-152),(56,649,-142),(0,635,-123)],
[(0,963,-92),(102,904,-112),(157,813,-128),(178,726,-116),(170,655,-116),(121,613,-92),(0,604,-84)],
[(0,977,-24),(113,926,-35),(168,843,-32),(187,743,-40),(198,659,-31),(151,611,-22),(0,585,-13)],
[(0,955,63),(118,905,51),(171,826,40),(194,736,42),(207,656,45),(157,612,38),(0,580,59)],
[(0,908,175),(108,872,147),(161,801,110),(191,717,100),(195,648,86),(145,612,92),(0,577,104)],
[(0,860,235),(102,833,196),(162,763,145),(185,698,115),(168,647,119),(104,622,128),(0,582,146)],
[(0,847,241),(101,819,209),(158,760,162),(179,700,137),(159,655,132),(97,631,140),(0,588,161)],
[(0,835,224),(96,807,191),(149,757,146),(166,701,123),(149,661,113),(96,634,121),(0,601,145)],
[(0,832,151),(101,806,119),(146,761,85),(157,703,62),(145,659,53),(96,637,54),(0,615,91)]]

def section(u,i):
    x,y,z=cat(hood[i],1-abs(2*u-1))
    return (x if u<.5 else -x,y,z)

def cowl(u,v):
    p=V(cat([section(u,i) for i in range(len(hood))],v))
    t=tau*u
    f=(sin(t*12+v*5)*3+sin(t*20-v*2)*2)*sin(v*pi)
    p+=V((sin(t)*f,cos(t)*f,-f*.6))
    return p

def canvas(u,v,p):
    return fade(tint('282835','111118',smooth((v-.67)*8)),.78+.22*sin(pi*v)+.06*cos(71*u+8*v))
grid('Fabric','Skull',canvas,cowl,44 if SMALL else 80,17 if SMALL else 34)
edge=[section(i/64,6) for i in range(64)]
tube('Leather','Skull','302f36',edge,11,100,10,True)
def piping(u):
    v=V(section(u,6))
    return v+V((sin(tau*u)*7,cos(tau*u)*7,11))
tube('Trim','Skull','11101a',[piping(j/60) for j in range(60)],2.35,100,6,True)
for j in range(56):
    tube('Accent','Skull','f6edb8',[piping((j+i)/56)+V((0,0,2)) for i in [.06,.78]],1.95,2,5)
for u in [.065,.935,.229,.771]:
    line=[cowl(u,v/20)+V((sin(u*tau),cos(u*tau),0))*1.6 for v in range(1,14)]
    tube('Trim','Skull','48424a',line,2.1,18,6)
    if not SMALL:
        stitch('Skull',line,'847373',12,.84)

# The embroidered sun is laid directly on the crown.
def badge(x,y):
    u=.934+x*.00073
    v=.497-y*.00258+x*.00055
    return cowl(u,v)+V((-3,3,3.8))
tube('Accent','Skull',WHITE,[badge(27*cos(j*pi/12),30*sin(j*pi/12)) for j in range(24)],3.5,38,7,True)
for i in range(10):
    t=i*tau/10
    tube('Accent','Skull',WHITE,[badge(r*cos(t),1.1*r*sin(t)) for r in (27,39)],3.4,3)
for i in [-1,1]:
    oval('Accent','Skull',WHITE,badge(12*i,7),(4,4,4),n=8,k=5)
tube('Accent','Skull',WHITE,[badge(x,y) for x,y in [(-7,-4),(0,-11),(7,-4)]],2.3,9)
# Terminate the lining under the chin and gather it against the collar.
oval('Fabric','Skull','1d1922',(0,619,56),(143,34,81),n=22,k=10,power=.74)
for a in [-1,1]:
    tube('Fabric','Skull','38333c',[(a*136,636,79),(a*97,626,121),
         (a*45,607,140),(0,586,144)],(8,13),16,9)
block('Leather','Skull','151421',(0,866,222),(88,72,48),(-.34,0,0))
block('Metal','Skull','bfa068',(0,865,246),(78,59,34),(-.16,0,0))
block('Metal','Skull','373139',(0,866,262),(63,47,15),(-.16,0,0))
oval('Metal','Skull','d5ae63',(0,866,270),(23,23,9))
oval('Glow','Skull',WHITE,(0,866,276),(18,18,8))
for i in [-1,1]:
    block('Metal','Skull','807164',(i*49,865,213),(20,21,30),(0,i*.47,0))
    oval('Metal','Skull','ffe099',(i*33,866,261),(3,3,3))

# External gills, with a fleshy stem and feathered pinnae.
for a,L in [(-1,'L'),(1,'R')]:
    frill='Frill'+L
    for i,spine in enumerate([
        [(123,811,11),(186,847,-26),(218,878,-93),(236,911,-155),(239,952,-192)],
        [(138,770,23),(202,778,-32),(261,799,-105),(296,831,-172),(311,875,-221)],
        [(149,721,27),(206,710,-23),(260,707,-80),(303,721,-148),(329,755,-194)]]):
        path=[(a*x,y,z) for x,y,z in spine]
        def radial(t):
            return 25*(1-t**1.65)**.8+1.25
        def filaments(u,v,p):
            return tint(tint('c82148','ff6d82',smooth(v*3)),'ffdec7',smooth((v-.49)*2.1))
        for sign in [-1,1]:
            count=16 if SMALL else 29
            for j in range(count):
                t=.21+(j+random.uniform(-.27,.27))/count*.765
                p=V(cat(path,t))
                tangent=(V(cat(path,t+.01))-V(cat(path,t-.01))).normalized()
                axis=V((.52,0,.81*a))
                wing=(tangent.cross(axis).normalized()*sign+axis*random.uniform(-.48,.48)).normalized()
                h=(16+17*sin(t*pi)+random.uniform(-8,8))*min(1,(1-t)*10+.25)
                d=radial(t)*.67
                curve=[p+wing*d,p+wing*(d+h*.48)+tangent*1.5,
                       p+wing*(d+h*.89)+tangent*13,p+wing*(d+h)+tangent*random.uniform(16,28)]
                tube('Fronds',frill,filaments,curve,lambda v:(7.5-6.1*v)*(.66 if t>.93 else 1),5,6)
                if not SMALL and j%2==0:
                    oval('Fronds',frill,'ffc1af',curve[-1],(2.3,3.4,2.3),n=5,k=3)
        tube('Fronds',frill,lambda u,v,p:tint('fc6877','ffd2b8',.22+.58*v),
             path,radial,26,13)

# Swimmer's fin. Both the membrane and the thick tail flex over two joints.
tail=[(0,359,-44),(0,300,-145),(0,260,-240),(0,245,-352),
      (0,260,-448),(0,274,-511),(0,250,-570)]
def tailrig(u,v,p):
    return mix('Tail','TailEnd',smooth((-p[2]-163)/176))
def girth(t):
    return 70*(1-t)**.7+1.1
tube('Skin',tailrig,lambda u,v,p:tint('ffdbac','ff887a',.42*v+.52*smooth((p[1]-cat(tail,v)[1])/54)),tail,
     lambda t:(girth(t)*.7,girth(t)),36,18,up=(1,0,0))
def web(t,v):
    p=V(cat(tail,t))
    h=sin(t*pi)**.66*69*(1+sin(t*tau*4)*.13)
    return p+V((sin(t*12)*v*10,.69*girth(t)+(h+girth(t)*.3)*v,-9*v))
grid('Membrane',tailrig,lambda u,v,p:tint('eb5263','ffbba4',v),web,38,7,
     closed=False,seal=False)
for i in range(2,20):
    tube('Fronds',tailrig,'ffb6a1',[web((i+v*.78)/21,v) for v in [0,.45,.96]],
         lambda t:3-2.45*t,5,6)
tube('Fronds',tailrig,'ffd0af',[web(t/32,1) for t in range(33)],2.3,36)

# Technical hoodie over a soft-waisted pair of pocketed cargo pants.
jacket=weighted('Pelvis','Spine',386,481)
def folds(t,v,y):
    return (3.4*sin(4*t+v*25)+2.4*sin(5*t-v*14)+2.4*cos(2*t+v*50))*sin(pi*v)**.7
loft('Fabric',jacket,'282530',[(365,111,85,0,0),(388,122,91,0,0),(403,116,91,0,0),
    (419,126,91,1,0),(447,112,81,1,0),(480,120,88,0,0),(516,125,94,0,0),
    (563,138,88,0,0),(583,119,79,0,0),(612,69,67,0,0)],36,wave=folds)
loft('Leather','Pelvis','322f39',[(362,114,90,0,0),(366,122,94,0,0),(385,122,94,0,0),(390,119,90,0,0)])
loft('Accent','Pelvis','f6ecc0',[(372,123,95,0,0),(376,123,95,0,0)])
loft('Fabric','Spine','14151f',[(549,90,74,0,0),(576,118,94,0,0),(607,111,89,0,0),
                               (644,77,64,0,0)],32,wave=folds)
tube('Accent','Spine','aea272',[(-92,602,51),(0,566,103),(92,602,51)],11,18,8)
zipper=[(0,367,96),(-4,403,99),(0,452,88),(3,507,102),(0,558,94),(0,579,96)]
tube('Trim',jacket,'0c0c14',zipper,8,24)
tube('Metal',jacket,'dac4ae',[(x,y,z+6) for x,y,z in zipper],4,24)
if not SMALL:
    stitch(jacket,[(x,y,z+9) for x,y,z in zipper],'dbcdb0',30,2.4)
block('Metal','Spine','c7ae83',(0,556,104),(13,14,7))
buckle('Spine',(4,544,113),13,23,.16,'ded1b2')
loft('Leather',jacket,'211e29',[(430,115,90,0,0),(433,123,95,0,0),
                              (459,123,95,0,0),(462,115,90,0,0)])
block('Metal',jacket,'99836d',(0,446,101),(62,32,12))
block('Leather',jacket,'423a38',(0,446,108),(39,21,6))
block('Metal',jacket,'dec49c',(0,446,111),(21,15,5))
loft('Fabric','Pelvis','25212a',[(295,78,59,1,0),(323,112,81,0,0),(348,119,87,0,0),(377,111,86,0,0)],32,wave=folds)
for a,L in [(-1,'L'),(1,'R')]:
    def mirrored(path):
        return [(a*x,y,z) for x,y,z in path]
    strap=mirrored([(79,461,-80),(88,542,-78),(97,587,-24),(82,582,57),
                    (71,544,91),(79,501,92),(96,478,76),(122,452,24)])
    tube('Leather','Spine','201c23',strap,(19,8),36,10,up=(1,0,0))
    tube('Accent','Spine','e8d596',mirrored([(79,506,101),(95,478,87),(126,452,30)]),
         (14,5),10,8,up=(1,0,0))
    buckle('Spine',(a*73,539,104),32,30,a*.13)
    buckle('Spine',(a*79,510,100),29,11,a*.3,'8f7962')
    buckle('Spine',(a*86,564,90),28,10,-a*.17,'e6c594')
    buckle(jacket,(a*29,446,110),14,30,0,'b29470')

    arm,elbow,hand='Arm'+L,'Elbow'+L,'Paw'+L
    sleeve=weighted(elbow,arm,418,494)
    def profile(rows):
        return [(y,w,d,z,a*x) for y,w,d,z,x in rows]
    loft('Fabric',sleeve,'292734',profile([(365,29,30,9,144),(388,41,38,5,144),
        (397,52,55,0,144),(418,48,50,0,142),(436,50,48,1,140),(455,42,45,2,139),
        (481,48,48,0,136),(513,50,50,0,131),(551,51,55,0,119),
        (579,42,46,0,118),(590,23,29,0,116),(592,5,8,0,114)]),28,wave=folds)
    loft('Leather',arm,'211f2a',profile([(473,48,50,0,136),(480,54,55,0,136),
        (504,55,56,0,135),(510,48,50,0,134)]))
    loft('Accent',arm,'f6efdb',profile([(480,55,56,0,136),(483,56,57,0,136),
                                     (502,56,57,0,135),(505,55,56,0,135)]))
    if not SMALL:
        stitch(arm,mirrored([(85,492,34),(124,492,57),(164,492,50),(190,492,19)]),'806c42',10,1.3)
    loft('Fabric',elbow,'1b1b22',profile([(350,34,32,9,144),(361,36,37,8,144),
        (393,36,36,6,144),(401,39,39,5,144)]),40,wave=lambda t,v,y:1.75*cos(16*t))
    loft('Accent',elbow,'eadea1',profile([(348,36,36,9,144),(356,37,37,9,144)]))
    # Articulated gauntlet with curled knuckles, thenar pad and folded thumb.
    oval('Leather',hand,'262431',(a*144,321,11),(42,49,39),power=.83)
    for i in range(4):
        z=-15+18*i
        drop=5*abs(i-1.6)
        tube('Leather',hand,'35313d',mirrored([(169,319,z),(168,291+drop,z),
            (152,279+drop,z+1),(131,286+drop,z+2),(128,298+drop,z+2)]),
            lambda t:11.5+sin(t*pi)*1.5,12,8)
        oval('Metal',hand,'685346',(a*178,305+drop,z),(4,9,6),n=8,k=5)
    tube('Leather',hand,'40353a',mirrored([(131,336,29),(119,320,43),(119,299,42),
                                            (132,292,40)]),lambda t:17-5*t,10,8)
    block('Leather',hand,'393443',(a*183,329,10),(10,32,48),(0,0,a*.12))
    block('Accent',hand,'c9bc8e',(a*189,332,10),(4,4,36))
    hip,knee,ankle='Hip'+L,'Knee'+L,'Ankle'+L
    leg=weighted(knee,hip,212,285)
    loft('Fabric',leg,'2c2933',profile([(125,32,40,0,76),(142,56,54,0,76),
        (157,65,58,0,76),(174,58,56,-3,76),(192,66,64,1,76),
        (214,64,63,2,76),(246,67,67,6,76),(278,68,72,1,72),
        (314,69,73,3,69),(339,64,71,0,64),(358,53,64,0,64)]),28,wave=folds)
    loft('Fabric',knee,'211e29',profile([(103,35,38,0,76),(114,38,39,0,76),
        (143,38,41,0,76),(150,41,40,0,76)]),36,wave=lambda t,v,y:1.4*cos(14*t))
    ang=(0,a*.67,a*-.04)
    tube('Trim',leg,'49414a',mirrored([(139,241,0),(140,225,0),(134,207,0),(143,188,0),(135,168,0)]),2.6,18)
    tube('Metal',leg,'695545',mirrored([(138,241,58),(141,257,62),(141,289,65)]),1.85,8)
    block('Leather',leg,'16151f',(a*121,270,57),(83,96,31),ang)
    block('Fabric',leg,'34313a',(a*129,265,68),(74,75,18),ang)
    block('Accent',leg,'d7cd97',(a*133,288,76),(54,26,13),ang)
    block('Leather',leg,'2c2934',(a*132,307,74),(85,27,17),ang)
    block('Leather',leg,'514543',(a*134,256,77),(18,43,9),ang)
    block('Metal',leg,'a68d62',(a*137,280,84),(9,7,5),ang)

    # Stepped rubber sole, separate toe cap, heel guard, laces, straps and tread.
    def shoe(mat,c,rows,power=.74):
        loft(mat,ankle,c,[(y,w,d,z,a*76) for y,w,d,z in rows],24,power=power)
    shoe('Leather','161722',[(3,56,94,33),(15,59,97,33),(33,58,95,33)])
    shoe('Accent','f4e4ae',[(8,59,98,33),(16,61,99,33),(22,60,98,33),(29,56,95,33)])
    for i in range(5):
        block('Leather',ankle,'292628',(a*76,5,102-35*i),(98 if i in (0,4) else 112,10,21))
    shoe('Leather','282530',[(26,56,94,33),(42,54,93,33),(54,52,84,28),
        (67,48,67,14),(82,47,54,3),(108,49,51,1),(122,47,50,1),(125,41,47,1)])
    shoe('Trim','10111b',[(87,51,56,2),(96,51,57,2),(107,52,55,2)])
    shoe('Accent','dbc98e',[(91,52,57,2),(103,53,56,2)])
    block('Leather',ankle,'2c2a33',(a*76,100,54),(85,23,17))
    buckle(ankle,(a*111,98,59),13,21,.14)
    block('Leather',ankle,'171620',(a*123,64,28),(14,29,60),(0,0,a*.15))
    block('Metal',ankle,'897459',(a*128,68,31),(6,23,22),(0,0,a*.15))
    tube('Trim',ankle,'8e7358',mirrored([(129,46,74),(132,38,38),(133,39,9),(125,60,-34)]),1.8,11)
    block('Accent',ankle,'f6d990',(a*76,121,52),(26,16,16))
    block('Leather',ankle,'36303b',(a*76,74,69),(59,76,15),(-.86,0,0))
    for j in range(3):
        y=59+j*11
        z=100-j*13
        tube('Trim',ankle,'807675',mirrored([(44,y-2,z-9),(72,y+3,z+1),(107,y+1,z-8)]),3,9)
    tube('Accent',ankle,'e9d594',mirrored([(26,31,86),(46,50,98),(76,55,104),
         (104,50,98),(126,31,86)]),2.6,15)
# Asymmetric hip bag and a dangling faceted energy cell.
block('Leather','Pelvis','161624',(-115,368,64),(75,88,58),(0,-.55,-.15))
block('Accent','Pelvis','f4e8c2',(-126,387,88),(68,36,22),(0,-.55,-.15))
block('Fabric','Pelvis','34303b',(-128,392,90),(64,31,25),(0,-.55,-.15))
buckle('Pelvis',(-137,375,103),13,25,-.1)
tube('Metal','Pendant','cd9d54',[(64,450,98),(66,433,115),(65,417,125)],5,9)
for mat,c,w in [('Metal','d7ac63',25),('Jewel',WHITE,20)]:
    z=118 if mat=='Metal' else 130
    loft(mat,'Pendant',c,[(y,r*w,r*w*.63,z,65) for y,r in
        [(377-w*1.6,.37),(361,1),(393,1),(377+w*1.6,.37)]],7,k=3,flat=True)

# Lineage crests and optional wardrobe pieces are individually selectable.
# Hidden sets are shipped in the same rig. Switching does not download a model.
def prism(name,joint,c,pos,w,h,ang=0):
    loft(name,joint,c,[(-h*.56,1,1,0,0),(-h*.21,w,w*.64,0,0),(h*.19,w*.88,w*.6,0,0),
         (h*.54,1,1,0,0)],6,3,turn=rot((-.14,0,ang)),center=pos,flat=True)
def hoop(name,joint,c,center,rad,depth,turn=(0,0,0)):
    m=rot(turn)
    tube(name,joint,c,[V(center)+m@V((rad*cos(i*tau/20),rad*sin(i*tau/20),0))
         for i in range(20)],depth,24,7,True)

for a in [-1,1]:
    def sym(path):
        return [(a*x,y,z) for x,y,z in path]
    tilt=(-.21,a*.61,-a*.5)
    # Sapphire refracting crystal clips.
    block('sig0','Skull','514968',(a*145,802,135),(47,58,33),tilt)
    for j in range(2):
        prism('sig0','Skull',WHITE,(a*(146+j*27),850-j*23,154-19*j),23-j*5,101-j*30,-a*(.21+j*.54))
    for j in range(3):
        tube('sig0','Skull',WHITE,sym([(144,789+8*j,159),(161,799+8*j,145)]),1.9,3)
    # Solar's swept two-tone sunburst.
    basePos=(a*159,787,145)
    for j in range(3):
        tube('sig1','Skull',['ff9850','ffbf60','fff4af'][j],
            sym([(152,795,138),(160+12*j,824,132),(156+j*22,857,114),
                 (143+j*29,905-j*16,109)]),lambda t:(1+9*(1-t),1+19*sin((t+.2)*pi/1.2)),17,8)
    oval('sig1','Skull','44252a',basePos,(29,30,17),tilt)
    hoop('sig1','Skull',WHITE,(a*163,789,152),23,5,tilt)
    prism('sig1','Skull',WHITE,(a*172,792,164),12,35,-a*.19)
    # Signal receivers sit behind the hood seam.
    block('sig2','Skull','171321',(a*167,792,122),(36,69,34),tilt)
    for j in range(3):
        block('sig2','Skull',WHITE,(a*(165-j*6),783+j*11,143+j*4),(24,6,6),tilt)
    if a==1:
        tube('sig2','Skull','c2bf8e',[(164,804,119),(176,857,86),(187,925,60)],4,9)
        oval('sig2','Skull',WHITE,(187,925,60),(11,11,11))
    # Amethyst angular tiara.
    for j in [0,1]:
        path=sym([(125+35*j,808-j*31,160-31*j),(135+45*j,878-j*33,127-j*35),
                  (162+33*j,793-j*33,123-30*j)])
        tube('sig3','Skull','696592',path,10,14,7,True)
        prism('sig3','Skull',WHITE,(a*(143+36*j),824-j*32,155-34*j),14,44,-a*.23)
    # Rose's enamel flower and a set of small ear hoops.
    hoop('sig4','Skull',WHITE,(a*184,750,134),31,5,(.32,a*.76,0))
    for j in range(6):
        t=tau*j/6
        oval('sig4','Skull','ffc6da',(a*(160+24*sin(t)),808+24*cos(t),154-12*sin(t)),
             (11,23,10),(-.28,a*.51,-a*t),n=10,k=6)
    oval('sig4','Skull',WHITE,(a*165,808,163),(15,15,12))
    # Midnight twin crescents and brooches.
    tube('sig5','Skull',WHITE,sym([(135,798,141),(177,821,116),(201,869,63),
         (186,921,40),(150,952,34)]),lambda t:(13*(1-t)+.3,25*(1-t**1.5)+.4),25,9)
    prism('sig5','Skull',WHITE,(a*157,793,149),21,71,-a*.58)

    # Additional rank stripes sit on the forearm.
    for n,h in [(3,417),(6,430)]:
        loft('tier'+str(n),'Elbow'+('R' if a>0 else 'L'),WHITE,
             [(h,53,54,0,a*143),(h+6,53,54,0,a*143)],18)
    # Visors follow the outside of the face.
    for name in ('face1','face2'):
        lens=[]
        for j in range(36):
            t=tau*j/36
            x=76+59*square(cos(t),.78)
            y=736+42*square(sin(t),.78)+7*cos(t)
            lens.append((a*x,y,242-.004*x*x))
        tube(name,'Skull','34313c',lens,6.6,42,7,True)
        tube(name,'Skull',WHITE,[V(p)+V((0,0,5)) for p in lens],2,36,6,True)
        if name=='face2':
            tube(name,'Skull','554b45',[lens[j] for j in range(19)],8,24)
        def pane(u,v):
            x=76+59*(u*2-1)
            y=736+(2*v-1)*42*(max(0,1-abs(u*2-1)**2.55))**.39+7*(u*2-1)
            return (a*x,y,242-.004*x*x)
        grid('lens'+name[-1],'Skull',WHITE,pane,24,5,closed=False,seal=False,reverse=a==1)
        tube(name,'Skull','555964',sym([(130,742,172),(174,742,142),(184,758,103)]),6,9)
    block('body2','Spine','737384',(a*123,559,46),(71,68,49),(-.2,a*.51,-a*.36))
    block('body2','Spine',WHITE,(a*133,560,71),(31,20,7),(-.2,a*.51,-a*.36))
    tube('body2','Spine',WHITE,sym([(20,486,103),(44,506,105),(55,552,94)]),6,8)
    # Both back kits leave space for the tail.
    for j in range(3):
        prism('back1','Spine',WHITE,(a*(175-j*26),525-j*35,-164-j*14),29,260-16*j,-a*1.14)
    block('back2','Spine','574e5e',(a*119,501,-123),(102,162,100),(.15,.16,-a*.28))
    tube('back2','Spine',WHITE,sym([(100,432,-130),(87,397,-142)]),29,5,10)
    for j in range(3):
        block('back2','Spine',WHITE,(a*147,465+j*23,-167),(55,9,21),(0,0,-a*.28))

for name in ('face1','face2'):
    tube(name,'Skull','a69886',[(-19,733,241),(0,738,244),(19,733,241)],6,9)
for i in range(-2,3):
    prism('head1','Skull',WHITE,(i*44,932-abs(i)*13,111-i*i*3),24,152-abs(i)*23,-i*.25)
tube('head1','Skull','d3a886',[(-123,874,89),(0,924,155),(123,874,89)],11,26)
tube('head2','Skull','484753',[(-186,773,61),(-116,864,150),(0,907,183),
     (116,864,150),(186,773,61)],(9,24),34,10)
tube('head2','Skull',WHITE,[(-188,773,69),(-116,865,165),(0,916,190),
     (116,865,165),(188,773,69)],4,34)
for a in [-1,1]:
    hoop('head2','Skull',WHITE,(a*188,771,74),25,8,(0,a*.97,0))

loft('body1','Spine',WHITE,[(538,74,89,6,0),(567,136,127,7,0),
     (590,142,125,0,0),(602,130,101,0,0)],32,wave=folds)
tube('body1','Streamer',WHITE,[(-70,576,-74),(-186,588,-166),(-274,511,-274),
     (-309,537,-360)],(9,29),24,9)
prism('body2','Spine',WHITE,(0,516,124),23,56)
# The pivot lets the palm turn the staff upright or level it at a target.
bone('Grip','PawL',(-117,305,20))
for n in [1,2]:
    name='tool'+str(n)
    tube(name,'Grip','5c5148',[(-112,301,-160),(-117,305,224)],9,6,9)
    for z in [-115,169,208]:
        tube(name,'Grip','f4b961',[(-117,305,z),(-117,305,z+12)],14,3,9)
    if n==1:
        loft(name,'Grip',WHITE,[(-44,2,2,0,0),(-24,30,30,0,0),(19,24,24,0,0),(68,1,1,0,0)],
             6,3,turn=rot((pi*.5,0,0)),center=(-117,305,256),flat=True)
    else:
        for i in range(3):
            hoop(name,'Grip',WHITE,(-117,305,246+i*17),37-i*6,7)
prism('charm1','Pendant',WHITE,(65,343,148),16,49)
hoop('charm1','Pendant',WHITE,(65,343,148),23,3,(.59,.23,0))
oval('charm2','Pendant','f7be48',(65,343,148),(24,24,8))
hoop('charm2','Pendant','fff5cb',(65,343,148),28,4)
bone('Buddy','Pelvis',(423,674,0))
oval('companion1','Buddy',WHITE,(423,674,0),(46,30,50))
for a in [-1,1]:
    tube('companion1','Buddy',WHITE,[(423,674,0),(423+a*63,666,-8),(423+a*96,705,-14)],
         lambda t:(2+38*(1-t),2+18*(1-t)),12,7)
    oval('companion1','Buddy','15121c',(423+a*15,674,46),(6,7,5),n=8,k=5)
block('companion2','Buddy','505051',(423,674,0),(87,80,74))
hoop('companion2','Buddy',WHITE,(423,674,41),24,7)
oval('companion2','Buddy',WHITE,(423,674,41),(11,11,13))
# Each lineage has a distinct piece of field equipment over the base suit.
# It gives way to the player's own body slot when equipped.
bone('Streamer','Spine',(0,567,-85))
for a,L in [(-1,'L'),(1,'R')]:
    arm='Arm'+L
    # Sapphire courier shoulder shells with inset crystal chevrons.
    m=(.08,a*.46,-a*.45)
    block('kit0',arm,'183956',(a*145,547,9),(83,71,118),m)
    for i in [0,1]:
        tube('kit0',arm,'65eafd',[(a*(116+12*i),571-14*i,58),
             (a*(151+8*i),548-15*i,68),(a*184,553-16*i,27)],4,8)
    prism('kit0',arm,'83f9ff',(a*170,571,42),13,56,-a*.60)
    # Solar's wind scarf ends are rigged separately.
    tube('kit1','Spine','ff9623',[(0,560,107),(a*65,567,97),(a*120,588,40),
          (a*133,588,-12),(a*69,578,-97),(0,575,-105)],(16,25),19,9)
    tube('kit1','Spine','ffe588',[(0,547,122),(a*82,554,94),(a*133,573,38)],4,12)
    tube('kit1','Streamer','fe6e22',[(0,576,-95),(a*79,558,-163),(a*100,525,-240),
         (a*164,566,-353),(a*208,548,-448)],lambda t:(4,26+8*sin(t*7)),24,7,up=(0,0,1))
    # Emerald carabiners and field sensor.
    block('kit2',arm,'424045',(a*140,545,44),(58,38,27),m)
    for i in [0,1,2]:
        block('kit2',arm,'d0ff2b',(a*(132+9*i),545-3*i,61-i*2),(5,18,4),m)
    # Amethyst raised collar with a violet crystal clasp.
    block('kit3','Spine','443865',(a*91,567,67),(116,55,49),(-.28,a*.57,a*.38))
    tube('kit3','Spine','b884ff',[(a*143,589,74),(a*81,550,107),(0,515,120)],6,10)
    # Rose overlap petals on the shoulders.
    for i in range(3):
        oval('kit4',arm,['ff94a4','c33b67','ff7297'][i],
             (a*(131+i*21),546+i*5,54-22*i),(23,43,12),(.14,.28*a,-a*(.21+.28*i)),n=10,k=6)
    # Midnight mantle, scalloped edge and small gold rivets.
    tube('kit5','Spine','28213d',[(0,534,107),(a*80,558,87),(a*129,575,30),
         (a*101,578,-79),(0,569,-98)],(21,27),18,9)
    tube('kit5','Spine','f2bd58',[(0,519,128),(a*81,543,105),(a*150,562,45)],4,14)
    oval('kit5','Spine','f0bb5c',(a*57,541,121),(7,7,7))
for kit,c in [('kit3','e49cff'),('kit5','81ffe0')]:
    prism(kit,'Spine',c,(0,518,129),21,55)
def mantle(u,v):
    return ((u-.5)*(246+192*v),577-284*v+v*v*44*cos(u*4*pi),
            -94-14*cos(u*12*pi)-135*v-28*sin(u*pi))
grid('kit5','Streamer','202044',mantle,36,13,closed=False,seal=False)
tube('kit5','Streamer','e5ad56',[mantle(t/36,1) for t in range(37)],5,42)
prism('kit4','Spine','ffaac2',(0,539,126),21,60)
block('kit2','Spine','232128',(0,513,-101),(158,144,64))
block('kit2','Spine','caff32',(0,513,-137),(108,17,14))

# Bake short-range ambient contact into the vertex paint, keeping dynamic
# highlights and rim light independent of the rest pose.
base={'Skin','Smile','Eyes','Leather','Metal','Accent','Trim','Glow','Jewel','Fabric','Fronds','Membrane'}
def spatial_index():
    points,faces=[],[]
    for name,(vs,ws,cs,fs,ss) in parts.items():
        if name not in base:
            continue
        offset=len(points)
        points.extend(vs)
        faces.extend([tuple(i+offset for i in f) for f in fs])
    return BVHTree.FromPolygons(points,faces)
rays=[]
for j in range(12):
    a=j*2.39996323
    r=sqrt((j+.5)/12)
    rays.append(V((cos(a)*r,sin(a)*r,sqrt(1-r*r))))
def occlusion(v):
    n=v.normal
    if n.length<.7:
        return 1.
    mat=n.to_track_quat('Z','Y').to_matrix()
    p=v.co+n*(.68/S)
    hit=0.
    for d in rays:
        _,_,_,t=bvh.ray_cast(p,mat@d,52/S)
        if t!=None:
            hit+=(1-t*S/52)
    return 1-.70*hit/len(rays)

if not TEST:
    bvh=spatial_index()
data=bpy.data.armatures.new('AXO')
arm=bpy.data.objects.new('Runner',data)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active=arm
bpy.ops.object.mode_set(mode='EDIT')
for name,(parent,p,end) in bones.items():
    b=data.edit_bones.new(name)
    b.head=coords(p)
    b.tail=coords(end)
    if parent:
        b.parent=data.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
for name,(vs,ws,cs,fs,ss) in parts.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vs,[],fs)
    mesh.polygons.foreach_set('use_smooth',ss)
    mesh.update()
    obj=bpy.data.objects.new('AXO_'+name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent=arm
    obj.modifiers.new(name='Animation',type='ARMATURE').object=arm
    weights={}
    for i,w in enumerate(ws):
        for k,r in w.items():
            if r>.0001:
                weights.setdefault(k,{}).setdefault(round(r,4),[]).append(i)
    for k,groups in weights.items():
        vg=obj.vertex_groups.new(name=k)
        for r,indices in groups.items():
            vg.add(indices,r,'REPLACE')
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    surface=nodes.get('Principled BSDF')
    vertex=nodes.new('ShaderNodeVertexColor')
    vertex.layer_name='Tint'
    mat.node_tree.links.new(vertex.outputs['Color'],surface.inputs['Base Color'])
    mesh.materials.append(mat)
    layer=mesh.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
    ao=not TEST and name in {'Fabric','Leather','Skin','Metal','Trim'}
    colors=[]
    for c,v in zip(cs,mesh.vertices):
        colors.extend([*fade(c,occlusion(v) if ao else 1),1.])
    layer.data.foreach_set('color',colors)
    mesh.color_attributes.active_color=layer
    if name not in base:
        obj.hide_set(True)
if '--source' in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--source')+1])
path=OUT/('runner-lite.glb' if SMALL else 'runner.glb')
bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,
    export_vertex_color='ACTIVE',export_skins=True,export_animations=False,
    export_cameras=False,export_lights=False,export_extras=False)
print('Exported',path,path.stat().st_size,'bytes',sum(len(p[0]) for p in parts.values()),'verts')

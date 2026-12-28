"""Build the soft-bodied AXO, cat, Shiba and pond frog on one 26-joint rig."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from axo_geometry import (
    V, sin, cos, pi, tau, exp, sqrt, random, SMALL, WHITE, sat, smooth, blend, mix,
    cat, fade, tint, square, rot, bone, grid, loft, oval, block, tube, stitch, buckle,
    weighted, export_pet
)

bone('Pelvis',None,(0,287,0))
bone('Spine','Pelvis',(0,353,0))
bone('Skull','Spine',(0,534,16))
bone('Mouth','Skull',(0,632,173))
bone('Tail','Pelvis',(0,270,-70))
bone('TailEnd','Tail',(0,196,-252))
bone('Pendant','Spine',(0,458,132))
bone('Streamer','Spine',(0,492,-90))
bone('Buddy','Pelvis',(427,582,0))
for a,L in [(-1,'L'),(1,'R')]:
    bone('Hip'+L,'Pelvis',(a*83,287,0))
    bone('Knee'+L,'Hip'+L,(a*83,183,0))
    bone('Ankle'+L,'Knee'+L,(a*83,84,0))
    bone('Arm'+L,'Spine',(a*143,466,0))
    bone('Elbow'+L,'Arm'+L,(a*174,375,0))
    bone('Paw'+L,'Elbow'+L,(a*175,304,16))
    bone('Frill'+L,'Skull',(a*211,715,-17))
    bone('Eyes'+L,'Skull',(a*103,700,166))
bone('Grip','PawL',(-159,278,26))

def density(n):
    return int(n*.62) if SMALL else n

def gauss(x,y,cx,cy,w,h):
    return exp(-((abs(x)-cx)/w)**2-((y-cy)/h)**2)

def cheek(x,y):
    return (27*gauss(x,y,0,660,80,40)+28*gauss(x,y,119,630,81,56)
            +17*gauss(x,y,0,608,88,41)-13*gauss(x,y,105,709,55,56))

def width(t):
    return 241*sqrt(max(.001,1-t*t))*(1-.07*t+.044*exp(-((t+.26)/.3)**2))

def surface(x,y):
    t=(y-723)/192
    return 13+180*sqrt(max(.001,(1-t*t)*(1-(x/width(t))**2)))+cheek(x,y)

def head(u,v):
    t=sin((v-.5)*3.115)
    x,y=width(t)*sin(u*tau),723+192*t
    return x,y,13+180*cos(u*tau)*sqrt(1-t*t)+cheek(x,y)*smooth(cos(u*tau)*4)
def paint(u,v,p):
    x,y,z=p
    return fade(WHITE,1-.28*gauss(x,y,104,710,61,65)*smooth(z/108))
grid('Skin','Skull',paint,head,density(112),density(64),reverse=True)

def smile(u,v):
    x=(u-.5)*106
    y=644+7*(2*u-1)**2-(1-v)*39*sin(u*pi)**.66
    return (x,y,surface(x,y)+2)
grid('Smile','Mouth',lambda u,v,p:tint('8f3034','32121e',v+.22),smile,32,12,
     closed=False,seal=False,reverse=True)
def tongue(u,v):
    x,y,z=smile(.1+.8*u,.035+.56*sin(u*pi)**.83*v)
    return x,y,z+1.6
grid('Smile','Mouth',lambda u,v,p:tint('ff7f8e','ed5462',v),tongue,24,7,
     closed=False,seal=False,reverse=True)

for a,L in [(-1,'L'),(1,'R')]:
    def sym(path):
        return [(a*x,y,z) for x,y,z in path]
    # Two catchlit eyes nest in the face. The iris shader tracks a target
    # independently of the lid joints, including the raised eyes of the frog.
    for name,y in [('KitEyes',706),('PondEyes',798)]:
        def lens(u,v):
            t=tau*u
            x=106+56*v*cos(t)
            h=y+62*v*sin(t)+2*v*cos(t)
            z=surface(x,h)+3+31*(1-v*v)**.59
            if name=='PondEyes':
                z=180+28*(1-v*v)**.6-14*v*cos(t)
            return a*x,h,z
        grid(name,'Eyes'+L,lambda u,v,p:tint('fff8e4','873b38',.43*v**8),lens,
             density(48),density(18),seal=False,reverse=a==-1)
        tube(name,'Eyes'+L,'37212b',[lens(j/24,1) for j in range(13)],
             lambda t:.9+3.1*sin(t*pi),22,6)
    for name in ['Axo','Frog']:
        oval(name,'Skull','9f6247',(a*19,662,surface(19,662)),(4.3,2.4,2.9),(0,0,a*.33),n=10,k=6)
    loft('Smile','Mouth','fff8df',[(636,1,1,surface(36,636)+3,35*a),
        (642,4,3,surface(38,642)+4,38*a),(649,6,3,surface(39,649)+1,39*a)],9)
    for j in range(16):
        x=random.uniform(107,177)
        y=random.uniform(614,637)+.15*(x-120)
        r=random.uniform(1.65,3.3)
        oval('Axo','Skull',random.choice(['ffa588','ffd988','fff7dc']),
             (a*x,y,surface(x,y)+.8),(r,r,r),n=6,k=4)
    for j in range(2):
        x=137+16*j
        y=627+6*j
        oval('Blush','Skull','ffad96',(a*x,y,surface(x,y)+1),(4,9,2),(.27,.44*a,-.43),n=8,k=5)
    # A gentle brow and cheek whiskers for the two furry species.
    for name,c in [('Cat','38304b'),('Pup','fff5cc'),('Axo','be7653')]:
        line=[(a*x,h,surface(x,h)+2) for x,h in [(84,790),(103,796),(119,797),(135,792)]]
        tube(name,'Skull',c,line,lambda t:1+(10 if name=='Pup' else 3.2)*sin(pi*t)**.54,10,7)
    for j in range(2):
        tube('Cat','Skull','f9cdbc',sym([(153,625-j*13,164),(218,632-j*20,141),
             (279-j*19,642-j*39,115)]),lambda t:3.7-2.8*t,9,6)
    # Sculpted ears with a light inner pinna.
    for name,c in [('Cat','30304a'),('Pup','ed9041')]:
        joint='Frill'+L
        x=158 if name=='Cat' else 146
        angle=rot((-.28,a*.15,-a*(.36 if name=='Cat' else .26)))
        anchor=V((a*x,838,-9))
        h=127 if name=='Cat' else 119
        loft(name,joint,c,[(-46,90,54,-7,0),(0,78,53,0,0),(h*.39,57,38,0,0),
            (h*.83,24,23,-2,0),(h,11,11,-4,0),(h+4,2,2,-6,0)],20,14,turn=angle,center=anchor)
        loft(name,joint,'ff9c99',[(5,47,10,46,0),(h*.23,47,11,42,0),(h*.69,17,9,25,0),
            (h*.81,4,5,21,0)],14,10,turn=angle,center=anchor)
    # Plush orbital lobes and a pair of limb spots for the pond frog.
    oval('Frog','Skull','a2dc4f',(a*106,824,86),(89,106,96),n=24,k=16)
    oval('Frog','Skull','fff5bb',(a*106,799,140),(68,72,48),(0,a*.25,0),n=22,k=14)
    oval('Frog','Skull','65b549',(a*169,772,127),(14,9,9),n=12,k=7)

for name,c in [('Pup','382324'),('Cat','e97587')]:
    loft(name,'Skull',c,[(656,3,7,221,0),(662,13,9,222,0),(672,20,10,221,0),
         (678,16,6,219,0),(680,4,4,219,0)],15,9,power=.75)
    oval(name,'Skull','ffdfc8',(-6,673,230),(4,2.2,1.8),n=8,k=5)

# Three branching, tapered gills on either side. Each filament has a
# separate rounded end and its own bend. All six fans move with the rig.
for a,L in [(-1,'L'),(1,'R')]:
    for j,path in enumerate([
        [(166,782,4),(256,822,-32),(300,867,-74),(323,933,-120)],
        [(192,726,7),(277,737,-39),(360,771,-85),(396,826,-126)],
        [(182,669,1),(264,637,-30),(333,633,-74),(395,663,-99)]]):
        path=[(a*x,y,z) for x,y,z in path]
        def radius(t):
            return 36*(1-t**1.49)**.74+1
        joint='Frill'+L
        tube('Fronds',joint,lambda u,v,p:tint('ff6769','ffcc99',.25+.65*v),
             path,radius,26,13)
        for side in (-1,1):
            count=11 if SMALL else 17
            for i in range(count):
                t=.23+(.74/count)*(i+random.uniform(-.26,.26))
                p=V(cat(path,t))
                tangent=(V(cat(path,t+.01))-V(cat(path,t-.01))).normalized()
                wing=tangent.cross(V((.47,0,.84*a))).normalized()*side
                wing+=V((0,0,random.uniform(-.29,.29)))
                h=(28+16*sin(t*pi)+random.uniform(-7,7))*min(1,(1-t)*7+.16)
                d=radius(t)*.67
                curve=[p+wing*d,p+wing*(d+h*.48)+tangent*3,
                    p+wing*(d+h*.92)+tangent*19,p+wing*(d+h)+tangent*32]
                tube('Fronds',joint,lambda u,v,p:tint('e84170','ffc6c0',v**1.4),
                     curve,lambda t:10-8.6*t,7,7)
                if i%2==0:
                    oval('Fronds',joint,'ffede0',curve[-1],(3.2,4.2,3.2),n=6,k=4)

# A pale belly, rounded thighs and articulated hands. Contrasting paw pads
# come into view during somersaults, dives and waves.
torso=weighted('Pelvis','Spine',293,427)
loft('Skin',torso,WHITE,[(176,24,36,0,0),(193,86,86,0,0),(239,133,117,6,0),
    (312,151,134,8,0),(392,142,126,3,0),(445,138,112,0,0),(494,117,103,0,0),
    (562,96,79,0,0),(586,42,49,0,0)],density(48),density(32))
for a,L in [(-1,'L'),(1,'R')]:
    arm,elbow,hand='Arm'+L,'Elbow'+L,'Paw'+L
    hip,knee,foot='Hip'+L,'Knee'+L,'Ankle'+L
    def shape(lines):
        return [(y,w,d,z,x*a) for y,w,d,z,x in lines]
    loft('Skin',weighted(elbow,arm,342,409),WHITE,shape([
        (291,40,44,12,175),(314,51,53,10,175),(361,49,52,4,172),
        (393,55,56,0,166),(456,61,65,0,137),(493,49,51,0,125),
        (511,14,15,0,117)]),density(26),density(20))
    oval('Toes',hand,'fff1d5',(a*176,277,19),(53,53,55),n=18,k=11)
    for i in range(3):
        z=-13+32*i
        oval('Toes',hand,'ffedc7',(a*184,250+6*(i!=1),z),(34,31,20),
             (.04,0,a*.33),n=12,k=8)
    oval('Toes',hand,'fddcb4',(a*150,271,59),(26,26,22),n=12,k=7)
    oval('Pads',hand,'ffa28d',(a*128,271,14),(7,19,23),n=12,k=7)
    loft('Skin',weighted(knee,hip,153,220),WHITE,shape([
        (63,46,46,-7,83),(90,56,54,-7,83),(158,63,69,1,83),
        (196,74,77,3,83),(245,74,77,2,80),(287,59,61,1,76),
        (304,18,19,3,78)]),density(28),density(20))
    loft('Toes',foot,'ffebce',shape([(4,58,77,27,83),(14,76,97,35,83),
        (39,82,103,39,83),(63,74,80,11,83),(94,60,55,0,83),
        (108,38,34,2,83)]),density(28),density(18))
    oval('Pads',foot,'fc9e83',(a*83,5,12),(37,6,42),n=14,k=6)
    for j in [-1,0,1]:
        oval('Toes',foot,'ffe6c1',(a*(83+j*47),33,136-abs(j)*11),(31,31,46),n=14,k=8)
        oval('Pads',foot,'ffac96',(a*(83+j*47),6,138-abs(j)*12),(19,5,23),n=10,k=6)

# Distinct tail shapes use the same two bone chain.
tail=[(0,274,-42),(0,217,-144),(0,195,-254),(0,206,-365),
      (0,243,-431),(0,305,-474),(0,387,-481)]
def tailrig(u,v,p):
    return mix('Tail','TailEnd',smooth((-p[2]-183)/128))
def r(t):
    return 78*(1-t)**.7+1.5
tube('Axo',tailrig,lambda u,v,p:tint('ffddbc','ffa48f',.78*v),
     tail,lambda t:(r(t)*.71,r(t)),30,14,up=(1,0,0))
def web(u,v):
    p=V(cat(tail,u))
    d=(V(cat(tail,u+.001))-V(cat(tail,u-.001))).normalized()
    up=V((0,-d.z,d.y))
    return p+up*(r(u)*(.67+.34*v)+sin(u*pi)**.7*v*(66+10*sin(27*u)))
grid('Membrane',tailrig,lambda u,v,p:tint('ff556b','ffcdaf',v),web,38,6,closed=False,seal=False)
for j in range(1,18):
    tube('Fronds',tailrig,'ffb6af',[web((j+.48*v)/18,v) for v in [0,.5,1]],
         lambda t:3.6-2.6*t,5,5)
catcurve=[(0,255,-50),(0,181,-193),(0,203,-312),(0,281,-393),(0,402,-418),
          (0,493,-398),(0,517,-351),(0,492,-327)]
tube('Cat',tailrig,lambda u,v,p:tint('272841','ffd9ab',smooth((v-.70)/.05)),
     catcurve,lambda v:(42+4*sin(11*v))*smooth((1-v)*8)+1,37,12,up=(1,0,0))
curl=[(0,241,-82),(0,227,-218),(0,294,-330),(0,403,-367),
      (0,487,-324),(0,469,-247),(0,410,-224),(0,377,-274)]
tube('Pup',tailrig,lambda u,v,p:tint('de7624','fff4d2',smooth((v-.37)/.4)),curl,
     lambda t:(52+17*sin(pi*t))*smooth((1-t)*7)+2,42,15,up=(1,0,0))


def prism(name,joint,c,pos,w,h,ang=0):
    loft(name,joint,c,[(-h*.56,1,1,0,0),(-h*.21,w,w*.64,0,0),(h*.19,w*.88,w*.6,0,0),
         (h*.54,1,1,0,0)],6,3,turn=rot((-.14,0,ang)),center=pos,flat=True)
def hoop(name,joint,c,center,rad,depth,turn=(0,0,0)):
    m=rot(turn)
    tube(name,joint,c,[V(center)+m@V((rad*cos(i*tau/20),rad*sin(i*tau/20),0))
         for i in range(20)],depth,24,7,True)


# Lightweight field kits leave the belly and feet exposed. Signature crests
# are offset to one temple to keep the middle of the forehead open.
# A cropped, open scout waistcoat with woven piping, little brass snaps
# and a single treat pocket. The active shoulder and belly stay uncovered.
for a in [-1,1]:
    def vest(u,v):
        t=.4+u*2.7+.17*sin(v*pi)
        y,w,d,z=cat([(291,156,147,7),(336,166,146,11),(416,155,134,0),
                     (472,154,124,-4),(496,128,119,-4)],v)
        return a*w*sin(t),y+9*cos(u*pi*5),z+d*cos(t)
    grid('Fabric',torso,'394956',vest,density(27),density(12),closed=False,seal=False,reverse=a==1)
    for u in [0,.117]:
        line=[vest(u,k/18) for k in range(19)]
        tube('Accent' if u==0 else 'Leather',torso,'fff4ca' if u==0 else '272637',
             line,4 if u==0 else 8,19,7)
        if u>0:
            stitch(torso,[V(p)+V((a*3,0,7)) for p in line],'f2bc62',11,1.5)
    tube('Leather',torso,'312938',[vest(k/25,0) for k in range(26)],7,30)
    tube('Accent',torso,'dcd5ac',[vest(k/25,.038) for k in range(26)],3,30)
    for v in [.22,.42]:
        oval('Metal',torso,'ffbf60',V(vest(.045,v))+V((a*3,0,2)),(7,7,7),n=10,k=6)
    buckle(torso,(a*102,386,124),28,22,a*.18)
    # A rolled edge along the foot and wrist reads even at gameplay size.
    loft('Accent','Elbow'+('R' if a>0 else 'L'),'ffeddd',
        [(308,51,54,10,a*175),(315,55,57,10,a*175),(322,51,55,9,a*175)],18)
block('Leather',torso,'734333',(-128,318,117),(65,66,34),(0,-.56,.12))
block('Fabric',torso,'84594a',(-132,336,125),(70,35,36),(0,-.56,.12))
oval('Metal',torso,'ffd076',(-142,326,141),(8,8,7),n=10,k=6)
loft('Collar','Spine','252035',[(455,126,107,0,0),(471,148,128,0,0),
    (498,144,122,0,0),(527,122,107,0,0)],32)
loft('Accent','Spine',WHITE,[(461,139,122,0,0),(470,148,132,0,0),
    (502,147,126,0,0),(513,141,121,0,0)],32)
for a in [-1,1]:
    edge=[(x*a,y,z) for x,y,z in [(0,456,137),(72,463,114),(136,478,76),(144,485,14)]]
    tube('Leather','Spine','252333',edge,5.5,16)
    stitch('Spine',[(x,y+9,z+2) for x,y,z in edge],'f9e3b2',9,1.8)
hoop('Metal','Pendant','f3bd56',(0,455,139),14,5)
prism('Metal','Pendant','e49943',(0,420,149),33,77)
prism('Accent','Pendant',WHITE,(0,420,157),23,57)
for n in [0,1]:
    prism('sig0','Skull',WHITE,(181+32*n,845-25*n,103-26*n),24-n*5,97-n*24,-.26-n*.53)
for j in range(9):
    t=j*tau/9
    oval('sig1','Skull','fff3ac',(182+32*sin(t),824+32*cos(t),114-18*sin(t)),
         (11,23,11),(.26,.55,-t),n=10,k=6)
oval('sig1','Skull','ffbb77',(182,824,123),(29,29,20))
for a in [-1,1]:
    oval('sig2','Skull',WHITE,(a*29,924,39),(19,50,12),(.25,.2*a,-a*1.03))
    tube('sig2','Skull','82a542',[(0,903,37),(a*28,926,52),(a*57,945,42)],2,9)
    prism('sig3','Skull',WHITE,(a*88,859,142),12,48,-a*.34)
    for j in [0,1]:
        tube('sig3','Skull',WHITE,[(0,872-j*15,131),(a*75,858-j*15,132),
             (a*146,812-j*8,123),(a*215,776,83)],4,19)
prism('sig3','Skull',WHITE,(0,855,152),26,76)
for j in range(5):
    t=j*tau/5
    oval('sig4','Skull','ffd5f5',(166+35*sin(t),826+36*cos(t),133-17*sin(t)),
        (20,32,14),(.32,.54,-t),n=13,k=8)
oval('sig4','Skull','fff4bb',(166,826,150),(21,20,19))
tube('sig5','Skull',WHITE,[(164,886,95),(145,840,135),(158,814,156),
     (191,805,147),(217,821,104)],lambda t:2+18*sin(t*pi),26,12)
prism('sig5','Skull',WHITE,(193,852,130),11,43,.23)
# The collar knot, streamers and medals use the same style colors as combat.
for a in [-1,1]:
    def sym(path):
        return [(a*x,y,z) for x,y,z in path]
    for j in range(2):
        prism('kit0','Spine','5ae1ff',((107+20*j)*a,451+9*j,102-10*j),19,81-j*11,a*(.48+j*.46))
    tube('kit1','Streamer','ff7026',sym([(0,494,-79),(85,482,-197),(171,453,-287),
        (219,479,-374)]),lambda t:(4,28*(1-t*t)+1),21,8)
    block('kit2','Spine','b4e633',(a*90,464,112),(39,25,24),(-.08,a*.46,0))
    tube('kit3','Spine','7f4eb5',sym([(0,421,140),(82,446,119),(147,488,38)]),8,12)
    oval('kit4','Spine','ff5583',(a*51,461,144),(43,32,14),(.2,.3*a,.2*a),power=.68)
    oval('kit5','Spine','283157',(a*80,486,96),(92,38,44),(-.1,a*.64,a*.29))
    tube('kit5','Spine','dfae51',sym([(0,450,144),(78,460,134),(148,491,76)]),5,16)
    for n,h in [(3,349),(6,366)]:
        loft('tier'+str(n),'Elbow'+('R' if a==1 else 'L'),WHITE,
             [(h,53,56,4,a*172),(h+7,53,56,4,a*172)],18)
    # Back and upper body wardrobe.
    for j in range(3):
        prism('back1','Spine',WHITE,(a*(182-j*24),422-j*33,-166-j*12),35,287-j*17,-a*1.09)
    block('back2','Spine','554e68',(a*121,426,-138),(108,162,100),(.15,.16,-a*.32))
    tube('back2','Spine',WHITE,sym([(99,354,-142),(87,317,-146)]),30,4,10)
    block('body2','Spine','75698a',(a*130,453,67),(80,76,45),(-.2,a*.51,-a*.36))
    tube('body2','Spine',WHITE,sym([(8,355,150),(72,399,129),(100,478,116)]),9,11)
    for name in ['face1','face2']:
        ring=[]
        for j in range(36):
            t=tau*j/36
            x=106+83*square(cos(t),.76)
            ring.append((x*a,707+79*square(sin(t),.76),242-.0015*x*x))
        tube(name,'Skull','28243b',ring,8,42,7,True)
        tube(name,'Skull',WHITE,[V(p)+V((0,0,6)) for p in ring],2.65,40,6,True)
        tube(name,'Skull','2f2536',sym([(188,718,187),(234,723,122),(247,746,23)]),7,9)
        def pane(u,v):
            x=106+83*(2*u-1)
            y=707+(2*v-1)*79*max(0,1-abs(u*2-1)**2.63)**.38
            return a*x,y,242-.0015*x*x
        grid('lens'+name[-1],'Skull',WHITE,pane,24,5,closed=False,seal=False,reverse=a==1)
for name in ['face1','face2']:
    tube(name,'Skull','352942',[(-26,700,239),(0,713,244),(26,700,239)],7,12)
for i in range(-2,3):
    prism('head1','Skull',WHITE,(i*44,913-abs(i)*12,72-i*i*3),25,145-abs(i)*21,-i*.25)
tube('head1','Skull','e3b362',[(-121,863,68),(0,893,108),(121,863,68)],12,24)
tube('head2','Skull','484753',[(-233,773,61),(-135,863,120),(0,892,107),
     (135,863,120),(233,773,61)],(12,21),34,10)
tube('head2','Skull',WHITE,[(-233,773,76),(-135,866,139),(0,894,125),
     (135,866,139),(233,773,76)],4,34)
loft('body1','Spine',WHITE,[(445,131,117,6,0),(467,161,144,4,0),
    (497,156,135,0,0),(519,142,117,0,0)],32)
tube('body1','Streamer',WHITE,[(-57,492,-74),(-171,507,-166),(-259,420,-274),
     (-302,467,-360)],(9,29),24,9)
prism('body2','Spine',WHITE,(0,376,151),31,72)
for n in [1,2]:
    name='tool'+str(n)
    tube(name,'Grip','5c5148',[(-159,278,-160),(-159,278,224)],9,6,9)
    for z in [-115,169,208]:
        tube(name,'Grip','f4b961',[(-159,278,z),(-159,278,z+12)],14,3,9)
    if n==1:
        loft(name,'Grip',WHITE,[(-44,2,2,0,0),(-24,30,30,0,0),(19,24,24,0,0),(68,1,1,0,0)],
             6,3,turn=rot((pi*.5,0,0)),center=(-159,278,256),flat=True)
    else:
        for i in range(3):
            hoop(name,'Grip',WHITE,(-159,278,246+i*17),37-i*6,7)
prism('charm1','Pendant',WHITE,(0,368,168),16,49)
hoop('charm1','Pendant',WHITE,(0,368,168),23,3,(.59,.23,0))
oval('charm2','Pendant','f7be48',(0,368,168),(24,24,8))
hoop('charm2','Pendant','fff5cb',(0,368,168),28,4)

oval('companion1','Buddy',WHITE,(423,582,0),(46,30,50))
for a in [-1,1]:
    tube('companion1','Buddy',WHITE,[(423,582,0),(423+a*63,666,-8),(423+a*96,705,-14)],
         lambda t:(2+38*(1-t),2+18*(1-t)),12,7)
    oval('companion1','Buddy','15121c',(423+a*15,582,46),(6,7,5),n=8,k=5)
block('companion2','Buddy','505051',(423,582,0),(87,80,74))
hoop('companion2','Buddy',WHITE,(423,582,41),24,7)
oval('companion2','Buddy',WHITE,(423,582,41),(11,11,13))

export_pet('pals')

"""Shared AXO mesh authoring and skin export for Blender 4.5.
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

# Bake short-range ambient contact into the vertex paint, keeping dynamic
# highlights and rim light independent of the rest pose.
base={'Skin','Smile','Eyes','Leather','Metal','Accent','Trim','Glow','Jewel','Fabric','Fronds','Membrane','Collar','Toes','Bell'}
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

def export_pet(key):
    global bvh
    if not TEST:
        bvh=spatial_index()
    data=bpy.data.armatures.new('AXO')
    arm=bpy.data.objects.new(key.title(),data)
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
    path=OUT/(key+('-lite' if SMALL else '')+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,
        export_vertex_color='ACTIVE',export_skins=True,export_animations=False,
        export_cameras=False,export_lights=False,export_extras=False)
    print('Exported',path,path.stat().st_size,'bytes',sum(len(p[0]) for p in parts.values()),'verts')

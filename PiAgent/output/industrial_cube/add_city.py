import bpy, math, os, random
from mathutils import Vector
OUT=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT,'industrial_cube.blend'))
random.seed(23)
def material(name,c,metal=.3,rough=.4,emission=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
 p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if emission:p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=emission
 return m
ivory=material('CITY | ceramic concrete',(.49,.55,.56),.35)
navy=material('CITY | blue graphite',(.045,.10,.13),.65,.28)
platform=material('CITY | structural decks',(.12,.18,.20),.7)
glass=material('CITY | smoked glazing',(.025,.095,.12),.78,.22)
cyan=material('CITY | cyan navigation lights',(.08,.75,1),.3,.3,3)
warm=material('CITY | occupied windows',(1,.55,.17),.2,.4,2)
brass=material('CITY | brass rails',(.5,.30,.075),.8)
park=material('CITY | vegetation',(.07,.21,.12),0,.9)
collections={}
for name in ['01 Terraces','02 Towers','03 Bridges and circulation','04 Windows and lighting','05 Landscape']:
 c=bpy.data.collections.new('CITY | '+name);bpy.context.scene.collection.children.link(c);collections[name]=c

def link(o,cat):
 for c in list(o.users_collection):c.objects.unlink(o)
 collections[cat].objects.link(o)
def box(name,loc,size,mat,cat='02 Towers',bevel=.005):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name='CITY | '+name;o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mat)
 if bevel:
  b=o.modifiers.new('Architectural edge','BEVEL');b.width=bevel;b.segments=2;o.modifiers.new('Normals','WEIGHTED_NORMAL')
 link(o,cat);return o
def tube(name,pts,r,mat,cat='03 Bridges and circulation'):
 cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=2;sp=cu.splines.new('POLY');sp.points.add(len(pts)-1)
 for p,co in zip(sp.points,pts):p.co=(*co,1)
 o=bpy.data.objects.new('CITY | '+name,cu);collections[cat].objects.link(o);cu.materials.append(mat);return o
# Right-hand socket (normal +X). All buildings retain the scene's Z-up gravity.
# Saved user objects are left untouched.
for y,w,z in [(0,1.16,-.73),(-.40,.40,-.43),(.43,.34,-.39)]:
 box('cantilever neighborhood deck',(1.40,y,z),(.42,w,.055),platform,'01 Terraces')
 box('deck brass fascia',(1.614,y,z+.009),(.012,w,.028),brass,'01 Terraces',.003)
 box('deck light',(1.624,y,z+.015),(.006,w*.96,.006),cyan,'04 Windows and lighting',.001)
 for yy in (y-w*.35,y+w*.35):
  tube('triangular deck bracket',[(1.13,yy,z-.18),(1.57,yy,z-.04),(1.15,yy,z-.04)],.014,platform,'01 Terraces')
# Back row: long, slender massing rising out of the recessed core.
blocks=[(-.57,-.405,.49,.12),(-.39,-.405,.78,.13),(-.20,-.70,1.10,.15),(.015,-.70,1.32,.14),(.22,-.70,1.13,.145),(.43,-.365,.79,.13),(.59,-.365,.48,.11)]
for i,(y,base,h,w) in enumerate(blocks):
 x=1.275; depth=.16
 box('tower %02d podium'%i,(x,y,base+.035),(depth+.035,w+.025,.07),platform)
 box('tower %02d main'%i,(x,y,base+h/2),(depth,w,h),ivory if i%3 else navy)
 box('tower %02d glazed face'%i,(x+depth/2+.003,y,base+h*.52),(.007,w*.74,h*.85),glass,bevel=.002)
 floors=int(h/.057)
 for f in range(1,floors):
  z=base+f*.057
  for col in (-1,0,1):
   if random.random()>.26:box('lit office',(x+depth/2+.008,y+col*w*.23,z),(.005,w*.115,.017),warm if random.random()>.22 else cyan,'04 Windows and lighting',0)
 for yy in [y-w*.44,y+w*.44]:box('vertical facade rib',(x+depth/2+.01,yy,base+h/2),(.013,.008,h*.96),ivory,bevel=.001)
 box('roof equipment',(x,y,base+h+.025),(depth*.55,w*.65,.05),navy)
 box('roof beacon',(x,y,base+h+.052),(depth*.4,w*.46,.006),cyan,'04 Windows and lighting',.001)
 if i in (2,3,5):tube('antenna',[(x,y,base+h+.05),(x,y,base+h+.16)],.003,brass)
# A few foreground blocks leave the user's central massing visible.
for i,(y,h) in enumerate([(-.48,.17),(-.29,.25),(.37,.21),(.51,.14)]):
 box('promenade pavilion',(1.50,y,-.70+h/2),(.13,.12,h),ivory)
 for f in range(1,int(h/.05)):
  box('pavilion light',(1.568,y,-.70+f*.05),(.004,.09,.014),warm,'04 Windows and lighting',0)
# Elevated footbridges, plus fine safety rails.
for y0,y1,z in [(-.4,-.18,-.12),(-.18,.015,.12),(.015,.22,-.03),(.22,.43,-.15)]:
 box('skybridge',(1.405,(y0+y1)/2,z),(.085,y1-y0,.022),platform,'03 Bridges and circulation',.003)
 for x in (1.367,1.443):
  tube('bridge rail',[(x,y0,z+.055),(x,y1,z+.055)],.003,brass)
  for j in range(5):
   y=y0+(y1-y0)*j/4;tube('bridge baluster',[(x,y,z+.01),(x,y,z+.055)],.002,brass)
# Circular inner-wall transit line and illuminated route, kept inside the original collar.
for radius,x,r,ma in [(.86,1.42,.015,platform),(.86,1.442,.004,cyan),(.90,1.40,.007,brass)]:
 pts=[(x,radius*math.cos(t),radius*math.sin(t)) for t in [2*math.pi*j/180 for j in range(181)]]
 tube('orbital transit loop',pts,r,ma)
for a in [-145,-110,-70,-35,30,145]:
 t=math.radians(a);y=.86*math.cos(t);z=.86*math.sin(t)
 tube('loop mounting strut',[(1.14,y,z),(1.43,y,z)],.008,brass)
# Two access stair flights from lower deck to side terraces.
for sign in (-1,1):
 for j in range(9):
  y=sign*(.24+j*.026);z=-.70+j*.032
  box('terrace stair',(1.55,y,z),(.11,.038,.024),ivory,'03 Bridges and circulation',.002)
# Planters and stylized small trees communicate miniature urban scale.
for y,z in [(-.55,-.405),(.54,-.365),(-.19,-.70),(.27,-.70)]:
 box('planter',(1.53,y,z+.015),(.075,.065,.03),navy,'05 Landscape')
 tube('tree trunk',[(1.53,y,z+.03),(1.53,y,z+.10)],.005,brass,'05 Landscape')
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.043,location=(1.53,y,z+.115));o=bpy.context.object;o.name='CITY | tree canopy';o.scale=(.7,.8,1.2);o.data.materials.append(park);link(o,'05 Landscape')
# Presentation emphasizes the city-bearing face while retaining the original assembly.
s=bpy.context.scene;cam=s.camera;cam.location=(8,-5,4.3);cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=5.55
s.render.engine='CYCLES';s.cycles.samples=48;s.cycles.use_denoising=True;s.render.resolution_x=1200;s.render.resolution_y=1200;s.render.resolution_percentage=100
s.render.filepath=os.path.join(OUT,'industrial_cube_city_preview.png')
s['City concept']='Ring Habitat: Z-up miniature city within the +X circular socket. User massing preserved. New geometry in CITY collections.'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'industrial_cube_city.blend'))
bpy.ops.render.render(write_still=True)
# Additional close-up, without overwriting the main project camera setup.
cam.location=(6,-2.6,1.8);cam.rotation_euler=(Vector((1.35,0,0))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=2.55
s.render.filepath=os.path.join(OUT,'industrial_cube_city_detail.png');bpy.ops.render.render(write_still=True)

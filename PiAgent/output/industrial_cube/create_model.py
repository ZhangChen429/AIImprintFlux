import bpy, math, os
from mathutils import Vector, Matrix
OUT=os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
for d in bpy.data.materials: bpy.data.materials.remove(d)

def mat(name,color,metal=0,rough=.4,noise=False):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
 n=m.node_tree.nodes; l=m.node_tree.links; p=next((node for node in n if node.type=='BSDF_PRINCIPLED'),None) or n.new('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value=(*color,1); p.inputs['Metallic'].default_value=metal; p.inputs['Roughness'].default_value=rough
 if noise:
  tex=n.new('ShaderNodeTexNoise'); tex.inputs['Scale'].default_value=48; tex.inputs['Detail'].default_value=3; tex.inputs['Roughness'].default_value=.75
  ramp=n.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position=.2; ramp.color_ramp.elements[0].color=(*(c*.55 for c in color),1); ramp.color_ramp.elements[1].position=.8; ramp.color_ramp.elements[1].color=(*(min(c*1.4,1) for c in color),1)
  l.new(tex.outputs['Fac'],ramp.inputs[0]); l.new(ramp.outputs[0],p.inputs['Base Color'])
  bump=n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=.19; bump.inputs['Distance'].default_value=.012; l.new(tex.outputs['Fac'],bump.inputs['Height']); l.new(bump.outputs[0],p.inputs['Normal'])
 return m
steel=mat('Armor | worn graphite steel',(.24,.255,.26),.82,.36,True)
gold=mat('Trim | brushed aged brass',(.52,.34,.085),.82,.28,True)
dark=mat('Recess | blackened steel',(.047,.052,.055),.72,.42,True)
black=mat('Gaskets and vent interiors',(.009,.012,.014),.2,.58)
screwmat=mat('Fasteners | stainless steel',(.34,.36,.37),.9,.26)
def finish(o,name,m,bev=0):
 o.name=name; o.data.materials.append(m)
 if bev:
  b=o.modifiers.new('Machined edge radii','BEVEL'); b.width=bev; b.segments=3
  o.modifiers.new('Weighted face normals','WEIGHTED_NORMAL')
 return o
def box(name,loc,scale,m,bev=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return finish(o,name,m,bev)
def cyl(name,r,depth,z,m,bev=0,xy=(0,0)):
 bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=r,depth=depth,location=(*xy,z)); o=bpy.context.object
 for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
 return finish(o,name,m,bev)
def ring(name,profile,m):
 vs=[]; fs=[]; N=160
 for r,z in profile:
  vs.extend([(r*math.cos(i*2*math.pi/N),r*math.sin(i*2*math.pi/N),z) for i in range(N)])
 for j in range(len(profile)):
  for i in range(N): fs.append((j*N+i,j*N+(i+1)%N,((j+1)%len(profile))*N+(i+1)%N,((j+1)%len(profile))*N+i))
 me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); me.update(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); finish(o,name,m)
 for p in me.polygons:p.use_smooth=True
 return o
def prism(name,pts,z0,z1,m):
 n=len(pts); vs=[(x,y,z) for z in (z0,z1) for x,y in pts]; fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); me.update(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); finish(o,name,m); return o
# A deep enclosed core: six recessed circular sockets, not through holes.
core=box('Structural inner chassis',(0,0,0),(2.92,2.92,2.92),dark,.15)
bpy.context.view_layer.objects.active=core
bpy.ops.object.modifier_apply(modifier=core.modifiers[0].name)
faces=[('Top',(0,0,1)),('Front',(0,-1,0)),('Right',(1,0,0)),('Back',(0,1,0)),('Left',(-1,0,0)),('Bottom',(0,0,-1))]
for label,normal in faces:
 q=Vector((0,0,1)).rotation_difference(Vector(normal)); M=q.to_matrix().to_4x4()
 cutter=cyl('temporary socket',1.035,.7,1.43,black); cutter.matrix_world=M@cutter.matrix_world
 bpy.context.view_layer.objects.active=core; b=core.modifiers.new('Recess '+label,'BOOLEAN'); b.operation='DIFFERENCE'; b.object=cutter; bpy.ops.object.modifier_apply(modifier=b.name); bpy.data.objects.remove(cutter,do_unlink=True)
 before=set(bpy.data.objects)
 cyl(label+' | deep socket floor',.992,.035,1.105,dark,.018)
 ring(label+' | tapered cavity wall',[(.995,1.12),(1.018,1.46),(.979,1.49),(.928,1.19)],dark)
 ring(label+' | outer black seal',[(1.012,1.445),(1.062,1.445),(1.062,1.51),(1.012,1.51)],black)
 ring(label+' | machined brass collar',[(.939,1.455),(.951,1.505),(.973,1.53),(1.013,1.53),(1.041,1.506),(1.041,1.466),(1.01,1.451)],gold)
 ring(label+' | inner polished lip',[(.935,1.452),(.94,1.487),(.95,1.498),(.96,1.488),(.953,1.452)],screwmat)
 for sx in (-1,1):
  for sy in (-1,1):
   pts=[(.024,.024),(1.48,.024),(1.48,1.20),(1.20,1.48),(.024,1.48)]
   pts=[(sx*x,sy*y) for x,y in pts]
   if sx*sy<0:pts.reverse()
   plate=prism(label+' | armor quadrant',pts,1.465,1.545,steel)
   cut=cyl('temporary panel cutter',1.058,.4,1.5,black)
   bpy.context.view_layer.objects.active=plate; b=plate.modifiers.new('Circular panel relief','BOOLEAN'); b.object=cut; b.operation='DIFFERENCE'; bpy.ops.object.modifier_apply(modifier=b.name); bpy.data.objects.remove(cut,do_unlink=True)
   backing=plate.copy(); backing.data=plate.data.copy(); bpy.context.collection.objects.link(backing); backing.name=label+' | brass panel edge'; backing.data.materials.clear(); backing.data.materials.append(gold); backing.scale=(1.004,1.004,1); backing.location.z=-.064
   b=plate.modifiers.new('Soft armor edges','BEVEL'); b.width=.012; b.segments=3; plate.modifiers.new('Armor normals','WEIGHTED_NORMAL')
   for x,y in [(1.395,.105),(.105,1.395),(1.11,.11),(.11,1.11),(1.37,1.16),(1.16,1.37)]:
    x*=sx;y*=sy
    cyl(label+' | bolt seating',.025,.006,1.547,black,xy=(x,y))
    bolt=cyl(label+' | hex socket screw',.016,.012,1.554,screwmat,.003,xy=(x,y))
    slot=box(label+' | screw drive',(x,y,1.562),(.019,.004,.002),black,.001)
   # Repeated dark vent slots along clipped outer corners.
   for j in range(9):
    t=(j-4)*.033; x=sx*(1.297+t); y=sy*(1.297-t)
    vent=box(label+' | corner cooling slot',(x,y,1.547),(.014,.12,.006),black,.004); vent.rotation_euler.z=-sx*sy*math.pi/4
 for o in set(bpy.data.objects)-before:o.matrix_world=M@o.matrix_world
# Organization keeps all armor, rings and fasteners independently editable.
model=bpy.data.collections.new('MODEL | industrial aperture cube'); bpy.context.scene.collection.children.link(model)
for o in list(bpy.context.scene.objects):
 for c in list(o.users_collection):c.objects.unlink(o)
 model.objects.link(o)
floor=mat('Studio concrete',(.16,.17,.18),.05,.8,True)
box('Ground',(0,0,-1.65),(200,200,.12),floor,.02)
# subtle floor tile lines
line=mat('Floor joints',(.075,.08,.085),0,.9)
for i in range(-12,13):
 box('Floor joint X',(i*.65,0,-1.586),(.009,16,.002),line)
 box('Floor joint Y',(0,i*.65,-1.586),(16,.009,.002),line)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(6,-8,6)); cam=bpy.context.object; cam.name='Camera | reference three-quarter'; aim(cam,(0,0,0)); cam.data.type='ORTHO'; cam.data.ortho_scale=5.65; bpy.context.scene.camera=cam
for name,loc,power,size,col in [('Key',(-3,-4,7),1500,5,(1,.95,.86)),('Fill',(5,-1,4),900,4,(.8,.88,1)),('Rim',(1,4,6),1800,3,(1,.88,.68))]:
 bpy.ops.object.light_add(type='AREA',location=loc); o=bpy.context.object; o.name=name; o.data.energy=power; o.data.shape='DISK'; o.data.size=size; o.data.color=col; aim(o,(0,0,0))
s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=48; s.cycles.use_denoising=True
s.world.color=(.22,.22,.22); s.render.resolution_x=1000;s.render.resolution_y=1000;s.render.resolution_percentage=100
s.view_settings.view_transform='AgX'
s.render.image_settings.file_format='PNG';s.render.filepath=os.path.join(OUT,'industrial_cube_preview.png')
bpy.ops.object.select_all(action='DESELECT');core.select_set(True);bpy.context.view_layer.objects.active=core
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  area.spaces.active.region_3d.view_distance=7
  area.spaces.active.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
s['Reference']='Single-image reconstruction; hidden faces completed symmetrically.'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'industrial_cube.blend'))
bpy.ops.render.render(write_still=True)

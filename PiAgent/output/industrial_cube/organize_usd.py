import bpy, os, shutil, json
OUT=os.path.dirname(os.path.abspath(__file__))
source=os.path.join(OUT,'industrial_cube.blend')
backup=os.path.join(OUT,'industrial_cube.before_usd.blend')
if not os.path.exists(backup):shutil.copy2(source,backup)
bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT,'industrial_cube_city.blend'))
s=bpy.context.scene
oldcols=list(bpy.data.collections)
def col(name,parent):
 c=bpy.data.collections.new(name);parent.children.link(c);return c
asset=col('IndustrialCube',s.collection)
hardware=col('Hardware',asset);city=col('City',asset);env=col('Presentation',s.collection)
paths={}; buckets={}
def bucket(path,parent):
 c=col(path.split('/')[-1],parent);paths[c.name]=path;buckets[path]=c;return c
for name in ['Core','Armor','CollarsAndSeals','Fasteners','VentDetails']:bucket('IndustrialCube/Hardware/'+name,hardware)
for name in ['Terraces','Buildings','Circulation','Lighting','Landscape','UserMassing']:bucket('IndustrialCube/City/'+name,city)
for name in ['Ground','Lights','Cameras']:bucket('Presentation/'+name,env)
for o in list(s.objects):
 n=o.name.lower();orig=' '.join(c.name for c in o.users_collection)
 if o.type=='CAMERA':path='Presentation/Cameras'
 elif o.type=='LIGHT':path='Presentation/Lights'
 elif n.startswith('ground') or n.startswith('floor joint'):path='Presentation/Ground'
 elif 'CITY | 01' in orig:path='IndustrialCube/City/Terraces'
 elif 'CITY | 02' in orig:path='IndustrialCube/City/Buildings'
 elif 'CITY | 03' in orig:path='IndustrialCube/City/Circulation'
 elif 'CITY | 04' in orig:path='IndustrialCube/City/Lighting'
 elif 'CITY | 05' in orig:path='IndustrialCube/City/Landscape'
 elif 'structural inner' in n:path='IndustrialCube/Hardware/Core'
 elif 'armor quadrant' in n or 'brass panel edge' in n:path='IndustrialCube/Hardware/Armor'
 elif any(t in n for t in ['bolt seating','socket screw','screw drive']):path='IndustrialCube/Hardware/Fasteners'
 elif 'cooling slot' in n:path='IndustrialCube/Hardware/VentDetails'
 elif any(t in n for t in ['socket floor','cavity wall','black seal','brass collar','polished lip']):path='IndustrialCube/Hardware/CollarsAndSeals'
 else:path='IndustrialCube/City/UserMassing'
 for c in list(o.users_collection):c.objects.unlink(o)
 buckets[path].objects.link(o);o['semantic_path']=path
for c in oldcols:
 if c.name in bpy.data.collections:bpy.data.collections.remove(c)
# Face subassemblies: a panel on one side can be isolated without selecting others.
for path,c in list(buckets.items()):
 if '/Hardware/' not in path or path.endswith('/Core'):continue
 facecols={}
 for o in list(c.objects):
  face=o.name.split(' | ')[0]
  if face not in ['Top','Front','Right','Back','Left','Bottom']:face='Other'
  if face not in facecols:facecols[face]=col(face,c)
  c.objects.unlink(o);facecols[face].objects.link(o)
# Keep exported object names untouched: user blocks and all existing geometry survive.
s['USD_structure']='Semantic assemblies; category USD files referenced by scene.usda and asset.usda; world-space meters, Z-up.'
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=source)
USD=os.path.join(OUT,'usd');os.makedirs(os.path.join(USD,'parts'),exist_ok=True)
props={p.identifier for p in bpy.ops.wm.usd_export.get_rna_type().properties}
manifest=[]
for path,c in buckets.items():
 objs=list(c.all_objects)
 if not objs:continue
 bpy.ops.object.select_all(action='DESELECT')
 for o in objs:o.hide_set(False);o.select_set(True)
 bpy.context.view_layer.objects.active=objs[0]
 filename=path.replace('/','_')+'.usdc'
 args=dict(filepath=os.path.join(USD,'parts',filename),selected_objects_only=True,root_prim_path='/Asset',export_materials=True,export_uvmaps=True,export_normals=True,generate_preview_surface=True,export_textures=True,relative_paths=True)
 bpy.ops.wm.usd_export(**{k:v for k,v in args.items() if k in props})
 manifest.append({'path':path,'file':'parts/'+filename,'objects':len(objs)})
# Explicit reference target avoids depending on exporter defaultPrim behavior.
header='#usda 1.0\n(\n    defaultPrim = "World"\n    metersPerUnit = 1\n    upAxis = "Z"\n)\n\n'
def compose(include_env):
 text=header+'def Xform "World"\n{\n'
 for root in ['IndustrialCube','Presentation']:
  if root=='Presentation' and not include_env:continue
  text+='    def Xform "'+root+'" (kind = "'+('component' if root=='IndustrialCube' else 'group')+'")\n    {\n'
  if root=='IndustrialCube':
   for branch in ['Hardware','City']:
    text+='        def Xform "'+branch+'"\n        {\n'
    for e in manifest:
     if e['path'].startswith(root+'/'+branch+'/'):
      text+='            def Xform "'+e['path'].split('/')[-1]+'" (\n                prepend references = @'+e['file']+'@</Asset>\n            ) {}\n'
    text+='        }\n'
  else:
   for e in manifest:
    if e['path'].startswith(root+'/'):text+='        def Xform "'+e['path'].split('/')[-1]+'" (prepend references = @'+e['file']+'@</Asset>) {}\n'
  text+='    }\n'
 return text+'}\n'
for name,flag in [('asset.usda',False),('scene.usda',True)]:
 with open(os.path.join(USD,name),'w',encoding='utf8') as f:f.write(compose(flag))
with open(os.path.join(USD,'manifest.json'),'w',encoding='utf8') as f:json.dump(manifest,f,indent=2)
# Validate actual composed USD references, not just file presence.
try:
 from pxr import Usd
 for name in ['asset.usda','scene.usda']:
  stage=Usd.Stage.Open(os.path.join(USD,name));count=sum(1 for p in stage.Traverse());assert count>20
  print('USD_VALIDATED',name,count)
except ImportError:print('PXR_UNAVAILABLE: composition not validated')
print('DONE',source)

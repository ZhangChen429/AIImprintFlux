import {DefaultResourceLoader} from '@earendil-works/pi-coding-agent';
import {resolve,join} from 'node:path';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
process.env.PI_CODING_AGENT_DIR=resolve('.pi-agent');
const loader=new DefaultResourceLoader({cwd:process.cwd(),agentDir:process.env.PI_CODING_AGENT_DIR});
await loader.reload();
const ext=loader.getExtensions();
assert.deepEqual(ext.errors.map(e=>e.error),[]);
for(const skill of ['mapsynth','sculta','topotopo'])assert(loader.getSkills().skills.some(s=>s.name===skill));
assert(ext.extensions.some(e=>e.tools.has('sculta_eval')));
const plugin=ext.extensions.find(e=>e.tools.has('mapsynth_generate'));
for (const name of ['MapSynth','mapsynth']) {
  const messages=[];
  await plugin.commands.get(name).handler('',{ui:{notify(msg){messages.push(msg)}}});
  assert.match(messages[0],/MapSynth 材质生成工具包/);
}
const call=(args)=>plugin.tools.get('mapsynth_generate').definition.execute('test',args);
await plugin.commands.get('mapsynth').handler('check',{ui:{notify(msg,type){console.log(msg);assert.notEqual(type,'error',msg)}}});
await assert.rejects(call({material:'../invalid'}));
await assert.rejects(call({material:'bark',rust:0.2}));
for(const material of ['rust_steel','rock_face','forest_floor','mud_leaves','bark']){
 const {details,content}=await call({material,size:512,seed:17});
 assert(content.some(c=>c.type==='image'&&c.data.length>100));
 assert.equal(details.files.length,5);
 for(const file of details.files){
   const png=readFileSync(join(details.output,file));
   assert.equal(png.readUInt32BE(16),512);
   assert.equal(png.readUInt32BE(20),512);
   assert.equal(png[24],file.includes('_disp_')?16:8);
 }
 console.log('PASS',details.output);
}

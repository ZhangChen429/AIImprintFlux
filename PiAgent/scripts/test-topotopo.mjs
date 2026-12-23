import {DefaultResourceLoader} from '@earendil-works/pi-coding-agent';
import {resolve,join} from 'node:path';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
process.env.PI_CODING_AGENT_DIR=resolve('.pi-agent');
const loader=new DefaultResourceLoader({cwd:process.cwd(),agentDir:process.env.PI_CODING_AGENT_DIR});
await loader.reload();
const ext=loader.getExtensions();
assert.deepEqual(ext.errors.map(e=>e.error),[]);
for(const skill of ['topotopo','sculta']) assert(loader.getSkills().skills.some(s=>s.name===skill));
assert(ext.extensions.some(e=>e.tools.has('sculta_eval')));
const plugin=ext.extensions.find(e=>e.tools.has('topotopo_build'));
const call=(name,args)=>plugin.tools.get('topotopo_'+name).definition.execute('test',args);
const command=plugin.commands.get('topotopo');
const ctx={ui:{notify(msg,type){console.log(msg);assert.notEqual(type,'error',msg)}}};
const name='test-'+Date.now();
try {
 await command.handler('check',ctx);
 await call('catalog',{search:'box'});
 await call('help',{nodes:['box']});
 await call('inputs',{action:'list'});
 await call('build',{name,graph:{nodes:{part:{type:'box',params:{size:[3,2,1]}}}}});
 await call('edit',{name,ops:[{op:'set',node:'part',params:{size:[4,3,1]}}]});
 const result=await call('inspect',{graph:name,detail:'summary'});
 console.log(result.content[0].text.slice(0,320));
 assert.match(result.content[0].text,/4\.000/);
 const file='exports/'+name;
 const r=await call('render',{graph:name,views:'persp',size:400,save_to:file+'.png'});
 assert(r.content.some(c=>c.type==='image'));
 await call('export',{graph:name,path:file+'.glb'});
 for(const [suffix,magic] of [['glb','glTF'],['png','89504e47']]){
   const head=readFileSync(join(result.details.output,file+'.'+suffix)).subarray(0,4);
   assert.equal(head.toString(suffix==='glb'?'ascii':'hex'),magic);
 }
 await command.handler('demo',ctx);
 console.log('PASS', [...plugin.tools.keys()]);
} finally {
 for(const h of plugin.handlers.get('session_shutdown')) await h({type:'session_shutdown'},{});
}

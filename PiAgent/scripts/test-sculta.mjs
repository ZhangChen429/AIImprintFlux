import {DefaultResourceLoader} from '@earendil-works/pi-coding-agent';
import {resolve} from 'node:path';
process.env.PI_CODING_AGENT_DIR=resolve('.pi-agent');
const loader=new DefaultResourceLoader({cwd:process.cwd(),agentDir:process.env.PI_CODING_AGENT_DIR});
await loader.reload();
const ext=loader.getExtensions();
console.log(ext.errors.map(e=>e.error));
const plugin=ext.extensions.find(e=>e.path.endsWith('sculta.ts'));
console.log([...plugin.tools.keys()],Object.keys(plugin.tools.get('sculta_eval')),Object.keys(plugin.commands.get('sculta')));
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const call=(name,args)=>plugin.tools.get('sculta_'+name).definition.execute('test',args);
const command=plugin.commands.get('sculta');
const ctx={ui:{notify(msg,type){console.log(msg);assert.notEqual(type,'error',msg)}}};
const base='check-'+Date.now();
try {
 await command.handler('check',ctx);
 const r=await call('eval',{code:'plate = box(4,2,0.4) | cut(cyl(0.5,1))',strict:true});
 console.log(r.content[0].text);
 await call('tx',{action:'checkpoint',tag:'original'});
 await call('eval',{code:'other = box(1,1,1)'});
 await call('tx',{action:'rollback',tag:'original'});
 await command.handler('demo',ctx);
 const check=await call('inspect',{lint:true});
 console.log(check.content[0].text.slice(0,320));
 assert.doesNotMatch(check.content[0].text,/other/);
 const paths=['glb','png','blend'].map(x=>base+'.'+x);
 const result=await call('export',{part:'plate',paths,size:384});
 console.log(result.content[0].text);
 assert(result.content.some(c=>c.type==='image'));
 for(const path of paths) assert(readFileSync(resolve(result.details.output,path)).length>100);
 console.log('PASS',result.details.output);
} finally {
 for(const handler of plugin.handlers.get('session_shutdown')) await handler({type:'session_shutdown'},{});
}

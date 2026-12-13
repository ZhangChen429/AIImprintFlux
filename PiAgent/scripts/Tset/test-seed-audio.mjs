import {strict as assert} from "node:assert";
import {mkdtemp,rm,readFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {binary} from "../Video/audio.mjs";
import {generate,prompt,model} from "../SeedAudio/generate.mjs";
import extension from "../SeedAudio/extension.ts";
const folder=await mkdtemp(join(tmpdir(),"seed-test-"));
process.env.SEED_AUDIO_API_KEY="mock";
try{
 const text=await prompt();
 const audio=execFileSync(binary("ffmpeg"),["-v","error","-f","s16le","-ar","24000","-ac","1","-i","pipe:0","-f","mp3","pipe:1"],{input:Buffer.alloc(48000),windowsHide:true});
 let calls=0;
 const request=async(url,opts)=>{
   calls++;
   if(calls===1){
     assert.equal(opts.headers.Authorization,"Bearer mock");
     assert.deepEqual(JSON.parse(opts.body),{model,content:[{type:"text",text}],output_format:"mp3"});
     return Response.json({content:{audios:[{url:"https://example.org/demo.mp3"}]}});
   }
   assert.equal(opts.headers,undefined);
   return new Response(audio);
 };
 await assert.rejects(generate(text,{folder,request}),/缓存/);
 await assert.rejects(generate(text,{folder,allowPaid:true,request:async()=>Response.json({error:{code:"AuthenticationError"}},{status:401})}),/401/);
 const file=await generate(text,{folder,allowPaid:true,request});
 assert.deepEqual(await readFile(file),audio);
 assert.equal(await generate(text,{folder,request}),file);
 assert.equal(calls,2);
 let cmd;
 extension({registerCommand(name,c){assert.equal(name,"seed-audio");cmd=c;}});
 let confirmed=false;
 await cmd.handler("测试取消 "+Date.now(),{hasUI:true,ui:{confirm:async()=>{confirmed=true;return false},setStatus(){},notify:assert.fail}});
 assert.ok(confirmed);
 console.log("PASS seed-audio request, auth, download, cache, cancellation");
}finally{await rm(folder,{recursive:true,force:true});}

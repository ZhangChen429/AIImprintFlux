import assert from "node:assert/strict";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {podcast,requestBody,readRounds} from "../Video/doubao.mjs";
import {binary,source} from "../Video/audio.mjs";
const lines=JSON.parse(await readFile(join(source,"ecs.json"),"utf8"));
const script=requestBody(lines).nlp_texts;
const event=(n,obj)=>"event: "+n+"\r\ndata: "+JSON.stringify(obj)+"\r\n\r\n";
const pcm=Buffer.alloc(24000,1).toString("base64");
const stream=":keep-alive\r\n\r\n"+event(150,{session_id:"mock"})+
  script.map((row,i)=>event(360,{payload:{...row,round_id:i}})+
    event(361,{data:pcm}).repeat(2)+event(362,{payload:{is_error:false}})).join("")+event(363,{});
const finish=event(152,{code:20000000});
await assert.rejects(readRounds(new Response(event(153,{code:403})).body,script),/403/);
await assert.rejects(readRounds(new Response(stream).body,script),/未完整/);
const dir=await mkdtemp(join(tmpdir(),"pi-podcast-"));
const previous=globalThis.fetch;
const originalKey=process.env.DOUBAO_SPEECH_API_KEY;
try{
  process.env.DOUBAO_SPEECH_API_KEY="mock";
  let calls=0;
  globalThis.fetch=async(url,opts)=>{
    calls++;
    assert.equal(opts.headers["x-api-key"],"mock");
    assert.equal(JSON.parse(opts.body).action,3);
    const bytes=Buffer.from(stream+finish);
    return new Response(new ReadableStream({start(c){
      for(let i=0;i<bytes.length;i+=999)c.enqueue(bytes.subarray(i,i+999));
      c.close();
    }}),{headers:{"Content-Type":"text/event-stream"}});
  };
  await assert.rejects(podcast(lines,dir,dir,false),/缓存/);
  const names=await podcast(lines,dir,dir,true);
  assert.equal(names.length,16);
  assert.deepEqual(await podcast(lines,dir,dir,false),names);
  assert.equal(calls,1);
  assert.equal(Number(execFileSync(binary("ffprobe"),["-v","error","-show_entries","format=duration","-of","csv=p=0",join(dir,names[0])],{windowsHide:true})),1);
  console.log("PASS SSE, failure, truncation, PCM, WAV, cache");
}finally{
  globalThis.fetch=previous;
  if(originalKey===undefined)delete process.env.DOUBAO_SPEECH_API_KEY;
  else process.env.DOUBAO_SPEECH_API_KEY=originalKey;
  await rm(dir,{recursive:true,force:true});
}

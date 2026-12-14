import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {loadExtensions} from "../../node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/loader.js";
import {settings,generate,model} from "./generate.mjs";

import {configure} from "./config.mjs";

test("command and tool submit once each without a confirmation dialog",async t=>{
  const old=process.env.REPLICATE_API_TOKEN;
  process.env.REPLICATE_API_TOKEN="offline-test";
  t.after(()=>{if(old===undefined)delete process.env.REPLICATE_API_TOKEN;else process.env.REPLICATE_API_TOKEN=old;});
  const requests=[];
  t.mock.method(globalThis,"fetch",async(url,opts)=>{
    requests.push(JSON.parse(opts.body));
    return Response.json({detail:"offline"},{status:401});
  });
  const {extensions,errors}=await loadExtensions([resolve(".pi-agent/extensions/game-sfx.ts")],process.cwd());
  assert.deepEqual(errors,[]);
  const ext=extensions[0];
  assert(ext.commands.has("sfxconfig"));
  let reply;
  await ext.commands.get("sfx").handler("hover",{hasUI:true,ui:{
    setStatus(){},notify(text){reply=text;}
  }});
  assert.match(reply,/认证失败/);
  const tool=ext.tools.get("game_sfx");
  await assert.rejects((tool.definition??tool).execute("id",{prompt:"rain"},undefined,undefined,{hasUI:false}),/认证失败/);
  assert.equal(requests.length,2);
  assert.equal(requests[0].input.seed,428);
  assert.equal(requests[1].input.prompt,"rain");
});
test("config saves and applies, escape discards",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"pi-config-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const picks=[0,4,5,7,4],values=["3","120","-15","90"];
  const ui={select:async(_,rows)=>rows[picks.shift()],input:async()=>values.shift(),notify(){}};
  await configure(ui,dir);
  await configure(ui,dir);
  const job=await settings("rain",undefined,dir);
  assert.equal(job.input.seconds_total,3);
  assert.equal(job.ms,120);
  assert.equal(job.db,-15);
});
test("custom input and offline hover download",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"pi-sfx-"));
  const job=await settings("",undefined,dir);
  assert.equal(job.input.seed,428);
  assert.equal(job.input.batch_size,1);
  const custom=await settings("rain",4);
  assert.equal(custom.input.seconds_total,4);
  assert.equal(custom.input.negative_prompt,"");

  t.after(()=>rm(dir,{recursive:true,force:true}));
  const bytes=Buffer.alloc(44+48000);
  bytes.write("RIFF");bytes.writeUInt32LE(bytes.length-8,4);bytes.write("WAVEfmt ",8);
  [16,65537,48000,96000,1048578].forEach((v,i)=>bytes.writeUInt32LE(v,16+i*4));
  bytes.write("data",36);bytes.writeUInt32LE(bytes.length-44,40);
  for(let i=4800;i<10000;i++)bytes.writeInt16LE(Math.round(12000*Math.sin(i*.2)),44+i*2);
  t.mock.method(globalThis,"fetch",async()=>new Response(bytes));
  const api={async run(id,{input}){assert.equal(id,model);assert.deepEqual(input,job.input);return "https://replicate.delivery/mock.wav"}};
  const [clip,raw]=(await generate(api,job,undefined,dir)).split("\n原音频 ");
  assert.deepEqual(await readFile(raw),bytes);
  const wav=await readFile(clip);
  assert.equal(wav.length,7724);
  assert.equal(wav.readUInt32LE(24),48000);
  assert.equal(Math.max(...Array.from({length:3840},(_,i)=>Math.abs(wav.readInt16LE(44+i*2)))),3277);
  assert.equal(wav.readInt16LE(wav.length-2),0);
});

test("command and tool render audio controls with working mouse targets",async()=>{
  const {extensions,errors}=await loadExtensions(["game-sfx","minimax-tts"].map(name=>resolve(".pi-agent/extensions/"+name+".ts")),process.cwd());
  assert.deepEqual(errors,[]);
  const [ext,tts]=extensions;
  assert(tts.entryRenderers.has("minimax-audio"));
  const file=resolve("output/GameSFX/hover-1797230685681-d8c9f0f9-80ms.wav");
  const row=ext.entryRenderers.get("game-sfx-audio")({data:{file,message:file}});
  const tool=ext.tools.get("game_sfx").definition.renderResult({details:{file},content:[{type:"text",text:file}]});
  for(const view of [row,tool]) {
    assert.match(view.render(100)[0],/播放.*停止.*打开文件夹/);
    for(const x of [1,12,25]) assert.deepEqual(view.handleMouse({type:"press",button:"left",width:100,x,y:0}),{handled:true});
  }
  let asked=false;
  await ext.commands.get("sfx").handler("",{hasUI:true,ui:{input:async()=>{asked=true;return undefined;}}});
  assert(asked);
});

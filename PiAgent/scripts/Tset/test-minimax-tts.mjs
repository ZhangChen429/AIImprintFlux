import {pathToFileURL} from "node:url";
import {dirname} from "node:path";
import {getOsc8LinkAtColumn,stripTerminalSequences,Text} from "@earendil-works/pi-tui";
import childProcess from "node:child_process";
import {syncBuiltinESMExports} from "node:module";
let opened,openedFolder,play,stop,kills=0;
const originalExecFile=childProcess.execFile;
childProcess.execFile=(exe,args,options,cb)=>{
  assert.equal(options.windowsHide,true);
  if(exe==="explorer.exe"){
    assert.equal(process.platform,"win32");
    assert.equal(args.length,1);
    openedFolder=args[0];
    return;
  }
  assert.equal(exe,process.execPath);
  assert.equal(args[0],join(dir,"scripts","MinMaxSpeech","play-speech.mjs"));
  opened=args[1];
  return {kill(){kills++;}};
};
syncBuiltinESMExports();
function checkLinks(component,file){
  const rows=component.render(160);
  const line=rows[0];
  assert.match(stripTerminalSequences(line),/播放.*停止.*打开文件夹/);
  assert.equal(stripTerminalSequences(rows[1]).trimEnd(),"音频已保存到 "+file);
  assert.ok(!rows.join("").includes(pathToFileURL(file).href));
  assert.equal(getOsc8LinkAtColumn(line,24),pathToFileURL(dirname(file)).href);
}
import assert from "node:assert/strict";
import {mkdtemp,mkdir,readFile,writeFile,copyFile,unlink,rmdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const dir=await mkdtemp(join(tmpdir(),"pi-mini-"));
const agent=join(dir,".pi-agent"), config=join(dir,"config");
await mkdir(agent);await mkdir(config);
const template=join(config,"minimax-tts.example.json");
await copyFile(new URL("../../config/minimax-tts.example.json",import.meta.url),template);
const defaults=JSON.parse(await readFile(template,"utf8"));
const local=join(agent,"minimax-tts.json");
process.env.PI_CODING_AGENT_DIR=agent;
process.env.REPLICATE_API_TOKEN="dummy";
let tool,cmd,input,requests=0;
globalThis.fetch=async (url,opts)=>{
  if(String(url).startsWith("https://api.replicate.com/")){
    requests++;
    assert.ok(String(url).endsWith("/models/minimax/speech-2.8-hd/predictions"));
    input=JSON.parse(opts.body).input;
    return Response.json({id:"mock",status:"succeeded",output:"https://replicate.delivery/test"});
  }
  assert.equal(String(url),"https://replicate.delivery/test");
  assert.ok(!opts.headers);
  return new Response(input.audio_format==="mp3"?"ID3test":"RIFFtest");
};
const {default:install}=await import("../MinMaxSpeech/minimax-tts.ts");
let renderer,emotion,configure;
install({on:()=>{},registerEntryRenderer:(name,fn)=>renderer=fn,appendEntry:(name,data)=>{msg=data.message;widget=renderer({data});},registerTool:t=>tool=t,registerCommand:(n,c)=>{if(n==="ttsconfig")configure=c;if(n==="emotion")emotion=c;if(n==="stoptts")stop=c;if(n==="play")play=c;if(n==="tts")cmd=c}});
const first=await tool.execute("",{text:"中文"},undefined,undefined,{hasUI:true,ui:{notify(){}}});
assert.equal(opened,undefined);
assert.deepEqual(input,{...defaults,text:"中文"});
assert.equal(await readFile(first.details.file,"utf8"),"ID3test");
checkLinks(tool.renderResult(first),first.details.file);
assert.ok(!first.content[0].text.includes("\x1b"));
await unlink(first.details.file);
await writeFile(local,JSON.stringify({speed:0.8,emotion:"happy",audio_format:"wav"}));
const second=await tool.execute("",{text:"test",emotion:"calm",subtitle_enable:true});
assert.equal(input.emotion,"calm");assert.equal(input.speed,0.8);
assert.match(second.content[0].text,/未返回独立字幕/);
assert.match(second.details.file,/\.wav$/);
await unlink(second.details.file);
let msg,widget;
await cmd.handler("测试",{hasUI:true,ui:{notify:m=>msg=m,select:async(_,items)=>items[0]}});
assert.equal(input.emotion,"happy");assert.equal(input.text,"测试");
const saved=msg.split(" ").at(-1);
checkLinks(widget,saved);
assert.equal(opened,undefined);
const old=join(dirname(saved),"1000000000000-abcdef00.mp3");
await writeFile(old,"ID3");
await play.handler("",{ui:{notify:m=>msg=m}});
assert.equal(opened,saved);
await stop.handler("",{ui:{notify(){}}});
assert.equal(kills,1);
assert.match(stripTerminalSequences(widget.render(80)[0]),/播放.*停止/);
opened=undefined;
const mouse=(type,x)=>widget.handleMouse({type,x,y:0,width:80,button:"left"});
assert.equal(mouse("press",2).handled,true);
assert.equal(opened,undefined);
mouse("click",2);
assert.equal(opened,saved);
mouse("click",12);
assert.equal(kills,2);
const other=tool.renderResult(first);
other.handleMouse({type:"click",x:2,y:0,width:100,button:"left"});
assert.equal(opened,first.details.file);
mouse("click",12);
assert.equal(kills,2);
other.handleMouse({type:"click",x:12,y:0,width:100,button:"left"});
assert.equal(kills,3);
if(process.platform==="win32"){
  assert.equal(mouse("click",24).handled,true);
  assert.equal(openedFolder,dirname(saved));
}else assert.equal(mouse("click",24),undefined);
assert.equal(mouse("click",50),undefined);
console.log("PASS mouse play + stop");
syncBuiltinESMExports();
await unlink(old);
await unlink(saved);
console.log("PASS no autoplay, manual playback, stop and folder link");
await assert.rejects(tool.execute("",{text:"bad",speed:3}),/speed/);
const library=join(agent,"minimax-voices.json");
await copyFile(new URL("../../.pi-agent/minimax-voices.json",import.meta.url),library);
const {catalog,resolveVoice,search}=await import("../MinMaxSpeech/minimax-voices.ts");
const voices=await catalog(agent);
assert.equal(new Set(voices.map(v=>v.voice_id)).size,80);
for(const v of voices){
  for(const name of [v.name,...v.aliases])
    assert.equal(resolveVoice(voices,v.language+name),v.voice_id);
  if(v.language.startsWith("中文")) assert.equal(resolveVoice(voices,v.name),v.voice_id);
}
assert.equal(resolveVoice(voices,"御姐音色-beta"),"female-yujie-jingpin");
assert.equal(resolveVoice(voices,"男性主持人"),"Chinese (Mandarin)_Male_Announcer");
assert.throws(()=>resolveVoice([...voices,{...voices[0],voice_id:"mock"}],voices[0].name),/重名/);
assert.match(search(voices,"日文"),/没有匹配/);
assert.equal(resolveVoice(voices,"优雅淑女"),"English_Graceful_Lady");
assert.deepEqual([...new Set(voices.map(v=>v.language))].sort(),["中文 (普通话)","中文 (粤语)","英文"].sort());
await assert.rejects(tool.execute("",{text:"test",voice_name:"未知音色"}),/未找到/);
assert.equal(requests,3);
const named=await tool.execute("",{voice_name:"御姐音",text:"你好"});
assert.equal(input.voice_id,"female-yujie");
assert.equal(input.voice_name,undefined);
await unlink(named.details.file);
await cmd.handler("[新闻女声] 播报测试",{ui:{notify:m=>msg=m}});
assert.equal(input.voice_id,"Chinese (Mandarin)_News_Anchor");
assert.equal(input.text,"播报测试");
await unlink(msg.split(" ").at(-1));
assert.equal(requests,5);
const ui={notify:m=>msg=m,select:async(title,items)=>{
  assert.equal(items.length,10);
  assert.ok(items.some(s=>s.startsWith("✓ 开心")));
  return items.find(s=>s.includes("angry"));
}};
await emotion.handler("",{ui});
const persisted=await readFile(local,"utf8");
assert.deepEqual(JSON.parse(persisted),{speed:0.8,emotion:"angry",audio_format:"wav"});
await emotion.handler("",{ui:{...ui,select:async()=>undefined}});
await emotion.handler("未知",{ui});
assert.equal(await readFile(local,"utf8"),persisted);
for(const [args,expected] of [["[御姐音] [平静] 测试","calm"],["[开心] 测试","happy"],["[sad] 测试","sad"],["测试","angry"]]){
  await cmd.handler(args,{ui});
  assert.equal(input.text,"测试");
  assert.equal(input.emotion,expected);
  if(args.includes("御姐音"))assert.equal(input.voice_id,"female-yujie");
  await unlink(msg.split(" ").at(-1));
}
await emotion.handler("自动",{ui});
assert.equal(JSON.parse(await readFile(local,"utf8")).emotion,"auto");
assert.equal(requests,9);
const steps=[];
const interactive={hasUI:true,ui:{notify:m=>msg=m,
  select:async(_,items)=>{steps.push("select");return items.find(i=>i.includes("calm"));},
  input:async()=>{steps.push("input");return "菜单测试";}
}};
await cmd.handler("",interactive);
assert.deepEqual(steps,["select","input"]);
assert.equal(input.emotion,"calm");
assert.equal(input.text,"菜单测试");
await unlink(msg.split(" ").at(-1));
await cmd.handler("[御姐音] 你好",interactive);
assert.equal(input.voice_id,"female-yujie");
assert.equal(input.emotion,"calm");
assert.equal(input.text,"你好");
await unlink(msg.split(" ").at(-1));
await cmd.handler("[开心] 你好",interactive);
assert.deepEqual(steps,["select","input","select"]);
assert.equal(input.emotion,"happy");
await unlink(msg.split(" ").at(-1));
await cmd.handler("取消",{hasUI:true,ui:{...interactive.ui,select:async()=>undefined}});
await cmd.handler("",{hasUI:true,ui:{...interactive.ui,input:async()=>undefined}});
assert.equal(requests,12);
assert.equal(JSON.parse(await readFile(local,"utf8")).emotion,"auto");
console.log("PASS /tts emotion first, text prompt, overrides, cancel without requests");
console.log("PASS emotion menu, cancel, persistence, one-off overrides");
async function menu(steps,approve=false) {
  const notices=[];
  await configure.handler("",{hasUI:true,ui:{
    notify:m=>notices.push(m),
    select:async(title,items)=>{
      const step=steps.shift();
      if(step===null) return;
      const option=items.find(i=>i.trim().startsWith(step));
      if(!option) throw Error(title+" 找不到 "+step);
      return option;
    },
    input:async()=> "0.87", editor:async()=> "测试语音",
    confirm:async()=>approve
  }});
  assert.deepEqual(notices,[]);
  assert.deepEqual(steps,[]);
}
const before=await readFile(local,"utf8");
await menu(["情绪","悲伤",null]);
assert.equal(await readFile(local,"utf8"),before);
await menu(["情绪","平静","音色","中文 (普通话)","御姐音色","语速","自定义数值","音调","-2 半音",
  "音量","0.75","采样率","44100","比特率","256","声道","立体声","音频格式","MP3",
  "语言增强","中文","字幕生成","开启","英文规范化","开启","保存配置","完成并退出"]);
const expected={emotion:"calm",voice_id:"female-yujie",speed:0.87,pitch:-2,volume:0.75,sample_rate:44100,
  bitrate:256000,channel:"stereo",audio_format:"mp3",language_boost:"Chinese",subtitle_enable:true,english_normalization:true};
assert.deepEqual(JSON.parse(await readFile(local,"utf8")),expected);
assert.equal(requests,12);
await menu(["保存配置","生成语音"]);
assert.equal(requests,12);
const lastOpened=opened;
await menu(["保存配置","生成语音"],true);
assert.equal(requests,13);
assert.deepEqual(input,{...expected,text:"测试语音"});
assert.equal(opened,lastOpened);
await unlink(msg.split("\n")[0].split(" ").at(-1));
console.log("PASS ttsconfig 12 fields, discard, save only, decline and confirm, manual playback");
await unlink(library);
console.log("PASS 80 voices, aliases, ambiguous names, /tts and SDK payload");
await unlink(local);await unlink(template);
for(const folder of [agent,config,join(dir,"output","speech"),join(dir,"output"),dir]) await rmdir(folder);
console.log("PASS SDK, defaults, tool overrides, command, validation, audio and subtitle fallback");

childProcess.execFile=originalExecFile;
syncBuiltinESMExports();

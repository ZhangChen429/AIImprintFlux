import {preferences} from "./config.mjs";
import Replicate from "replicate";
import {parseEnv} from "node:util";
import {readFile, mkdir, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {randomUUID} from "node:crypto";

export const model = "stackadoc/stable-audio-open-1.0:9aff84a639f96d0f7e6081cdea002d15133d0043727f849c40abdd166b7c75a8";
const agent = process.env.PI_CODING_AGENT_DIR || join(process.cwd(), ".pi-agent");
const root = join(agent, "..");
const authError = "Replicate 认证失败，请检查 REPLICATE_API_TOKEN 或 .pi-agent/.env.replicate，系统环境变量优先。";

export async function client() {
  const token = process.env.REPLICATE_API_TOKEN?.trim() ||
    parseEnv(await readFile(join(agent, ".env.replicate"), "utf8").catch(()=>"")).REPLICATE_API_TOKEN?.trim();
  if (!token) throw Error(authError);
  return new Replicate({auth: token, useFileOutput: false});
}

export async function check() {
  const api = await client();
  const [name,version] = model.split(":");
  const [owner,slug] = name.split("/");
  return api.models.versions.get(owner,slug,version);
}

export function message(e) {
  const status = e.response?.status;
  if (status === 401) return authError;
  if (status) return "Replicate 请求失败，HTTP " + status + (status === 402 ? "，请检查账户余额。" : "");
  return e.message || "生成失败";
}

export async function settings(prompt="", seconds,dir=agent) {
  const prefs=await preferences(dir);
  seconds ??= prefs.seconds;
  const input = JSON.parse(await readFile(join(root,"config/ui-hover.json"),"utf8"));
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 47) throw Error("时长请填 1 到 47 的整数秒。");
  Object.assign(input,{steps:prefs.steps,cfg_scale:prefs.cfg});
  if (prompt.trim()) Object.assign(input,{prompt:prompt.trim(),negative_prompt:"",seed:prefs.seed,seconds_total:seconds});
  return {input,hover:!prompt.trim(),ms:prefs.ms,db:prefs.db};
}

// Find the first clear onset and taper both ends of the quiet UI one-shot.
export async function hoverClip(bytes,ms,db) {
  const {OfflineAudioContext} = await import("node-web-audio-api");
  const rate=48000, frames=48*ms;
  const ctx=new OfflineAudioContext(1,frames,rate);
  const audio=await ctx.decodeAudioData(Uint8Array.from(bytes).buffer);
  const samples=audio.getChannelData(0);
  let peak=0;
  for(const v of samples) peak=Math.max(peak,Math.abs(v));
  if(!(peak>1e-6)) throw Error("音频无有效信号");
  const start=Math.max(0,samples.findIndex(v=>Math.abs(v)>=peak*.1)-48);
  const clip=Float32Array.from({length:frames},(_,i)=>(samples[start+i]||0)*
    Math.min(1,i/24)*Math.min(1,(frames-1-i)/Math.min(720,frames/3))**2);
  const gain=32767*10**(db/20)/Math.max(...clip.map(Math.abs));
  const wav=Buffer.alloc(44+frames*2);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length-8,4); wav.write("WAVEfmt ",8);
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(rate,24); wav.writeUInt32LE(rate*2,28);
  wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34);
  wav.write("data",36); wav.writeUInt32LE(frames*2,40);
  clip.forEach((v,i)=>wav.writeInt16LE(Math.round(v*gain),44+i*2));
  return wav;
}

export async function generate(api,{input,hover,ms,db},signal,dir=join(root,"output/GameSFX")) {
  signal?.throwIfAborted();
  const result=await api.run(model,{input,signal,wait:{mode:"poll",interval:1500}});
  const url=new URL(Array.isArray(result)?result[0]:result);
  if(url.protocol!=="https:" || !/(^|\.)replicate\.delivery$/i.test(url.hostname)) throw Error("非预期的音频下载地址");
  const res=await fetch(url,{signal,redirect:"error"});
  if(!res.ok) throw Error("下载音频失败 HTTP "+res.status);
  const bytes=Buffer.from(await res.arrayBuffer());
  const ext=bytes.toString("ascii",8,12)==="WAVE"?"wav":
    bytes.toString("ascii",0,4)==="fLaC"?"flac":bytes.toString("ascii",0,4)==="OggS"?"ogg":
    bytes.toString("ascii",0,3)==="ID3" || (bytes[0]===255 && (bytes[1]&224)===224)?"mp3":null;
  if(!ext) throw Error("返回的文件不是支持的音频格式");
  await mkdir(dir,{recursive:true});
  const base=join(dir,(hover?"hover-":"sfx-")+Date.now()+"-"+randomUUID().slice(0,8));
  const raw=base+"."+ext;
  await writeFile(raw,bytes);
  if(!hover) return raw;
  const file=base+"-"+ms+"ms.wav";
  try { await writeFile(file,await hoverClip(bytes,ms,db)); }
  catch(e) { throw Error("原音频已保存到 "+raw+"，裁剪失败 "+e.message); }
  return file+"\n原音频 "+raw;
}

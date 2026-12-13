import {readFile, mkdir, copyFile, writeFile, stat} from "node:fs/promises";
import {join, dirname, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";

export const source=dirname(fileURLToPath(import.meta.url));
export const root=resolve(source,"../..");
export const doubao=process.argv.includes("--doubao");
export const output=join(root,"output","video",doubao?"ecs-doubao":"ecs");
export const assets=join(output,"assets");
export const fps=24;
const require=createRequire(import.meta.url);
const binaryDir=process.env.REMOTION_BINARIES_DIR || require("@remotion/compositor-win32-x64-msvc").dir;
export const binary=name=>join(binaryDir,name+(process.platform==="win32"?".exe":""));
const voices={"女":"Chinese (Mandarin)_News_Anchor","男":"Chinese (Mandarin)_Male_Announcer"};
const hash=obj=>createHash("sha256").update(JSON.stringify(obj)).digest("hex").slice(0,20);
const time=frames=>new Date(Math.round(frames*1000/fps)).toISOString().slice(11,23).replace(".",",");

export async function prepare(allowPaid=false){
  const lines=JSON.parse(await readFile(join(source,"ecs.json"),"utf8"));
  await mkdir(assets,{recursive:true});
  const podcastNames=doubao ? await (await import("./doubao.mjs")).podcast(lines,assets,root,allowPaid) : null;
  const clips=[];
  let start=12, nextRequest=0;
  for(const [speaker,scene,text] of lines){
    const params={text:text.replaceAll("ECS","E C S"),voice_id:voices[speaker],speed:1,pitch:0,volume:1,emotion:"neutral",sample_rate:32000,channel:"mono",audio_format:"wav",subtitle_enable:false,language_boost:"Chinese"};
    if(!params.voice_id || !Number.isInteger(scene) || scene<0 || scene>6)throw Error("分镜或主持人无效");
    const name=podcastNames?.[clips.length] ?? (hash(params)+".wav"), file=join(assets,name);
    if(!await stat(file).catch(()=>null)){
      if(doubao)throw Error("豆包缓存缺失");
      if(!allowPaid)throw Error("缺少配音，请使用 /ecs-video synthesize 或 npm run video:ecs -- --synthesize 生成缺少的片段（计费）。");
      const {speak}=await import("../MinMaxSpeech/minimax-tts.ts");
      let result;
      for(let attempt=0; ; attempt++){
        await new Promise(r=>setTimeout(r,Math.max(0,nextRequest-Date.now())));
        nextRequest=Date.now()+11500;
        try { result=await speak(params); break; }
        catch(err){
          if(!err.message.includes("Replicate 429")||attempt>=3)throw err;
          nextRequest=Date.now()+15000*(attempt+1);
        }
      }
      await copyFile(result.file,file);
    }
    const seconds=Number(execFileSync(binary("ffprobe"),["-v","error","-show_entries","format=duration","-of","csv=p=0",file],{windowsHide:true,encoding:"utf8"}));
    if(!Number.isFinite(seconds)||seconds<=0)throw Error("音频时长无效 "+name);
    const duration=Math.ceil(seconds*fps);
    clips.push({speaker,scene,text,name,start,duration});
    console.log("Audio",clips.length, speaker,seconds.toFixed(2));
    start+=duration+(doubao?0:7);
  }
  const durationInFrames=start+22;
  const props={clips,durationInFrames};
  await writeFile(join(output,"timeline.json"),JSON.stringify(props,null,2));
  await writeFile(join(output,"ecs.srt"),clips.map((c,i)=>[i+1,time(c.start)+" --> "+time(c.start+c.duration),c.text,""].join("\n")).join("\n"));
  return props;
}

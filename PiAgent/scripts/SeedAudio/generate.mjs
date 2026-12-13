import {readFile,mkdir,rename,writeFile,unlink,stat} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {parseEnv} from "node:util";
import {createHash,randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {binary} from "../Video/audio.mjs";

const root=fileURLToPath(new URL("../../",import.meta.url));
export const model="doubao-seed-audio-1-5-261128";
export const prompt=async()=> (await readFile(new URL("ecs.txt",import.meta.url),"utf8")).trim().replaceAll("\r\n","\n");
async function config(name){
  try{return parseEnv(await readFile(join(root,".pi-agent",name),"utf8"))}
  catch(e){if(e.code==="ENOENT")return {};throw e}
}
export async function generate(text,{allowPaid=false,signal,folder=join(root,"output","speech","seed-audio"),request=fetch}={}){
  if(!text.trim()||Array.from(text).length>10000)throw Error("请输入 1 到 10000 个字符");
  const body=JSON.stringify({model,content:[{type:"text",text}],output_format:"mp3"});
  const file=join(folder,createHash("sha256").update(body).digest("hex").slice(0,16)+".mp3");
  if((await stat(file).catch(()=>null))?.size)return file;
  if(!allowPaid)throw Error("没有缓存，请运行 /seed-audio 并确认生成");
  const key=process.env.SEED_AUDIO_API_KEY?.trim() || (await config(".env.seedaudio")).SEED_AUDIO_API_KEY?.trim()
    || process.env.ARK_API_KEY?.trim() || (await config(".env.ark")).ARK_API_KEY?.trim();
  if(!key)throw Error("请在 .pi-agent/.env.seedaudio 填写 SEED_AUDIO_API_KEY");
  await mkdir(folder,{recursive:true});
  const timeout=AbortSignal.timeout(600000);
  const opts={signal:signal?AbortSignal.any([signal,timeout]):timeout,redirect:"error"};
  const response=await request("https://ark.cn-beijing.volces.com/api/v3/contents/generations",{
    ...opts,method:"POST",body,headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"}
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok){
    const code=String(result.error?.code??"").replace(/[^a-zA-Z0-9_.-]/g,"").slice(0,80);
    throw Error("Seed Audio HTTP "+response.status+" "+code+"。请检查方舟通用 API Key 和 Seed Audio 1.5 的开通状态。");
  }
  const url=result.content?.audios?.[0]?.url;
  if(!url?.startsWith("https://"))throw Error("方舟响应缺少音频下载地址，请先核对生成记录");
  const audio=await request(url,opts);
  if(!audio.ok)throw Error("生成成功，下载失败 HTTP "+audio.status);
  const tmp=file+"."+randomUUID()+".mp3";
  try{
    await writeFile(tmp,Buffer.from(await audio.arrayBuffer()));
    const duration=Number(execFileSync(binary("ffprobe"),["-v","error","-select_streams","a:0","-show_entries","stream=duration","-of","csv=p=0",tmp],{windowsHide:true}));
    if(!(duration>0))throw Error("音频校验失败");
    await rename(tmp,file);
    return file;
  }finally{await unlink(tmp).catch(()=>{});}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  try{console.log(await generate(await prompt(),{allowPaid:process.argv.includes("--synthesize")}))}
  catch(e){console.error(e.message);process.exitCode=1;}
}

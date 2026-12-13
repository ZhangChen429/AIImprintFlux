import {createHash, randomUUID} from "node:crypto";
import {readFile, writeFile, rename, stat} from "node:fs/promises";
import {join} from "node:path";
import {parseEnv} from "node:util";

const voices={
  女:"zh_female_mizaitongxue_v2_saturn_bigtts",
  男:"zh_male_dayixiansheng_v2_saturn_bigtts"
};
const rate=24000;

export function requestBody(lines){
  let total=0;
  const nlp_texts=lines.map(([host,,text])=>{
    const speaker=voices[host];
    if(!speaker || !text.trim() || text.length>300 || (total+=text.length)>10000)
      throw Error("豆包播客台词或主持人无效");
    return {speaker,text};
  });
  return {action:3,nlp_texts,use_head_music:false,use_tail_music:false,
    speaker_info:{speakers:Object.values(voices),random_order:false},
    audio_config:{format:"pcm",sample_rate:rate}};
}

async function* events(body){
  let buffer="";
  for await(const part of body.pipeThrough(new TextDecoderStream())){
    buffer+=part;
    let sep;
    while((sep=/\r?\n\r?\n/.exec(buffer))){
      const rows=buffer.slice(0,sep.index).split(/\r?\n/);
      buffer=buffer.slice(sep.index+sep[0].length);
      const data=rows.filter(x=>x.startsWith("data:")).map(x=>x.slice(5)).join("\n");
      if(!data)continue;
      let msg;
      try{msg=JSON.parse(data);}catch{throw Error("豆包播客 SSE 数据无效");}
      yield [Number(rows.find(x=>x.startsWith("event:"))?.slice(6)??msg.event),msg];
    }
  }
}

export async function readRounds(body,script){
  const rounds=[];
  let chunks,session="";
  for await(const [event,msg] of events(body)){
    const p=msg.payload??{};
    if(msg.session_id)session=msg.session_id;
    if(msg.code===45000030)throw Error("豆包语音播客未授权（45000030），请检查语音播客服务及密钥所属项目。");
    if(event===151 || event===153 || p.is_error || msg.is_error ||
      ![undefined,0,20000000].includes(msg.code))
      throw Error("豆包播客失败，事件 "+event+"，错误码 "+msg.code+"，会话 "+session);
    if(event===360){
      if(chunks || !script[rounds.length] || p.speaker!==script[rounds.length].speaker)
        throw Error("豆包轮次或音色与脚本不符");
      chunks=[];
    }else if(event===361){
      if(!chunks)throw Error("豆包音频缺少轮次");
      if(msg.data)chunks.push(Buffer.from(msg.data,"base64"));
    }else if(event===362){
      const pcm=Buffer.concat(chunks??[]);
      if(!pcm.length || pcm.length%2)throw Error("豆包返回无效 PCM");
      rounds.push(pcm);
      chunks=undefined;
      console.log("Doubao",rounds.length,"/",script.length);
    }else if(event===152){
      if(msg.code===20000000 && !chunks && rounds.length===script.length)return rounds;
      break;
    }
  }
  throw Error("豆包播客未完整结束，不能导出视频。会话 "+session);
}

function wav(pcm){
  const h=Buffer.alloc(44);
  h.write("RIFF"); h.writeUInt32LE(36+pcm.length,4);
  h.write("WAVEfmt ",8); h.writeUInt32LE(16,16);
  h.writeUInt16LE(1,20); h.writeUInt16LE(1,22);
  h.writeUInt32LE(rate,24); h.writeUInt32LE(rate*2,28);
  h.writeUInt16LE(2,32); h.writeUInt16LE(16,34);
  h.write("data",36); h.writeUInt32LE(pcm.length,40);
  return Buffer.concat([h,pcm]);
}

export async function podcast(lines,assets,root,allowPaid){
  const body=JSON.stringify(requestBody(lines));
  const id=createHash("sha256").update(body).digest("hex").slice(0,20);
  const names=lines.map((_,i)=>id+"-"+i+".wav");
  const cached=await Promise.all(names.map(name=>stat(join(assets,name)).catch(()=>null)));
  if(cached.every(s=>s?.size>44))return names;
  if(!allowPaid)throw Error("没有完整豆包缓存，请用 /ecs-video doubao synthesize 生成（计费）。");
  const env=await readFile(join(root,".pi-agent",".env.doubao"),"utf8").catch(e=>{
    if(e.code==="ENOENT")return "";
    throw e;
  });
  const key=process.env.DOUBAO_SPEECH_API_KEY?.trim() || parseEnv(env).DOUBAO_SPEECH_API_KEY?.trim();
  if(!key)throw Error("请在 .pi-agent/.env.doubao 填写 DOUBAO_SPEECH_API_KEY 并开通语音播客");
  const requestId=randomUUID();
  const response=await fetch("https://openspeech.bytedance.com/api/v3/podcast/sse",{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(600000),body,
    headers:{"x-api-key":key,"x-api-resource-id":"volc.service_type.10050",
      "x-api-request-id":requestId,"Content-Type":"application/json",Accept:"text/event-stream"}
  });
  if(!response.ok || !response.headers.get("content-type")?.includes("text/event-stream")){
    await response.body?.cancel();
    throw Error("豆包语音播客 HTTP "+response.status+"，请检查语音密钥和服务权限。请求 "+requestId);
  }
  const rounds=await readRounds(response.body,JSON.parse(body).nlp_texts);
  for(const [i,pcm] of rounds.entries()){
    const path=join(assets,names[i]);
    const tmp=path+"."+requestId+".tmp";
    await writeFile(tmp,wav(pcm));
    await rename(tmp,path);
  }
  return names;
}

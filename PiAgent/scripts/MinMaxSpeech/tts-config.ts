import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { catalog } from "./minimax-voices.ts";

export const choices = {
  bitrate: [32000,64000,128000,256000],
  channel: ["mono","stereo"],
  sample_rate: [8000,16000,22050,24000,32000,44100],
  audio_format: ["mp3","wav","flac","pcm"],
  language_boost: "None Automatic Chinese Chinese,Yue Cantonese English Arabic Russian Spanish French Portuguese German Turkish Dutch Ukrainian Vietnamese Indonesian Japanese Italian Korean Thai Polish Romanian Greek Czech Finnish Hindi Bulgarian Danish Hebrew Malay Persian Slovak Swedish Croatian Filipino Hungarian Norwegian Slovenian Catalan Nynorsk Tamil Afrikaans".split(" "),
  subtitle_enable: [false,true],
  english_normalization: [false,true]
};

const fields = {
  emotion:"情绪", voice_id:"音色", speed:"语速", pitch:"音调", volume:"音量",
  sample_rate:"采样率", bitrate:"比特率", channel:"声道", audio_format:"音频格式",
  language_boost:"语言增强", subtitle_enable:"字幕生成", english_normalization:"英文规范化"
};
type Key = keyof typeof fields;
type Setting = string | number | boolean;
type Config = Record<Key, Setting>;
const keys = Object.keys(fields) as Key[];
const presets = {
  speed:[0.5,0.75,0.8,0.9,1,1.1,1.2,1.25,1.5,1.75,2],
  volume:[0,0.25,0.5,0.75,1,1.25,1.5,2,3,5,10],
  pitch:Array.from({length:25},(_,i)=>i-12)
};
const names:Record<string,string> = {
  mono:"单声道", stereo:"立体声", None:"无", Automatic:"自动识别",
  Chinese:"中文", "Chinese,Yue":"中文及粤语", Cantonese:"粤语", English:"英语",
  true:"开启", false:"关闭"
};

export async function configureSpeech(ctx:ExtensionContext, agent:string, emotions:string[][],
  draft:Config, save:(data:Config)=>Promise<void>) {
  const ui=ctx.ui;
  const voices=await catalog(agent);
  const voiceNames=new Map(voices.map(v=>[v.voice_id,[v.name,...v.aliases].join(" / ")]));
  const emotionNames=new Map(emotions.map(([id,cn])=>[id,cn+" ("+id+")"]));
  function label(key:Key,value:Setting) {
    const text=String(value);
    switch (key) {
      case "voice_id": return voiceNames.get(text) ?? text;
      case "emotion": return emotionNames.get(text) ?? text;
      case "audio_format": return text.toUpperCase();
      case "sample_rate": return text+" Hz";
      case "bitrate": return Number(value)/1000+" kbps";
      case "speed": return text+"×";
      case "pitch": return text+" 半音";
      default: return names[text] ?? text;
    }
  }
  async function edit(key:Key):Promise<Setting|undefined> {
    let values:Setting[];
    if (key==="voice_id") {
      const custom="输入其他音色 ID";
      const group=await ui.select("选择音色类别", [...new Set(voices.map(v=>v.language)),custom]);
      if (!group) return;
      if (group===custom) return (await ui.input("音色 ID（保留大小写和内部空格）"))?.trim() || undefined;
      values=voices.filter(v=>v.language===group).map(v=>v.voice_id);
    } else if (key==="emotion") values=emotions.map(row=>row[0]);
    else if (key==="speed" || key==="volume" || key==="pitch") values=[...presets[key]];
    else values=[...choices[key]];
    const current=draft[key];
    if ((key==="speed" || key==="volume") && !values.includes(current)) values.unshift(current);
    values.sort((a,b)=>Number(b===current)-Number(a===current));
    const labels=values.map(v=>(v===current?"✓ ":"  ")+label(key,v));
    const custom="自定义数值";
    if (key==="speed" || key==="volume") labels.push(custom);
    const picked=await ui.select(fields[key]+"  ·  Esc 返回",labels);
    if (!picked) return;
    if (picked!==custom) return values[labels.indexOf(picked)];
    const [min,max]=key==="speed"?[0.5,2]:[0,10];
    const raw=(await ui.input(fields[key]+"（"+min+" 至 "+max+"）"))?.trim();
    if (!raw) return;
    const n=Number(raw);
    if (Number.isFinite(n) && n>=min && n<=max) return n;
    ui.notify("请输入 "+min+" 至 "+max+" 的数字","error");
  }

  let baseline=JSON.stringify(draft);
  for (;;) {
    const dirty=baseline!==JSON.stringify(draft);
    const rows=keys.map(k=>fields[k]+"    "+label(k,draft[k])+
      (k==="bitrate" && draft.audio_format!=="mp3"?"（仅 MP3 生效）":""));
    const action="保存配置";
    const exit=dirty?"放弃修改并退出":"退出";
    const selected=await ui.select("MiniMax Speech 2.8 HD"+(dirty?"  ·  未保存":""),[...rows,action,exit]);
    if (!selected || selected===exit) return;
    if (selected!==action) {
      const key=keys[rows.indexOf(selected)];
      const value=await edit(key);
      if (value!==undefined) draft[key]=value;
      continue;
    }
    try { await save(draft); }
    catch (err) { ui.notify(err instanceof Error?err.message:"配置保存失败","error"); continue; }
    baseline=JSON.stringify(draft);
    const next=await ui.select("配置已保存  ·  未生成语音",["完成并退出","继续配置","生成语音"]);
    if (next==="继续配置") continue;
    if (next!=="生成语音") return;
    const text=await ui.editor("输入朗读文本（仅本次使用）");
    if (!text?.trim()) return;
    const length=[...text].length;
    if (length>10000) { ui.notify("单次最多朗读 10000 个字符","error"); return; }
    if (await ui.confirm("确认付费生成语音？",
      label("voice_id",draft.voice_id)+" · "+label("emotion",draft.emotion)+" · "+length+" 字，将发送至 Replicate 按量计费。")) return text;
    return;
  }
}

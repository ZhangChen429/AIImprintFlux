import { choices, configureSpeech } from "./tts-config.ts";
import {catalog, resolveVoice, search} from "./minimax-voices.ts";
import Replicate from "replicate";
import { Type, type Static } from "typebox";
import { Value } from "typebox/value";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { basename, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { readdir, rename, unlink } from "node:fs/promises";
import { execFile } from "node:child_process";

import { Text, hyperlink, visibleWidth, type TuiMouseEvent } from "@earendil-works/pi-tui";
import { randomUUID } from "node:crypto";

const agent = process.env.PI_CODING_AGENT_DIR || join(process.cwd(), ".pi-agent");
const root = join(agent, "..");
const choice = (values: (string | number)[]) => Type.Union(values.map(v => Type.Literal(v)));
const speechDir = join(root, "output", "speech");
const audioName = /^\d{13}-[a-f0-9]{8}\.(mp3|wav|flac|pcm)$/i;

let activeFile: string | undefined;
let player: ReturnType<typeof execFile> | undefined;
function stopAudio() {
  const previous = player;
  player = undefined;
  activeFile = undefined;
  previous?.kill();
}
function playAudio(file:string, report:(message:string)=>void) {
  stopAudio();
  const child = execFile(process.execPath, [join(root,"scripts","MinMaxSpeech","play-speech.mjs"),file],
    {windowsHide:true}, error=>{
      if (player !== child) return;
      player = undefined;
      activeFile = undefined;
      if (error) report("后台播放失败，请检查音频设备和文件格式。文件仍保存在 " + file);
    });
  player = child;
  activeFile = file;
}

async function latestSpeech() {
  const files = await readdir(speechDir,{withFileTypes:true});
  return files.filter(f=>f.isFile() && audioName.test(f.name)).map(f=>f.name).sort().at(-1);
}

function audioResult(file:string, message:string, report:(m:string)=>void) {
  if (dirname(file)!==speechDir || !audioName.test(basename(file))) return new Text(message,0,0);
  const play = "[▶ 播放]";
  const stop = "[■ 停止]";
  const left = visibleWidth(play)+2;
  const right = left+visibleWidth(stop);
  const folder = hyperlink("打开文件夹",pathToFileURL(speechDir).href);
  const controls = "\x1b[1;96m"+play+"  \x1b[93m"+stop+"\x1b[0m";
  const row = new Text(controls+"    \x1b[4;96m"+folder+"\x1b[24;39m\n"+message,0,0);
  return Object.assign(row,{
    handleMouse(event:TuiMouseEvent) {
      if (event.y!==0 || event.button!=="left" || event.width<right) return;
      const playing = event.x>=0 && event.x<visibleWidth(play);
      const stopping = event.x>=left && event.x<right;
      if (!playing && !stopping) return;
      if (event.type==="click") {
        if (playing) playAudio(file,report);
        else if (activeFile===file) stopAudio();
      }
      if (event.type==="press" || event.type==="click") return {handled:true};
    }
  });
}

const emotions = [
  ["auto","自动","自动判断"], ["happy","开心","高兴","快乐"], ["sad","悲伤","伤心","难过"],
  ["angry","愤怒","生气"], ["fearful","恐惧","害怕"], ["disgusted","厌恶","反感"],
  ["surprised","惊讶","吃惊"], ["calm","平静","冷静"], ["fluent","流畅"], ["neutral","中性"]
];
const emotionLabel = ([id,cn]:string[]) => cn+" ("+id+")";
const findEmotion = (value:string) => emotions.find(row=>row.includes(value.trim().toLowerCase()));
const settingsPath = join(agent,"minimax-tts.json");

async function chooseEmotion(ctx:ExtensionContext, title:string) {
  const current=(await readSettings(settingsPath,true)).emotion ?? "auto";
  const rows=[...emotions].sort((a,b)=>Number(b[0]===current)-Number(a[0]===current));
  const labels=rows.map(row=>(row[0]===current ? "✓ " : "  ")+emotionLabel(row));
  const picked=await ctx.ui.select(title,labels);
  return picked ? rows[labels.indexOf(picked)] : undefined;
}

function parseSpeech(args:string) {
  const params:{text:string,voice_name?:string,emotion?:string} = {text:args.trimStart()};
  for (let i=0;i<2;i++) {
    const match=params.text.match(/^\[([^\]]+)\]\s*/);
    if (!match) break;
    const tag=match[1].trim();
    const emotion=findEmotion(tag);
    if (emotion) {
      if (params.emotion) throw new Error("每次只能指定一种情绪。");
      params.emotion=emotion[0];
    } else {
      if (params.voice_name) throw new Error("无法识别情绪，请用 /emotion 查看可选项。");
      params.voice_name=tag;
    }
    params.text=params.text.slice(match[0].length);
  }
  return params;
}

const settings = Type.Object({
  voice_id: Type.String({pattern:"\\S"}),
  pitch: Type.Integer({minimum:-12, maximum:12}),
  speed: Type.Number({minimum:0.5, maximum:2}),
  volume: Type.Number({minimum:0, maximum:10}),
  bitrate: choice(choices.bitrate),
  channel: choice(choices.channel),
  emotion: choice(emotions.map(row=>row[0])),
  sample_rate: choice(choices.sample_rate),
  audio_format: choice(choices.audio_format),
  language_boost: choice(choices.language_boost),
  subtitle_enable: Type.Boolean({description:"请求句子时间戳，平台可能只返回音频"}),
  english_normalization: Type.Boolean()
}, {additionalProperties:false});
const parameters = Type.Object({
  voice_name: Type.Optional(Type.String({minLength:1,description:"中文音色名称或简称，例如御姐音、新闻女声。可加语言前缀。与 voice_id 二选一。"})),
  text: Type.String({minLength:1,maxLength:10000}),
  ...Type.Partial(settings).properties
}, {additionalProperties:false});

async function readSettings(path: string, optional = false) {
  try {
    const data = JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, ""));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    return data;
  } catch (error) {
    if (optional && (error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw new Error("请检查 JSON 配置文件 " + path);
  }
}

async function saveSettings(config:object) {
  const temp=settingsPath+"."+randomUUID()+".tmp";
  try {
    await writeFile(temp,JSON.stringify(config,null,2)+"\n",{flag:"wx"});
    await rename(temp,settingsPath);
  } finally { await unlink(temp).catch(()=>{}); }
}

export async function speak({text, voice_name, ...overrides}: Static<typeof parameters>, cancel?: AbortSignal) {
  if (!text.trim()) throw new Error("用法：/tts 你好，世界！");
  if ([...text].length > 10000) throw new Error("单次最多朗读 10000 个字符。");
  const defaults = await readSettings(join(root,"config","minimax-tts.example.json"));
  const local = await readSettings(settingsPath, true);
  const options = {...defaults, ...local, ...overrides};
  if (voice_name !== undefined && overrides.voice_id !== undefined)
    throw new Error("请只指定音色名称或 ID 其中一项。");
  if (voice_name !== undefined || (typeof options.voice_id === "string" && /[\p{Script=Han}]/u.test(options.voice_id)))
    options.voice_id = resolveVoice(await catalog(agent), voice_name ?? options.voice_id);
  const [error] = Value.Errors(settings, options);
  if (error) throw new Error("语音参数错误 " + error.instancePath + " " + error.message);
  const token = process.env.REPLICATE_API_TOKEN?.trim() ||
    parseEnv(await readFile(join(agent, ".env.replicate"), "utf8").catch(() => "")).REPLICATE_API_TOKEN?.trim();
  if (!token) throw new Error("请在 .pi-agent/.env.replicate 中填写 REPLICATE_API_TOKEN。");
  const timeout = AbortSignal.timeout(300000);
  const signal = cancel ? AbortSignal.any([timeout, cancel]) : timeout;
  const replicate = new Replicate({auth:token, useFileOutput:false});
  const dir = speechDir;
  await mkdir(dir, {recursive:true});
  const base = join(dir, Date.now() + "-" + randomUUID().slice(0,8));
  const output = await replicate.run("minimax/speech-2.8-hd", {
    input:{text, ...options}, signal
  }).catch(err => {
    if (signal.aborted) throw new Error("等待已取消或超时，请先查看 Replicate 任务记录。");
    const status = err.response?.status;
    const hint = ({401:"请检查密钥",403:"请检查权限",402:"请检查余额",422:"请检查文本及音色",429:"请求过于频繁"} as Record<number,string>)[status];
    throw new Error("Replicate " + (status || "") + " " + (hint || "合成失败，请查看平台任务记录。"));
  });
  async function download(value: unknown) {
    if (typeof value !== "string") throw new Error("没有收到文件地址，请检查 Replicate 任务记录。");
    const url = new URL(value);
    if (url.protocol !== "https:" || !/(^|\.)replicate\.delivery$/.test(url.hostname))
      throw new Error("文件地址异常。");
    const response = await fetch(url, {signal});
    if (!response.ok) throw new Error("文件下载失败，请从 Replicate 任务记录获取。");
    return Buffer.from(await response.arrayBuffer());
  }
  const result = output as {audio?:string, subtitle?:unknown, subtitles?:unknown};
  const bytes = await download(result?.audio ?? output);
  const format = options.audio_format;
  const header = bytes.toString("latin1",0,4);
  if (!bytes.length ||
      (format === "mp3" && !(header.startsWith("ID3") || (bytes[0] === 255 && (bytes[1] & 224) === 224))) ||
      (format === "wav" && header !== "RIFF") || (format === "flac" && header !== "fLaC"))
    throw new Error("返回的音频与所选格式不匹配，请查看平台任务记录。");
  const file = base + "." + format;
  await writeFile(file, bytes, {flag:"wx"});
  if (format === "pcm") {
    await writeFile(file+".json", JSON.stringify({sample_rate:options.sample_rate,channel:options.channel}), {flag:"wx"});
  }
  let message = "音频已保存到 " + file;
  if (options.subtitle_enable) {
    const metadata = result.subtitle ?? result.subtitles;
    if (metadata == null) message += "\n平台未返回独立字幕。";
    else {
      try {
        const data = typeof metadata === "string" ? JSON.parse((await download(metadata)).toString()) : metadata;
        await writeFile(base + ".json", JSON.stringify(data,null,2), {flag:"wx"});
        message += "\n字幕数据已保存到 " + base + ".json";
      } catch { message += "\n字幕保存失败，请查看平台任务记录。"; }
    }
  }
  return {file,message};
}

export default function (pi: ExtensionAPI) {
  pi.on("session_shutdown", stopAudio);
  let report = (_m:string)=>{};
  pi.on("session_start", (_event,ctx)=>{ report = m=>ctx.ui.notify(m,"error"); });
  pi.registerEntryRenderer<{file:string,message:string}>("minimax-audio",entry=>{
    if (entry.data) return audioResult(entry.data.file,entry.data.message,report);
  });
  function display(ctx:ExtensionContext,file:string,message:string) {
    if (ctx.hasUI) pi.appendEntry("minimax-audio",{file,message});
    else ctx.ui.notify(message,"info");
  }
  pi.registerCommand("stoptts", {
    description:"停止后台语音播放",
    async handler(_args,ctx) {
      const active = !!player;
      stopAudio();
      ctx.ui.notify(active ? "语音已停止" : "当前没有语音在播放","info");
    }
  });
  pi.registerCommand("play", {
    description:"后台重播最近生成的语音，无需重新合成",
    async handler(_args,ctx) {
      try {
        const latest = await latestSpeech();
        if (!latest) return ctx.ui.notify("还没有可播放的音频。","info");
        const file = join(speechDir,latest);
        playAudio(file,m=>ctx.ui.notify(m,"error"));
        display(ctx,file,"后台重播 " + latest);
      } catch {
        ctx.ui.notify("无法读取语音目录 " + speechDir,"error");
      }
    }
  });
  pi.registerCommand("voices", {
    description:"本地查询 MiniMax 音色，例如 /voices 御姐",
    async handler(args,ctx) {
      try { ctx.ui.notify(search(await catalog(agent),args),"info"); }
      catch { ctx.ui.notify("请检查 .pi-agent/minimax-voices.json","error"); }
    }
  });
  pi.registerTool({
    name:"minimax_voices", label:"查询 MiniMax 音色",
    description:"按中文名称、语言、别名或 ID 查询本地音色库，无需联网。用户查询音色或需要辨别同名音色时使用。",
    parameters:Type.Object({query:Type.String()}),
    async execute(_id,{query}) {
      return {content:[{type:"text",text:search(await catalog(agent),query)}],details:{}};
    }
  });
  pi.registerCommand("ttsconfig", {
    description:"配置 MiniMax 语音参数，保存后可选择是否生成语音",
    async handler(_args,ctx) {
      if (!ctx.hasUI) return ctx.ui.notify("请在交互模式中打开语音配置","error");
      try {
        const defaults=await readSettings(join(root,"config","minimax-tts.example.json"));
        const draft={...defaults,...await readSettings(settingsPath,true)};
        const text=await configureSpeech(ctx,agent,emotions,draft,async data=>{
          const [error]=Value.Errors(settings,data);
          if (error) throw new Error("语音参数错误 "+error.instancePath+" "+error.message);
          if (/[\p{Script=Han}]/u.test(String(data.voice_id)))
            resolveVoice(await catalog(agent),String(data.voice_id));
          await saveSettings(data);
        });
        if (!text) return;
        const {file,message}=await speak({text,...draft});
        display(ctx,file,message);
      } catch(e) { ctx.ui.notify(e instanceof Error ? e.message : "语音配置失败","error"); }
    }
  });
  pi.registerCommand("emotion", {
    description:"选择并保存默认语音情绪，也可输入 /emotion 开心 或 /emotion auto",
    async handler(args,ctx) {
      try {
        let selected=findEmotion(args);
        if (!args.trim()) {
          selected=await chooseEmotion(ctx,"默认语音情绪  ·  Enter 保存  ·  Esc 取消");
          if (!selected) return;
        }
        if (!selected) throw new Error("可选情绪："+emotions.map(emotionLabel).join("、"));
        const config=await readSettings(settingsPath,true);
        config.emotion=selected[0];
        await saveSettings(config);
        ctx.ui.notify("默认语音情绪已设为 "+emotionLabel(selected),"info");
      } catch (e) { ctx.ui.notify(e instanceof Error ? e.message : "保存情绪失败","error"); }
    }
  });
  pi.registerCommand("tts", {
    description: "选择本次情绪并输入文本（按量计费），也可直接 /tts [御姐音] [开心] 你好",
    async handler(args, ctx) {
      try {
        const params=parseSpeech(args);
        if (ctx.hasUI && !params.emotion) {
          const action=params.text.trim() ? "Enter 付费合成" : "Enter 下一步";
          const selected=await chooseEmotion(ctx,"本次语音情绪  ·  "+action+"  ·  Esc 取消");
          if (!selected) return;
          params.emotion=selected[0];
        }
        if (ctx.hasUI && !params.text.trim()) {
          const label=findEmotion(params.emotion ?? "")?.[1];
          const text=await ctx.ui.input("朗读文本（"+label+"）  ·  Enter 付费合成  ·  Esc 取消");
          if (!text?.trim()) return;
          params.text=text;
        }
        const {file,message} = await speak(params);
        display(ctx,file,message);
      }
      catch (e) { ctx.ui.notify(e instanceof Error ? e.message : "语音生成失败", "error"); }
    }
  });
  pi.registerTool({
    name: "minimax_tts", label: "MiniMax Speech 2.8 HD",
    description: "仅在用户明确要求生成语音或配音时调用。将指定文本发送到 Replicate 付费合成，用户指定中文音色时将名称原样传入 voice_name，不猜测 ID，不把音色要求写入朗读文本。用户指定情绪时将对应英文值传给 emotion。仅传用户要求覆盖的参数，其余使用本地配置。",
    parameters,
    renderResult(result) {
      const message = result.content.map(c=>c.type==="text" ? c.text : "").join("\n");
      const file = (result.details as {file?:string} | undefined)?.file;
      return file ? audioResult(file,message,report) : new Text(message,0,0);
    },
    async execute(_id, params, signal) {
      const {file,message} = await speak(params, signal);
      return {content:[{type:"text", text:message}], details:{file}};
    }
  });
}

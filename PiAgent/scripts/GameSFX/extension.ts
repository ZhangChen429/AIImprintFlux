import {audioControls} from "../audio-controls.ts";
import {Text} from "@earendil-works/pi-tui";
import {join} from "node:path";
import {readdir} from "node:fs/promises";
import {configure} from "./config.mjs";
import type {ExtensionAPI, ExtensionContext} from "@earendil-works/pi-coding-agent";
import {Type} from "typebox";
import {check,client,generate,message,settings} from "./generate.mjs";

export default function gameSfx(pi:ExtensionAPI) {
  const root=join(process.env.PI_CODING_AGENT_DIR || join(process.cwd(),".pi-agent"),"..");
  const dir=join(root,"output","GameSFX");
  const pattern=/^(?:sfx|hover)-(\d{13})-[a-f0-9]{8}(?:-\d+ms)?\.(?:wav|mp3|flac|ogg)$/i;
  const {audioResult,stopAudio}=audioControls(root,dir,pattern);
  let report=(_m:string)=>{};
  pi.on("session_start",(_event,ctx)=>{report=m=>ctx.ui.notify(m,"error");});
  pi.on("session_shutdown",stopAudio);
  pi.registerEntryRenderer<{file:string,message:string}>("game-sfx-audio",entry=>{
    if(entry.data) return audioResult(entry.data.file,entry.data.message,report);
  });
  function display(ctx:ExtensionContext,file:string,message:string) {
    if(ctx.hasUI) pi.appendEntry("game-sfx-audio",{file,message});
    else ctx.ui.notify(message,"info");
  }
  let busy=false;
  async function run(ctx:ExtensionContext,prompt:string,seconds?:number,signal?:AbortSignal) {
    if(busy) throw Error("已有音效任务正在进行");
    busy=true;
    try {
      const job=await settings(prompt,seconds);
      if(ctx.hasUI) ctx.ui.setStatus("sfx","正在生成音效…");
      return await generate(await client(),job,signal);
    } finally {
      busy=false;
      if(ctx.hasUI) ctx.ui.setStatus("sfx",undefined);
    }
  }
  pi.registerCommand("sfxconfig",{
    description:"配置音效时长、步数、引导强度、种子和悬停裁剪参数",
    async handler(_args,ctx) {
      if(!ctx.hasUI) return ctx.ui.notify("请在交互式 Pi 中配置音效","error");
      try {await configure(ctx.ui,process.env.PI_CODING_AGENT_DIR || ".pi-agent");}
      catch(e) {ctx.ui.notify(message(e),"error");}
    }
  });
  pi.registerCommand("sfx",{
    description:"Stable Audio Open · 输入提示词生成，hover 悬停预设，last 查看上次音效，check 检查连接",
    async handler(args,ctx) {
      try {
        const arg=args.trim();
        if(arg==="check") {
          await check();
          return ctx.ui.notify("Replicate 已连接，Stable Audio Open 版本可访问","info");
        }
        if(arg==="last") {
          const names=await readdir(dir).catch(e=>{if(e.code==="ENOENT") return []; throw e;});
          const latest=names.filter(n=>pattern.test(n)).sort((a,b)=>
            Number(pattern.exec(b)![1])-Number(pattern.exec(a)![1]) || Number(b.endsWith("ms.wav"))-Number(a.endsWith("ms.wav")))[0];
          if(!latest) return ctx.ui.notify("还没有生成过音效","info");
          return display(ctx,join(dir,latest),"最近生成的音效 "+latest);
        }
        let prompt=arg;
        if(!arg) {
          if(!ctx.hasUI) return ctx.ui.notify("请使用 /sfx 提示词","info");
          prompt=(await ctx.ui.input("音效提示词 · Enter 付费生成 · Esc 取消"))?.trim()??"";
          if(!prompt) return;
        }
        const text=await run(ctx,arg==="hover"?"":prompt);
        display(ctx,text.split("\n")[0],"音效已保存到 "+text);
      } catch(e) { ctx.ui.notify(message(e),"error"); }
    }
  });
  pi.registerTool({
    name:"game_sfx",label:"Stable Audio Open",
    description:"仅在用户要求生成游戏音效时使用。用户明确要求生成时直接调用一次，无需再次确认或读取源码。通过 Replicate 付费生成。默认鼠标悬停预设请省略全部参数，其他音效将用户描述译成英文 prompt 并按需设置整数秒数。",
    parameters:Type.Object({prompt:Type.Optional(Type.String({minLength:1})),seconds:Type.Optional(Type.Integer({minimum:1,maximum:47}))}),
    renderResult(result) {
      const text=result.content.map(c=>c.type==="text"?c.text:"").join("\n");
      const file=(result.details as {file?:string}|undefined)?.file;
      return file?audioResult(file,text,report):new Text(text,0,0);
    },
    async execute(_id,p,signal,_update,ctx) {
      try {
        const text=await run(ctx,p.prompt??"",p.seconds,signal);
        return {content:[{type:"text",text}],details:{file:text.split("\n")[0]}};
      } catch(e) { throw Error(message(e)); }
    }
  });
}

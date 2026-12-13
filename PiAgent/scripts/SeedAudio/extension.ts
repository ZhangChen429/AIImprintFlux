import type {ExtensionAPI} from "@earendil-works/pi-coding-agent";
import {hyperlink} from "@earendil-works/pi-tui";
import {pathToFileURL} from "node:url";
import {dirname} from "node:path";
import {generate,prompt} from "./generate.mjs";

export default function seedAudio(pi:ExtensionAPI){
  let active=false;
  pi.registerCommand("seed-audio",{
    description:"Seed Audio 1.5 双人音频。默认 ECS 短版，可在命令后输入自定义提示词",
    async handler(args,ctx){
      if(active)return ctx.ui.notify("正在生成音频，请稍候","warning");
      active=true;
      try{
        const text=args.trim()||await prompt();
        const file=await generate(text).catch(async(e:Error)=>{
          if(!e.message.startsWith("没有缓存"))throw e;
          if(!ctx.hasUI || !await ctx.ui.confirm("Seed Audio 1.5 · 可能计费","将以下内容提交给火山方舟生成 MP3，继续吗？\n"+text))return;
          ctx.ui.setStatus("seed-audio","Seed Audio · 生成中");
          return generate(text,{allowPaid:true});
        });
        if(file)ctx.ui.notify(hyperlink("打开音频目录",pathToFileURL(dirname(file)).href)+"  "+file,"info");
      }catch(e){ctx.ui.notify(e instanceof Error?e.message:"音频生成失败","error");}
      finally{active=false;ctx.ui.setStatus("seed-audio",undefined);}
    }
  });
}

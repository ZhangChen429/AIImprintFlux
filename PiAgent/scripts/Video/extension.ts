import type {ExtensionAPI,ExtensionContext} from "@earendil-works/pi-coding-agent";
import {Type} from "typebox";
import {spawn} from "node:child_process";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {hyperlink} from "@earendil-works/pi-tui";

const root=process.env.PI_CODING_AGENT_DIR ? join(process.env.PI_CODING_AGENT_DIR,"..") : process.cwd();
const directory=(doubao:boolean)=>join(root,"output","video",doubao?"ecs-doubao":"ecs");
let active:ReturnType<typeof spawn>|undefined;

async function render(ctx:ExtensionContext,preview:boolean,allowPaid:boolean,doubao:boolean,signal?:AbortSignal) {
  if (active) throw Error("已有视频任务正在运行。");
  const args=["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",join("scripts","Video","render.mjs")];
  const output=directory(doubao);
  if(doubao)args.push("--doubao");
  if(preview)args.push("--preview");
  if(allowPaid)args.push("--synthesize");
  ctx.ui.setStatus("ecs-video","ECS · 准备音频");
  try {
    await new Promise<void>((resolve,reject)=>{
      const child=spawn(process.execPath,args,{cwd:root,windowsHide:true,signal,stdio:["ignore","pipe","pipe"]});
      active=child;
      let errors="";
      child.stdout.setEncoding("utf8").on("data",(chunk:string)=>{
        const last=chunk.trim().split(/\r?\n/).at(-1);
        if(last)ctx.ui.setStatus("ecs-video","ECS · "+last);
      });
      child.stderr.setEncoding("utf8").on("data",(chunk:string)=>{errors=(errors+chunk).slice(-4096);});
      child.once("error",reject);
      child.once("close",code=>{
        if(code===0)return resolve();
        const reason=errors.match(/^Error: (.+)$/m)?.[1];
        reject(Error(reason || "渲染未完成，请检查浏览器、磁盘空间和配音文件。"));
      });
    });
    return preview ? output : join(output,"ecs.mp4");
  } finally {
    active=undefined;
    ctx.ui.setStatus("ecs-video",undefined);
  }
}

export default function (pi:ExtensionAPI) {
  pi.on("session_shutdown",()=>{active?.kill();});
  pi.registerCommand("ecs-video",{
    description:"月球车 ECS 双人科普片。加 doubao 选豆包播客，默认 MiniMax。preview 预览，synthesize 补录缺失配音并渲染（计费）",
    async handler(args,ctx){
      const tokens=args.trim().split(/\s+/);
      const doubao=tokens[0]==="doubao";
      if(doubao)tokens.shift();
      const mode=tokens.join(" ");
      if(!["","preview","synthesize"].includes(mode))return ctx.ui.notify("用法 /ecs-video [doubao] [preview|synthesize]","error");
      if(mode==="synthesize" && (!ctx.hasUI || !await ctx.ui.confirm("补录并渲染",doubao?"缓存不完整时会将整段脚本发送给豆包语音播客并计费。继续吗？":"缺少的配音将通过 Replicate 付费生成，已有缓存会复用。继续吗？")))return;
      try {
        const path=await render(ctx,mode==="preview",mode==="synthesize",doubao);
        ctx.ui.notify(hyperlink("打开输出目录",pathToFileURL(directory(doubao)).href)+"  "+path,"info");
      }catch(e){ctx.ui.notify(e instanceof Error?e.message:"渲染失败","error");}
    }
  });
  pi.registerTool({
    name:"render_ecs_video",label:"Remotion · ECS 科普",
    description:"用户要求制作或预览月球车 ECS 科普 Demo 时使用。只使用已有 MiniMax 或豆包播客配音缓存，不发起付费请求。",
    parameters:Type.Object({doubao:Type.Optional(Type.Boolean()),preview:Type.Optional(Type.Boolean())}),
    async execute(_id,args,signal,_update,ctx){
      const file=await render(ctx,!!args.preview,false,!!args.doubao,signal);
      return {content:[{type:"text",text:"ECS 输出已保存到 "+file}],details:{file}};
    }
  });
}

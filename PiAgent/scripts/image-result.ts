import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { execFile } from "node:child_process";
import { Text, hyperlink, visibleWidth, type TuiMouseEvent } from "@earendil-works/pi-tui";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

type Result = {file:string; model:string};
export function imageResults(pi:ExtensionAPI) {
  const root = join(process.env.PI_CODING_AGENT_DIR || join(process.cwd(),".pi-agent"),"..","output");
  const folders = [join(root,"images"), join(root,"Nano"), join(root,"Mama")];
  let notify = (_message:string) => {};
  pi.on("session_start",(_,ctx)=>{notify = message => ctx.ui.notify(message,"error");});
  pi.registerEntryRenderer<Result>("image-saved",entry=>{
    const data = entry.data;
    if (!data || typeof data.file !== "string" || /[\x00-\x1f]/.test(data.file)) return;
    const dir = dirname(data.file);
    if (!folders.includes(dir)) return;
    const link = hyperlink(data.file, pathToFileURL(dir).href);
    const row = new Text("\x1b[4;96m"+link+"\x1b[0m",0,0);
    const heading = new Text(data.model+" 已保存 · 双击路径打开文件夹",0,0);
    return {
      invalidate(){ heading.invalidate(); row.invalidate(); },
      render(width:number){ return [...heading.render(width),...row.render(width)]; },
      handleMouse(e:TuiMouseEvent){
        if(e.button !== "left") return;
        const line = row.render(e.width)[e.y-heading.render(e.width).length];
        if(!line || e.x<0 || e.x>=visibleWidth(line)) return;
        if(e.type==="click" && e.clickCount===2) {
          execFile("explorer.exe",[dir],{windowsHide:true},error=>{
            if(error && typeof error.code==="string") notify("无法打开 "+dir);
          });
        }
        if(e.type==="press" || e.type==="click") return {handled:true};
      }
    };
  });
  return (file:string,model:string)=>pi.appendEntry("image-saved",{file,model});
}

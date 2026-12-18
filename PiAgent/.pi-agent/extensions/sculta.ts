import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

const root = resolve(process.env.PI_CODING_AGENT_DIR || ".pi-agent", "..");
const server = join(root, "sculta", "bin", "sculta-mcp.mjs");
const output = join(root, "output", "Sculta");
const blender = "E:\\SoftApp\\Blender\\blender.exe";
const env = { ...process.env };
if (!env.BLENDER_BIN && existsSync(blender)) env.BLENDER_BIN = blender;

// Keep one stdio engine per Pi session. No process is started until first use.
function connect() {
  if (!existsSync(server)) throw Error("缺少 Sculta，请在 PiAgent 执行 git submodule update --init -- sculta");
  mkdirSync(output, { recursive: true });
  const proc = spawn(process.execPath, [server, "--root", output], {
    cwd: output, env, windowsHide: true, stdio: "pipe",
  });
  let id = 0, stderr = "", closed = false;
  const pending = new Map<number, (err?: Error, value?: any) => void>();
  function close(err = Error("Sculta 会话已结束")) {
    if (closed) return;
    closed = true;
    for (const done of pending.values()) done(err);
    proc.stdin.end();
    if (proc.exitCode === null) proc.kill();
  }
  proc.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-1024); });
  proc.on("error", close);
  proc.stdin.on("error", close);
  proc.on("close", code => close(Error("Sculta 已退出 " + code + " " + stderr)));
  createInterface({input: proc.stdout}).on("line", line => {
    try {
      const msg = JSON.parse(line);
      pending.get(msg.id)?.(msg.error ? Error(msg.error.message) : undefined, msg.result);
    } catch { close(Error("Sculta 返回了无效的 JSON")); }
  });
  function rpc(method: string, params: object, signal?: AbortSignal): Promise<any> {
    return new Promise((ok, fail) => {
      if (closed || signal?.aborted) return fail(Error("Sculta 请求已取消或连接已关闭"));
      const n = ++id;
      const abort = () => close(Error("Sculta 已取消，临时场景已清空"));
      const timer = setTimeout(() => close(Error("Sculta 请求超时，临时场景已清空")), 150000);
      pending.set(n, (err, result) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
        pending.delete(n);
        if (err) fail(err); else ok(result);
      });
      signal?.addEventListener("abort", abort, {once:true});
      proc.stdin.write(JSON.stringify({jsonrpc:"2.0", id:n, method, params}) + "\n");
    });
  }
  const ready = rpc("initialize", {protocolVersion:"2024-11-05", capabilities:{}, clientInfo:{name:"pi",version:"1"}})
    .then(info => {
      proc.stdin.write(JSON.stringify({jsonrpc:"2.0",method:"notifications/initialized"}) + "\n");
      return info.serverInfo.version;
    });
  return {close, get closed(){return closed;}, ready, rpc};
}

const str = Type.String({minLength:1});
const opt = Type.Optional;
const files = Type.Array(str,{minItems:1});
const render = {
  part: opt(str), scene: opt(Type.Boolean()), size: opt(Type.Integer({minimum:64,maximum:4096})),
  view: opt(Type.String({enum:["quad","front","back","right","left","top","iso"]})),
};
const tools = [
  ["eval","运行 Sculta-Pipe 创建或修改三维模型。默认米、Z 向上、严格检查。先查 sculta/SKILL.md。例 part = box(4,2,0.4) | cut(cyl(0.5,1))。out 可同时导出多个文件。",
    Type.Object({code:str, strict:opt(Type.Boolean()),out:opt(files),...render})],
  ["inspect","检查当前 Sculta 场景、部件和网格质量，或查询语法主题。",
    Type.Object({part:opt(str),lint:opt(Type.Boolean()),topic:opt(Type.String({enum:["deform","curves","uv","normals","remesh","scene"]}))})],
  ["tx","Sculta 场景快照、回滚、撤销或清空。跨工具调用保留场景，重载或退出后清空。",
    Type.Object({action:Type.String({enum:["checkpoint","rollback","undo","reset"]}),tag:opt(str)})],
  ["export","导出当前模型或场景。提供 path 或 paths，支持 GLB、STEP、STL、OBJ、3MF、SVG、PNG 和 Blender .blend。",
    Type.Object({path:opt(str),paths:opt(files),...render})],
] as const;

export default function sculta(pi:ExtensionAPI) {
  let session: ReturnType<typeof connect> | undefined;
  const stop = () => { session?.close(); session=undefined; };
  pi.on("session_shutdown",stop);
  pi.on("session_start",stop);
  async function call(engine: ReturnType<typeof connect>, name:string, args:object, signal?:AbortSignal) {
    await engine.ready;
    const r=await engine.rpc("tools/call",{name,arguments:args},signal);
    if (r.isError) throw Error(r.content[0]?.text || "Sculta 调用失败");
    return {content:[...r.content,{type:"text",text:"输出目录 "+output}],details:{output}};
  }
  for(const [name,description,parameters] of tools) {
    pi.registerTool({
      name:"sculta_"+name,label:"Sculta · "+name,parameters,executionMode:"sequential",
      description:description+" 文件名相对于 PiAgent/output/Sculta，例如 model.glb。",
      async execute(_id,args,signal) {
        if(signal?.aborted) throw Error("已取消");
        if(!session || session.closed) session=connect();
        return call(session,name,args,signal);
      },
    });
  }
  pi.registerCommand("sculta",{
    description:"Sculta 建模工具。check 检查连接，demo 用独立场景导出示例。",
    async handler(args,ctx) {
      let test: ReturnType<typeof connect> | undefined;
      try {
        const action=args.trim()||"check";
        if (!["check","demo"].includes(action)) return ctx.ui.notify("用法 /sculta check 或 /sculta demo","info");
        test=connect();
        const version=await test.ready;
        const list=await test.rpc("tools/list",{});
        if(!tools.every(([name])=>list.tools.some((t:{name:string})=>t.name===name))) throw Error("Sculta 工具接口不完整");
        if(action==="demo"){
          const base="demo-"+Date.now();
          await call(test,"eval",{code:"part = box(4,2,0.4) | cut(cyl(0.5,1))",out:[base+".glb",base+".png"],size:512});
          ctx.ui.notify("已导出 "+join(output,base)+" (.glb / .png)","info");
        } else ctx.ui.notify("Sculta "+version+" 已连接，4 个工具可用。输出目录 "+output,"info");
      } catch(err){ctx.ui.notify(String(err),"error");} finally {test?.close();}
    }
  });
}

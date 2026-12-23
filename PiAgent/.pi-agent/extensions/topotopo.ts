import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type as T } from "typebox";

const root = resolve(process.env.PI_CODING_AGENT_DIR || ".pi-agent", "..");
const repo = join(root, "topotopo");
const output = join(root, "output", "TopoTopo");
const server = join(repo, "src", "mcp", "server.ts");
const str = T.String({ minLength: 1 });
const opt = T.Optional;
const obj = T.Object({}, { additionalProperties: true });
const target = { graph: opt(str), node: opt(str), frame: opt(T.Number()) };
const tools = [
  ["catalog", "查找节点类型和内置资产。", { search: opt(str), category: opt(str) }],
  ["help", "查节点参数或主题，如 graph、export、render。", { nodes: opt(T.Array(str)), topic: opt(str) }],
  ["build", "构建程序化节点图。graph 为含 nodes 的对象，name 默认 main，同名会替换。单位米，Y 向上。", { name: opt(str), graph: obj, mode: opt(str), dry_run: opt(T.Boolean()), render: opt(T.Union([T.Boolean(), obj])) }],
  ["edit", "增量编辑已有节点图。", { name: opt(str), ops: T.Array(obj) }],
  ["graphs", "列出或读取已保存的节点图。", { action: T.String({ enum: ["list","get"] }), name: opt(str) }],
  ["inputs", "列出 inputs 目录或查看指定文件。", { action: T.String({enum:["list","describe"]}), path: opt(str) }],
  ["inspect", "检查几何。detail 可用 summary、topology、scene、uv、budget。", { ...target, detail: opt(str) }],
  ["render", "预览节点图。views 可用 persp 或 quad，save_to 为相对 PNG 路径。", { ...target, views: opt(str), size: opt(T.Integer()), save_to: opt(str) }],
  ["export", "导出节点图，如 path 为 exports/model.glb。", { ...target, path: opt(str), format: opt(str), output: opt(str), all: opt(T.Boolean()) }],
] as const;

async function connect() {
  if (!existsSync(server) || !existsSync(join(repo,"node_modules/@modelcontextprotocol/sdk/package.json")))
    throw Error("缺少 TopoTopo 或运行依赖，请在 PiAgent 执行 setup.cmd");
  const load = createRequire(join(repo, "package.json"));
  const { Client } = load("@modelcontextprotocol/sdk/client/index.js");
  const { StdioClientTransport } = load("@modelcontextprotocol/sdk/client/stdio.js");
  mkdirSync(output, { recursive: true });
  const blender = process.env.TOPOTOPO_BLENDER || "E:\\SoftApp\\Blender\\blender.exe";
  const transport = new StdioClientTransport({
    command: process.execPath, args: [server, "--package", output], cwd: output, stderr: "pipe",
    env: existsSync(blender) ? { TOPOTOPO_BLENDER: blender } : {},
  });
  let log = "";
  transport.stderr?.on("data", (chunk: Buffer) => { log = (log + chunk).slice(-1200); });
  const client = new Client({ name: "pi-topotopo", version: "1.0" });
  try {
    await client.connect(transport);
    const list = await client.listTools();
    for (const [name] of tools) if (!list.tools.some((t: {name:string}) => t.name === name))
      throw Error("缺少 MCP 工具 " + name);
    return client;
  } catch (e) {
    await client.close();
    throw Error(String(e) + " " + log);
  }
}

export default function topotopo(pi: ExtensionAPI) {
  let session: ReturnType<typeof connect> | undefined;
  async function stop() {
    const current = session;
    session = undefined;
    if (current) await current.then(c => c.close(), () => {});
  }
  pi.on("session_shutdown", stop);
  pi.on("session_start", stop);
  async function call(name: string, args: Record<string, unknown>, signal?: AbortSignal) {
    signal?.throwIfAborted();
    if (name === "graphs" && !["list","get"].includes(String(args.action))) throw Error("仅支持 list 或 get");
    const client = await (session ??= connect().catch(e => { session = undefined; throw e; }));
    const r = await client.callTool({name, arguments: args}, undefined, {timeout: 150000, signal})
      .catch(async (err: Error) => { await stop(); throw err; });
    if (r.isError) throw Error(r.content[0]?.text || "TopoTopo 调用失败");
    return {content: [...r.content, {type:"text", text:"项目目录 " + output}], details: {output}};
  }
  for (const [name, description, props] of tools) {
    pi.registerTool({
      name: "topotopo_" + name, label: "TopoTopo · " + name, executionMode: "sequential",
      description: description + " 项目位于 PiAgent/output/TopoTopo。",
      parameters: T.Object(props, {additionalProperties:true}),
      execute: (_id, args, signal) => call(name, args, signal),
    });
  }
  pi.registerCommand("topotopo", {
    description: "TopoTopo 程序化建模。check 检查连接，demo 生成独立示例。",
    async handler(args, ctx) {
      try {
        const action = args.trim() || "check";
        if (action === "check") {
          await call("graphs", { action:"list" });
          ctx.ui.notify("TopoTopo " + (await session).getServerVersion().version + " 已连接，" + tools.length + " 个工具可用。 " + output, "info");
        } else if (action === "demo") {
          const name = "demo-" + Date.now();
          const base = "exports/" + name;
          await call("build", {name, graph:{nodes:{panel:{type:"box",params:{size:[4,3,0.2]}}}}});
          await call("export", {graph:name, path:base+".glb"});
          await call("render", {graph:name, views:"persp", size:512, save_to:base+".png"});
          ctx.ui.notify("已导出 " + join(output,base) + " (.glb / .png)", "info");
        } else ctx.ui.notify("用法 /topotopo check 或 /topotopo demo", "info");
      } catch (e) { ctx.ui.notify(String(e),"error"); }
    },
  });
}

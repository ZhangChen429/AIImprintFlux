import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { access, mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Type } from "typebox";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const run = promisify(execFile);
const root = resolve(process.env.PI_CODING_AGENT_DIR || ".pi-agent", "..");
const kit = join(root, "tools", "mapsynth-kit");
const target = join(kit, "target");
const output = join(root, "output", "MapSynth");
const materials = ["rust_steel", "bark", "rock_face", "forest_floor", "mud_leaves"];
const sizes = [512, 1024, 2048, 4096];

async function build(signal?: AbortSignal) {
  signal?.throwIfAborted();
  await access(join(root, "mapsynth", "Cargo.toml")).catch(() => {
    throw Error("请在 PiAgent 目录运行 git submodule update --init -- mapsynth");
  });
  await run("cargo", ["build", "--locked", "--release", "--bin", "mapsynth-kit"], {
    cwd: kit, signal, windowsHide: true, timeout: 600000,
    env: { ...process.env, CARGO_HOME: join(target, "cargo-home"), CARGO_TARGET_DIR: target },
  });
  return join(target, "release", process.platform === "win32" ? "mapsynth-kit.exe" : "mapsynth-kit");
}

async function generate({material, size=512, seed=17, rust}: {
  material: string; size?: number; seed?: number; rust?: number
}, signal?: AbortSignal) {
  if (!materials.includes(material) || !sizes.includes(size) || !Number.isInteger(seed) ||
      seed < 0 || seed > 0xffffffff) throw Error("无效的材质、尺寸或种子");
  if (rust !== undefined && (material !== "rust_steel" || !Number.isFinite(rust) || rust < 0 || rust > 1))
    throw Error("rust 仅用于 rust_steel，取值 0 到 1");
  const exe = await build(signal);
  await mkdir(output, {recursive:true});
  const dir = await mkdtemp(join(output, material+"-"+size+"-"+seed+"-"));
  const params = {material, size, seed, rust: material==="rust_steel" ? rust??0.5 : undefined};
  await writeFile(join(dir, "parameters.json"), JSON.stringify(params, null, 2));
  await run(exe,[material,String(size),String(seed),String(rust??0.5)],
    {cwd:dir,signal,windowsHide:true,timeout:900000});
  const files = (await readdir(dir)).filter(f=>f.startsWith("material_") && f.endsWith(".png"));
  if(files.length!==5) throw Error("贴图输出不完整 "+dir);
  const data = (await readFile(join(dir,"preview.jpg"))).toString("base64");
  return {content:[
    {type:"text" as const, text:"输出目录 "+dir+"\n"+files.join("\n")+"\n材质球预览 preview.png"},
    {type:"image" as const, mimeType:"image/jpeg", data}
  ],details:{...params,output:dir,files}};
}

export default function mapsynth(pi: ExtensionAPI) {
  pi.registerTool({
    name:"mapsynth_generate", label:"MapSynth · PBR", executionMode:"sequential",
    description:"本地生成锈钢、树皮、岩石、森林地面或落叶泥地的五张 PBR 贴图及材质球预览。默认 512，4K 使用 4096。",
    parameters:Type.Object({
      material:Type.Union(materials.map(v=>Type.Literal(v))),
      size:Type.Optional(Type.Union(sizes.map(v=>Type.Literal(v)))),
      seed:Type.Optional(Type.Integer({minimum:0,maximum:4294967295})),
      rust:Type.Optional(Type.Number({minimum:0,maximum:1,description:"仅锈钢，默认 0.5，控制强度而非覆盖率"}))
    }),
    execute:(_id,args,signal)=>generate(args,signal)
  });
  for (const command of ["MapSynth", "mapsynth"]) pi.registerCommand(command,{
    description:"MapSynth 材质生成工具包 · 输入材质描述生成 PBR 贴图，check 检查环境，demo 生成锈钢示例",
    async handler(args,ctx) {
      try {
        switch(args.trim()){
          case "check": await build();ctx.ui.notify("MapSynth 编译通过 · "+materials.join(", "),"info");break;
          case "demo": ctx.ui.notify("锈钢示例 "+(await generate({material:"rust_steel"})).details.output,"info");break;
          case "":
          case "help":
            ctx.ui.notify("MapSynth 材质生成工具包 · /MapSynth 生成 4K 锈钢，种子 17\n支持锈钢、树皮、岩石、林地和落叶泥地。check 检查环境，demo 生成示例。","info");
            break;
          default:
            pi.sendUserMessage("使用 MapSynth 材质生成工具包，调用 mapsynth_generate 并展示预览和输出目录。材质需求：" + args.trim(),
              ctx.isIdle() ? undefined : { deliverAs: "followUp" });
        }
      } catch(e){ctx.ui.notify(String(e),"error")}
    }
  });
}

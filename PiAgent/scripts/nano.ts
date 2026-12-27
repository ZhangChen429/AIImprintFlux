import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import Replicate from "replicate";
import { Type } from "typebox";
import { parseEnv } from "node:util";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";

const mamaId = "galverse/mama-v2";
const mamaVersion = "galverse/mama-v2:b3c6afa83895d1d590679c2d8d3efa6ce26647e7a2d760b389ebf1546eb792bd";
const mamaLabel = "Galverse Mama V2 · Replicate";
const sizes = new Map([["1:1",[1024,1024]],["9:16",[720,1280]],["16:9",[1280,720]],["2:3",[832,1248]],["3:2",[1248,832]]]);
const model = "google/nano-banana-2.1";
const label = "Nano Banana 2.1 · Replicate";
const ratios = "1:1 1:4 1:8 2:3 3:2 3:4 4:1 4:3 4:5 5:4 8:1 9:16 16:9 21:9 match_input_image".split(" ");
const usage = '/image /nano [9:16] [2K] [@"D:\\参考图.png"] 描述（支持多图和 F6 截图）';
type Params = { prompt: string; refs?: string[]; ratio?: string; resolution?: string };

function parse(args: string): Params {
  const refs: string[] = [];
  let prompt = args.replace(/@"([^"\r\n]+)"|(?:^|\s)@(\S+)|\[图片:([a-f0-9]{16})\]/gi,
    (_, quoted, plain, id) => {
      refs.push(id ? join(tmpdir(), "pi-screenshot-" + id + ".png") : quoted || plain);
      return " ";
    }).trim();
  let ratio, resolution;
  while (prompt) {
    const token = prompt.split(/\s+/, 1)[0];
    if (/^\d+:\d+$/.test(token) || token === "match_input_image") ratio = token;
    else if (/^\d+k$/i.test(token)) resolution = token.toUpperCase();
    else break;
    prompt = prompt.slice(token.length).trim();
  }
  return { prompt, refs, ratio, resolution };
}

function format(bytes: Buffer) {
  if (bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "png";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpeg";
  if (bytes.toString("ascii",0,4) === "RIFF" && bytes.toString("ascii",8,12) === "WEBP") return "webp";
  throw Error("仅接受 PNG、JPEG 或 WebP 图片");
}

export function registerReplicateImages(pi: ExtensionAPI, saved:(file:string, model:string)=>void) {
  let busy = false;
  async function generate(p: Params, ctx: ExtensionContext, signal?: AbortSignal, mama=false) {
    const title = mama ? mamaLabel : label;
    if (busy) throw Error("已有 Replicate 生图任务正在进行");
    if (/^(?:doubao|seedream|ark|flash|pro|5\.5|openai)(?:\s|$)|^(?:豆包|火山方舟|火山引擎)(?:生图|\s|[：:])/i.test(p.prompt.trim()))
      throw Error("豆包、火山方舟或 OpenAI 生图请使用 /image。未调用 Replicate。");
    const paths = (p.refs ?? []).map(f => resolve(ctx.cwd, f));
    const ratio = p.ratio ?? (mama ? "1:1" : paths.length ? "match_input_image" : "9:16");
    const resolution = p.resolution ?? "2K";
    const size = sizes.get(ratio);
    if (mama) {
      if (!p.prompt.trim() || paths.length > 1 || !size || p.resolution)
        throw Error("用法 /image /mama [1:1、9:16、16:9、2:3 或 3:2] 提示词，最多一张参考图");
    } else if (!p.prompt.trim() || paths.length > 14 || !ratios.includes(ratio) ||
        (!paths.length && ratio === "match_input_image") || !["1K","2K","4K"].includes(resolution))
      throw Error("请检查提示词、比例、分辨率和参考图数量（最多 14 张）。" + usage);
    if (!ctx.hasUI) throw Error("请在 Pi 交互窗口确认 Replicate 付费任务");
    const agent = process.env.PI_CODING_AGENT_DIR || join(ctx.cwd, ".pi-agent");
    const auth = process.env.REPLICATE_API_TOKEN?.trim() ||
      parseEnv(await readFile(join(agent, ".env.replicate"), "utf8").catch(() => "")).REPLICATE_API_TOKEN?.trim();
    if (!auth) throw Error("请配置 .pi-agent/.env.replicate 中的 REPLICATE_API_TOKEN");
    if (busy) throw Error("已有 Replicate 生图任务正在进行");
    busy = true;
    try {
      const summary = ["Replicate 独立扣费 · 不使用火山方舟额度", mama ? mamaId + " · " + size!.join("×") + " · 1 张" : model + " · " + resolution + " · " + ratio,
        "上传参考图 " + paths.length + " 张", ...paths, p.prompt, "确认生成？"].join("\n");
      if (!await ctx.ui.confirm(title, summary)) return;
      signal?.throwIfAborted();
      ctx.ui.setStatus("nano", title + " 生成中");
      const images: Blob[] = [];
      for (const file of paths) {
        const info = await stat(file);
        if (!info.isFile() || info.size > 32 * 1024 * 1024) throw Error("参考图请使用 32 MB 以内的文件");
        const bytes = await readFile(file);
        images.push(new Blob([new Uint8Array(bytes)], {type:"image/" + format(bytes)}));
      }
      const dir = join(agent, "..", "output", mama ? "Mama" : "Nano");
      await mkdir(dir, { recursive: true });
      const timeout = AbortSignal.timeout(300000);
      const stop = signal ? AbortSignal.any([timeout,signal]) : timeout;
      const client = new Replicate({auth, useFileOutput:false, fileEncodingStrategy:"upload",
        fetch: (url, options) => fetch(url, {...options, redirect:"error", signal:stop})});
      let result: unknown;
      try {
        result = await client.run(mama ? mamaVersion : model, {signal:stop, wait:{mode:"poll", interval:1500}, input:mama ? {
          prompt:p.prompt.trim(), width:size![0], height:size![1], num_outputs:1,
          lora_id:mamaId, lora_scale:0.9, scheduler:"K_EULER_ANCESTRAL",
          guidance_scale:6.5, num_inference_steps:35, apply_galgrain:true, apply_watermark:true,
          ...(images.length ? {image:images[0], prompt_strength:0.8} : {})
        } : {
          prompt:p.prompt.trim(), image_input:images, aspect_ratio:ratio, resolution,
          output_format:"png", image_search:false, google_search:false
        }});
      } catch (e: any) {
        const code = e?.response?.status;
        throw Error(code === 401 ? "Replicate 令牌无效" : code === 402 ? "请检查 Replicate 余额" :
          "请求中断或失败 " + (code || "") + "，重试前请检查 https://replicate.com/predictions");
      }
      const url = new URL(String(Array.isArray(result) ? result[0] : result));
      if (url.protocol !== "https:" || !/(^|\.)replicate\.delivery$/i.test(url.hostname)) throw Error("图片地址异常");
      const res = await fetch(url, {signal:stop, redirect:"error"});
      if (!res.ok) throw Error("下载失败，请从 Replicate Predictions 取回图片");
      const bytes = Buffer.from(await res.arrayBuffer());
      const file = join(dir, (mama ? "mama-v2-" : "nano-2.1-") + randomUUID() + "." + format(bytes));
      await writeFile(file, bytes, {flag:"wx"});
      saved(file, title);
      return file;
    } finally {
      busy = false;
      ctx.ui.setStatus("nano", undefined);
    }
  }

  pi.registerTool({
    name:"nano_image", label,
    description:"仅当用户明确指定 Nano Banana 生图时调用。豆包、Seedream、火山方舟及未指定平台时均不要调用。不可作为其他服务失败后的替代。仅上传用户指定的参考图。",
    parameters:Type.Object({
      prompt:Type.String(), refs:Type.Optional(Type.Array(Type.String({description:"本地参考图路径"}), {maxItems:14})),
      ratio:Type.Optional(Type.String({description:ratios.join(" ")})),
      resolution:Type.Optional(Type.String({description:"1K / 2K / 4K"}))
    }),
    async execute(_id, p, signal, _update, ctx) {
      const file = await generate(p, ctx, signal);
      return {content:[{type:"text", text:label + (file ? " 已保存 " + file : " 用户取消，停止生图")}], details:{model,file}};
    }
  });
  pi.registerTool({
    name:"mama_image", label:mamaLabel,
    description:"用户明确指定 Galverse Mama V2 或 Mama 生图时使用。使用英文动漫提示词。仅上传用户指定的一张参考图。",
    parameters:Type.Object({
      prompt:Type.String(), ref:Type.Optional(Type.String({description:"本地参考图路径"})),
      ratio:Type.Optional(Type.String({description:"1:1 / 9:16 / 16:9 / 2:3 / 3:2"}))
    }),
    async execute(_id,p,signal,_update,ctx) {
      const file = await generate({prompt:p.prompt,refs:p.ref?[p.ref]:[],ratio:p.ratio},ctx,signal,true);
      return {content:[{type:"text",text:mamaLabel+(file?" 已保存 "+file:" 用户取消，停止生图")}],details:{model:mamaId,file}};
    }
  });
  return {
    nano:(args:string,ctx:ExtensionContext)=>generate(parse(args),ctx),
    mama:(args:string,ctx:ExtensionContext)=>generate(parse(args),ctx,undefined,true)
  };
}

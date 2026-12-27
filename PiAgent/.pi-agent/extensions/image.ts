import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { registerReplicateImages } from "../../scripts/nano.ts";
import { imageResults } from "../../scripts/image-result.ts";

const models = {
  mama: "galverse/mama-v2",
  nano: "google/nano-banana-2.1",
  flash: "doubao-seedream-5.0-flash",
  pro: "doubao-seedream-5.0-pro",
  "5.5": "doubao-seedream-5.5",
  openai: "gpt-image-2",
};

export default function (pi: ExtensionAPI) {
  const saved = imageResults(pi);
  const {nano,mama} = registerReplicateImages(pi, saved);
  const providers = ["豆包 · 火山方舟", "Nano Banana 2.1 · Replicate", "GPT Image 2 · OpenAI", "Galverse Mama V2 · Replicate"];
  const doubao = ["flash","pro","5.5"] as const;
  let busy = false;
  pi.registerCommand("image", {
    description: "生图 · 选择豆包、Nano Banana、Mama V2 或 OpenAI，再输入提示词",
    async handler(args, ctx) {
      if (busy) return ctx.ui.notify("已有图片正在生成", "warning");
      if (!ctx.hasUI) return ctx.ui.notify("请在交互界面运行 /image","warning");
      const raw = args.trim();
      const first = raw.split(/\s+/,1)[0];
      const token = first.replace(/^\//,"").toLowerCase();
      let choice: keyof typeof models;
      let prompt = raw;
      if (Object.hasOwn(models,token)) {
        choice = token as keyof typeof models;
        prompt = raw.slice(first.length).trim();
      } else {
        if (first.startsWith("/")) return ctx.ui.notify("未知模型，请输入 /image 重新选择","warning");
        const provider = await ctx.ui.select("选择生图服务",providers);
        if (!provider) return;
        if (provider === providers[0]) {
          const options = doubao.map(k=>"/"+k+" · "+models[k]);
          const selected = await ctx.ui.select("豆包 · 选择具体模型",options);
          if (!selected) return;
          choice = doubao[options.indexOf(selected)];
        } else choice = provider === providers[1] ? "nano" : provider === providers[3] ? "mama" : "openai";
      }
      if (!prompt) {
        ctx.ui.setEditorText("/image /"+choice+" ");
        return ctx.ui.notify(models[choice]+" · 输入提示词后回车"+(choice==="nano" || choice==="mama" ? "，可按 F6 添加参考图" : ""),"info");
      }
      if (choice === "nano" || choice === "mama") {
        busy = true;
        try {
          const run = choice === "mama" ? mama : nano;
          if (!await run(prompt,ctx)) ctx.ui.notify("Replicate 已取消","info");
        } catch(e) {
          ctx.ui.notify(models[choice]+" · Replicate · "+(e instanceof Error ? e.message : "生成失败"),"error");
        } finally {busy=false;}
        return;
      }
      if (/\[图片:[a-f0-9]{16}\]|(?:^|\s)@(?:"|[^\s]+\.(?:png|jpe?g|webp))/i.test(prompt))
        return ctx.ui.notify("当前模型入口只支持文字，请用 /image /nano 处理参考图","warning");
      const openai = choice === "openai";
      const key = openai ? process.env.OPENAI_API_KEY : process.env.ARK_API_KEY;
      if (!key) return ctx.ui.notify(openai
        ? "请在 .pi-agent/.env.openai 配置 OPENAI_API_KEY，重启 Pi。ChatGPT 登录不能替代 API Key。"
        : "请在 .pi-agent/.env.ark 配置 Agent Plan 的 ARK_API_KEY，重启 Pi。", "error");
      const model = models[choice];
      if (!ctx.hasUI || !await ctx.ui.confirm((openai ? "OpenAI · " : "火山方舟 · ") + model, "消耗套餐额度或产生费用，生成图片？\n" + prompt)) return;
      busy = true;
      try {
        ctx.ui.setStatus("image", model + " 生成中");
        const base = openai ? "https://api.openai.com/v1" : "https://ark.cn-beijing.volces.com/api/plan/v3";
        const response = await fetch(base + "/images/generations", {
          method: "POST", redirect: "error", signal: AbortSignal.timeout(300000),
          headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
          body: JSON.stringify({ model, prompt, ...(openai ? { n: 1 } : { size: "2K", response_format: "url" }) }),
        });
        const result = await response.json().catch(() => null);
        const item = result?.data?.[0];
        const error = result?.error ?? item?.error;
        if (!response.ok || error) throw Error(model + " HTTP " + response.status + " " + (error?.code ?? "请检查密钥和模型权限"));
        let bytes: Buffer;
        if (item?.b64_json) bytes = Buffer.from(item.b64_json, "base64");
        else if (item?.url?.startsWith("https://")) {
          const download = await fetch(item.url, { signal: AbortSignal.timeout(90000) });
          if (!download.ok) throw Error("图片下载失败 HTTP " + download.status);
          bytes = Buffer.from(await download.arrayBuffer());
        } else throw Error("接口未返回图片");
        const ext = bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ? "png"
          : bytes[0] === 255 && bytes[1] === 216 ? "jpg"
          : bytes.toString("ascii", 8, 12) === "WEBP" ? "webp" : null;
        if (!ext) throw Error("无法识别返回的图片格式");
        const dir = join(process.env.PI_CODING_AGENT_DIR!, "..", "output", "images");
        await mkdir(dir, {recursive: true});
        const file = join(dir, model + "-" + randomUUID() + "." + ext);
        await writeFile(file, bytes, { flag: "wx" });
        saved(file, model);
      } catch (e) {
        ctx.ui.notify(e instanceof Error ? e.message.replaceAll(key, "***") : "图片生成失败", "error");
      } finally {
        busy = false;
        ctx.ui.setStatus("image", undefined);
      }
    },
  });
}

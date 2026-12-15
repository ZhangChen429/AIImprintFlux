import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const models = {
  flash: "doubao-seedream-5.0-flash",
  pro: "doubao-seedream-5.0-pro",
  "5.5": "doubao-seedream-5.5",
  openai: "gpt-image-2",
};

export default function (pi: ExtensionAPI) {
  let busy = false;
  pi.registerCommand("image", {
    description: "生成图片 /image [flash|pro|5.5|openai] 描述，默认豆包 Flash",
    async handler(args, ctx) {
      if (busy) return ctx.ui.notify("已有图片正在生成", "warning");
      const [first, ...rest] = args.trim().split(/\s+/);
      const explicit = Object.hasOwn(models, first);
      const choice = explicit ? first as keyof typeof models : "flash";
      const prompt = explicit ? rest.join(" ") : args.trim();
      if (!prompt) return ctx.ui.notify("用法 /image [flash|pro|5.5|openai] 图片描述", "info");
      const openai = choice === "openai";
      const key = openai ? process.env.OPENAI_API_KEY : process.env.ARK_API_KEY;
      if (!key) return ctx.ui.notify(openai
        ? "请在 .pi-agent/.env.openai 配置 OPENAI_API_KEY，重启 Pi。ChatGPT 登录不能替代 API Key。"
        : "请在 .pi-agent/.env.ark 配置 Agent Plan 的 ARK_API_KEY，重启 Pi。", "error");
      const model = models[choice];
      if (!ctx.hasUI || !await ctx.ui.confirm(model, "消耗套餐额度或产生费用，生成图片？\n" + prompt)) return;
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
        ctx.ui.notify("图片已保存 " + file, "info");
      } catch (e) {
        ctx.ui.notify(e instanceof Error ? e.message.replaceAll(key, "***") : "图片生成失败", "error");
      } finally {
        busy = false;
        ctx.ui.setStatus("image", undefined);
      }
    },
  });
}

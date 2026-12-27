import { resizeImage, type ExtensionAPI, type ExtensionContext } from "@earendil-works/pi-coding-agent";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";

const types = new Map([
  [".png", "image/png"], [".jpg", "image/jpeg"], [".jpeg", "image/jpeg"],
  [".webp", "image/webp"], [".gif", "image/gif"],
]);

// Pi's paste action inserts the literal temporary path at the cursor, even mid-sentence.
const prefix = RegExp.escape(join(tmpdir(), "pi-clipboard-"));
const screenshot = prefix + String.raw`[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\.(?:png|jpe?g|webp|gif)`;
const file = /(?<!\S)@(?:"([^"\r\n]+\.(?:png|jpe?g|webp|gif))"|([^\s"]+\.(?:png|jpe?g|webp|gif))(?=\s|$))/;
const marker = /\[图片:([a-f0-9]{16})\]/;
const attachments = new RegExp([screenshot, file.source, marker.source].join("|"), "gi");
const clipPath = (id: string) => join(tmpdir(), "pi-screenshot-" + id + ".png");

async function pasteScreenshot(ctx: ExtensionContext) {
  const id = randomUUID().replaceAll("-", "").slice(0, 16);
  try {
    const { stdout } = await promisify(execFile)("powershell.exe", [
      "-NoProfile", "-NonInteractive", "-STA", "-Command", `
        $ErrorActionPreference = 'Stop'
        Add-Type -AssemblyName System.Windows.Forms
        $img = [Windows.Forms.Clipboard]::GetImage()
        if ($null -eq $img) { return }
        try {
          $img.Save($env:PI_CLIP_DEST, [Drawing.Imaging.ImageFormat]::Png)
          Write-Output "$($img.Width)x$($img.Height)"
        } finally { $img.Dispose() }
      `,
    ], { windowsHide: true, timeout: 10000, env: { ...process.env, PI_CLIP_DEST: clipPath(id) } });
    if (!stdout.trim()) return ctx.ui.notify("剪贴板没有图片，请先用 Win+Shift+S 截图", "warning");
    ctx.ui.pasteToEditor("[图片:" + id + "]");
    ctx.ui.notify("已粘贴截图 " + stdout.trim() + "，按回车发送", "info");
  } catch (error) {
    ctx.ui.notify("无法读取截图，请重新截图后按 F6。 " + String(error), "error");
  }
}

export default function (pi: ExtensionAPI) {
  if (process.platform === "win32") {
    const paste = { description: "粘贴 Windows 剪贴板截图到输入框", handler: pasteScreenshot };
    pi.registerShortcut("f6", paste);
    pi.registerCommand("paste", { ...paste, handler: (_args, ctx) => pasteScreenshot(ctx) });
  }
  pi.on("input", async (event, ctx) => {
    if (event.source !== "interactive" || /^\/image(?:\s|$)/.test(event.text.trimStart())) return;
    const paths: string[] = [];
    const text = event.text.replace(attachments, (match, quoted, plain, id) => {
      paths.push(id ? clipPath(id) : resolve(ctx.cwd, quoted || plain || match));
      return " ";
    });
    if (!paths.length) return;

    const images = [...(event.images ?? [])];
    try {
      if (!ctx.model?.input.includes("image")) throw Error("请先用 /model 选择支持图片的模型");
      for (const path of paths) {
        const info = await stat(path);
        if (!info.isFile() || info.size > 32 * 1024 * 1024) throw Error("请选择 32 MB 以内的图片 " + path);
        const image = await resizeImage(await readFile(path), types.get(extname(path).toLowerCase())!);
        if (!image) throw Error("无法解码图片 " + path);
        images.push({ type: "image", data: image.data, mimeType: image.mimeType });
      }
      return { action: "transform", text: text.trim() || "请描述图片内容。", images };
    } catch (error) {
      ctx.ui.notify("图片消息未发送，" + (error instanceof Error ? error.message : String(error)), "error");
      if (!ctx.ui.getEditorText()) ctx.ui.setEditorText(event.text);
      return { action: "handled" };
    }
  });
}

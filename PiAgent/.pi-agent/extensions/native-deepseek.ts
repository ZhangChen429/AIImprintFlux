import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { createRequire } from "node:module";
import { join } from "node:path";
import { readFileSync } from "node:fs";

// Keep the bundled and refreshed NVIDIA catalog, except third-party DeepSeek routes.
export default function (pi: ExtensionAPI) {
  const dir = process.env.PI_CODING_AGENT_DIR || join(process.cwd(), ".pi-agent");
  const load = createRequire(join(dir, "..", "package.json"));
  const { NVIDIA_MODELS } = load("./node_modules/@earendil-works/pi-ai/dist/providers/nvidia.models.js");
  function models() {
    const catalog = new Map<string, any>();
    const add = (model:any) => {
      if (!/deepseek/i.test(model.id)) catalog.set(model.id,model);
    };
    Object.values(NVIDIA_MODELS).forEach(add);
    try {
      const store = JSON.parse(readFileSync(join(dir,"models-store.json"),"utf8"));
      store.nvidia?.models?.forEach(add);
    } catch { /* Catalog can be absent before the initial refresh. */ }
    return [...catalog.values()];
  }
  pi.registerProvider("nvidia",{models:models(),refreshModels:async()=>models()});
}

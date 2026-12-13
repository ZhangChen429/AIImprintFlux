import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ids = [
  "gpt-6.3-astra", "gpt-6.2-sol", "gpt-6.2-astra",
  "gpt-6.1-terra", "gpt-6.1-sol", "gpt-6-astra",
  "gpt-6-sol", "gpt-6-luna", "gpt-5.6-luna"
];

export default function (pi: ExtensionAPI) {
  const dir = process.env.PI_CODING_AGENT_DIR || join(process.cwd(),".pi-agent");
  const read = (name:string) => JSON.parse(readFileSync(join(dir,name),"utf8").replace(/^\uFEFF/,""));
  const config = read("models.json").providers.openai;
  const fallback = read("../config/openai-catalog.json");
  let cached = [];
  try { cached = read("models-store.json").openai?.models ?? []; }
  catch { /* Pi can start before the first catalog refresh. */ }
  const catalog = [...fallback, ...cached, ...config.models];
  const models = ids.map(id=>{
    const model = catalog.findLast(m=>m.id===id && (!m.type || m.type==="chat"));
    if (!model) throw new Error("缺少 OpenAI 模型配置 " + id);
    return {...model,...config.modelOverrides?.[id]};
  });
  // Only narrow chat choices. Preserve non-chat capabilities and built-in OAuth.
  const other = cached.filter((m:any)=>m.type && m.type!=="chat");
  pi.registerProvider("openai",{models:[...models,...other]});
  pi.registerProvider("openai-codex",{models:[]});
}

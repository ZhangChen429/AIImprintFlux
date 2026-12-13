import { readFile } from "node:fs/promises";
import { join } from "node:path";

type Voice = {language:string, name:string, voice_id:string, aliases:string[]};
const key = (s:string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g,"");
const label = (v:Voice) => v.language + " · " + [v.name, ...v.aliases].join(" / ") + " → " + v.voice_id;
function terms(v:Voice) {
  const language = v.language.match(/\((.+)\)/)?.[1] || v.language;
  const prefixes = ["",language,language.replace(/文$/, "语"),v.language];
  return [v.name,...v.aliases].flatMap(n => prefixes.map(p=>key(p+n)));
}

export async function catalog(agent:string):Promise<Voice[]> {
  const file = join(agent,"minimax-voices.json");
  const {voices} = JSON.parse((await readFile(file,"utf8")).replace(/^\uFEFF/,""));
  if (!Array.isArray(voices) || !voices.length) throw new Error("音色库为空，请检查 " + file);
  return voices;
}

export function search(voices:Voice[], query:string) {
  const q=key(query);
  const hits=voices.filter(v=>key(label(v)).includes(q) || terms(v).some(t=>t.includes(q)));
  return hits.length ? hits.slice(0,15).map(label).join("\n") +
    (hits.length>15 ? "\n共 " + hits.length + " 项，请输入更具体的关键词。" : "") : "没有匹配的音色。";
}

export function resolveVoice(voices:Voice[], name:string) {
  const q=key(name);
  const exact=voices.find(v=>v.voice_id===name.trim());
  if (exact) return exact.voice_id;
  const hits=voices.filter(v=>terms(v).includes(q));
  if (hits.length===1) return hits[0].voice_id;
  if (hits.length>1) throw new Error("音色重名，请加上语言或指定 ID。\n"+hits.map(label).join("\n"));
  throw new Error("未找到准确音色，请用 /voices 关键词 查询。\n"+search(voices,name));
}

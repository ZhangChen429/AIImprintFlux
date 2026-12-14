import {readFile,writeFile,rename,rm} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {join} from "node:path";

const fields = {
  seconds: ["自定义音效时长（秒）",1,47,1],
  steps: ["生成步数",1,250,100],
  cfg: ["提示词引导强度",0,30,6],
  seed: ["自定义随机种子（-1 随机）",-1,2147483647,-1],
  ms: ["悬停裁剪长度（毫秒）",10,1000,80],
  db: ["悬停峰值（dBFS）",-60,0,-20],
};
const defaults=Object.fromEntries(Object.entries(fields).map(([key,f])=>[key,f[3]]));
function validate(key,n) {
  const [name,min,max]=fields[key];
  if (!Number.isFinite(n)||n<min||n>max||(!["cfg","db"].includes(key)&&!Number.isInteger(n)))
    throw Error(name+" 请填 "+min+" 到 "+max+ (["cfg","db"].includes(key)?" 的数字":" 的整数"));
}
export async function preferences(agent) {
  const raw=await readFile(join(agent,"game-sfx.json"),"utf8").catch(e=>{
    if(e.code==="ENOENT") return "{}";
    throw e;
  });
  const values={...defaults,...JSON.parse(raw)};
  for(const k of Object.keys(fields)) validate(k,values[k]);
  return values;
}
export async function configure(ui,agent) {
  let draft=await preferences(agent);
  const keys=Object.keys(fields);
  const file=join(agent,"game-sfx.json");
  while(true) {
    const rows=keys.map(k=>fields[k][0]+"  ·  "+draft[k]);
    const choice=await ui.select("Stable Audio Open · Esc 放弃修改",[...rows,"恢复默认值","保存并退出"]);
    if(!choice) return;
    if(choice==="恢复默认值") {draft={...defaults};continue;}
    if(choice==="保存并退出") {
      const tmp=file+"."+randomUUID()+".tmp";
      try {
        await writeFile(tmp,JSON.stringify(draft,null,2)+"\n");
        await rename(tmp,file);
      } finally {await rm(tmp,{force:true});}
      return ui.notify("音效配置已保存，下次生成生效","info");
    }
    const key=keys[rows.indexOf(choice)];
    const [name,min,max]=fields[key];
    const raw=(await ui.input(name+" · "+min+" 至 "+max,String(draft[key])))?.trim();
    if(!raw) continue;
    try {validate(key,Number(raw));draft[key]=Number(raw);}
    catch(e) {ui.notify(e.message,"error");}
  }
}

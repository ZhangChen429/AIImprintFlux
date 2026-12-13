import {join} from "node:path";
import {existsSync} from "node:fs";
import {master} from "./mix.mjs";
import {unlink} from "node:fs/promises";
import {bundle} from "@remotion/bundler";
import {openBrowser,renderMedia,renderStill,selectComposition} from "@remotion/renderer";
import {assets,prepare,output,source,fps,root} from "./audio.mjs";

process.chdir(root);
const inputProps=await prepare(process.argv.includes("--synthesize"));
const browserExecutable=[process.env.REMOTION_BROWSER_EXECUTABLE,
  ...[process.env.ProgramFiles,process.env["ProgramFiles(x86)"],process.env.LOCALAPPDATA].filter(Boolean)
    .flatMap(p=>[join(p,"Google/Chrome/Application/chrome.exe"),join(p,"Microsoft/Edge/Application/msedge.exe")])
].find(p=>p && existsSync(p));
const serveUrl=await bundle({entryPoint:join(source,"Ecs.jsx"),publicDir:assets});
const puppeteerInstance=await openBrowser("chrome",{browserExecutable});
try {
  const shared={serveUrl,puppeteerInstance,inputProps,browserExecutable};
  const composition=await selectComposition({...shared,id:"ECS"});
  if(composition.fps!==fps)throw Error("时间轴帧率不一致");
  console.log("Duration:",composition.durationInFrames/fps);
  if(process.argv.includes("--preview")){
    for(const i of [0,4,6,9,11,13,14]){
      await renderStill({...shared,composition,frame:inputProps.clips[i].start+40,
        output:join(output,"preview-"+i+".png"),scale:0.5,imageFormat:"png"});
    }
  } else {
    let last=-1;
    const temp=join(output,"ecs-"+process.pid+".mp4");
    try {
      await renderMedia({...shared,composition,codec:"h264",muted:true,
        x264Preset:"veryfast",crf:17,concurrency:4,outputLocation:temp,
        onProgress:({progress})=>{const pct=Math.floor(progress*20)*5;
          if(pct>last){console.log("Render",pct+"%");last=pct;}}});
      await master(temp,inputProps);
      console.log(join(output,"ecs.mp4"));
    }finally{await unlink(temp).catch(()=>{});}
  }
} finally {await puppeteerInstance.close({silent:true});}

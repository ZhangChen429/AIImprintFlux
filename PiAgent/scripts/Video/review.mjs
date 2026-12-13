import {execFileSync} from "node:child_process";
import {join} from "node:path";
import {rename,unlink} from "node:fs/promises";
import {prepare,output,binary,fps} from "./audio.mjs";
import {mix} from "./mix.mjs";

const temp=join(output,"review-"+process.pid+".mp3");
const target=join(output,"ecs-review.mp3");
try {
  const props=await prepare(process.argv.includes("--synthesize"));
  const ffmpeg=args=>execFileSync(binary("ffmpeg"),["-v","error",...args],{
    windowsHide:true,maxBuffer:32*1024*1024
  });
  execFileSync(binary("ffmpeg"),["-v","error","-f","s16le","-ar","48000","-ac","1","-i","pipe:0",
    "-c:a","libmp3lame","-b:a","160k",temp],{input:mix(props),windowsHide:true});
  const wave=ffmpeg(["-i",temp,"-f","wav","-c:a","pcm_s16le","-ac","1","-ar","48000","pipe:1"]);
  const decoded=wave.subarray(wave.indexOf("data")+8);
  const stride=96000/fps;
  if(Math.abs(decoded.length-props.durationInFrames*stride)>stride)throw Error("合成音频长度异常");
  for(const [i,c] of props.clips.entries()){
    const chunk=decoded.subarray(c.start*stride,(c.start+c.duration)*stride);
    let energy=0;
    for(let j=0;j<chunk.length;j+=2)energy+=chunk.readInt16LE(j)**2;
    if(Math.sqrt(energy*2/chunk.length)<200)throw Error("第 "+(i+1)+" 轮音量过低");
  }
  await rename(temp,target);
  console.log(target,decoded.length/96000,"seconds",props.clips.length,"rounds");
}catch(e){
  console.error(e.message);
  process.exitCode=1;
}finally{
  await unlink(temp).catch(()=>{});
}

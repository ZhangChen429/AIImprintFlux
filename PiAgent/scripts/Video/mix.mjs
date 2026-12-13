import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {rename,unlink} from "node:fs/promises";
import {assets,binary,fps,output} from "./audio.mjs";

// 48 kHz gives an exact integer number of samples per video frame.
const rate=48000;
const stride=2*rate/fps;
export function mix({clips,durationInFrames}){
  const pcm=Buffer.alloc(durationInFrames*stride);
  for(const clip of clips){
    const wave=execFileSync(binary("ffmpeg"),["-v","error","-i",join(assets,clip.name),
      "-af","loudnorm=I=-19:TP=-2:LRA=7","-ar",String(rate),"-ac","1","-c:a","pcm_s16le","-f","wav","pipe:1"],
      {windowsHide:true,maxBuffer:16*1024*1024});
    const offset=wave.indexOf("data")+8;
    const samples=wave.subarray(offset);
    if(offset<8 || Math.abs(samples.length-clip.duration*stride)>stride*2)
      throw Error("配音长度与时间轴不符 "+clip.name);
    samples.copy(pcm,clip.start*stride,0,clip.duration*stride);
  }
  return pcm;
}

export async function master(video,props){
  const temp=join(output,"mix-"+process.pid+".mp4");
  try {
    execFileSync(binary("ffmpeg"),["-v","error","-y","-i",video,"-f","s16le","-ar",String(rate),"-ac","1","-i","pipe:0",
      "-map","0:v:0","-map","1:a:0","-c:v","copy","-c:a","aac","-b:a","160k","-movflags","+faststart",temp],
      {input:mix(props),windowsHide:true});
    await rename(temp,join(output,"ecs.mp4"));
  }finally{await unlink(temp).catch(()=>{});}
}

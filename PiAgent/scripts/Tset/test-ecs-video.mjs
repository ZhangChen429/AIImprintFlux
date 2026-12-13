import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {binary,output,fps} from "../Video/audio.mjs";

const video=join(output,"ecs.mp4");
const {clips,durationInFrames}=JSON.parse(readFileSync(join(output,"timeline.json")));
const meta=JSON.parse(execFileSync(binary("ffprobe"),["-v","error","-show_streams","-of","json",video],{windowsHide:true}));
const v=meta.streams.find(s=>s.codec_type==="video");
const a=meta.streams.find(s=>s.codec_type==="audio");
assert.equal(v.codec_name,"h264");
assert.equal(a.codec_name,"aac");
assert.equal(v.width,1920);
assert.equal(v.height,1080);
assert.equal(+v.nb_frames,durationInFrames);
assert.ok(Math.abs(+v.duration-Number(a.duration))<1/fps);
const wav=execFileSync(binary("ffmpeg"),["-v","error","-i",video,"-vn","-ac","1","-ar","48000","-c:a","pcm_s16le","-f","wav","pipe:1"],{maxBuffer:20*1024*1024,windowsHide:true});
const pcm=wav.subarray(wav.indexOf("data")+8);
const srt=readFileSync(join(output,"ecs.srt"),"utf8");
assert.equal(clips.length,16);
for (const [i,c] of clips.entries()){
  assert.equal(c.speaker,i%2===0?"女":"男");
  assert.ok(srt.includes(c.text));
  const bytes=pcm.subarray(c.start*4000,(c.start+c.duration)*4000);
  let sum=0;
  for(let j=0;j<bytes.length;j+=2)sum+=bytes.readInt16LE(j)**2;
  assert.ok(Math.sqrt(sum*2/bytes.length)>200,"Silent line "+i);
}
console.log("PASS",v.width,v.height,v.nb_frames,"frames",v.duration,"seconds",a.codec_name,a.sample_rate,"Hz",clips.length,"audible lines");

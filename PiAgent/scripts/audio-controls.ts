import {basename,dirname,join} from "node:path";
import {pathToFileURL} from "node:url";
import {execFile} from "node:child_process";
import {Text,hyperlink,visibleWidth,type TuiMouseEvent} from "@earendil-works/pi-tui";

export function audioControls(root:string,directory:string,audioName:RegExp) {
  let activeFile: string | undefined;
  let player: ReturnType<typeof execFile> | undefined;
  function stopAudio() {
    const previous = player;
    player = undefined;
    activeFile = undefined;
    previous?.kill();
  }
  function playAudio(file:string, report:(message:string)=>void) {
    stopAudio();
    const child = execFile(process.execPath, [join(root,"scripts","MinMaxSpeech","play-speech.mjs"),file],
      {windowsHide:true}, error=>{
        if (player !== child) return;
        player = undefined;
        activeFile = undefined;
        if (error) report("后台播放失败，请检查音频设备和文件格式。文件仍保存在 " + file);
      });
    player = child;
    activeFile = file;
  }

  function audioResult(file:string, message:string, report:(m:string)=>void) {
    if (typeof file!=="string" || dirname(file)!==directory || !audioName.test(basename(file))) return new Text(message,0,0);
    const play = "[▶ 播放]";
    const stop = "[■ 停止]";
    const left = visibleWidth(play)+2;
    const right = left+visibleWidth(stop);
    const label = "打开文件夹";
    const folder = hyperlink(label,pathToFileURL(directory).href);
    const controls = "\x1b[1;96m"+play+"  \x1b[93m"+stop+"\x1b[0m";
    const row = new Text(controls+"    \x1b[4;96m"+folder+"\x1b[24;39m\n"+message,0,0);
    return Object.assign(row,{
      handleMouse(event:TuiMouseEvent) {
        if (event.y!==0 || event.button!=="left" || event.width<right) return;
        const playing = event.x>=0 && event.x<visibleWidth(play);
        const stopping = event.x>=left && event.x<right;
        const opening = process.platform==="win32" && event.x>=right+4 && event.x<right+4+visibleWidth(label);
        if (!playing && !stopping && !opening) return;
        if (event.type==="click") {
          if (opening) execFile("explorer.exe",[directory],{windowsHide:true},error=>{
            if (error && typeof error.code==="string") report("无法打开目录 "+directory);
          });
          else if (playing) playAudio(file,report);
          else if (activeFile===file) stopAudio();
        }
        if (event.type==="press" || event.type==="click") return {handled:true};
      }
    });
  }
  return {audioResult,stopAudio,playAudio,isPlaying:()=>!!player};
}

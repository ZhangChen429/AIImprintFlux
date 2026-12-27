import child from "node:child_process";
import {syncBuiltinESMExports} from "node:module";
import assert from "node:assert/strict";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {loadExtensions} from "../../node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/loader.js";

const root=await mkdtemp(join(tmpdir(),"pi-nano-test-"));
process.env.PI_CODING_AGENT_DIR=join(root,".pi-agent");
process.env.REPLICATE_API_TOKEN="test-only";
process.env.OPENAI_API_KEY="test-openai";
process.env.ARK_API_KEY="test-ark";
const image=Buffer.from("89504e470d0a1a0a","hex");
let requests=[], notices=[], confirm=true, input, title;
globalThis.fetch=async (url,opts)=>{
  const path=new URL(url).pathname;
  requests.push(path);
  if(path==="/v1/predictions"){
    const body=JSON.parse(opts.body);
    assert.equal(body.version,"b3c6afa83895d1d590679c2d8d3efa6ce26647e7a2d760b389ebf1546eb792bd");
    input=body.input;
    return Response.json({id:"fake",status:"succeeded",output:["https://replicate.delivery/example.png"]});
  }
  if(path==="/v1/files") return Response.json({urls:{get:"https://example.invalid/test.png"}});
  if(path==="/v1/models/google/nano-banana-2.1/predictions"){
    input=JSON.parse(opts.body).input;
    return Response.json({id:"fake",status:"succeeded",output:"https://replicate.delivery/example.png"});
  }
  if(path==="/example.png") return new Response(image);
  if(path.endsWith("/images/generations")){
    input=JSON.parse(opts.body);
    return Response.json({data:[{b64_json:image.toString("base64")}]});
  }
  throw Error("Unexpected URL");
};
const choices=[],entries=[],opened=[];
let editor;
const ctx={cwd:root,hasUI:true,ui:{
 notify:(msg)=>notices.push(msg),setStatus(){},confirm:async t=>{title=t;return confirm;},
 select:async (_,options)=>options[choices.shift()],setEditorText:text=>{editor=text;}
}};
try{
 const r=await loadExtensions(["image","chat-images"].map(n=>".pi-agent/extensions/"+n+".ts"),process.cwd());
 assert.deepEqual(r.errors,[]);
 r.runtime.appendEntry=(type,data)=>entries.push({type,data});
 const [ark,chat]=r.extensions;
 const command=args=>ark.commands.get("image").handler(args,ctx);
 const run=args=>command("/nano "+args);
 const tool=ark.tools.get("nano_image").definition;
 assert.deepEqual([...ark.commands.keys()],["image"]);
 for(const [index,key] of ["flash","pro","5.5"].entries()){
   choices.push(0,index);
   await command("");
   assert.equal(editor,"/image /"+key+" ");
 }
 choices.push(1);
 await command("");
 assert.equal(editor,"/image /nano ");
 choices.push(2);
 await command("");
 assert.equal(editor,"/image /openai ");
 choices.push(0,undefined);
 await command("");
 confirm=false;
 choices.push(0,1);
 await command("测试");
 assert.match(title,/doubao-seedream-5.0-pro/);
 await run("生成");
 assert.match(title,/Replicate/);
 assert.deepEqual(requests,[]);
 confirm=true;
 await run("9:16 4K 测试");
 assert.equal(input?.resolution,"4K",notices.at(-1));
 assert.equal(entries.length,1,notices.at(-1));
 const entry=entries[0];
 const component=ark.entryRenderers.get(entry.type)(entry);
 const lines=component.render(42);
 assert.ok(lines.length>=3);
 const event={type:"click",button:"left",width:42,x:1,y:lines.length-1};
 const original=child.execFile;
 child.execFile=(...args)=>opened.push(args);
 syncBuiltinESMExports();
 try {
   component.handleMouse({...event,clickCount:1});
   component.handleMouse({...event,y:0,clickCount:2});
   assert.equal(opened.length,0);
   component.handleMouse({...event,clickCount:2});
   assert.equal(opened.length,1);
   assert.deepEqual(opened[0].slice(0,2),["explorer.exe",[join(root,"output","Nano")]]);
 } finally {child.execFile=original;syncBuiltinESMExports();}
 await writeFile(join(root,"a b.png"),image);
 await run('@"a b.png" 测试');
 assert.equal(input.image_input.length,1,notices.at(-1));
 assert.equal(input.aspect_ratio,"match_input_image");
 const result=await tool.execute("test",{prompt:"图",refs:["a b.png","a b.png"]},undefined,undefined,ctx);
 assert.equal(input.image_input.length,2);
 assert.deepEqual(await readFile(result.details.file),image);
 assert.equal(requests.length,9);
 await run("豆包 测试");
 assert.match(notices.at(-1),/未调用 Replicate/);
 await run("8K test");
 assert.equal(requests.length,9);
 assert.equal(await chat.handlers.get("input")[0]({source:"interactive",text:'/image /nano @"a b.png" test'},ctx),undefined);
 for(const [key,model] of [["flash","doubao-seedream-5.0-flash"],["pro","doubao-seedream-5.0-pro"],["5.5","doubao-seedream-5.5"],["openai","gpt-image-2"]]){
   await command("/"+key+" 图");
   assert.equal(input.model,model);
   assert.equal(entries.at(-1).data.model,model);
   assert.ok(entries.at(-1).data.file.startsWith(join(root,"output","images")));
 }
 choices.push(3);
 await command("");
 assert.equal(editor,"/image /mama ");
 const count=requests.length;
 confirm=false;
 await command("/mama test");
 assert.match(title,/Mama/);
 confirm=true;
 await command('/mama @"a b.png" @"a b.png" test');
 assert.match(notices.at(-1),/最多一张/);
 assert.equal(requests.length,count);
 await command("/mama 9:16 ink drawing");
 assert.equal(input.lora_id,"galverse/mama-v2",notices.at(-1));
 assert.deepEqual([input.width,input.height,input.num_outputs],[720,1280,1]);
 assert.equal(input.image,undefined);
 assert.ok(entries.at(-1).data.file.startsWith(join(root,"output","Mama")));
 assert.ok(ark.entryRenderers.get("image-saved")(entries.at(-1)));
 const mama=ark.tools.get("mama_image").definition;
 const out=await mama.execute("test",{prompt:"anime",ref:"a b.png"},undefined,undefined,ctx);
 assert.ok(input.image);
 assert.equal(input.width,1024);
 assert.deepEqual(await readFile(out.details.file),image);
 console.log("OK: Mama V2 menu, version, single reference, portrait, cancel, save");
 console.log("OK: Pi loader, provider menu, double click, provider isolation, cancel, text, reference upload, multi-image tool, download, validation");
}finally{await rm(root,{recursive:true,force:true})}

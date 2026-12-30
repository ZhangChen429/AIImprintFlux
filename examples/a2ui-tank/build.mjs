import {build} from 'esbuild';
import fs from 'node:fs';
const js=(await build({entryPoints:['app.js'],bundle:true,write:false,minify:true,legalComments:'inline'})).outputFiles[0].text;
fs.writeFileSync('index.html',fs.readFileSync('shell.html','utf8').replace('<!--APP-->',()=>'<script>'+js.replaceAll('</script','<\\/script')+'</script>'));

import { build } from "../../ThreeRT-bike/node_modules/esbuild/lib/main.js"; import { readdirSync } from "node:fs";
const names=readdirSync("mirror/code").filter(f=>/worker-[\w-]{8}\.js$/.test(f));
for(const f of names){const r=await build({entryPoints:["mirror/code/"+f],bundle:true,write:false,minify:true,format:"iife",metafile:true,logLevel:"silent"});
 const top=Object.entries(Object.values(r.metafile.outputs)[0].inputs).sort((a,b)=>b[1].bytesInOutput-a[1].bytesInOutput).slice(0,3).map(([k,v])=>k.split("/").pop()+":"+(v.bytesInOutput/1e3|0)+"k").join(" ");
 console.log((r.outputFiles[0].text.length/1e3|0)+"k",f,top)}

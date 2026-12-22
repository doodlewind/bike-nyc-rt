#!/bin/zsh
# Evaluates code in the running page: tools/js.sh 'code' [shot-name]
cd "$(dirname $0)/../stage"; rm -f cmd.out
print -r -- "${2:+globalThis.__shot='$2';}$1" > cmd.tmp; mv cmd.tmp cmd.js
for i in {1..200}; do [ -f cmd.out ] && break; sleep .1; done; cat cmd.out; echo
if [ -n "$2" ]; then sleep .5; node -e '
const s=require("../../ThreeRT-bike/node_modules/sharp"),fs=require("fs");const [n,w]=process.argv.slice(1);const b=fs.readFileSync(n+".rgba");const W=+w,H=b.length/4/W;s(b,{raw:{width:W,height:H,channels:4}}).removeAlpha().jpeg({quality:88}).toFile(n+".jpg").then(()=>fs.unlinkSync(n+".rgba"))' "$2" "${3:-1920}"; fi

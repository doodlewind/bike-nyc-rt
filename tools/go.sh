#!/bin/zsh
# Build, play for N seconds, take a picture, stop. tools/go.sh seconds shot [build args...]
cd "$(dirname $0)/.."; n=${1:-25}; shot=${2:-shot}; shift 2 2>/dev/null
node tools/build.ts "$@" || exit 1
(tools/run.sh $((n+${MORE:-25})) ${SIZE:-1920x1080} &); sleep $n
tools/js.sh 'JSON.stringify({cover:document.querySelector("#cover")?.textContent,label:document.querySelector("#cover")?.ariaLabel,ui:document.querySelector("#ui")?.textContent?.slice(0,200)})' $shot ${${SIZE:-1920x1080}%x*}
[ -n "$KEEP" ] || touch stage/quit
awk '!s[$0]++' stage/run.log | grep -vE '^[0-9.]+s \{"(level|gpu)' | cut -c1-${WIDE:-420} | tail -n +8 | head -${LINES_:-45}

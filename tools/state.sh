#!/bin/zsh
$(dirname $0)/js.sh '(()=>{const s=__fw.stats(),r=__fw.ctx.rider;return JSON.stringify({t:performance.now()|0,s:r.state,v:+r.speed.toFixed(2),x:r.at.x|0,z:r.at.z|0,w:__fw.waiting(),tw:s.tilesWaiting,ready:__fw.ready,sh:s.shaders,tri:s.triangles,calls:s.calls})})()' "$@"

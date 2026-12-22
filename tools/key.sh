#!/bin/zsh
# Presses keys in the running page: tools/key.sh KeyW [ms]. Held for ms (0 = until released by `up`).
c=$1; ms=${2:-80}
$(dirname $0)/js.sh "(()=>{const c='$c',k={Space:' ',Enter:'Enter'}[c]??(c.startsWith('Key')?c.slice(3).toLowerCase():c),f=t=>(document.activeElement??document.body).dispatchEvent(new KeyboardEvent(t,{code:c,key:k,bubbles:true,cancelable:true}));f('keydown');setTimeout(()=>f('keyup'),$ms);return c})()"

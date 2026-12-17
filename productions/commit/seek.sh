#!/usr/bin/env bash
# Same first seek and after non-monotonic jumps. Compare the opaque HUD interior.
set -eo pipefail
source scripts/_common.sh
for i in first jump; do
  list=21.6,24.93,16.99
  if [[ "$i" == jump ]];then list=31.1,16.99,37.3,24.93,21.6;fi
  node scripts/render.mjs --song 05-git-story --w 960 --h 540 --frames "$list" --stillType png --outdir "work/$i" >"work/$i.log"
done
"$PY" - <<'PY'
from PIL import Image
import numpy as np
for t,x,y in [(16.99,480,354),(21.60,480,354),(24.93,682,254)]:
    a,b=[np.array(Image.open(f'work/{d}/still_{t:.2f}.png').convert('RGB'),dtype=int) for d in ['first','jump']]
    diff=abs(a-b)
    print(t,'full mean abs RGB',diff.mean(),'HUD max',diff[y-46:y+46,x-189:x+189].max())
    assert diff.mean()<1
    assert diff[y-46:y+46,x-189:x+189].mean()<.25
PY

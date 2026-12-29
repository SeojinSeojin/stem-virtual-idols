#!/usr/bin/env bash
# Native beauty checks and thumbnail candidates after preview review.
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
song=03-memoryleak
dest=output/$song/beauty
(cd src/web && node build.mjs)
motion_gate "$song"
render_still() {
  node scripts/render.mjs --song "$song" --w 3840 --h 2160 --outdir "$dest" --quality hq --stillType png "$@"
}
render_still --frames 1.5,5.4 --noHud --prefix portrait
render_still --frames 20.78 --noHud --prefix farewell --cam '{"target":"group:1.245","dist":1.98,"el":4,"az":3,"fov":32}'
render_still --frames 7.08 --noHud --prefix garden --cam '{"target":"group:1.36","dist":1.75,"el":4,"az":-3,"fov":31}'
render_still --frames 37.17 --prefix leak

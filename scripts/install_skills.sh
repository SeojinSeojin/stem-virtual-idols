#!/usr/bin/env bash
# Restore the approved external Agent Skills at pinned commits into the project (docs/EXTERNAL_SKILLS.md).
#   scripts/install_skills.sh
# - project-local: .claude/skills/<name> (Claude Code); .agents/skills -> same folder (Codex/other agents)
# - only allow-listed skill folders are copied; repo-level hooks/CI/scripts are never installed or run
# - nothing from these repos is executed by this script
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
DEST="$ROOT/.claude/skills"; mkdir -p "$DEST"
CACHE="$ROOT/.cache/skills"; mkdir -p "$CACHE"
# repo | commit | space-separated "src_path:name" pairs
SKILLS=(
  "win4r/video-director|4ea7a14f5ef164587c39447387d270cd56a5c88b|video-director:video-director"
  "CloudAI-X/threejs-skills|0e181866f095b5f06d005133876e926515390d95|skills/threejs-animation:threejs-animation skills/threejs-lighting:threejs-lighting skills/threejs-materials:threejs-materials skills/threejs-shaders:threejs-shaders skills/threejs-postprocessing:threejs-postprocessing skills/threejs-geometry:threejs-geometry skills/threejs-performance:threejs-performance"
  "gitethanwoo/video-editing|8b633c2d698410e523f95335aa6433766264cc7f|skills/video-editing:video-editing skills/analyze-video-editing:analyze-video-editing"
  "AustinZ21/cinematic-skills|0e5b3fe575740cd022d9ffdec7b7568684c885a5|skills/shot-director:shot-director"
  "fal-ai-community/skills|ca79376d624d244e601f9182fa80b5bf66efec9c|skills/cinematography:cinematography-reference"
  "scenario-labs/skills|0a105d211a153584e697583b1f33d3562bcd6ab9|skills/dcc/blender/scenario-blender-animation:animation-principles-blender skills/dcc/blender/scenario-blender-rigging:rigging-principles-blender skills/scenario-storyboards:storyboard-principles"
  # 2026-12-08 BOMI pipeline experiment (docs/EXTERNAL_SKILLS.md): Blender lookdev/shading/hair/export references
  "scenario-labs/skills|65cdc363ac004173c644c0758265946c1fcdef22|skills/dcc/blender/scenario-blender-lighting-rendering:lighting-rendering-blender skills/dcc/blender/scenario-blender-texturing-shading:texturing-shading-blender skills/dcc/blender/scenario-blender-expert:blender-expert skills/dcc/blender/scenario-blender-hair:hair-blender skills/dcc/blender/scenario-blender-export:export-blender"
  # EL4CTEO blender-skills target Blender 5.2 LTS+ (local .tools/blender5); its plugin/CLI installer is not used
  # majidmanzarpour blender-game-skills (MIT): gated, render-evidence character/asset workflow; its npx installer is not used
  "majidmanzarpour/blender-game-skills|f5a1a73aad4a75911185df76dcafd60b1a506c6d|skills/blender-image-to-3d:blender-image-to-3d"
  "EL4CTEO/blender-skills|6a3a46fe136f07a00f27ac961d6cb3762057e7a0|skills/blender-core:blender-core skills/blender-stylized-npr:blender-stylized-npr skills/blender-lighting-lookdev:blender-lighting-lookdev skills/blender-rendering:blender-rendering skills/blender-facial-shapekeys:blender-facial-shapekeys skills/blender-hair-grooming:blender-hair-grooming skills/blender-animation:blender-animation skills/blender-export-pipelines:blender-export-pipelines skills/blender-asset-qa:blender-asset-qa"
)
for entry in "${SKILLS[@]}"; do
  IFS='|' read -r repo commit pairs <<< "$entry"
  dir="$CACHE/$(echo "$repo" | tr '/' '_')"
  if [ ! -d "$dir/.git" ]; then git clone -q "https://github.com/$repo.git" "$dir"; fi
  git -C "$dir" fetch -q origin "$commit" 2>/dev/null || git -C "$dir" fetch -q origin
  git -C "$dir" -c advice.detachedHead=false checkout -q "$commit"
  [ "$(git -C "$dir" rev-parse HEAD)" = "$commit" ] || { echo "commit mismatch for $repo"; exit 1; }
  for pair in $pairs; do
    src="${pair%%:*}"; name="${pair##*:}"
    rm -rf "$DEST/$name.tmp"; cp -r "$dir/$src" "$DEST/$name.tmp"
    cp "$dir/LICENSE" "$DEST/$name.tmp/LICENSE.upstream" 2>/dev/null || true
    printf 'source: https://github.com/%s/tree/%s/%s\nlicense: see LICENSE.upstream\n' "$repo" "$commit" "$src" > "$DEST/$name.tmp/PINNED.txt"
    rm -rf "$DEST/$name" && mv "$DEST/$name.tmp" "$DEST/$name"
    log "installed $name @ ${commit:0:10}"
  done
done
mkdir -p "$ROOT/.agents"; ln -sfn ../.claude/skills "$ROOT/.agents/skills"
log "skills installed into .claude/skills (also .agents/skills)"

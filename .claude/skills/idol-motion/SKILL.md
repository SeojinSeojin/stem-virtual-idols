---
name: idol-motion
description: Physical validity for STEM POP idol animation. Use for any choreography, partner contact (hand-holding, hugs, leans, eye contact), stairs/ground or pre-render check; detects and auto-corrects body penetration, impossible joints, hair clipping, foot float/slide/sink, gaze.
compatibility: three 0.170.0, three-vrm 3.3.3, Node 22 (.tools/node)
---
1. Author partner moments as storyboard `interactions`: references/primitives.md
2. Validate, no rendering: `node scripts/motion_qa.mjs --song <song>` (exit 0 pass, 1 blocking, 2 setup). Act on the printed ranges only; details sit in output/<song>/motion_qa/.
3. Fix what the suggestion names, or set `"motion": {"fix": true}` for auto-correction, then re-run (cached).
4. Look: `--stills N`, `--compare`, `--preview`.
5. The render scripts gate on step 2. Waivers need the owner: references/workflow.md

Never loosen a tolerance without `node scripts/motion_bench.mjs` and a note in references/thresholds.md.

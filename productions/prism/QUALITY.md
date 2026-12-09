# PRISM render quality

PRISM uses the original master track at 30 fps for a 1,020-frame edit. Landscape and vertical use separate camera settings, blocking and target heights. Both use the project's native HQ face render path with eight-sample MSAA, alpha-to-coverage, anisotropic filtering, selective bloom and deep face focus. The renderer uses the bloom-only texture for PRISM to avoid an offset dark silhouette around performers. No source model or wardrobe file was edited.

## Benchmark

The L40S rendered the eye, shared-mirror and hero benchmark windows at 1.06, 1.11 and 1.11 frames per second, respectively, including warm-up and output finalization. Chrome reported native drawing buffers of 3840 × 2160 and 2160 × 3840. The native YUL iris crop retained the iris rings and lashes under the bangs. The final encode uses x264 CRF 14, slow preset, animation tune, yuv420p and BT.709 limited range. Chunks are concatenated by stream copy and the video is stream-copied during audio muxing. The only audio conversion is the AAC delivery encode of the original 48 kHz mix.

## Review decisions

- Portrait checks covered all four restored base models from front and three-quarter views, with full-body wardrobe samples. The first SEOL studio run lost its WebGL context. The archived portraits come from a successful rerun.
- The first complete previews showed a seated skirt exposure in the group sofa shot, a stale spring pose at a cut, and shoulder flags in the mirror preparation shots. Production moved SEOL and BOMI behind the sofa, initialized hair springs against the incoming bones, and moved the hair gesture in front of the shoulder.
- HAEON's collar close-up exposed skin through the approved jacket during the gesture. The final cut uses eye contact and a slight smile. Standing male poses use a forward elbow bend and open resting fingers to keep the sleeves clear.
- The pair shots emphasize eye contact, shoulder proximity, sitting and walking. The girls share a mirror and use matching peace signs. An encircling back hug and linked-arm walk were omitted in favor of the rendered paired poses.
- The green-pixel coverage scanner also counts SEOL's emerald iris. In full-body and hero frames it sees the intended opaque dance shorts in the crystalline wardrobe. Coverage conclusions require comparison with the normal-color frames.

## Tools used

The pinned video-director and shot-director guidance informed the single motivated camera move per shot and the cut and motion sheets. The cinematography reference informed portrait and profile staging. The animation and rigging references informed planted-foot marks, constrained elbows, small keys and sequential reviews. Three.js references informed the light rigs, physically based materials, actual mirror reflections and selective bloom. The pinned Blender references from EL4CTEO, Scenario and majidmanzarpour were reviewed as craft references. The production stayed in Three.js and VRM, using the existing hinge solver and face rig. No external mocap, Blender export, paid media service or audio generation was used.

The harmonically recurring hook and phrase positions were measured from [the original mix](AUDIO.md). Instrument identification and listening-based validation remain unverified. Motion review used sampled frame strips and cut-boundary frames.

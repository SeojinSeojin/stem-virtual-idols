# Workflow, CLI and gate

- `node scripts/motion_qa.mjs --song S [--start a --end b] [--fix 0|1] [--stills N] [--compare] [--preview] [--strict] [--json] [--nocache]`
  evaluates every frame at the song fps (plus swept sub-samples for fast limbs) through the real renderer pose
  path, without rendering images (about 25 ms/frame for 2 members). The cache key hashes the bundle, storyboard,
  cast, assets and config. Outputs: `report.json` (ranges with time/frame, ids, regions, type, severity,
  value/tolerance, suggestion, resolved flag), `frames.jsonl` (per-frame log), `summary.txt`. With
  `--stills`/`--compare`/`--preview`, it adds debug stills, broken-vs-fixed strips and a low-res preview.
- `python3 scripts/motion_qa_stats.py output/S/motion_qa/report.json` reports frames with blocking violations, by type.
- `node scripts/motion_bench.mjs` runs the regression benchmark (all four members, 5 wardrobes, 13 broken cases,
  7 controls, run twice for determinism) and writes `output/motion_bench/summary.md`.
- `node --test tests/motion/*.test.mjs` runs the unit tests (geometry, limits, QA aggregation, NaN handling).
- Render gate (`scripts/_common.sh: motion_gate`): enforced when the storyboard has a `motion` block or
  `MOTION_GATE=1`; report-only otherwise (owner 2026-12-17: existing songs stay report-only, do not enable it for them); `MOTION_GATE=0` skips it. To ship with known violations, the owner
  writes `output/S/motion_qa/WAIVER` with `key: <report key>` plus a reason line. The key changes with any input,
  so stale waivers stop working.
- `"motion": {"fix": true}` turns on automatic correction (pelvis fit, neck/spine soft limits, wrist/finger soft
  limits, limb push-out, elbow-pole steering, fallback gesture). Corrections are rate-limited per frame, so they
  never snap. Corrected ranges are reported as `auto-fixed`, never hidden.
- Debug render: `node scripts/render.mjs --song S --frames t --motionDebug [--cam '{...}']` (capsules: grey ok,
  gold declared contact, red violation).
- Demo scenes: `python3 src/storyboard/idol_motion_demo.py` writes 90 (fixed), 91 (naive) and the 92-96 bench scenes.

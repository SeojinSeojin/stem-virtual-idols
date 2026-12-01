#!/usr/bin/env bash
# Write output/<song>/provenance.json for the rendered deliverables (PRODUCTION_BIBLE §35.7).
#   scripts/provenance.sh [song] "<review notes>"
source "$(dirname "$0")/_common.sh"
SONG="${1:-01-backpropagation}"; NOTES="${2:-}"
cd "$ROOT"
SRC="songs/$SONG/audio.mp3"; [ -f "$SRC" ] || SRC="songs/$SONG/audio.wav"
"$PY" - "$SONG" "$SRC" "$NOTES" <<'PY'
import hashlib, json, subprocess, sys, os, glob
song, src, notes = sys.argv[1:4]
h = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest() if os.path.exists(p) else None
probe = lambda p: json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,width,height,r_frame_rate:format=duration', '-of', 'json', p], capture_output=True, text=True).stdout or '{}')
out = f'output/{song}'
vids = sorted(glob.glob(f'{out}/full.mp4') + glob.glob(f'{out}/short-0*.mp4') + glob.glob(f'{out}/directors_cut.mp4'))
prov = {
  'git_commit': subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip(),
  'git_dirty': bool(subprocess.run(['git', 'status', '--porcelain', '--untracked-files=no'], capture_output=True, text=True).stdout.strip()),
  'source_audio': {'path': src, 'sha256': h(src)},
  'configs': {p: h(p) for p in [f'songs/{song}/{f}' for f in ['storyboard.json', 'alignment.json', 'translations.json', 'events.json', 'beats.json', 'cast.json', 'highlights.json']]},
  'assets': {p: h(p) for p in sorted(glob.glob('assets/characters/*/model.vrm') + glob.glob('assets/fonts/*.otf'))},
  'renderer_bundle_sha256': h('src/web/dist/bundle.js'),
  'deliverables': {v: {'sha256': h(v), 'probe': probe(v)} for v in vids},
  'review_notes': notes,
}
json.dump(prov, open(f'{out}/provenance.json', 'w'), indent=1)
print(f'wrote {out}/provenance.json ({len(vids)} deliverables)')
PY

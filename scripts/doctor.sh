#!/usr/bin/env bash
# Verify dependencies, hardware acceleration and asset availability.
source "$(dirname "$0")/_common.sh"
set +e
cd "$ROOT"
ok() { printf '  \033[32mOK\033[0m   %s\n' "$*"; }; bad() { printf '  \033[31mFAIL\033[0m %s\n' "$*"; FAILS=$((FAILS+1)); }; FAILS=0
echo "platform: $OS $ARCH  nvidia=$HAS_NVIDIA  cpus=$(getconf _NPROCESSORS_ONLN)"
[ "$HAS_NVIDIA" = 1 ] && nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader | sed 's/^/  gpu: /'
command -v ffmpeg >/dev/null && ok "ffmpeg $(ffmpeg -version | head -1 | cut -d' ' -f3)" || bad "ffmpeg missing"
command -v node >/dev/null && ok "node $(node --version)" || bad "node missing (scripts/setup.sh)"
[ -d src/web/node_modules/three ] && ok "npm deps" || bad "npm deps missing"
[ -f src/web/dist/bundle.js ] && ok "renderer bundle" || bad "bundle missing (cd src/web && node build.mjs)"
"$PY" -c "import torch,demucs,stable_whisper,librosa" 2>/dev/null && ok "python stack ($("$PY" -c 'import torch;print("cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu"))'))" || bad "python stack"
while IFS=$'\t' read -r dest url sum member lic; do [[ -z "$dest" || "$dest" == \#* ]] && continue; [ -f "$dest" ] && ok "$dest" || bad "$dest missing (scripts/download_assets.sh)"; done < assets/manifest.tsv
missing_outfits=$("$PY" -c "import json,os;c=json.load(open('assets/cast.json'));print(' '.join(p for m in c['members'].values() for p in m.get('outfits',{}).values() if not os.path.exists(p)))" 2>/dev/null)
[ -z "$missing_outfits" ] && ok "wardrobe outfits built" || bad "wardrobe outfits missing: $missing_outfits (scripts/build_wardrobe.sh)"
if [ -f assets/checksums.sha256 ]; then scripts/checksums.sh verify >/tmp/stem_ck_$$ 2>&1 && ok "asset checksums (characters, fonts) match assets/checksums.sha256" || { bad "asset checksum mismatch:"; grep -v '^ok' /tmp/stem_ck_$$ | sed 's/^/       /'; }; rm -f /tmp/stem_ck_$$; fi
for s in songs/*/; do
  files=(alignment.json translations.json beats.json storyboard.json)
  if [[ "$s" == songs/03-pvnrt/ ]]; then
    files=(alignment.json subtitles-en.srt subtitles-ko.srt beats.json storyboard.json render-storyboard.json equation-cues.json)
  fi
  for f in "${files[@]}"; do [ -f "$s$f" ] || bad "$s$f missing"; done; [ -f "output/$(basename $s)/cues.json" ] || bad "output/$(basename $s)/cues.json missing"; done
[ -f ~/.cache/whisper/large-v3.pt ] && ok "whisper large-v3" || echo "  note: whisper model not installed (only needed to re-run alignment; rendering does not need it)"
for s in songs/*/; do
  [ -f "$s/lyrics.txt" ] && ok "$s lyrics" || bad "$s lyrics.txt missing"
  if [[ "$s" == songs/03-pvnrt/ ]]; then
    expected=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["audio"]["sha256"])' "${s}storyboard.json")
    [[ -n "$expected" && -f "${s}pvnrt.mp3" && "$(sha256 "${s}pvnrt.mp3")" == "$expected" ]] &&
      ok "${s}pvnrt.mp3 checksum" || bad "${s}pvnrt.mp3 missing or changed"
    continue
  fi
  { [ -f "$s/audio.mp3" ] || [ -f "$s/audio.wav" ]; } && ok "$s audio" || bad "$s audio.mp3/audio.wav missing"
done
echo "WebGL probe (headless Chrome):"
node scripts/gl_probe.mjs || bad "webgl probe failed"
[ $FAILS = 0 ] && echo "doctor: all good" || echo "doctor: $FAILS problem(s)"
exit $FAILS

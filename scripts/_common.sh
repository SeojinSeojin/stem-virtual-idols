# shared helpers (sourced)
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OS="$(uname -s)"; ARCH="$(uname -m)"
HAS_NVIDIA=0; command -v nvidia-smi >/dev/null 2>&1 && nvidia-smi -L >/dev/null 2>&1 && HAS_NVIDIA=1
NODE_VERSION="22.11.0"
NODE_DIR="$ROOT/.tools/node"
export PATH="$NODE_DIR/bin:$PATH"
PY="$ROOT/.venv/bin/python"
sha256() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }
log() { printf '\033[1;36m[stem-pop]\033[0m %s\n' "$*"; }
# Hash render inputs and settings, including assets external to the VRM. The shell wrappers themselves are not
# hashed (fixing a wrapper must not throw away valid renders); callers pass a format tag for encode settings.
render_key() {
  local song="$1" f
  shift
  local -a asset_roots=(assets)
  if [ "$song" = 00-debut ]; then
    asset_roots=(assets/generated/prism assets/fonts)
  fi
  {
    printf '%s\n' "$@"
    for f in scripts/render.mjs scripts/gl_flags.mjs \
      src/web/dist/bundle.js src/web/index.html "songs/$song/storyboard.json" "output/$song/cues.json" \
      "songs/$song/highlights.json" "songs/$song/beats.json" "songs/$song/events.json" \
      "songs/$song/cast.json" "${WAV:-}" assets/cast.json; do
      if [ -f "$f" ]; then printf '%s\n' "$f"; sha256 "$f"; fi
    done
    find "${asset_roots[@]}" -type f -print0 | LC_ALL=C sort -z | while IFS= read -r -d '' f; do
      printf '%s\n' "$f"
      sha256 "$f"
    done
  } | (sha256sum 2>/dev/null || shasum -a 256) | cut -c1-10
}
# Decode each source revision once, keeping the original audio untouched.
ensure_wav() {
  local song="$1" src digest tmp
  src="songs/$song/audio.wav"; [ -f "$src" ] || src="songs/$song/audio.mp3"
  [ -f "$src" ] || { echo "missing songs/$song/audio.mp3 (restore the private archive)"; exit 1; }
  digest="$(sha256 "$src")"
  WAV="work/$song/audio-$digest.wav"
  [ -s "$WAV" ] && return 0
  mkdir -p "work/$song"
  tmp="$(mktemp "work/$song/.audio.XXXXXXXX")"
  if ! ffmpeg -nostdin -v error -y -i "$src" -map 0:a -c:a pcm_s16le -f wav "$tmp"; then
    rm -f "$tmp"
    return 1
  fi
  mv "$tmp" "$WAV"
}
# media_ok FILE W H DURATION [audio]: true if FILE is a complete, fully readable video of W x H whose decoded
# packet count matches DURATION (within one frame), with a complete audio stream when "audio" is given. Packets are
# counted by reading the whole file, so a truncated file fails even when its header (faststart) is intact.
media_ok() {
  local f="$1" w="$2" h="$3" dur="$4" need_audio="${5:-}" info
  [ -s "$f" ] || return 1
  info=$(ffprobe -v error -count_packets -show_entries stream=codec_type,width,height,r_frame_rate,nb_read_packets,duration -of json "$f" </dev/null 2>/dev/null) || return 1
  python3 -c '
import json, sys
from fractions import Fraction
d = json.loads(sys.argv[1]); w, h, dur, need = int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4]), sys.argv[5] == "audio"
v = [s for s in d.get("streams", []) if s.get("codec_type") == "video"]
a = [s for s in d.get("streams", []) if s.get("codec_type") == "audio"]
if len(v) != 1 or v[0].get("width") != w or v[0].get("height") != h: sys.exit(1)
fps = float(Fraction(v[0].get("r_frame_rate", "30/1")))
if abs(int(v[0].get("nb_read_packets", 0)) - round(dur * fps)) > 1: sys.exit(1)
if need:
    if not a: sys.exit(1)
    # AAC: ~46.9 packets/s at 48 kHz (1024 samples each); require the audio to cover the clip
    sr_pk = int(a[0].get("nb_read_packets", 0))
    if sr_pk < 0.9 * dur * 44100 / 1024: sys.exit(1)
sys.exit(0)' "$info" "$w" "$h" "$dur" "$need_audio" </dev/null
}

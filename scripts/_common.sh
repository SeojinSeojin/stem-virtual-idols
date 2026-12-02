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
# Hash render inputs and settings, including assets external to the VRM.
render_key() {
  local song="$1" f
  shift
  {
    printf '%s\n' "$@"
    for f in scripts/render.mjs scripts/gl_flags.mjs scripts/render_full.sh scripts/render_shorts.sh \
      src/web/dist/bundle.js src/web/index.html "songs/$song/storyboard.json" "output/$song/cues.json" \
      "songs/$song/highlights.json" "songs/$song/beats.json" "songs/$song/events.json" \
      "songs/$song/cast.json" "${WAV:-}" assets/cast.json; do
      if [ -f "$f" ]; then printf '%s\n' "$f"; sha256 "$f"; fi
    done
    find assets -type f -print0 | LC_ALL=C sort -z | while IFS= read -r -d '' f; do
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
  if ! ffmpeg -v error -y -i "$src" -map 0:a -c:a pcm_s16le -f wav "$tmp"; then
    rm -f "$tmp"
    return 1
  fi
  mv "$tmp" "$WAV"
}

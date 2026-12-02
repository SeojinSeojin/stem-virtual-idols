#!/usr/bin/env bash
# Install project dependencies (idempotent). Linux (apt) + NVIDIA CUDA, macOS (Homebrew, MPS), CPU fallback.
#   scripts/setup.sh            # system pkgs (if possible), Node, npm deps, Python venv
#   SKIP_SYSTEM=1 scripts/setup.sh   # do not touch system packages
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
log "OS=$OS ARCH=$ARCH NVIDIA=$HAS_NVIDIA"

if [ "${SKIP_SYSTEM:-0}" != 1 ]; then
  if [ "$OS" = Linux ] && command -v apt-get >/dev/null; then
    SUDO=""; [ "$(id -u)" != 0 ] && SUDO="sudo"
    $SUDO apt-get update -qq
    $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ffmpeg python3-venv python3-dev build-essential imagemagick unzip curl \
      fonts-noto-cjk libnss3 libatk-bridge2.0-0 libxkbcommon0 libxcomposite1 libxdamage1 libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libcups2 libxfixes3 libdrm2 \
      "$(apt-cache show libasound2t64 >/dev/null 2>&1 && echo libasound2t64 || echo libasound2)"
  elif [ "$OS" = Darwin ]; then
    command -v brew >/dev/null || { echo "Install Homebrew first: https://brew.sh"; exit 1; }
    brew list ffmpeg >/dev/null 2>&1 || brew install ffmpeg
    brew list imagemagick >/dev/null 2>&1 || brew install imagemagick
    brew list python@3.12 >/dev/null 2>&1 || brew install python@3.12
  fi
fi

# Node.js (pinned, local to repo)
if [ ! -x "$NODE_DIR/bin/node" ] || [ "$("$NODE_DIR/bin/node" --version)" != "v$NODE_VERSION" ]; then
  case "$OS-$ARCH" in
    Linux-x86_64) NA=linux-x64; EXT=tar.xz ;; Linux-aarch64) NA=linux-arm64; EXT=tar.xz ;;
    Darwin-arm64) NA=darwin-arm64; EXT=tar.gz ;; Darwin-x86_64) NA=darwin-x64; EXT=tar.gz ;;
    *) echo "unsupported platform $OS-$ARCH"; exit 1 ;;
  esac
  mkdir -p "$ROOT/.tools" && rm -rf "$NODE_DIR"
  curl -fsSL "https://nodejs.org/dist/v$NODE_VERSION/node-v$NODE_VERSION-$NA.$EXT" -o "$ROOT/.tools/node.$EXT"
  tar -xf "$ROOT/.tools/node.$EXT" -C "$ROOT/.tools" && mv "$ROOT/.tools/node-v$NODE_VERSION-$NA" "$NODE_DIR" && rm "$ROOT/.tools/node.$EXT"
fi
log "node $(node --version)"
(cd src/web && npm ci --no-audit --no-fund)   # pinned by package-lock.json; also fetches Chrome for puppeteer
(cd src/web && node build.mjs)

# Python venv
PYBIN="$(command -v python3.12 || command -v python3)"
[ -x "$PY" ] || "$PYBIN" -m venv "$ROOT/.venv"
"$PY" -m pip install -q --upgrade pip "setuptools==69.5.1" wheel
if ! "$PY" -c "import torch" 2>/dev/null; then
  if [ "$HAS_NVIDIA" = 1 ]; then "$PY" -m pip install -q torch==2.5.1 torchaudio==2.5.1 --index-url https://download.pytorch.org/whl/cu124
  else "$PY" -m pip install -q torch==2.5.1 torchaudio==2.5.1; fi
fi
"$PY" -m pip install -q --no-build-isolation -r requirements.txt
log "python OK: $("$PY" -c 'import torch;print(torch.__version__, "cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu"))')"
log "setup complete. Next: scripts/download_assets.sh && scripts/doctor.sh"

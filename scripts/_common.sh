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

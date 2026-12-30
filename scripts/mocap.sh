#!/usr/bin/env bash
# Offline video -> VRM motion clip (docs/MOTION_CAPTURE.md).
#   scripts/mocap.sh setup                                   # isolated Python environment + pinned models
#   scripts/mocap.sh solve VIDEO --name NAME [--character haeon] [--device auto|gpu|cpu] [--start S --end S]
#   scripts/mocap.sh group VIDEO --name NAME --people 4 --cast yul,seol,bomi,haeon --start S --end S   # several people
#   scripts/mocap.sh compare NAME VIDEO                      # reference | raw | repaired side-by-side video
#   scripts/mocap.sh evaluate | test                         # metric table | synthetic tests
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
MP="$ROOT/.venv-mocap/bin/python"
cmd="${1:-}"; [ $# -gt 0 ] && shift
if [ "$cmd" = setup ]; then
  [ -x "$MP" ] || "$(command -v python3.12 || command -v python3)" -m venv "$ROOT/.venv-mocap"
  "$MP" -m pip install -q -r tools/mocap/requirements.txt
  (cd tools/mocap && "$MP" -c "import extract; [extract.model(m) for m in extract.MODELS]")
  (cd src/web && node build_mocap.mjs)          # review page bundle (dist/ is not in git)
  log "mocap environment ready"; exit 0
fi
[ -x "$MP" ] || { echo "run scripts/mocap.sh setup first"; exit 1; }
source scripts/mocap_env.sh
case "$cmd" in
  group) exec "$MP" tools/mocap/cli.py group "$@" ;;
  solve) exec "$MP" tools/mocap/cli.py solve "$@" ;;
  evaluate) exec "$MP" tools/mocap/evaluate.py "$@" ;;
  test) exec "$MP" tools/mocap/tests/test_mocap.py "$@" ;;
  compare) exec "$MP" tools/mocap/compare.py "$@" ;;
  *) sed -n 2,8p "$0"; exit 1 ;;
esac

#!/usr/bin/env bash
# Mandatory ML models for analysis (downloaded into the standard caches by their libraries):
#   - Demucs htdemucs (~80 MB, MIT)            -> ~/.cache/torch/hub/checkpoints/955717e8-8726e21a.th
#   - Whisper large-v3 (~2.9 GB, MIT)          -> ~/.cache/whisper/large-v3.pt
# Optional large generative models are NOT downloaded (none are used by the current pipeline).
source "$(dirname "$0")/_common.sh"
"$PY" - <<'PY'
import whisper, os
from demucs.pretrained import get_model
get_model("htdemucs"); print("demucs htdemucs ok")
p = os.path.expanduser("~/.cache/whisper/large-v3.pt")
if not os.path.exists(p): whisper._download(whisper._MODELS["large-v3"], os.path.dirname(p), False)
print("whisper large-v3 ok (checksum verified by whisper on download)")
PY

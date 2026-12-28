#!/usr/bin/env python3
"""eye geometry metrics of a HAEON VRM (per eye, mm, head-local): eye-white inner/outer corner heights and the
canthal tilt (outer minus inner, + = upturned), opening height, iris diameter, brow tail height.
  .venv/bin/python experiments/haeon_v2/eye_metrics.py A.vrm [B.vrm ...]"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../tools/idolforge"))
import face_sculpt  # noqa: E402
from glb import GLB  # noqa: E402


def metrics(path):
    F = face_sculpt.Face(GLB(path))
    W = F.Q0[F.vids("EyeWhite")]
    I = F.Q0[F.vids("EyeIris")]
    B = F.Q0[F.vids("FaceBrow")]
    w = W[W[:, 0] > 0]; i = I[I[:, 0] > 0]; b = B[B[:, 0] > 0]
    inner, outer = w[np.argmin(w[:, 0])], w[np.argmax(w[:, 0])]
    mid = w[np.abs(w[:, 0] - w[:, 0].mean()) < 0.004]
    tail = b[b[:, 0] > np.percentile(b[:, 0], 92)]
    return dict(tilt_deg=np.degrees(np.arctan2(outer[1] - inner[1], outer[0] - inner[0])),
                outer_minus_inner_mm=(outer[1] - inner[1]) * 1e3, opening_mm=np.ptp(mid[:, 1]) * 1e3,
                width_mm=np.ptp(w[:, 0]) * 1e3, iris_w_mm=np.ptp(i[:, 0]) * 1e3,
                iris_to_opening=np.ptp(i[:, 0]) / np.ptp(mid[:, 1]), brow_tail_y_mm=tail[:, 1].mean() * 1e3)


if __name__ == "__main__":
    for p in sys.argv[1:]:
        print(f"{os.path.basename(p):24s}", "  ".join(f"{k}={v:.2f}" for k, v in metrics(p).items()))

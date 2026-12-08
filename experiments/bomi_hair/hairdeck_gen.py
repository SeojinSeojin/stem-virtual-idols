#!/usr/bin/env python3
"""HairDeck bridge, step 2 (HairDeck venv, CUDA GPU): hair cards for BOMI from the point-cloud conditions.

  HAIRDECK_ROOT=.tools/hairdeck_ws .tools/hairdeck_venv/bin/python experiments/bomi_hair/hairdeck_gen.py \
      --styles H1 H2 H3 H4 --seeds 0 1 2 3
  -> output/design_exploration/bomi_beauty_redesign/hairdeck/<id>/seed<k>/
       cards.json   HairDeck cards in CHARM's dataset frame (CHARM json: shape, seq rows x y z width thickness nx ny nz)
       cards.glb    HairDeck's own mesh of them (dataset frame, for inspection)
       mesh.npz     V (BOMI glTF coordinates, metres), F, UV (HairDeck card_uv: u across, v root -> tip), card (index
                    per vertex): the input of hairdeck_attach.py
     <id>/gen.json  tool versions, checkpoint, sampler settings, device, card counts, timings

Pipeline (HairDeck code, unchanged): the condition .ply (hairdeck_cond.py) -> hairdeck.encoders.dora.condition_tokens
(Dora-VAE 1.1 tokens [512, 768]) -> hairdeck.testset.pointcloud.sample (the released point-cloud card DiT, Euler 50,
CFG 2, bf16) -> hairdeck.cards.mesh.card_mesh_vf / card_uv. Back to BOMI: x = -X / s, y = (Y + 0.5) / s + y_min,
z = -Z / s (the inverse of hairdeck_cond.py's frame.json).
"""
import argparse
import json
import os
import subprocess
import sys
import time

import numpy as np
import torch

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../.."))
HDREPO = os.path.join(ROOT, ".tools/hair_repos/HairDeck")
sys.path.insert(0, HDREPO)
os.environ.setdefault("HAIRDECK_ROOT", os.path.join(ROOT, ".tools/hairdeck_ws"))

from hairdeck.cards.mesh import card_mesh_vf, card_uv  # noqa: E402
from hairdeck.encoders.dora import condition_tokens  # noqa: E402
from hairdeck.testset import pointcloud  # noqa: E402

HD = os.path.join(ROOT, "output/design_exploration/bomi_beauty_redesign/hairdeck")


def to_bomi(P, f):
    P = np.asarray(P, np.float64)
    y = (P[:, 1] + 0.5 + f["s"] * f["y_min"]) / f["s"]
    return np.stack([-P[:, 0] / f["s"], y, -P[:, 2] / f["s"]], -1)


def mesh_cards(cards, f):
    V, F, UV, C, n = [], [], [], [], 0
    for ci, (seq, sh) in enumerate(cards):
        seq = np.asarray(seq, np.float64)
        if len(seq) < 3 or not np.isfinite(seq).all():
            continue
        v, fc = card_mesh_vf(seq, sh)
        V.append(to_bomi(v, f))
        F.append(fc + n)
        UV.append(card_uv(seq))
        C.append(np.full(len(v), ci))
        n += len(v)
    return dict(V=np.concatenate(V).astype(np.float32), F=np.concatenate(F).astype(np.int64),
                UV=np.concatenate(UV).astype(np.float32), card=np.concatenate(C).astype(np.int32))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--styles", nargs="+", default=["H1", "H2", "H3", "H4"])
    ap.add_argument("--seeds", type=int, nargs="+", default=[0, 1, 2, 3])
    ap.add_argument("--steps", type=int, default=50)
    ap.add_argument("--cfg", type=float, default=2.0)
    a = ap.parse_args()
    assert torch.cuda.is_available(), "HairDeck needs the CUDA GPU (check nvidia-smi)"
    dev = torch.cuda.get_device_name(0)
    f = json.load(open(os.path.join(HD, "frame.json")))
    plys = [os.path.join(HD, "cond", f"{s}.ply") for s in a.styles]
    t0 = time.time()
    cond = condition_tokens("custom", plys=plys, device="cuda")
    t_cond = time.time() - t0
    commit = subprocess.run(["git", "-C", HDREPO, "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
    for si, sid in enumerate(a.styles):
        info = dict(style=sid, hairdeck_commit=commit, torch=torch.__version__, cuda=torch.version.cuda, device=dev,
                    ckpt=pointcloud.CKPT, cond="Dora-VAE 1.1 tokens of " + os.path.relpath(plys[si], ROOT),
                    steps=a.steps, cfg=a.cfg, t_condition_all_styles_s=round(t_cond, 2), seeds={})
        for seed in a.seeds:
            out = os.path.join(HD, sid, f"seed{seed}")
            os.makedirs(out, exist_ok=True)
            t1 = time.time()
            hairs = pointcloud.sample(pointcloud.CKPT, cond, out, seed=seed, steps=a.steps, cfg=a.cfg, idxs=[si])
            dt = time.time() - t1
            cards = hairs[0]
            os.replace(os.path.join(out, "JsonResults", f"{si:03d}.json"), os.path.join(out, "cards.json"))
            g = os.path.join(out, "JsonResults", f"{si:03d}.glb")
            if os.path.exists(g):
                os.replace(g, os.path.join(out, "cards.glb"))
            os.rmdir(os.path.join(out, "JsonResults"))
            m = mesh_cards(cards, f)
            np.savez_compressed(os.path.join(out, "mesh.npz"), **m)
            info["seeds"][seed] = dict(n_cards=len(cards), n_verts=int(len(m["V"])), sample_s=round(dt, 2),
                                       bbox_bomi=[m["V"].min(0).round(3).tolist(), m["V"].max(0).round(3).tolist()],
                                       gpu_mem_peak_mb=int(torch.cuda.max_memory_allocated() / 2**20))
            print(json.dumps({"style": sid, "seed": seed, **info["seeds"][seed]}), flush=True)
        json.dump(info, open(os.path.join(HD, sid, "gen.json"), "w"), indent=1)


if __name__ == "__main__":
    main()

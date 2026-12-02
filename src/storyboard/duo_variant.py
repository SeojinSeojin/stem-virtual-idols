"""Derive a two-member variant of a four-member storyboard (e.g. the boys-only 강화학습: HAEON + YUL).

    python src/storyboard/duo_variant.py songs/00-reinforcementlearning songs/00-reinforcementlearning-boys

The source storyboard must already be finalized (contiguous choreo segments). SCENES assigns, per time range, which
source role each performer plays and how every other role is retargeted (cameras, words, reward particles, gazes,
sung lines). Every range boundary must be a shot cut: the performer teleports there to the source role's position.
"""
import json
import sys
from pathlib import Path

SRC, DST = Path(sys.argv[1]), Path(sys.argv[2])
H, Y = "haeon", "yul"
# (t0, role played by HAEON, role played by YUL); unlisted roles retarget to the performer named in RETARGET
SCENES = [
    (0.0, "bomi", "yul"),        # RL-01..03 station: HAEON explores, YUL exploits
    (5.735, "seol", "yul"),      # RL-04 the counter stops low: HAEON is the one who wonders
    (7.361, "bomi", "haeon"),    # RL-05/06 the failed door; YUL helps him up
    (10.612, "bomi", "seol"),    # RL-07/08 explore 8 + return wave as a centred pair
    (13.886, "haeon", "yul"),    # RL-09 state/action, front row
    (15.534, "bomi", "seol"),    # RL-10 YUL teaches the loop
    (17.16, "haeon", "yul"),     # RL-11 HAEON walks the policy arrows
    (18.785, "bomi", "yul"),     # RL-12 HAEON catches the rewards (return)
    (20.434, "haeon", "yul"),    # RL-13 YUL and gamma; RL-14 value floor
    (23.708, "haeon", "seol"),   # RL-15 YUL reads the value of his tile
    (25.333, "haeon", "yul"),    # RL-16 the stairs, YUL's Q card
    (26.958, "haeon", "bomi"),   # RL-17 Bellman: YUL points at r, HAEON at max Q(s′)
    (28.607, "haeon", "yul"),    # RL-18 backup, YUL's nod
    (30.232, "bomi", "yul"),     # RL-19/20 ε: YUL breaks formation
    (32.96, "seol", "yul"),      # RL-21 HAEON decides (CU)
    (33.506, "seol", "yul"),     # RL-22/23 rooftop: delayed reward, route A vs B
    (36.78, "bomi", "haeon"),    # RL-24/25 HAEON's setback, YUL pulls him up
    (40.031, "seol", "yul"),     # RL-26/27 the vault
    (43.305, "haeon", "yul"),    # RL-28 CU sequence
    (44.93, "bomi", "seol"),     # RL-29/30 return wave, the end
]
# who stands in for a role nobody plays in a range: the performer of the role's partner, else the other boy
PARTNER = {"bomi": "haeon", "haeon": "bomi", "seol": "yul", "yul": "seol"}

sb = json.loads((SRC / "storyboard.json").read_text())
DUR = sb["duration"]
cuts = {round(s["t0"], 3) for s in sb["shots"]}
for t0, _, _ in SCENES[1:]:
    assert round(t0, 3) in cuts, f"scene boundary {t0} is not a cut"


def scene_at(t):
    cur = SCENES[0]
    for sc in SCENES:
        if sc[0] <= t + 1e-6: cur = sc
    return cur


def rmap(t):
    """role -> performer at time t"""
    _, rh, ry = scene_at(t)
    m = {rh: H, ry: Y}
    for role in ("bomi", "seol", "haeon", "yul"):
        if role not in m: m[role] = m.get(PARTNER[role]) or (H if role in ("bomi", "haeon") else Y)
    return m


def remap_spec(spec, t):
    if isinstance(spec, str) and ":" in spec:
        who, part = spec.split(":", 1)
        if who in ("bomi", "seol", "haeon", "yul"): return f"{rmap(t)[who]}:{part}"
    return spec


def pos_at(role, t):
    """approximate (x, z, yaw) of a source role at t from its segments (at / goto targets / yaws)"""
    x = z = None; yaw = 0.0
    st = sb.get("start", {}).get(role)
    if st: x, z = st["pos"]; yaw = st.get("yaw", 0.0)
    for s in sb["choreo"][role]:
        if s["t0"] > t + 1e-6: break
        if "at" in s: x, z = s["at"]
        if "yaw" in s: yaw = s["yaw"]
        if s["move"] == "goto" and s["t1"] <= t + 1e-6:
            to = s["to"][-1] if isinstance(s["to"][0], list) else s["to"]; x, z = to
            if "endYaw" in s: yaw = s["endYaw"]
    return x, z, yaw


# ---- choreography: concatenate the clipped source segments, teleport at every boundary ----
bounds = [sc[0] for sc in SCENES] + [DUR + 1]
cho = {H: [], Y: []}
for i, (t0, rh, ry) in enumerate(SCENES):
    t1 = bounds[i + 1]
    for perf, role in ((H, rh), (Y, ry)):
        first = True
        for s in sb["choreo"][role]:
            if s["t1"] <= t0 + 1e-6 or s["t0"] >= t1 - 1e-6: continue
            n = dict(s); n["t0"] = round(max(s["t0"], t0), 3); n["t1"] = round(min(s["t1"], t1), 3)
            if first and "at" not in n:
                x, z, yaw = pos_at(role, t0); n["at"] = [round(x, 3), round(z, 3)]; n.setdefault("yaw", round(yaw, 4))
            first = False
            if "look" in n: n["look"] = rmap(n["t0"])[n["look"]]
            if n.get("look") == perf: n.pop("look")   # never look at yourself
            cho[perf].append(n)
for perf in cho:
    out = []
    for s in sorted(cho[perf], key=lambda s: s["t0"]):
        if s["t1"] > s["t0"] + 1e-3: out.append(s)
    cho[perf] = out

# ---- cameras, words, events, singers ----
for sh in sb["shots"]:
    sh["cam"]["target"] = remap_spec(sh["cam"]["target"], sh["t0"])
    if sh["cam"].get("to", {}).get("target"): sh["cam"]["to"]["target"] = remap_spec(sh["cam"]["to"]["target"], sh["t0"])
for w in sb["words"]:
    for k in ("at", "from", "to"):
        if k in w: w[k] = remap_spec(w[k], w["t0"])
# the four state labels s₁…s₄ become two
sb["words"] = [w for w in sb["words"] if not (w["text"] in ("s₃", "s₄"))]
for e in sb["swev"]:
    for k in ("at", "to"):
        if k in e: e[k] = remap_spec(e[k], e["t0"])
al = {l["line_id"]: l for l in json.loads((SRC / "alignment.json").read_text())["lines"]}
for lid, who in list(sb["singers"].items()):
    m = rmap(al[int(lid)]["start"])
    sb["singers"][lid] = sorted({m[w] for w in who}, key=[H, Y].index)

start = {perf: dict(zip(("x", "z", "yaw"), pos_at(role, 0.0))) for perf, role in ((H, SCENES[0][1]), (Y, SCENES[0][2]))}
sb["start"] = {k: {"pos": [v["x"], v["z"]], "yaw": v["yaw"]} for k, v in start.items()}
sb["choreo"] = cho
sb["song"] = DST.name
sb["note"] = f"Generated by src/storyboard/duo_variant.py from {SRC.name}/storyboard.json (HAEON + YUL). Re-running overwrites."
tmp = DST / "storyboard.json.tmp"
tmp.write_text(json.dumps(sb, ensure_ascii=False, indent=1))
tmp.replace(DST / "storyboard.json")
print(f"{DST.name}: haeon={len(cho[H])} yul={len(cho[Y])} shots={len(sb['shots'])} words={len(sb['words'])}")

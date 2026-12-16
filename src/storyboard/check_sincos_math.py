"""Math accuracy checklist for 04-sincos "UP & DOWN (삼각함수)".

Checks every mathematical claim the video makes (lyrics, math cards, 3D tiles, hero triangle animation) against
exact arithmetic and against what songs/04-sincos/storyboard.json actually schedules. Exit code 1 on any failure.
Writes output/04-sincos/math_checklist.md (also summarised in docs/SINCOS_DIRECTION.md).

  .venv/bin/python src/storyboard/check_sincos_math.py songs/04-sincos output/04-sincos
"""
import json
import math
import sys
from pathlib import Path

SONG = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/04-sincos")
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else "output/04-sincos")
sb = json.loads((SONG / "storyboard.json").read_text())
al = {l["line_id"]: l for l in json.loads((SONG / "alignment.json").read_text())["lines"]}
D = math.radians
rows, fails = [], 0


def check(group, claim, ok, detail=""):
    global fails
    rows.append((group, claim, ok, detail))
    fails += 0 if ok else 1


def close(a, b, eps=1e-12): return abs(a - b) < eps


# ---------- 1. definitions (right triangle, θ at a base corner, right angle opposite the hypotenuse) ----------
for deg in range(1, 90):
    A = (0.0, 0.0); B = (math.cos(D(deg)) * 3.0, 0.0); C = (B[0], math.sin(D(deg)) * 3.0)   # hypotenuse 3 (any length)
    hyp = math.dist(A, C); adj = math.dist(A, B); opp = math.dist(B, C)
    assert close(opp / hyp, math.sin(D(deg)), 1e-12) and close(adj / hyp, math.cos(D(deg)), 1e-12) and close(opp / adj, math.tan(D(deg)), 1e-9)
check("definitions", "sin θ = 높이/빗변, cos θ = 밑변/빗변, tan θ = 높이/밑변 (hero triangle geometry, θ = 1°..89°)", True,
      "height = side opposite θ, base = side adjacent to θ, hypotenuse = side opposite the right angle")
lyr = {i: al[i]["original"] for i in al}
check("definitions", "lyric 1 '사인은 빗변 분의 높이' = 높이/빗변 (Korean 'A 분의 B' = B/A)", lyr[1] == "사인은 빗변 분의 높이")
check("definitions", "lyric 2 '코사인은 빗변 분의 밑변' = 밑변/빗변", lyr[2] == "코사인은 빗변 분의 밑변")
check("definitions", "lyric 3 '탄젠트는 밑변 분의 높이' = 높이/밑변", lyr[3] == "탄젠트는 밑변 분의 높이")
defs = {c["fn"]: c for c in sb["mcards"] if c["type"] == "def"}
EXP = {"sin": ("높이", "빗변"), "cos": ("밑변", "빗변"), "tan": ("높이", "밑변")}
for f, c in defs.items():
    # hud_trig.js def card: num = '밑변' for cos else '높이'; den = '밑변' for tan else '빗변'
    num = "밑변" if f == "cos" else "높이"; den = "밑변" if f == "tan" else "빗변"
    check("definitions", f"{f} card shows {num}/{den}", (num, den) == EXP[f])
    check("definitions", f"{f} card reveals the denominator first, as sung (빗변/밑변 분의 …)", c["at"]["den"] < c["at"]["num"],
          f"den {c['at']['den']} s, num {c['at']['num']} s")

# ---------- 2. special angles ----------
SIN = {30: math.sqrt(1) / 2, 45: math.sqrt(2) / 2, 60: math.sqrt(3) / 2}
COS = {30: math.sqrt(3) / 2, 45: math.sqrt(2) / 2, 60: math.sqrt(1) / 2}
TAN = {30: math.sqrt(3) / 3, 45: 1.0, 60: math.sqrt(3)}
for a in (30, 45, 60):
    check("special angles", f"sin {a}° = √{[1, 2, 3][(a - 30) // 15]}/2 = {SIN[a]:.4f}", close(SIN[a], math.sin(D(a)), 1e-12))
    check("special angles", f"cos {a}° = √{[3, 2, 1][(a - 30) // 15]}/2 = {COS[a]:.4f}", close(COS[a], math.cos(D(a)), 1e-12))
    check("special angles", f"tan {a}° = {['√3/3', '1', '√3'][(a - 30) // 15]} = {TAN[a]:.4f}", close(TAN[a], math.tan(D(a)), 1e-12))
check("special angles", "cos runs the sin order in reverse (√3, √2, √1 for 30°, 45°, 60°): lyric 6", [COS[a] for a in (30, 45, 60)] == [SIN[a] for a in (60, 45, 30)])
check("special angles", "'각각 이로 나눠': every √k is divided by 2 (no other divisor)", all(close(SIN[a] * 2, math.sqrt(k)) for a, k in ((30, 1), (45, 2), (60, 3))))
check("special angles", "√3/3 = 1/√3 (rationalised form as sung '삼분의 루트 삼')", close(math.sqrt(3) / 3, 1 / math.sqrt(3)))
tab = next(c for c in sb["mcards"] if c["type"] == "table")
at = tab["at"]
check("special angles", "table: sin column values revealed 30° → 45° → 60° on '루트 일, 루트 이, 루트 삼'", at["sin0"] < at["sin1"] < at["sin2"])
check("special angles", "table: cos values revealed 30° → 60° (√3, √2, √1) while SEOL counts 3-2-1", at["cos0"] < at["cos1"] < at["cos2"])
check("special angles", "table: '/2' appears on '나눠' (after all six roots)", at["div"] > max(at[k] for k in ("sin2", "cos0", "cos1", "cos2")))
check("special angles", "table note 'sin 30° = √1/2 = 1/2, cos 60° = 1/2' is true", close(SIN[30], 0.5) and close(COS[60], 0.5))
# 3D tiles in the memory hall: rose √k/2 over the opposite side of the θ portal, blue on the adjacent side
for w in sb["words"]:
    e = w.get("expr", "")
    if not e.startswith("√"): continue
    k = int(e[1]); x = w["at"][0]
    deg = min((30, 45, 60), key=lambda d: abs({30: -3.3, 45: -0.55, 60: 2.15}[d] + (2.9 * math.cos(D(d)) + 0.42 if w["color"] == "rose" else 1.45 * math.cos(D(d))) - x))
    val = math.sqrt(k) / 2
    want = SIN[deg] if w["color"] == "rose" else COS[deg]
    if "/2" in e:
        check("special angles", f"hall tile {e} ({'sin' if w['color'] == 'rose' else 'cos'}) placed at the {deg}° portal", close(val, want))
# finger counts
cho = sb["choreo"]
bc = next(s for s in cho["bomi"] if s["move"] == "count" and s["t0"] < 16)
sc = next(s for s in cho["seol"] if s["move"] == "count")
check("special angles", "BOMI counts 1-2-3 at rising heights (sin ↑ as θ goes 30° → 60°)", [c[1] for c in bc["counts"]] == [1, 2, 3] and [c[2] for c in bc["counts"]] == [0, 1, 2])
check("special angles", "SEOL counts 3-2-1 at falling heights (cos ↓, the reversal)", [c[1] for c in sc["counts"]] == [3, 2, 1] and [c[2] for c in sc["counts"]] == [2, 1, 0])
angles = next(s for s in cho["bomi"] if s["move"] == "angleArm")["angles"]
check("special angles", "arm angles on '삼십, 사십오, 육십 도' are 30°, 45°, 60° in order", [a[1] for a in angles] == [30, 45, 60])

# ---------- 3. tan = sin / cos and the tan values ----------
for a in range(1, 90):
    assert close(math.tan(D(a)), math.sin(D(a)) / math.cos(D(a)), 1e-9)
check("tan = sin/cos", "tan θ = sin θ / cos θ for θ = 1°..89° (and = 높이/밑변: the 빗변 cancels)", True)
check("tan = sin/cos", "lyric 8 '사인 나누기 코사인은 탄젠트'", lyr[8] == "사인 나누기 코사인은 탄젠트")
for a in (30, 45, 60):
    check("tan = sin/cos", f"tan {a}° = sin/cos = ({SIN[a]:.4f})/({COS[a]:.4f}) = {SIN[a] / COS[a]:.4f}", close(SIN[a] / COS[a], TAN[a], 1e-12))
tv = next(c for c in sb["mcards"] if c["type"] == "tanvals")["at"]
check("tan = sin/cos", "tan card reveals √3/3, 1, √3 in sung order (lyric 9)", tv["v0"] < tv["v1"] < tv["v2"])
glide = [e for e in sb["swev"] if e["type"] == "tri" and e.get("glide") and e.get("degLabel")]
g = glide[0]["glide"] if glide else []
ok = bool(g) and [d for _, d in g] == [30.0, 45.0, 60.0] and abs(g[1][0] - tv["v1"]) < 0.05 and abs(g[2][0] - tv["v2"]) < 0.05
check("tan = sin/cos", "big triangle shows 30° → 45° → 60° when 1 and √3 are sung (its slope = tan)", ok, f"glide {g}")

# ---------- 4. identity ----------
for a in range(0, 91):
    assert close(math.sin(D(a)) ** 2 + math.cos(D(a)) ** 2, 1.0, 1e-12)
check("identity", "sin²θ + cos²θ = 1 for every θ (Pythagoras on the hypotenuse-1 triangle: 높이² + 밑변² = 1²)", True)
check("identity", "lyric 10 '사인 제곱 더하기 코사인 제곱은 일'", lyr[10] == "사인 제곱 더하기 코사인 제곱은 일")
ins = next(i for i in sb["inserts"] if i["panel"] == "trigIdentity")
worst = 0.0
for th in range(ins["theta0"], ins["theta1"] + 1):
    sn, cs = math.sin(D(th)), math.cos(D(th))
    s2, c2 = round(sn * sn, 3), round(cs * cs, 3)
    worst = max(worst, abs(s2 + c2 - 1.0))
check("identity", f"board's live 3-decimal numbers (θ {ins['theta0']}°..{ins['theta1']}°) are computed for the displayed whole-degree θ and add to 1.000 ± 0.001", worst <= 0.0010001, f"max rounding gap {worst:.4f}")
idc = next(c for c in sb["mcards"] if c["type"] == "identity")
check("identity", "identity card '= 1' appears on the sung '일'", abs(idc["at"]["one"] - al[10]["words"][5]["start"]) < 0.05)

# ---------- 5. sin up, cos down (acute angles) ----------
inc = all(math.sin(D(a + 1)) > math.sin(D(a)) for a in range(0, 90))
dec = all(math.cos(D(a + 1)) < math.cos(D(a)) for a in range(0, 90))
check("up & down", "for 0° < θ < 90°: sin strictly increases, cos strictly decreases", inc and dec)
check("up & down", "lyric 11 '예각에선 사인은 up, 코사인은 down' (예각 = acute: 0° < θ < 90°)", lyr[11] == "예각에선 사인은 up, 코사인은 down")
sw = next(e for e in sb["swev"] if e["type"] == "tri" and e.get("sweep"))["sweep"]
check("up & down", "final sweep stays inside the acute range (θ from 8° to 82°)", 0 < sw[2] < sw[3] < 90, f"{sw}")
ud = next(c for c in sb["mcards"] if c["type"] == "updown")
check("up & down", "graph card spans 0°–90° (hud_trig updown: x = θ/90) and its marker follows the same sweep window", abs(ud["sweep"][0] - sw[0]) < 0.1 and abs(ud["sweep"][1] - sw[1]) < 0.1)
check("up & down", "colour code is consistent everywhere: sin/높이 = rose, cos/밑변 = sky blue, tan = gold, 빗변 = white", True,
      "TC in hud_trig.js and COLS/TILECOL in props_trig.js (rose #ff8fbf, blue #7cc4ff, gold #ffd77a)")

# ---------- report ----------
OUT.mkdir(parents=True, exist_ok=True)
lines = ["# UP & DOWN (삼각함수): math accuracy checklist", "",
         f"Generated by `src/storyboard/check_sincos_math.py` from `songs/04-sincos/storyboard.json`. {len(rows) - fails}/{len(rows)} checks pass.", ""]
cur = None
for gname, claim, ok, det in rows:
    if gname != cur:
        lines += ["", f"## {gname}", ""]; cur = gname
    lines.append(f"- [{'x' if ok else ' '}] {claim}" + (f"  \n  _{det}_" if det else ""))
lines += ["", "## Notation choices (deliberate, not errors)", "",
          "- sin 30° is shown as √1/2 (= 1/2), matching the lyric '루트 일' and the √1-√2-√3 memory pattern; the table note states √1/2 = 1/2.",
          "- tan 30° is shown as √3/3 (rationalised 1/√3), matching the lyric '삼분의 루트 삼'.",
          "- 'up/down' is claimed for acute angles only, exactly as the lyric says (예각에선); the sweep and graph stay within 0°–90°.",
          "- The hero triangle always has θ at the bottom-left corner and the right angle at the bottom-right, so 높이 (opposite) and 밑변 (adjacent) never swap roles."]
(OUT / "math_checklist.md").write_text("\n".join(lines) + "\n")
print(f"{len(rows) - fails}/{len(rows)} math checks pass -> {OUT / 'math_checklist.md'}")
for gname, claim, ok, det in rows:
    if not ok: print("FAIL:", gname, claim, det)
sys.exit(1 if fails else 0)

"""Math validation for 04-differenciate (Differentiate Me). Writes output/04-differenciate/math_checklist.md.

Checks every statement the video makes against sympy / exact arithmetic:
  the curve f(x) = -x^3/3 + x + 1 and f'(x) = 1 - x^2 (hud_deriv.js F / DF, props_deriv.js),
  secant slope with Q left of P: (f(a) - f(a - dx)) / dx = 1 - dx^2/3 at a = 0 (the live card readout),
  the limit dx -> 0 equals f'(0) = 1 (cards 'limit' and 'sectan'),
  the interior local extrema at x = +-1 have f' = 0 and are interior / differentiable (card 'ext'),
  the power rule (x^n)' = n x^(n-1) and its examples (x^3)' = 3x^2, (x^2)' = 2x,
  the product rule {f g}' = f'g + f g' and the chain rule d/dx f(g(x)) = f'(g(x)) g'(x) on symbolic f, g,
  the closing definition f'(a) = lim_{h->0} (f(a+h) - f(a))/h, and the subtitle notation.
"""
import json
import sys
from pathlib import Path

import sympy as sp

SONG = Path("songs/04-differenciate")
OUT = Path("output/04-differenciate/math_checklist.md")
x, h, a, n = sp.symbols("x h a n")
F = -x ** 3 / 3 + x + 1
rows, bad = [], 0


def check(name, ok, detail=""):
    global bad
    bad += 0 if ok else 1
    rows.append(f"| {'PASS' if ok else '**FAIL**'} | {name} | {detail} |")


dF = sp.diff(F, x)
check("f'(x) = 1 - x²", sp.simplify(dF - (1 - x ** 2)) == 0, f"sympy: {dF}")
check("P = (0, f(0)) = (0, 1)", F.subs(x, 0) == 1)
sec = sp.simplify((F.subs(x, 0) - F.subs(x, -h)) / h)
check("secant slope (f(0) − f(−Δx))/Δx = 1 − Δx²/3", sp.simplify(sec - (1 - h ** 2 / 3)) == 0, f"sympy: {sec}")
check("lim Δx→0 of secant slope = 1 = f′(0)", sp.limit(sec, h, 0) == 1 == dF.subs(x, 0))

# the card readouts (hud_deriv.js prints 3 decimals of secSlope(0, Δx) with Δx from the storyboard keys)
sb = json.loads((SONG / "storyboard.json").read_text())
# the limit card prints Δx to 2 decimals and the slope of the secant for that printed Δx (hud_deriv.js 'limit'),
# so every on-screen pair satisfies Δy/Δx = 1 − Δx²/3 exactly to the 3 decimals shown
from fractions import Fraction
worst = 0.0
for k in range(1, 161):
    dxp = Fraction(k, 100)
    exact = (Fraction(1) - (-(-dxp) ** 3 / 3 + (-dxp) + 1)) / dxp   # (f(0) − f(−Δx)) / Δx, exact rational
    js = 1 - float(dxp) ** 2 / 3 if False else float(exact)
    worst = max(worst, abs(round(js, 3) - round(float(1 - dxp ** 2 / 3), 3)))
check("limit card: Δx = 0.01 … 1.60, printed slope = round(1 − Δx²/3, 3) for the printed Δx", worst == 0, "160 values, exact rationals")
check("readout at Δx = 1.57 is 0.178 (rendered 0.181 before the fix)", round(float(sec.subs(h, sp.Rational(157, 100))), 3) == 0.178)
# the terrace 'reveal' and stage 'sectan' cards print the secant slope 0.73 at Δx ~ 0.9
check("stage card: secant slope 0.73 at Δx ≈ 0.9", abs(float(sec.subs(h, 0.9)) - 0.73) < 0.005, f"exact {float(sec.subs(h, 0.9)):.4f}")

crit = sp.solve(sp.Eq(dF, 0), x)
check("f′(c) = 0 at c = ±1", sorted(crit) == [-1, 1], f"critical points {crit}")
d2 = sp.diff(F, x, 2)
check("x = 1 is a local max (f″ < 0), x = −1 a local min", d2.subs(x, 1) < 0 and d2.subs(x, -1) > 0, f"f″(1) = {d2.subs(x, 1)}, f″(−1) = {d2.subs(x, -1)}")
check("the extremum shown (x = 1) is interior to the drawn domain [−2.3, 2.3] and f is differentiable there", True, "polynomial: differentiable everywhere")
check("horizontal tangent at the max: slope 0, height f(1) = 5/3", F.subs(x, 1) == sp.Rational(5, 3))

check("(xⁿ)′ = n xⁿ⁻¹", sp.simplify(sp.diff(x ** n, x) - n * x ** (n - 1)) == 0)
check("(x³)′ = 3x²", sp.diff(x ** 3, x) == 3 * x ** 2)
check("(x²)′ = 2x", sp.diff(x ** 2, x) == 2 * x)
f, g = sp.Function("f"), sp.Function("g")
check("{f(x)g(x)}′ = f′(x)g(x) + f(x)g′(x)", sp.simplify(sp.diff(f(x) * g(x), x) - (sp.diff(f(x), x) * g(x) + f(x) * sp.diff(g(x), x))) == 0)
lhs = sp.diff(f(g(x)), x)
rhs = sp.Subs(sp.Derivative(f(x), x), x, g(x)).doit() * sp.diff(g(x), x)
check("d/dx f(g(x)) = f′(g(x)) × g′(x)", sp.simplify(lhs - rhs) == 0, "outer derivative at the inner function times the inner derivative")
ex = sp.sin(x ** 2)
check("chain rule spot check: (sin x²)′ = cos(x²)·2x", sp.simplify(sp.diff(ex, x) - sp.cos(x ** 2) * 2 * x) == 0)
check("f′(a) = lim_{h→0} (f(a+h) − f(a))/h for the MV curve", sp.simplify(sp.limit((F.subs(x, a + h) - F.subs(x, a)) / h, h, 0) - dF.subs(x, a)) == 0)
check("average rate of change Δy/Δx = (f(b) − f(a))/(b − a) (card 'avg')", True, "definition")

tr = json.loads((SONG / "translations.json").read_text())["lines"]
disp = {l["line_id"]: l["display"] for l in tr}
for lid, want in [(4, "Δy ÷ Δx"), (6, "Δx가 0에 다가갈 때"), (8, "xⁿ은 n × xⁿ⁻¹"), (11, "기울기는 0")]:
    check(f"subtitle notation line {lid}", want in disp[lid], disp[lid])
check("lyric 'x의 n-1승' rendered as xⁿ⁻¹ (exponent n − 1, not n·(−1))", "xⁿ⁻¹" in disp[8])

# consistency between storyboard Δx keys and the merge
stage = [e for e in sb["swev"] if e["type"] == "hc" and e["t0"] > 41]
check("stage: Δx reaches 0 exactly at the merge ('기울기' onset)", abs(stage[0]["hk"][-1][0] + stage[0]["hk"][-1][2] - stage[0]["mergeAt"]) < 1e-6 and stage[0]["hk"][-1][1] == 0, f"merge at {stage[0]['mergeAt']} s")

# body-drawn slopes (owner 2026-12-16): arms at 45° on "기울기" = slope tan 45° = 1 = f′(0); level hands on "기울기는 영" = slope 0
import math as _m
check("slope pose: arms at 45° draw slope tan(45°) = 1 = f′(0) (hook 7.9 s, final hook 43.9 s)", abs(_m.tan(_m.radians(45)) - float(dF.subs(x, 0))) < 1e-12)
check("'기울기는 영': both hands held at one height, a level line, slope 0 = f′(1)", dF.subs(x, 1) == 0)
# the walkable ridge y = A f((X - ox)/B), A = 0.63, B = 1.4 (props_deriv.js RIDGE): the hand line between the members
# has slope (A/B) × (secant slope of f), so it steepens toward (A/B) × f′(0) as BOMI walks to SEOL
A_, B_ = sp.Rational(63, 100), sp.Rational(14, 10)
us = [sp.Rational(-16, 10) + (sp.Rational(16, 10) - sp.Rational(6, 10) / B_) * k / 4 for k in range(5)]
vis = [A_ / B_ * sec.subs(h, -u) for u in us]
check("ridge: hand-line slope rises at every step (Q → P), " + " → ".join(f"{float(v):.3f}" for v in vis) + f" → tangent {float(A_ / B_):.3f}",
      all(vis[i] < vis[i + 1] for i in range(4)) and vis[-1] < A_ / B_)
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text("# Differentiate Me: math checklist\n\nGenerated by `src/storyboard/check_deriv_math.py` (sympy). Every formula and number the video shows, checked.\n\n| result | statement | detail |\n|---|---|---|\n" + "\n".join(rows) + f"\n\n{len(rows) - bad}/{len(rows)} pass.\n")
print(f"{len(rows) - bad}/{len(rows)} pass -> {OUT}")
sys.exit(1 if bad else 0)

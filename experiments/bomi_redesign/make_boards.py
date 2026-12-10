#!/usr/bin/env python3
"""BOMI beauty redesign boards: comparison board (current + 4 variants x 4 shots) and ranking/recommendation board.
  .venv/bin/python experiments/bomi_redesign/make_boards.py
Scores and notes come from experiments/bomi_redesign/evaluation.json (judged from the rendered stills).
"""
import json
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))
OUT = os.path.join(ROOT, "output/design_exploration/bomi_beauty_redesign")
SHOTS = [("front_cu", "Front close-up"), ("three_quarter_cu", "Three-quarter close-up"), ("waist_up", "Waist-up"), ("full_body", "Full body")]
CURRENT = os.path.join(ROOT, "output/experiments/bomi_pipeline_comparison/A_threejs_baseline")
INK, MUTE, ACC, BG = (45, 32, 42), (118, 102, 110), (168, 108, 72), (250, 246, 241)


def font(sz, w="Bold"):
    return ImageFont.truetype(os.path.join(ROOT, f"assets/fonts/Pretendard-{w}.otf"), sz)


def wrap(d, text, f, width):
    lines, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) > width and cur:
            lines.append(cur)
            cur = w
        else:
            cur = t
    return lines + [cur] if cur else lines


def comparison(R, E):
    cw, ch, lab, gap = 380, 475, 330, 10
    rows = [("current", "Current BOMI", "production look (reference)")] + [(v, f"{v}  {R[v]['name']}", E[v]["tagline"]) for v in R]
    W = lab + len(SHOTS) * (cw + gap) + 20
    H = 120 + len(rows) * (ch + gap) + 20
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.text((24, 22), "BOMI beauty redesign: four directions", font=font(40), fill=INK)
    d.text((24, 74), "Same pose, expression and cameras in every row. Blender 5.2 EEVEE beauty renders (current: production Three.js).", font=font(20, "Medium"), fill=MUTE)
    for c, (_, lbl) in enumerate(SHOTS):
        d.text((lab + c * (cw + gap) + 6, 104 - 4), lbl, font=font(18, "Medium"), fill=MUTE)
    for r, (key, title, sub) in enumerate(rows):
        y = 124 + r * (ch + gap)
        d.text((24, y + 18), title, font=font(30), fill=ACC if key != "current" else MUTE)
        for i, ln in enumerate(wrap(d, sub, font(19, "Medium"), lab - 44)[:8]):
            d.text((24, y + 66 + i * 27), ln, font=font(19, "Medium"), fill=INK)
        for c, (s, _) in enumerate(SHOTS):
            p = os.path.join(CURRENT, {"waist_up": "waist", "full_body": ""}.get(s, s) + ".png") if key == "current" else os.path.join(OUT, key, f"{s}.png")
            if os.path.isfile(p):
                img.paste(Image.open(p).convert("RGB").resize((cw, ch), Image.LANCZOS), (lab + c * (cw + gap), y))
            else:
                d.rectangle([lab + c * (cw + gap), y, lab + c * (cw + gap) + cw, y + ch], fill=(240, 234, 228))
                d.text((lab + c * (cw + gap) + 20, y + ch // 2 - 10), "not in the reference set", font=font(18, "Medium"), fill=MUTE)
    out = os.path.join(OUT, "comparison_board.jpg")
    img.save(out, quality=92)
    return out


def ranking(R, E):
    order = E["ranking"]
    crit = E["criteria"]
    W, H = 2400, 1500
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    win, backup = order[0], order[1]
    # hero: winner front close-up large + waist-up, backup smaller
    hero = Image.open(os.path.join(OUT, win, "front_cu.png")).convert("RGB").resize((720, 900), Image.LANCZOS)
    img.paste(hero, (40, 150))
    img.paste(Image.open(os.path.join(OUT, win, "full_body.png")).convert("RGB").resize((360, 450), Image.LANCZOS), (780, 150))
    img.paste(Image.open(os.path.join(OUT, backup, "front_cu.png")).convert("RGB").resize((360, 450), Image.LANCZOS), (780, 600))
    d.text((40, 30), f"Recommendation: {win} {R[win]['name']}", font=font(52), fill=INK)
    d.text((40, 96), f"Backup: {backup} {R[backup]['name']}.  " + E["headline"], font=font(24, "Medium"), fill=MUTE)
    d.text((40, 1062), f"Winner: {win} {R[win]['name']}", font=font(26), fill=ACC)
    for i, ln in enumerate(wrap(d, E[win]["why"], font(21, "Medium"), 1080)[:5]):
        d.text((40, 1102 + i * 30), ln, font=font(21, "Medium"), fill=INK)
    d.text((780, 1062 - 3), f"Backup: {backup}", font=font(22), fill=ACC)
    # score table
    x0, y0 = 1200, 160
    cols = [x0, x0 + 430] + [x0 + 430 + 175 * k for k in range(1, 5)]
    d.text((x0, y0 - 10), "Scores (1-5, judged from the renders)", font=font(26), fill=INK)
    y = y0 + 40
    d.text((x0, y), "Criterion", font=font(20, "Medium"), fill=MUTE)
    for k, v in enumerate(order):
        d.text((cols[k + 1], y), f"#{k + 1} {v}", font=font(20), fill=ACC if k == 0 else INK)
    y += 40
    for cid, cl in crit:
        d.line([(x0, y - 8), (W - 40, y - 8)], fill=(232, 222, 212), width=1)
        d.text((x0, y), cl, font=font(20, "Medium"), fill=INK)
        for k, v in enumerate(order):
            s = E[v]["scores"][cid]
            d.text((cols[k + 1], y), f"{s:.1f}", font=font(22), fill=INK)
            d.rectangle([cols[k + 1] + 52, y + 9, cols[k + 1] + 52 + int(s * 20), y + 19], fill=ACC if k == 0 else (205, 186, 170))
        y += 44
    d.line([(x0, y - 8), (W - 40, y - 8)], fill=(200, 186, 172), width=2)
    d.text((x0, y), "Total", font=font(22), fill=INK)
    for k, v in enumerate(order):
        d.text((cols[k + 1], y), f"{sum(E[v]['scores'][c] for c, _ in crit):.1f}", font=font(24), fill=ACC if k == 0 else INK)
    y += 70
    d.text((x0, y), "Carry into future character builds", font=font(26), fill=INK)
    y += 44
    for item in E["carry_forward"]:
        for i, ln in enumerate(wrap(d, item, font(20, "Medium"), W - 40 - x0 - 30)):
            d.text((x0 + (0 if i == 0 else 22), y), ("•  " if i == 0 else "") + ln, font=font(20, "Medium"), fill=INK)
            y += 29
        y += 6
    out = os.path.join(OUT, "ranking_board.jpg")
    img.save(out, quality=92)
    return out


if __name__ == "__main__":
    R = json.load(open(os.path.join(HERE, "recipes.json")))["variants"]
    E = json.load(open(os.path.join(HERE, "evaluation.json")))
    print(comparison(R, E))
    print(ranking(R, E))

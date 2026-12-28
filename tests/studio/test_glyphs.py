"""Every letter in the episodes, the edits and the website exists in the display fonts (a missing one would silently change typeface): python3 tests/studio/test_glyphs.py"""
import pathlib, re, sys, yaml
from fontTools.ttLib import TTFont
R = pathlib.Path(__file__).resolve().parents[2]; F = {n: set(TTFont(R/'assets/fonts'/f).getBestCmap()) for n, f in {'han': 'BlackHanSans-Regular.ttf', 'gas': 'GasoekOne-Regular.ttf', 'do': 'DoHyeon-Regular.ttf', 'ser': 'GowunBatang-Bold.ttf', 'pen': 'NanumPenScript-Regular.ttf', 'pre': 'Pretendard-Bold.otf'}.items()}
def words(x): return [x] if isinstance(x, str) else [w for v in (x.values() if isinstance(x, dict) else x if isinstance(x, list) else []) for w in words(v)]
bad = {}
for p in [*(R/'studio/episodes').glob('*/*.yaml'), *(R/'studio/edits').glob('*.yaml'), R/'site/content.yaml', R/'site/src/quiz.js']:
    t = p.read_text(); t = '\n'.join(words({k: v for k, v in yaml.safe_load(t).items() if k not in ('meta', 'sources')})) if p.suffix == '.yaml' else t
    for c in set(re.findall(r'[^\x00-\x7f]', t)):
        m = [n for n in F if ord(c) not in F[n]]
        if m: bad.setdefault((c, ' '.join(m)), []).append(p.stem)
syl = {k: v for k, v in bad.items() if '가' <= k[0] <= '힣'}
for (c, m), f in sorted(bad.items()): print(c, 'not in', m, '|', ', '.join(f[:4]))
sys.exit(1 if syl else 0)

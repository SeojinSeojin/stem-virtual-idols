"""python3 tests/studio/test_analytics.py"""
import pathlib, sys, tempfile, unittest
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2]/'scripts/studio')); import analytics as A
class T(unittest.TestCase):
    def csv(self, s):
        f = tempfile.NamedTemporaryFile('w', suffix='.csv', delete=False, encoding='utf-8'); f.write(s); f.close(); return A.studio_csv(f.name)
    def test_export(self):
        o = self.csv('Content,Video title,Video publish time,Views,Average view duration,Average percentage viewed (%),Stayed to watch (%),Impressions,Impressions click-through rate (%),Subscribers\nTotal,,,99,0:10,50,60,1000,2.5,3\nWDOmxNYT9l0,"a, b",Dec 4,"1,234",0:41,71.5,63.2,"10,001",4.2,5\n')
        self.assertEqual(o, {'WDOmxNYT9l0': {'views': 1234, 'avg_seconds': 41, 'avg_percent': 71.5, 'stayed': 63.2, 'impressions': 10001, 'ctr': 4.2, 'subs': 5}})
    def test_korean_export(self): self.assertEqual(self.csv('콘텐츠,조회수,평균 시청 지속 시간,노출수,노출 클릭률 (%)\nWDOmxNYT9l0,12,1:02,300,3.1\n'), {'WDOmxNYT9l0': {'views': 12, 'avg_seconds': 62, 'impressions': 300, 'ctr': 3.1}})
    def test_wrong_file(self):
        with self.assertRaises(SystemExit): self.csv('a,b\n1,2\n')
    def test_small_samples_say_so(self): self.assertIn('Not enough data', A.verdict(A.compare([{'format': 'chat', 'views': 9000}, {'format': 'code', 'views': 10}], 'format')))
    def test_overlap(self): self.assertIn('overlap', A.verdict(A.compare([{'format': f, 'views': v} for f, L in {'chat': [100, 200, 300, 400, 500], 'code': [90, 210, 310, 390, 450]}.items() for v in L], 'format')))
    def test_clear(self): self.assertIn('hint', A.verdict(A.compare([{'format': f, 'views': v} for f, L in {'chat': [900, 950, 1000, 1100, 1200], 'code': [100, 110, 120, 130, 140]}.items() for v in L], 'format')))
unittest.main()

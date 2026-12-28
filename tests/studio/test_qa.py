"""The video QA tool must notice files that are really broken: python3 tests/studio/test_qa.py (needs ffmpeg)."""
import json, os, pathlib, subprocess, sys, tempfile, unittest
from concurrent.futures import ThreadPoolExecutor
ROOT = pathlib.Path(__file__).resolve().parents[2]; N = 4
UP = ',scale=1080:1920:flags=neighbor'; MOVE = 'testsrc2=s=270x480:r=30' + UP; TONE = 'aevalsrc=0.2*sin(440*2*PI*t)+0.1*sin(97*t*t):s=48000'
CASES = {  # name: (video source, audio source, extra ffmpeg options, change to episode.json, what the report must say; None = passes)
    'good': (MOVE, TONE, [], {}, None),
    'black': (MOVE + ",drawbox=c=black:t=fill:enable='between(t,2,2.6)'", TONE, [], {}, 'black picture 2 to 2.6'),
    'blank': ('color=c=0x3060a0:s=1080x1920:r=30', TONE, [], {}, 'blank picture'),
    'frozen': (MOVE + ",loop=loop=100:size=1:start=15,trim=end=4", TONE, [], {}, 'stands still'),
    'silent': (MOVE, 'anullsrc=r=48000', [], {}, 'silence from 0.0'),
    'nosound': (MOVE, None, [], {}, 'no sound stream'),
    'clipping': (MOVE, 'aevalsrc=1.6*sin(440*2*PI*t):s=48000', [], {}, 'clips'),
    'short': (MOVE, TONE, ['-t', '3'], {}, 'expected'),
    'wide': ('testsrc2=s=1920x1080:r=30', TONE, [], {}, 'not 9:16'),
    'small': ('testsrc2=s=540x960:r=30', TONE, [], {'size': [540, 960]}, 'smaller than 1080p'),
    'nosubs': ('testsrc2=s=270x480:r=30,negate,hflip' + UP, TONE, [], {}, 'no subtitle file'),
    'answers': ('testsrc2=s=270x480:r=30,vflip' + UP, TONE, [], {}, 'text layout: reveal too early'),
}
class QA(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory(); cls.out = pathlib.Path(cls.tmp.name)
        def make(kv):
            n, (v, a, x, ch, _) = kv; d = cls.out/'episodes/test'/n; d.mkdir(parents=True)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', v, *(['-f', 'lavfi', '-i', a] if a else []), '-t', str(N), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '20', '-threads', '2', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', *x, d/f'{n}-t.mp4'], check=True)
            (d/'episode.json').write_text(json.dumps({'id': n, 'format': 'test', 'duration': N, 'frames': N * 30, 'size': [1080, 1920], 'reveals': [3], **ch}))
            if n != 'nosubs': (d/'captions.ko.srt').write_text('1\n00:00:00,500 --> 00:00:02,000\n안녕\n')
        with ThreadPoolExecutor(6) as p: list(p.map(make, CASES.items()))
        (cls.out/'layout_audit.json').write_text(json.dumps({n: {'errors': ['reveal too early'] if n == 'answers' else []} for n in CASES}))
        cls.run_ = subprocess.run([sys.executable, ROOT/'scripts/studio/qa.py', '--jobs', '6'], env={**os.environ, 'STUDIO_OUT': str(cls.out)}, capture_output=True, text=True)
        assert (cls.out/'qa/report.json').exists(), cls.run_.stderr; cls.R = {r['id']: r for r in json.loads((cls.out/'qa/report.json').read_text())}
    @classmethod
    def tearDownClass(cls): cls.tmp.cleanup()
    def test_faults(self):
        for n, c in CASES.items():
            with self.subTest(n):
                said = '; '.join(self.R[n]['errors'] + [w for w in self.R[n]['warnings'] if n in ('frozen', 'clipping')])
                if c[4] is None: self.assertEqual(self.R[n]['errors'], [])
                else: self.assertIn(c[4], said)
    def test_repeats(self): self.assertTrue(any('also appear in' in w for r in self.R.values() for w in r['warnings']))
    def test_exit_code(self): self.assertEqual(self.run_.returncode, 1)
    def test_sheets(self): self.assertEqual(len(list((self.out/'qa/sheets').glob('*.jpg'))), len(CASES))
unittest.main()

#!/usr/bin/env python3
"""YouTube numbers and the experiment log (docs/STUDIO.md, "Analytics"). Reads only; it can never upload or change a video.
  report                      public views of the newest 15 videos, plus everything the sign-in in the environment allows
  report --import FILE.csv    adds a YouTube Studio export (Analytics > Advanced mode > Export), the only source of "viewed vs swiped away"
  report --publish ID VIDEO   writes down that studio video ID went online as YouTube video VIDEO
Output: output/studio/analytics/report.md, data.json, snapshots/. The log is studio/experiments.yaml.
Sign-in: YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN (same names as the publishing workflow). The token made for
publishing has the scope youtube.force-ssl: enough for views and likes. Watch time and subscribers also need yt-analytics.readonly."""
import csv, datetime, json, os, pathlib, re, statistics, sys, urllib.error, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
import yaml
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(os.environ.get('STUDIO_OUT', ROOT/'output/studio')); DIR = OUT/'analytics'
LOG = pathlib.Path(os.environ.get('STUDIO_LOG', ROOT/'studio/experiments.yaml')); CHANNEL = 'UCmbhqw4uTxXoh6LV-K-kd8Q'
METRICS = {  # key: (label, where it can come from)
    'views': ('Views', 'public feed, YouTube Data API'), 'avg_seconds': ('Average view duration (s)', 'YouTube Analytics API'),
    'avg_percent': ('Average percentage viewed', 'YouTube Analytics API'), 'subs': ('Subscribers gained', 'YouTube Analytics API'),
    'impressions': ('Impressions', 'YouTube Studio export (or a Reporting API reach job)'), 'ctr': ('Click-through rate (%)', 'YouTube Studio export (or a Reporting API reach job)'),
    'stayed': ('Shorts: viewed, not swiped away (%)', 'YouTube Studio export only')}
COLUMNS = [('stayed', r'viewed.*(vs|swiped)|stayed to watch|조회함|계속 시청'), ('avg_percent', r'average percentage viewed|평균 조회율'), ('avg_seconds', r'average view duration|평균 시청 지속'), ('ctr', r'click-through|클릭률'), ('impressions', r'^impressions$|^노출수$'), ('subs', r'^subscribers( gained)?$|^구독자( 수)?$'), ('views', r'^views$|^조회수$')]
MIN_VIDEOS, MIN_VIEWS = 5, 500


def get(url, headers=None, data=None):
    r = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None, headers={'User-Agent': 'stem-pop-report', **(headers or {})})
    with urllib.request.urlopen(r, timeout=30) as f: return f.read()


def feed():
    N = {'a': 'http://www.w3.org/2005/Atom', 'y': 'http://www.youtube.com/xml/schemas/2015', 'm': 'http://search.yahoo.com/mrss/'}
    x = ET.fromstring(get(f'https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL}')); o = {}
    for e in x.findall('a:entry', N):
        v = e.find('.//m:statistics', N); o[e.find('y:videoId', N).text] = {'title': e.find('a:title', N).text, 'published': e.find('a:published', N).text[:10], 'views': int(v.get('views')) if v is not None else None}
    return o


def signed_in(ids, notes):
    """Data API numbers for all videos, and Analytics API numbers if the token's scope allows it."""
    K = ['YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET', 'YOUTUBE_REFRESH_TOKEN']
    if not all(os.environ.get(k) for k in K): notes.append('No YouTube sign-in in the environment, so only the public feed was read.'); return {}
    o = {}
    try:
        t = json.loads(get('https://oauth2.googleapis.com/token', data={'client_id': os.environ[K[0]], 'client_secret': os.environ[K[1]], 'refresh_token': os.environ[K[2]], 'grant_type': 'refresh_token'})); H = {'Authorization': 'Bearer ' + t['access_token']}; scope = t.get('scope', '')
        if not ids:
            up = 'UU' + CHANNEL[2:]; page = ''
            while True:
                j = json.loads(get(f'https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId={up}&pageToken={page}', H)); ids += [i['contentDetails']['videoId'] for i in j['items']]; page = j.get('nextPageToken')
                if not page: break
        for k in range(0, len(ids), 50):
            for i in json.loads(get('https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=' + ','.join(ids[k:k + 50]), H))['items']:
                d = re.match(r'PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', i['contentDetails']['duration']); o[i['id']] = {'title': i['snippet']['title'], 'published': i['snippet']['publishedAt'][:10], 'views': int(i['statistics'].get('viewCount', 0)), 'seconds': sum(int(x or 0) * m for x, m in zip(d.groups(), (3600, 60, 1))) if d else None}
        if 'yt-analytics' not in scope: notes.append('The sign-in has no yt-analytics.readonly scope, so watch time, retention and subscribers are unavailable. Make a new refresh token with that extra scope to get them.'); return o
        q = urllib.parse.urlencode({'ids': 'channel==MINE', 'startDate': '2025-01-01', 'endDate': datetime.date.today().isoformat(), 'metrics': 'views,averageViewDuration,averageViewPercentage,subscribersGained', 'dimensions': 'video', 'sort': '-views', 'maxResults': 200})
        for r in json.loads(get('https://youtubeanalytics.googleapis.com/v2/reports?' + q, H)).get('rows', []): o.setdefault(r[0], {}).update(avg_seconds=r[2], avg_percent=round(r[3], 1), subs=r[4])
    except (urllib.error.URLError, KeyError, ValueError) as e: notes.append(f'The signed-in request failed ({type(e).__name__}{" " + str(e.code) if hasattr(e, "code") else ""}); numbers below come from the other sources.')
    return o


def number(s):
    s = str(s).strip().replace(',', '').rstrip('%')
    if re.fullmatch(r'\d+(:\d+){1,2}', s): return sum(int(x) * 60 ** i for i, x in enumerate(reversed(s.split(':'))))
    try: return float(s) if '.' in s else int(s)
    except ValueError: return None


def studio_csv(f):
    """A Studio export: one row per video, first column is the video id. Column names in English or Korean."""
    R = list(csv.reader(open(f, encoding='utf-8-sig'))); head = R[0]; use = {}
    for i, h in enumerate(head):
        k = next((k for k, p in COLUMNS if re.search(p, h.strip(), re.I)), None)
        if k and k not in use.values(): use[i] = k
    o = {r[0]: {k: number(r[i]) for i, k in use.items() if i < len(r) and number(r[i]) is not None} for r in R[1:] if r and re.fullmatch(r'[\w-]{11}', r[0])}
    if not o or not use: raise SystemExit(f'{f}: no video rows found. Export "Content" from YouTube Studio analytics as CSV and use the "Table data" file.')
    return o


def produced():
    """What the studio made: the facts of an experiment that do not need YouTube."""
    o = {}
    for j in sorted([*OUT.glob('episodes/*/*/episode.json'), *OUT.glob('edits/*/episode.json')]):
        e = json.loads(j.read_text()); o[e['id']] = {'format': e['format'], 'hook': e['meta'].get('hook', ''), 'style': e.get('style') or e['format'], 'seconds': round(e['duration'], 1), 'characters': e['cast'], 'title': e['meta']['title']}
    return o


def rows(D):
    return [{'video': k, **v} for k, v in D.items()]


def bucket(s): return None if not s else 'under 20 s' if s < 20 else '20 to 35 s' if s < 35 else '35 to 60 s' if s <= 60 else 'over 60 s'


def compare(R, key, metric='views'):
    G = {}
    for r in R:
        if r.get(key) and r.get(metric) is not None: G.setdefault(r[key], []).append(r[metric])
    return [(k, len(v), statistics.median(v), min(v), max(v), sum(v)) for k, v in sorted(G.items(), key=lambda x: -statistics.median(x[1]))]


def verdict(T):
    """A difference is only worth a sentence with enough videos and views on both sides, and then it is still a hint."""
    ok = [t for t in T if t[1] >= MIN_VIDEOS and t[5] >= MIN_VIEWS]
    if len(ok) < 2: return f'**Not enough data to compare.** At least two groups with {MIN_VIDEOS} videos and {MIN_VIEWS} views each are needed.'
    a, b = ok[0], ok[1]
    if a[2] < 1.5 * max(1, b[2]) or a[3] < b[2]: return 'The groups overlap; no difference can be read from this.'
    return f'"{a[0]}" had a higher median than "{b[0]}" ({a[2]:g} against {b[2]:g}). This is a hint to test on purpose, not proof: topic, date and title differ too.'


def main():
    a = sys.argv[1:]; DIR.mkdir(parents=True, exist_ok=True); (DIR/'snapshots').mkdir(exist_ok=True); notes = []
    log = (yaml.safe_load(LOG.read_text()) if LOG.exists() else None) or {'videos': {}}; P = produced()
    if '--publish' in a:
        i, v = a[a.index('--publish') + 1:][:2]
        if i not in P or not re.fullmatch(r'[\w-]{11}', v): raise SystemExit(f'unknown studio video "{i}" or malformed YouTube id "{v}"')
        log['videos'][v] = {'studio': i, **{k: P[i][k] for k in ('format', 'hook', 'style', 'seconds', 'characters')}, 'published': datetime.date.today().isoformat()}
        LOG.write_text('# Which video tested what. Add studio videos with: scripts/studio.sh report --publish <id> <youtube id>\n' + yaml.safe_dump(log, allow_unicode=True, sort_keys=False)); print('logged', i, v); return
    old = json.loads((DIR/'data.json').read_text()) if (DIR/'data.json').exists() else {}; D = {k: dict(v) for k, v in old.items()}
    try: new = feed()
    except (urllib.error.URLError, ET.ParseError) as e: new = {}; notes.append(f'The public feed could not be read ({type(e).__name__}).')
    for src in (new, signed_in(sorted(set(D) | set(new) | set(log['videos'])) if (D or log['videos']) else [], notes), studio_csv(a[a.index('--import') + 1]) if '--import' in a else {}):
        for k, v in src.items(): D.setdefault(k, {}).update({x: y for x, y in v.items() if y is not None})
    for k, v in log['videos'].items(): D.setdefault(k, {}).update({x: v[x] for x in ('title', 'format', 'style', 'hook', 'seconds', 'characters', 'published') if x in v})
    (DIR/'data.json').write_text(json.dumps(D, ensure_ascii=False, indent=1)); today = datetime.date.today().isoformat(); (DIR/'snapshots'/f'{today}.json').write_text(json.dumps({k: {m: v[m] for m in METRICS if m in v} for k, v in D.items()}))
    R = rows(D)
    for r in R: r['length'] = bucket(r.get('seconds')); r['who'] = ', '.join(r.get('characters') or []) or None
    have = {m: sum(r.get(m) is not None for r in R) for m in METRICS}
    md = [f'# YouTube report, {today}', '', f'{len(R)} videos known, {sum(r.get("views") or 0 for r in R)} views in total.', '', '## What could be measured', '', '| Metric | Videos with a value | Source |', '|---|---|---|', *[f"| {METRICS[m][0]} | {n or 'unavailable'} | {METRICS[m][1]} |" for m, n in have.items()], '', *[f'- {n}' for n in notes], '']
    for title, key in (('By format', 'format'), ('By length', 'length'), ('By members', 'who')):
        T = compare(R, key); md += [f'## {title}', '', '| Group | Videos | Median views | Lowest | Highest |', '|---|---|---|---|---|', *[f'| {k} | {n} | {m:g} | {lo} | {hi} |' for k, n, m, lo, hi, _ in T], '', verdict(T), ''] if T else [f'## {title}', '', 'No published video has this information yet.', '']
    done = {v.get('studio') for v in log['videos'].values()}; md += ['## Videos', '', '| Published | Title | Format | Hook | ' + ' | '.join(METRICS[m][0] for m in METRICS) + ' |', '|---|---|---|---|' + '---|' * len(METRICS), *[f"| {r.get('published', '')} | [{(r.get('title') or r['video']).replace('|', '/')}](https://youtu.be/{r['video']}) | {r.get('format', '')} | {r.get('hook', '')} | " + ' | '.join(str(r.get(m, '')) for m in METRICS) + ' |' for r in sorted(R, key=lambda r: r.get('published', ''), reverse=True)], '', f'## Ready but not published: {len([i for i in P if i not in done])}', '', *[f"- `{i}` {p['format']}, {p['seconds']} s, {', '.join(p['characters'])}: {p['hook']}" for i, p in P.items() if i not in done]]
    (DIR/'report.md').write_text('\n'.join(md) + '\n'); print('\n'.join(md[:16 + len(notes)])); print(f'report: {DIR/"report.md"}')


if __name__ == '__main__': main()

#!/usr/bin/env python3
"""Summarise a motion_qa report.json: frames with an unresolved blocking violation, per type, worst values.
usage: motion_qa_stats.py report.json [report2.json ...]  (prints one JSON object per report)"""
import json, sys, collections
for path in sys.argv[1:]:
    r = json.load(open(path))
    fps = r.get('fps', 30)
    block, warn, fixed = set(), set(), set()
    by = collections.defaultdict(lambda: {'blockFrames': set(), 'worst': 0.0})
    for x in r['ranges']:
        fr = set(range(round(x['t0'] * fps), round(x['t1'] * fps) + 1))
        if x.get('resolved'): fixed |= fr; continue
        (block if x['sev'] == 'block' else warn).update(fr)
        if x['sev'] == 'block':
            k = x['type'] if x['type'] != 'anatomy' else 'anatomy:' + str(x.get('metric'))
            by[k]['blockFrames'] |= fr; by[k]['worst'] = max(by[k]['worst'], abs(x['worst']))
    n = r.get('frames') or 1
    print(json.dumps({'report': path, 'frames': n, 'blockFrames': len(block), 'blockPct': round(100 * len(block) / n, 1),
                      'warnFrames': len(warn - block), 'autoFixedFrames': len(fixed),
                      'byType': {k: {'frames': len(v['blockFrames']), 'worst': round(v['worst'], 3)} for k, v in sorted(by.items(), key=lambda kv: -len(kv[1]['blockFrames']))}}))

# QA: full_v3.mp4

1920x1080 @ 30.000 fps, 141.16 s, audio: True

| level | check | detail |
|---|---|---|
| FAIL | frame 0 | flat or black (mean 1.0, contrast 0.1): thumbnails and muted autoplay show this |
| PASS | single-frame flashes | none |
| WARN | pops | small spikes at [48.8]: intended hits, or glitches/stray transitions? |
| INFO | detected cuts | [5.8, 5.833, 5.867, 5.9, 7.7, 10.9, 10.933, 10.967, 11.0, 11.033, 11.067, 11.733, 11.767, 11.8, 13.667, 15.5, 15.533, 17.767, 20.133, 22.867, 26.167, 28.333, 29.433, 29.467, 30.533, 32.7, 32.733, 33.8, 36.3, 36.333, 37.3, 37.333, 39.467, 41.567, 41.6, 43.7, 44.867, 45.433, 45.467, 49.233, 49.267, 49.3, 51.533, 51.567, 52.467, 55.867, 57.7, 59.6, 59.633, 59.667, 59.7, 60.467, 63.267, 65.9, 68.7, 69.8, 73.8, 73.833, 73.867, 73.9, 73.933, 75.333, 75.367, 75.4, 75.433, 75.467, 75.5, 77.033, 77.067, 78.967, 82.733, 84.6, 84.633, 87.367, 87.4, 88.2, 90.267, 90.3, 92.3, 94.367, 94.467, 96.3, 98.267, 100.833, 105.067, 105.1, 105.133, 105.167, 106.0, 106.933, 107.867, 108.733, 110.6, 112.467, 114.567, 114.6, 115.767, 118.567, 118.6, 119.933, 119.967, 120.0, 122.7, 122.733, 122.767, 122.8, 122.9, 125.2, 127.0, 130.8, 130.833, 133.6, 136.233, 136.267, 136.3, 136.333, 136.367, 136.4, 136.433, 136.467, 136.5] |
| WARN | flat frames | near-uniform frames at [{'from': 140.93, 'to': 141.1}]: blank transition frames? |
| FAIL | loudness | -16.1 LUFS (target -14.0 +/-1), true peak -4.9 dBTP (<= -1.0) |
| INFO | loudest moment | loudest 100 ms at 11.85 s (-9.9 dBFS); is this the payoff? |
| WARN | silence before peak | silences >= 0.4 s below -30.0 dBFS: [{'from': 0.0, 'to': 0.5}, {'from': 140.0, 'to': 141.15}] |

Sheets: output/01-backpropagation/qa/vd_qa_v3/beats_sheet.jpg, output/01-backpropagation/qa/vd_qa_v3/phone_sheet.jpg, output/01-backpropagation/qa/vd_qa_v3/hook_sheet.jpg
Look at all three: numbers catch broken, not bad. The hook sheet is the muted test.

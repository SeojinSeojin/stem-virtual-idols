# PRISM soundtrack timing

The release MP3 decodes to 1,632,000 samples per channel at 48 kHz, exactly 34.000 seconds. The 34.032-second container duration includes MPEG frame overhead. Picture duration is 1,020 frames at 30 fps. Preserve the whole decoded phrase and its tail.

The onset tracker estimates 127.95 BPM. The opening attacks at 0.130, 0.249, 0.369 and 0.489 seconds support a quick subdivision montage. Use timestamped events and nearest-frame rounding. The low-frequency downbeat hypothesis is useful through most of the track. It changes phase in the transition from the 16.852-second beat to 17.999 seconds. The stronger inferred phrase anchors for picture are 2.355, 6.106, 9.838, 14.038, 17.999, 22.200, 25.921 and 31.049 seconds. These are editorial anchors selected from measured beats.

The production cue for the final wordmark is the last isolated detected attack at 33.145 seconds, seven frames after the 32.915 beat estimate. RMS falls to near silence by 33.5 seconds. Hold the cast and wordmark through the decay.

[Audio analysis](audio-analysis.json) preserves beat estimates, candidate downbeats, detected accents and the energy envelope. The automated results establish pulse and attacks. Instrument identification and perceptual verification of the instrumental hook remain open.

# SHORTCUT: original audio

- File: `songs/03-catalyst/audio.mp3` (not in git). MP3, 48 kHz, 40.392 s.
- SHA-256: `c51b88e5f138ccbbdc7c509dec94c8d25b0c3a96a59dfded31439d2156ae6dde`
- Backup: private release `catalyst-shortcut-20261229` in `SeojinSeojin/stem-virtual-idols-artifacts`.

```bash
gh release download catalyst-shortcut-20261229 -R SeojinSeojin/stem-virtual-idols-artifacts -p 03-catalyst.audio.mp3 -O songs/03-catalyst/audio.mp3
echo "c51b88e5f138ccbbdc7c509dec94c8d25b0c3a96a59dfded31439d2156ae6dde  songs/03-catalyst/audio.mp3" | sha256sum -c
```

Never change its pitch, tempo or length, and never add sound effects. Previews carry an AAC encode of this file, nothing else.

Measured: 99.4 BPM, first beat grid in `beats.json`. BOMI sings lines 0-5 and the high note at 26.6-29.5 s, HAEON lines 6-10,
both lines 11-13 (pitch tracking on the separated vocal). No key change was found: the vocal centre stays on E flat, so the
"key change" of the brief is placed at the final chorus, 29.8 s. The sound ends at about 39.95 s.

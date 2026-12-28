# Audio restoration record

- File: `songs/00-reinforcementlearning-beyond-the-maze/audio.mp3` (not in git)
- SHA-256: `1642aacd9f3bafce216014e79d0b178bcc0cf86094026e5f526badcdd54513e6`
- Checked 2026-12-27: matches the checksum required by the assignment and row `song-inputs-new / 00-reinforcementlearning.audio.mp3` in `scripts/release_manifest.tsv`.
- MP3, 48 kHz, 47.544 s. No edit, normalisation, remix, added sound or duration change. In the masters it is decoded and encoded once to AAC 320 kbit/s for the MP4 container.
- Lyrics, alignment, beats, events and translations are copies of the original song's files; the lyrics are identical.

Restore: `scripts/restore_release.sh`, then `cp songs/00-reinforcementlearning/audio.mp3 songs/00-reinforcementlearning-beyond-the-maze/audio.mp3` and compare the SHA-256.

# PRISM recovery

Base source commit is `9fd9b371bc1bd45f1a1a85f1ceff519280b8ec01`, checked against GitHub on December 9, 2026. Use the isolated `production/prism-group-teaser` branch. The worktree on the recovery host is `/home/skim253/prism-group-teaser`.

Run `scripts/prism/restore.sh` from the production checkout after authenticating GitHub CLI. The script opens only the release archives listed in [inputs.tsv](inputs.tsv), verifies archive SHA-256, lists the members, and copies only the approved base models and wardrobe into `assets/generated/prism/`. Each VRM must match the per-file checksum in [the promoted roster](../../assets/checksums.sha256). The official SEOL HairSet 024 and green irises come from the artifact named “candidate” because the base source commit explicitly promoted its contents. HAEON and YUL come from the group final archive, and BOMI comes from her final-production archive. The original MP3 is restored byte-for-byte under `songs/00-debut/`. Its SHA-256 was measured from the private release download because the old release sidecar omits that file.

The original inputs already have private off-host copies at the exact references in the manifest. The restored production copies are read-only. Re-running restoration verifies any existing copies before reuse.

The recovery host has an L40S with driver 580.178.04. The privileged VCL reservation record listed an end of December 10, 2026 at 00:30 Eastern.

The approved base-model front and three-quarter portraits and four sample wardrobe renders were inspected. The first SEOL preview encountered a Chrome context loss and was replaced with a successful rerun. The PRISM scene timeline, animatic, coverage and anatomy review, and final masters have yet to be produced.

"""Serial, bounded retries for the approved MBTI v5 batch only."""
import os
from pathlib import Path
import re
import subprocess
import sys

from publish import load
from youtube import Journal

EPISODES = tuple(f"{n:03}" for n in range(1, 14))
LIMIT_RETRIES = 10
ITEM_RETRIES = 3


def parse(value):
    if value == "mbti-all":
        return 0, dict.fromkeys(EPISODES, 0)
    if value.startswith("mbti-") and value[5:] in EPISODES:
        return 0, {value[5:]: 0}
    if not re.fullmatch(r"mbti-retry-(?:10|[0-9])(?:-[0-9]{3}_[0-3]){1,13}", value):
        raise ValueError("Invalid MBTI retry selector")
    _, _, quota, *parts = value.split("-")
    items = {s[:3]: int(s[-1]) for s in parts}
    if len(items) != len(parts) or not items.keys() <= set(EPISODES):
        raise ValueError("Unexpected or duplicate episode")
    return int(quota), items


def batch(value, public, run):
    quota, items = parse(value)
    todo = [k for k in items if k not in public]
    pending, held = {}, []
    delay = 15
    for i, k in enumerate(todo):
        code = run("mbti-" + k)
        if code == 75:
            # A channel limit affects later episodes. Preserve their individual budgets.
            rest = todo[i:]
            if quota == LIMIT_RETRIES:
                held.extend(rest)
            else:
                quota += 1
                delay = 180
                pending.update((key, items[key]) for key in rest)
            break
        if code:
            if items[k] == ITEM_RETRIES:
                held.append(k)
            else:
                pending[k] = items[k] + 1
    token = ""
    if pending:
        token = f"mbti-retry-{quota}" + "".join(f"-{k}_{n}" for k, n in pending.items())
    return token, delay, held


def main(value):
    parse(value)
    records = Journal().data["videos"]
    public = {e["id"][5:] for e in load("releases.json")["approved"]
              if e.get("format") == "mbti" and e["version"] == 5
              and records.get(e["sha256"], {}).get("upload_status") == "public"}

    def run(key):
        print("Processing", key, flush=True)
        return subprocess.run([sys.executable, str(Path(__file__).with_name("publish.py")),
                               "publish-now", "--only", key]).returncode

    token, minutes, held = batch(value, public, run)
    if held:
        print("::error::Retry budget exhausted for " + ", ".join(held))
    if token:
        print(f"::notice::Waiting {minutes} minutes for {token}")
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            print(f"retry={token}\ndelay={minutes}", file=f)
    return int(bool(held))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))

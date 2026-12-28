#!/usr/bin/env bash
# Quiz Lab entry point: pinned Node, GPU check, fresh bundle, then scripts/quiz.mjs. See docs/QUIZ_LAB.md.
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
source scripts/gpu_env.sh
(cd src/web && node build_quiz.mjs >/dev/null)
exec node --no-warnings scripts/quiz.mjs "$@"

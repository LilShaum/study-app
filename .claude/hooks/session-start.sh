#!/bin/bash
# Gets a Claude Code on the web session ready to work on Arborous: the npm
# dependencies, so the checks run (tsc, eslint, vitest, build), and Playwright,
# so a session can screenshot the app at phone and desktop sizes. Playwright is
# not a dependency of the app; Chromium is already in the image at
# /opt/pw-browsers/chromium, so nothing is downloaded for it.
set -euo pipefail

# What the owner has asked for and is not done yet, in every session's
# context from its first turn (docs/ASKS.md).
# One line per ask, not the whole entries: the full Open list was about
# 35 KB (some 9,000 tokens) in every session's context before a word was
# said, and grows with every ask. Read an ask's full entry, in the owner's
# words, before working on it (the scope-check skill searches ASKS and
# FEEDBACK for the subject, which also finds an ask made more than once).
if [ -f "$CLAUDE_PROJECT_DIR/docs/ASKS.md" ]; then
  echo "Open asks from the owner, one line each, to work before anything new."
  echo "Read the full entry in docs/ASKS.md (their words) before working on one:"
  # Open and Waiting only (parked and done asks are not work). Each entry is
  # one line since the list is built from the asks page (2026-12-20); joining
  # the next line, as before, swallowed every second ask.
  sed -n '/^## Open/,/^## Done/p' "$CLAUDE_PROJECT_DIR/docs/ASKS.md" | sed '/^### Parked/,$d' | awk '
    /^- \*\*/ {
      line = $0
      gsub(/[ \t]+/, " ", line)
      title = line
      if (match(line, /\*\*[^*]+\*\*/)) title = substr(line, RSTART + 2, RLENGTH - 4)
      date = ""
      if (title !~ /20[0-9][0-9]-/ && match(line, /20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]/)) date = " (" substr(line, RSTART, RLENGTH) ")"
      print "- " title date
    }'
fi

# The lessons from past misses, one rule each, so every session starts with
# them (docs/LESSONS.md; read an entry's detail before work it bears on, and
# add one after any correction).
if [ -f "$CLAUDE_PROJECT_DIR/docs/LESSONS.md" ]; then
  echo
  echo "Lessons from past misses (docs/LESSONS.md; add one after any correction):"
  grep -E '^### ' "$CLAUDE_PROJECT_DIR/docs/LESSONS.md" | sed -E 's/^### ([0-9-]+) · Rule: /- /' || true
fi

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR"
# A cloud clone does not know which branch is the default, and /code-review
# then skips the root REVIEW.md. Never holds up or stops the session.
{ GIT_TERMINAL_PROMPT=0 timeout 20 git fetch -q origin main && git remote set-head origin main; } >/dev/null 2>&1 || true
npm install --no-audit --no-fund
# After npm install, which would prune it.
npm install --no-save --no-audit --no-fund playwright@1.56

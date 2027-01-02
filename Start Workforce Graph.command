#!/bin/zsh
# Finder and Terminal entry point for the local demo.
set -eu
cd "${0:A:h}"
url=http://127.0.0.1:8785
if [[ "$(curl --noproxy '*' -fsS --max-time 2 "$url/api/mode" 2>/dev/null || true)" == offline ]]; then
  open "$url/workforce.html"
  exit 0
fi
if lsof -nP -iTCP:8785 -sTCP:LISTEN >/dev/null 2>&1; then
  print -u2 'Port 8785 is occupied by another server. Close it and reopen this launcher.'
  exit 1
fi
if [[ ! -x .venv/bin/gunicorn || ! -r prototype/workforce.sqlite3 ]]; then
  print -u2 'Local runtime or workforce snapshot missing. See Run locally in README.md.'
  exit 1
fi
export ATLAS_DATA_MODE=offline
print "Opening Workforce Graph at $url. Keep this window open during the demo."
(
  for attempt in {1..40}; do
    if [[ "$(curl --noproxy '*' -fsS --max-time 1 "$url/api/mode" 2>/dev/null || true)" == offline ]]; then
      open "$url/workforce.html"
      break
    fi
    sleep 0.25
  done
) &
exec .venv/bin/gunicorn --chdir prototype --bind 127.0.0.1:8785 --threads 8 app:app

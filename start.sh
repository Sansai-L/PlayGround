#!/usr/bin/env bash
set -Eeuo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"

run_timed() {
  /usr/bin/time -p "$@"
}

[[ "$PORT" =~ ^[0-9]+$ ]] || { echo "PORT must be numeric: $PORT" >&2; exit 1; }

if [[ -f package-lock.json ]]; then
  run_timed npm ci --no-audit --no-fund
else
  run_timed npm install --no-audit --no-fund
fi
run_timed npm run build -- --base=./

[[ -f "$PROJECT_DIR/dist/index.html" ]] || { echo 'Build did not create dist/index.html.' >&2; exit 1; }

if [[ -n "${OPENCODE_WEB_DIR:-}" ]]; then
  run_timed mkdir -p "$OPENCODE_WEB_DIR"
  run_timed node -e 'const fs=require("node:fs");const path=require("node:path");const project=process.argv[1];const directory=path.join(project,"dist");fs.writeFileSync(path.join(process.env.OPENCODE_WEB_DIR,"deployment-output.json"),JSON.stringify({project,directory}));' "$PROJECT_DIR"
fi

# Vite preview serves the generated static bundle and remains in the foreground
# for the controller-owned tmux app-server session.
run_timed npm run preview -- --host 0.0.0.0 --port "$PORT" --strictPort

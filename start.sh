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

METADATA_DIR="${OPENCODE_WEB_DIR:-${RUNNER_TEMP:-/home/runner/work/_temp}/omgithub-web}"
run_timed mkdir -p "$METADATA_DIR"
run_timed node -e 'const fs=require("node:fs");const path=require("node:path");const project=process.argv[1];const metadataDir=process.argv[2];const directory=path.resolve(project,"dist");fs.writeFileSync(path.join(metadataDir,"deployment-output.json"),JSON.stringify({project,directory}));' "$PROJECT_DIR" "$METADATA_DIR"

# Vite preview serves the generated static bundle and remains in the foreground
# for the controller-owned tmux app-server session.
run_timed npm run preview -- --host 0.0.0.0 --port "$PORT" --strictPort

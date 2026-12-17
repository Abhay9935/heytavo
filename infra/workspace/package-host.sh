#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
mkdir -p .debug
out=$(mktemp -d "$PWD/.debug/workspace-host-XXXXXX")
cp infra/workspace/{package.json,package-lock.json,start.mjs,check.mjs,verify.mjs,host.env.example,Caddyfile.example,heytavo.service,HOSTING.md} "$out"
cp src/studio/records/schema.sql "$out"
node_modules/.bin/esbuild infra/workspace/gateway.mjs --bundle --packages=external --platform=node --format=esm --outfile="$out/workspace.mjs"
cd "$out"
node --check start.mjs
node --check verify.mjs
node check.mjs workspace.mjs
node check.mjs workspace.mjs --mentor-only
sha256sum *.mjs *.json *.example *.service *.md *.sql > SHA256SUMS
zip -q HeyTavo-Workspace-Backend.zip *.mjs *.json *.example *.service *.md *.sql SHA256SUMS
unzip -tq HeyTavo-Workspace-Backend.zip
echo "$out/HeyTavo-Workspace-Backend.zip"

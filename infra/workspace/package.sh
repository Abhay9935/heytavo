#!/usr/bin/env bash
set -euo pipefail
root=$(git rev-parse --show-toplevel)
cd "$root"
dir=infra/workspace
mkdir -p "$root/.debug"
out=$(mktemp -d "$root/.debug/workspace-cloud-XXXXXX")
cp "$dir"/{package.json,package-lock.json,deploy.sh,startup.sh,README.md,deploy-mentor.sh,check-mentor.sh,Dockerfile.mentor} "$out"
node_modules/.bin/esbuild "$dir/gateway.mjs" --bundle --packages=external --platform=node --format=esm --outfile="$out/workspace.mjs"
node "$dir/check.mjs" "$out/workspace.mjs"
cd "$out"
chmod 0644 workspace.mjs package.json package-lock.json
tar czf - workspace.mjs package.json package-lock.json | base64 -w0 > release.txt
test "$(wc -c < release.txt)" -lt 250000
sha256sum release.txt startup.sh deploy.sh deploy-mentor.sh check-mentor.sh Dockerfile.mentor > SHA256SUMS
bash -n startup.sh
bash -n deploy-mentor.sh
bash -n check-mentor.sh
bash deploy-mentor.sh
bash -n deploy.sh
bash deploy.sh
zip -q HeyTavo-Cloud-Setup.zip README.md deploy.sh startup.sh SHA256SUMS release.txt deploy-mentor.sh check-mentor.sh Dockerfile.mentor
unzip -tq HeyTavo-Cloud-Setup.zip
echo "$out"

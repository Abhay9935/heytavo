#!/usr/bin/env bash
set -euo pipefail

legacy_site='https://devblueprint-ai-abk-1022.web.app'
workbench_site='https://tavoworkbench.web.app'
deep_path='/?screen=project_overview&project=legacy-link-check'
site="${HEY_TAVO_PUBLIC_SITE_URL:-$workbench_site/}"
# The Actions variable value can pick up invisible characters during
# copy-paste; strip them the same way publishedSite() does at build time.
site=$(printf '%s' "$site" | perl -CSD -pe 's/[\x{00A0}\x{200B}-\x{200D}\x{202F}\x{2060}\x{FEFF}]//g; s/^\s+|\s+$//g')
site="${site%/}"
tmp_dir=$(mktemp -d)
trap 'rm -rf "$tmp_dir"' EXIT
expected_entry=$(grep -oE '/assets/index-[A-Za-z0-9_-]+\.js' dist/index.html | head -n 1)

fetch_brand_page() {
  local url="$1"
  local output="$2"
  local entry="${3:-}"
  local http_result
  for attempt in {1..10}; do
    if http_result=$(curl --silent --show-error --fail --location --max-time 15 --output "$output" --write-out '%{http_code} %{url_effective}' "$url") &&
      grep -q '<title>HeyTavo' "$output" &&
      { [[ -z "$entry" ]] || grep -Fq "$entry" "$output"; }; then
      printf '::notice title=Verified HeyTavo HTTPS::%s → %s\n' "$url" "$http_result"
      return 0
    fi
    sleep 5
  done
  printf 'Could not confirm HeyTavo at %s\n' "$url" >&2
  return 1
}

fetch_brand_page "$site/" "$tmp_dir/home.html"
fetch_brand_page "$workbench_site/?screen=landing" "$tmp_dir/workbench.html" "$expected_entry"
fetch_brand_page "$workbench_site$deep_path" "$tmp_dir/workbench-deep.html" "$expected_entry"
fetch_brand_page "$legacy_site$deep_path" "$tmp_dir/legacy.html" "$expected_entry"
curl --silent --show-error --fail --location --max-time 15 "$site/manifest.webmanifest" | grep -q '"name": "HeyTavo"'
curl --silent --show-error --fail --location --max-time 15 "$site/favicon.svg" | grep -q 'aria-label="HeyTavo"'
printf 'Verified the HeyTavo manifest and favicon over HTTPS.\n'

# A SPA fallback also returns 200. Compare the actual Studio export byte-for-byte.
fetch_brand_page "$workbench_site/?screen=vibe_workspace" "$tmp_dir/studio.html" "$expected_entry"
for origin in "$workbench_site" "$legacy_site"; do
  curl --silent --show-error --fail --max-time 20 "$origin/studio-demo.html" -o "$tmp_dir/demo.html"
  cmp dist/studio-demo.html "$tmp_dir/demo.html"
  printf '::notice title=Verified Studio export::%s/studio-demo.html matches the tested bundle\n' "$origin"
done

# Production AI calls only on a release that explicitly requests them. Keep
# ordinary deploys independent of model quotas and provider availability.
if git log -1 --format=%B | grep -qx 'Verify-Studio-AI: yes'; then
  node scripts/checkLiveStudio.mjs
  node scripts/checkLiveStudio.mjs --legacy
fi

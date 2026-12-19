#!/usr/bin/env bash
set -euo pipefail

legacy_site='https://devblueprint-ai-abk-1022.web.app'
workbench_site='https://tavoworkbench.web.app'
deep_path='/?screen=project_overview&project=legacy-link-check'
site="${HEY_TAVO_PUBLIC_SITE_URL:-$workbench_site/}"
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

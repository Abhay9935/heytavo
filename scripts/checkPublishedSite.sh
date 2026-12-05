#!/usr/bin/env bash
set -euo pipefail

legacy_site='https://devblueprint-ai-abk-1022.web.app'
deep_path='/?screen=project_overview&project=legacy-link-check'
site="${HEY_TAVO_PUBLIC_SITE_URL:-$legacy_site/}"
site="${site%/}"
tmp_dir=$(mktemp -d)
trap 'rm -rf "$tmp_dir"' EXIT

fetch_brand_page() {
  local url="$1"
  local output="$2"
  local http_result
  for attempt in {1..10}; do
    if http_result=$(curl --silent --show-error --fail --location --max-time 15 --output "$output" --write-out '%{http_code} %{url_effective}' "$url") &&
      grep -q '<title>HeyTavo' "$output"; then
      printf '::notice title=Verified HeyTavo HTTPS::%s → %s\n' "$url" "$http_result"
      return 0
    fi
    sleep 5
  done
  printf 'Could not confirm HeyTavo at %s\n' "$url" >&2
  return 1
}

fetch_brand_page "$site/" "$tmp_dir/home.html"
fetch_brand_page "$legacy_site$deep_path" "$tmp_dir/legacy.html"
curl --silent --show-error --fail --location --max-time 15 "$site/manifest.webmanifest" | grep -q '"name": "HeyTavo"'
curl --silent --show-error --fail --location --max-time 15 "$site/favicon.svg" | grep -q 'aria-label="HeyTavo"'
printf 'Verified the HeyTavo manifest and favicon over HTTPS.\n'

if [[ "$site" != 'https://heytavo.web.app' ]]; then
  candidate='https://heytavo.web.app/'
  if status=$(curl --silent --show-error --location --max-time 15 --output "$tmp_dir/candidate.html" --write-out '%{http_code}' "$candidate"); then
    if [[ "$status" == 404 ]] && grep -qi 'site not found' "$tmp_dir/candidate.html"; then
      printf '::notice title=Branded Firebase hostname::%s returns Firebase Site Not Found (HTTP 404). Firebase must still confirm whether the site ID can be assigned to this project.\n' "$candidate"
    else
      printf '::notice title=Branded Firebase hostname::%s returned HTTP %s. This public response does not establish site ownership.\n' "$candidate" "$status"
    fi
  fi
fi

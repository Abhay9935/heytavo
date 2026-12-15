#!/usr/bin/env bash
set -euo pipefail
endpoint=${1:?Supply an HTTPS origin}
origin=https://tavoworkbench.web.app
tmp=$(mktemp -d)
trap 'rm -f "$tmp/body" "$tmp/h"; rmdir "$tmp"' EXIT
curl -fsS --max-time 30 "$endpoint/health" | grep -q 'HeyTavo workspace'
for entry in GET:models POST:mentor OPTIONS:mentor GET:runs/configuration; do
  method=${entry%%:*}
  path=${entry#*:}
  status=$(curl -sS --max-time 20 -X "$method" -H "Origin: $origin" -D "$tmp/h" -o "$tmp/body" -w '%{http_code}' "$endpoint/api/workspace/$path")
  case "$entry" in
    GET:runs/configuration) test "$status" = 404 ;;
    OPTIONS:mentor) test "$status" = 204 ;;
    *) test "$status" = 401; grep -qi '^content-type: application/json' "$tmp/h"; grep -q '"error"' "$tmp/body" ;;
  esac
  if [[ $entry != GET:runs/configuration ]]; then grep -qi "^access-control-allow-origin: $origin" "$tmp/h"; fi
  echo "$entry passed ($status)"
done
test "$(curl -sS --max-time 20 -H 'Origin: https://invalid.example' -o /dev/null -w '%{http_code}' "$endpoint/api/workspace/models")" = 403
echo 'Origin checks passed.'

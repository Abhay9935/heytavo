#!/bin/bash
# Runs on the dedicated Debian 12 VM. Its public interface has no ingress rule.
set -euo pipefail
umask 022
export DEBIAN_FRONTEND=noninteractive
meta() { curl -fsS -H 'Metadata-Flavor: Google' "http://metadata.google.internal/computeMetadata/v1/instance/attributes/$1"; }
if ! test -f /opt/heytavo/.installed; then
  apt-get update -qq
  apt-get install -y curl ca-certificates docker.io gnupg
  systemctl enable --now docker
  mkdir -p /opt/heytavo
  cd /opt/heytavo
  meta heytavo-bundle | base64 -d | tar xzf -
  chmod 0644 workspace.mjs package.json package-lock.json
  curl -fsSL https://gvisor.dev/archive.key | gpg --batch --yes --dearmor -o /usr/share/keyrings/gvisor-archive-keyring.gpg
  echo 'deb [arch=amd64 signed-by=/usr/share/keyrings/gvisor-archive-keyring.gpg] https://storage.googleapis.com/gvisor/releases release main' > /etc/apt/sources.list.d/gvisor.list
  apt-get update -qq
  apt-get install -y runsc
  systemctl restart docker
  image=node:24-bookworm-slim
  docker pull "$image"
  docker run --rm --runtime=runsc --network=none --read-only --user=1000:1000 --cap-drop=ALL "$image" node -e 'process.exit(0)'
  docker run --rm --network=none "$image" cat /usr/local/bin/node > node
  chmod 755 node
  docker run --rm -v /opt/heytavo:/app -w /app "$image" npm ci --omit=dev --ignore-scripts --no-fund --no-audit
  id heytavo >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin heytavo
  touch .installed
fi
# Re-read secrets at boot. They never go in metadata, disk images or shell traces.
systemctl stop heytavo.service 2>/dev/null || true
install -m 600 /dev/null /run/heytavo.env
{
  echo 'FIREBASE_PROJECT_ID=devblueprint-ai-abk-1022'
  echo 'NODE_ENV=production'
  echo 'PORT=3001'
  echo 'BIND_HOST=10.86.0.5'
  echo 'WORKSPACE_SANDBOX_IMAGE=node:24-bookworm-slim'
  echo 'WORKSPACE_SANDBOX_RUNTIME=runsc'
  echo 'WORKSPACE_ALLOWED_ORIGINS=https://tavoworkbench.web.app,https://devblueprint-ai-abk-1022.web.app'
  echo 'PRACTICE_APP_ORIGIN=https://tavoworkbench.web.app'
  printf 'GITHUB_OAUTH_CALLBACK_URL=%s/api/integrations/github/callback\n' "$(meta heytavo-api)"
  names=(WORKSPACE_MODEL_ENCRYPTION_KEY)
  if [[ $(meta heytavo-oauth) == yes ]]; then names+=(GITHUB_OAUTH_CLIENT_ID GITHUB_OAUTH_CLIENT_SECRET); fi
  for name in "${names[@]}"; do
    value=$(gcloud secrets versions access latest --project devblueprint-ai-abk-1022 --secret "$name")
    [[ "$value" =~ ^[A-Za-z0-9_+/=-]+$ ]]
    printf '%s=%s\n' "$name" "$value"
    unset value
  done
} > /run/heytavo.env
cat >/etc/systemd/system/heytavo.service <<'UNIT'
[Unit]
Description=HeyTavo workspace API
After=docker.service network-online.target
Requires=docker.service
[Service]
User=heytavo
SupplementaryGroups=docker
EnvironmentFile=/run/heytavo.env
WorkingDirectory=/opt/heytavo
ExecStart=/opt/heytavo/node /opt/heytavo/workspace.mjs
Restart=on-failure
RestartSec=5
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
NoNewPrivileges=true
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl start heytavo.service

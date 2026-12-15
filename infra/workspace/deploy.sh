#!/usr/bin/env bash
# Run from the unpacked release in Cloud Shell under the project owner's account.
set -euo pipefail
cd "$(dirname "$0")"
project=devblueprint-ai-abk-1022
region=us-central1
zone=us-central1-a
network=heytavo-workspace
vm=heytavo-workspace
api_sa="heytavo-api@$project.iam.gserviceaccount.com"
edge_sa="heytavo-edge@$project.iam.gserviceaccount.com"
export CLOUDSDK_CORE_PROJECT=$project CLOUDSDK_COMPUTE_REGION=$region CLOUDSDK_COMPUTE_ZONE=$zone
[[ -s release.txt && -s startup.sh ]] || { echo "Use the packaged release with release.txt."; exit 1; }
sha256sum --check SHA256SUMS
printf 'Target %s, site tavoworkbench.web.app, region %s.\n' "$project" "$region"
echo 'This creates a billed e2-medium VM, 20 GB disk, public outbound IP, managed HTTPS proxy, VPC and secrets.'
echo 'Only the API process has a Firestore role. The public proxy has no data roles.'
if [[ ${1:-} != --provision ]]; then
  echo "No cloud action taken. Run bash deploy.sh --provision to create resources."
  exit 0
fi
[[ $(gcloud projects describe "$project" --format='value(projectId)') == "$project" ]]
gcloud services enable cloudbilling.googleapis.com
if [[ $(gcloud billing projects describe "$project" --format='value(billingEnabled)') != True ]]; then
  echo "Link a billing account first at https://console.cloud.google.com/billing/linkedaccount?project=$project"
  exit 1
fi
gcloud services enable compute.googleapis.com run.googleapis.com iam.googleapis.com secretmanager.googleapis.com
# Use new resources only. Do not update a running VM or rotate an existing encryption key.
if gcloud compute instances describe "$vm" --zone="$zone" >/dev/null 2>&1; then
  echo 'The workspace instance already exists. Inspect it before changing this deployment.'
  exit 1
fi
account() {
  if ! gcloud iam service-accounts describe "$1@$project.iam.gserviceaccount.com" >/dev/null 2>&1; then
    gcloud iam service-accounts create "$1" --display-name="$1"
  fi
}
account heytavo-edge
account heytavo-api
for role in roles/datastore.user roles/firebaseauth.viewer; do
  gcloud projects add-iam-policy-binding "$project" --member="serviceAccount:$api_sa" --role="$role" --condition=None --quiet >/dev/null
done
if ! gcloud compute networks describe "$network" >/dev/null 2>&1; then
  gcloud compute networks create "$network" --subnet-mode=custom
fi
for spec in heytavo-app:10.86.0.0/28 heytavo-proxy:10.86.1.0/26; do
  subnet=${spec%:*}
  if ! gcloud compute networks subnets describe "$subnet" --region="$region" >/dev/null 2>&1; then
    gcloud compute networks subnets create "$subnet" --network="$network" --region="$region" --range="${spec#*:}"
  fi
done
if ! gcloud compute firewall-rules describe heytavo-edge-to-workspace >/dev/null 2>&1; then
  gcloud compute firewall-rules create heytavo-edge-to-workspace --network="$network" --direction=INGRESS \
    --action=ALLOW --source-ranges=10.86.1.0/26 --target-tags=heytavo-api --rules=tcp:3001
fi
gcloud run deploy heytavo-edge --region="$region" --image=docker.io/library/caddy:2.10.2-alpine \
  --command=/usr/bin/caddy --args=reverse-proxy,--from,:8080,--to,http://10.86.0.5:3001 \
  --service-account="$edge_sa" --port=8080 --network="$network" --subnet=heytavo-proxy \
  --vpc-egress=private-ranges-only --max-instances=1 --min-instances=0 --concurrency=24 \
  --timeout=300 --allow-unauthenticated --quiet
origin=$(gcloud run services describe heytavo-edge --region="$region" --format='value(status.url)')
[[ "$origin" =~ ^https://[A-Za-z0-9.-]+\.run\.app$ ]]
secret() {
  local name="$1" value
  if ! gcloud secrets describe "$name" >/dev/null 2>&1; then
    if [[ $name == WORKSPACE_MODEL_ENCRYPTION_KEY ]]; then
      value=$(openssl rand -base64 32)
    else
      read -rs -p "Enter $name in Cloud Shell (hidden) " value
      echo
    fi
    [[ "$value" =~ ^[A-Za-z0-9_+/=-]+$ ]] || { echo "Invalid value for $name."; exit 1; }
    printf '%s' "$value" | gcloud secrets create "$name" --replication-policy=automatic --data-file=-
    unset value
  fi
  gcloud secrets add-iam-policy-binding "$name" --member="serviceAccount:$api_sa" \
    --role=roles/secretmanager.secretAccessor --condition=None --quiet >/dev/null
}
secret WORKSPACE_MODEL_ENCRYPTION_KEY
echo "Create a GitHub OAuth app at https://github.com/settings/applications/new"
echo "Homepage https://tavoworkbench.web.app/"
echo "Callback $origin/api/integrations/github/callback"
echo "Existing Secret Manager values will be preserved."
oauth=yes
if [[ ${2:-} == --mentor-only ]]; then
  oauth=no
else
  secret GITHUB_OAUTH_CLIENT_ID
  secret GITHUB_OAUTH_CLIENT_SECRET
fi
gcloud compute instances create "$vm" --zone="$zone" --machine-type=e2-medium \
  --subnet=heytavo-app --private-network-ip=10.86.0.5 --tags=heytavo-api \
  --image-family=debian-12 --image-project=debian-cloud --boot-disk-size=20GB --boot-disk-type=pd-balanced \
  --service-account="$api_sa" --scopes=cloud-platform --shielded-secure-boot \
  --metadata="block-project-ssh-keys=TRUE,heytavo-api=$origin,heytavo-oauth=$oauth" \
  --metadata-from-file=startup-script=startup.sh,heytavo-bundle=release.txt
echo 'Waiting for the API. No linked provider will be charged for this check.'
for n in {1..70}; do
  if curl -fsS --max-time 10 "$origin/health" 2>/dev/null | grep -q 'HeyTavo workspace'; then
    if curl -sS --max-time 15 -H 'Origin: https://tavoworkbench.web.app' "$origin/api/workspace/models" | grep -q 'authentication_required'; then
      echo "Verified signed-out API boundary at $origin"
      echo "Set VITE_WORKSPACE_API_ORIGIN to $origin in GitHub Actions variables and run Deploy HeyTavo to Firebase Hosting on main."
      exit 0
    fi
  fi
  sleep 10
done
echo "API did not pass startup checks. Inspect the VM startup log. Resources may incur charges. Leave Hosting unchanged."
exit 1

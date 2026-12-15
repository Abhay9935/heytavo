#!/usr/bin/env bash
# Run inside the unpacked Mentor package in Google Cloud Shell. No API keys are required.
set -euo pipefail
cd "$(dirname "$0")"
sha256sum --check SHA256SUMS
project=devblueprint-ai-abk-1022
region=us-central1
service=heytavo-mentor
runtime="heytavo-mentor-api@$project.iam.gserviceaccount.com"
builder="heytavo-mentor-build@$project.iam.gserviceaccount.com"
key=WORKSPACE_MODEL_ENCRYPTION_KEY
export CLOUDSDK_CORE_PROJECT="$project"
echo "Tavoworkbench — $project, $region. Cloud Run, zero minimum instances, one maximum."
if [[ ${1:-} != --deploy ]]; then
  echo 'Package verified. No changes made.'
  exit 0
fi
test "$(gcloud projects describe "$project" --format='value(projectId)')" = "$project"
gcloud services enable cloudbilling.googleapis.com
billing=$(gcloud billing projects describe "$project" --format='value(billingEnabled)')
if [[ ${billing,,} != true ]]; then
  echo "First link billing at https://console.cloud.google.com/billing/linkedaccount?project=$project"
  exit 1
fi
gcloud services enable run.googleapis.com secretmanager.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com iam.googleapis.com
if gcloud run services describe "$service" --region "$region" >/dev/null 2>&1; then
  echo "The Cloud Run service already exists. Check it before deploying a new revision."
  exit 1
fi
for acct in "$runtime" "$builder"; do
  if ! gcloud iam service-accounts describe "$acct" >/dev/null 2>&1; then
    gcloud iam service-accounts create "${acct%%@*}" --display-name="${acct%%@*}"
  fi
done
grant_role() {
  for delay in 0 5 10 20; do
    sleep "$delay"
    if gcloud projects add-iam-policy-binding "$project" --member "serviceAccount:$1" --role "$2" --condition=None --quiet >/dev/null; then return 0; fi
  done
  return 1
}
grant_role "$builder" roles/run.builder
grant_role "$runtime" roles/datastore.user
grant_role "$runtime" roles/firebaseauth.viewer
if ! gcloud secrets describe "$key" >/dev/null 2>&1; then
  openssl rand -base64 32 | tr -d '\n' | gcloud secrets create "$key" --replication-policy=automatic --data-file=-
fi
gcloud secrets add-iam-policy-binding "$key" --member "serviceAccount:$runtime" --role roles/secretmanager.secretAccessor --quiet >/dev/null
source_dir=$(mktemp -d)
base64 -d release.txt | tar xzf - -C "$source_dir" workspace.mjs package.json package-lock.json
cp Dockerfile.mentor "$source_dir/Dockerfile"
gcloud run deploy "$service" --region "$region" --project "$project" \
  --source "$source_dir" --build-service-account "projects/$project/serviceAccounts/$builder" \
  --service-account "$runtime" --port 8080 --min-instances 0 --max-instances 1 --memory 512Mi --cpu 1 --concurrency 16 \
  --set-secrets "$key=$key:latest" \
  --set-env-vars "^@^FIREBASE_PROJECT_ID=$project@WORKSPACE_ALLOWED_ORIGINS=https://tavoworkbench.web.app,https://devblueprint-ai-abk-1022.web.app" \
  --timeout 180 --allow-unauthenticated --quiet
endpoint=$(gcloud run services describe "$service" --region "$region" --format='value(status.url)')
[[ "$endpoint" =~ ^https://[a-z0-9.-]+\.run\.app$ ]]
bash check-mentor.sh "$endpoint"
echo "Verified Mentor API origin: $endpoint"
echo "For Firebase Hosting set VITE_WORKSPACE_API_ORIGIN to this origin in GitHub Actions and run the Hosting workflow on main."

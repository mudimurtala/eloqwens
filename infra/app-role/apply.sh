#!/usr/bin/env bash
# Applies the two policies in this folder to the role that eloqwens preview runs as, creating it if needed.
# It never deletes anything. Usage: infra/app-role/apply.sh eloqwens-media-<random>
set -euo pipefail
bucket="${1:?Give the bucket name}"
[[ "$bucket" == eloqwens-media-* ]] || { echo "The name must start with eloqwens-media-"; exit 1; }
cd "$(dirname "$0")"
export AWS_PROFILE=hackathon AWS_REGION=eu-west-2 AWS_PAGER=""
role=eloqwens-preview-app
account="$(aws sts get-caller-identity --query Account --output text)"
fill() { sed -e "s/ACCOUNT_ID/$account/g" -e "s/BUCKET/$bucket/g" "$1"; }

if aws iam get-role --role-name "$role" >/dev/null 2>&1; then
  aws iam update-assume-role-policy --role-name "$role" --policy-document "$(fill trust.json)"
else
  aws iam create-role --role-name "$role" --assume-role-policy-document "$(fill trust.json)" \
    --description "Runs the eloqwens preview app" --tags Key=Project,Value=eloqwens >/dev/null
fi
aws iam put-role-policy --role-name "$role" --policy-name eloqwens-preview-app --policy-document "$(fill permissions.json)"
echo "Policies applied to $role"

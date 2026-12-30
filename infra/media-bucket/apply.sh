#!/usr/bin/env bash
# Applies the settings in this folder to the media bucket, creating it if needed.
# It never deletes anything. Usage: infra/media-bucket/apply.sh eloqwens-media-<random>
set -euo pipefail
bucket="${1:?Give the bucket name}"
[[ "$bucket" == eloqwens-media-* ]] || { echo "The name must start with eloqwens-media-"; exit 1; }
cd "$(dirname "$0")"
export AWS_PROFILE=hackathon AWS_REGION=eu-west-2 AWS_PAGER=""
account="$(aws sts get-caller-identity --query Account --output text)"

if ! aws s3api head-bucket --bucket "$bucket" --expected-bucket-owner "$account" >/dev/null 2>&1; then
  aws s3api create-bucket --bucket "$bucket" --create-bucket-configuration LocationConstraint=eu-west-2
fi
own=(--bucket "$bucket" --expected-bucket-owner "$account")
aws s3api put-public-access-block "${own[@]}" --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-encryption "${own[@]}" --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
aws s3api put-bucket-tagging "${own[@]}" --tagging 'TagSet=[{Key=Project,Value=eloqwens}]'
aws s3api put-bucket-cors "${own[@]}" --cors-configuration file://cors.json
aws s3api put-bucket-lifecycle-configuration "${own[@]}" --lifecycle-configuration file://lifecycle.json
aws s3api put-bucket-policy "${own[@]}" \
  --policy "$(sed -e "s/ACCOUNT_ID/$account/g" -e "s/BUCKET/$bucket/g" policy.json)"
echo "Settings applied to $bucket"

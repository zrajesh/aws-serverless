#!/usr/bin/env bash
# Builds the frontend, uploads it to the bucket and clears the CloudFront cache.
set -euo pipefail
export AWS_REGION="${AWS_REGION:-ap-southeast-2}" AWS_PAGER=""
root="$(cd "$(dirname "$0")/.." && pwd)"
source "$root/infra/.state.env"

(cd "$root/frontend" && npm run build)
aws s3 sync "$root/frontend/dist" "s3://$BUCKET" --delete
aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths '/*' --query Invalidation.Id --output text
echo "https://$CF_DOMAIN"

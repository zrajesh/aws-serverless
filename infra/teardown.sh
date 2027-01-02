#!/usr/bin/env bash
# Deletes everything setup.sh created. Leaves the DynamoDB table and
# CoffeeShopRole alone, since those were made by hand in the console.
set -uo pipefail
export AWS_REGION="${AWS_REGION:-ap-southeast-2}" AWS_PAGER=""
root="$(cd "$(dirname "$0")/.." && pwd)"
state="$root/infra/.state.env"
source "$state"
APP=coffeeshop

read -r -p "Delete all $APP resources in $AWS_REGION? [y/N] " ok
[ "$ok" = "y" ] || exit 1

if [ -n "${DIST_ID:-}" ]; then
  etag=$(aws cloudfront get-distribution-config --id "$DIST_ID" --query ETag --output text)
  aws cloudfront get-distribution-config --id "$DIST_ID" --query DistributionConfig > /tmp/cf-off.json
  sed -i '' 's/"Enabled": true/"Enabled": false/' /tmp/cf-off.json
  aws cloudfront update-distribution --id "$DIST_ID" --if-match "$etag" --distribution-config file:///tmp/cf-off.json >/dev/null
  echo "waiting for CloudFront to disable (can take ~10 min)"
  aws cloudfront wait distribution-deployed --id "$DIST_ID"
  etag=$(aws cloudfront get-distribution --id "$DIST_ID" --query ETag --output text)
  aws cloudfront delete-distribution --id "$DIST_ID" --if-match "$etag"
fi
if [ -n "${FN_ARN:-}" ]; then
  etag=$(aws cloudfront describe-function --name "$APP-spa-rewrite" --query ETag --output text)
  aws cloudfront delete-function --name "$APP-spa-rewrite" --if-match "$etag"
fi
if [ -n "${OAC_ID:-}" ]; then
  etag=$(aws cloudfront get-origin-access-control --id "$OAC_ID" --query ETag --output text)
  aws cloudfront delete-origin-access-control --id "$OAC_ID" --if-match "$etag"
fi
[ -n "${BUCKET:-}" ] && aws s3 rb "s3://$BUCKET" --force

if [ -n "${POOL_ID:-}" ]; then
  [ -n "${COGNITO_DOMAIN:-}" ] && aws cognito-idp delete-user-pool-domain --user-pool-id "$POOL_ID" \
    --domain "$(echo "$COGNITO_DOMAIN" | sed -E 's#https://([^.]+)\..*#\1#')"
  aws cognito-idp delete-user-pool --user-pool-id "$POOL_ID"
fi
[ -n "${API_ID:-}" ] && aws apigatewayv2 delete-api --api-id "$API_ID"

for fn in get create update delete; do aws lambda delete-function --function-name "$APP-$fn"; done
for v in $(aws lambda list-layer-versions --layer-name "$APP-shared" --query 'LayerVersions[].Version' --output text); do
  aws lambda delete-layer-version --layer-name "$APP-shared" --version-number "$v"
done
aws logs describe-log-groups --log-group-name-prefix "/aws/lambda/$APP-" --query 'logGroups[].logGroupName' --output text \
  | tr '\t' '\n' | while read -r g; do [ -n "$g" ] && aws logs delete-log-group --log-group-name "$g"; done

mv "$state" "$state.deleted"
echo "done. Table and CoffeeShopRole still exist; delete them in the console if you're finished."

#!/usr/bin/env bash
# Stops the app taking traffic, or brings it back. Nothing is deleted.
# usage: scripts/pause.sh on    pause: CloudFront off, API endpoint off + throttled to 0, Lambdas can't run
#        scripts/pause.sh off   resume, with a modest rate limit kept on the API
set -euo pipefail
export AWS_REGION="${AWS_REGION:-ap-southeast-2}" AWS_PAGER=""
root="$(cd "$(dirname "$0")/.." && pwd)"
source "$root/infra/.state.env"
APP=coffeeshop

case "${1:-}" in
  on)  enabled=false; disable_endpoint=true;  burst=0;  rate=0 ;;
  off) enabled=true;  disable_endpoint=false; burst=20; rate=10 ;;
  *)   echo "usage: $0 on|off"; exit 1 ;;
esac

for fn in get create update delete; do
  if [ "$1" = on ]; then
    aws lambda put-function-concurrency --function-name "$APP-$fn" --reserved-concurrent-executions 0 >/dev/null
  else
    aws lambda delete-function-concurrency --function-name "$APP-$fn"
  fi
done
echo "lambdas: $([ "$1" = on ] && echo blocked || echo enabled)"

aws apigatewayv2 update-stage --api-id "$API_ID" --stage-name '$default' \
  --default-route-settings "ThrottlingBurstLimit=$burst,ThrottlingRateLimit=$rate" >/dev/null
aws apigatewayv2 update-api --api-id "$API_ID" \
  $([ "$disable_endpoint" = true ] && echo --disable-execute-api-endpoint || echo --no-disable-execute-api-endpoint) >/dev/null
echo "api: endpoint disabled=$disable_endpoint, throttle ${rate}/s burst $burst"

tmp=$(mktemp)
etag=$(aws cloudfront get-distribution-config --id "$DIST_ID" --query ETag --output text)
aws cloudfront get-distribution-config --id "$DIST_ID" --query DistributionConfig --output json \
  | python3 -c "import json,sys; c=json.load(sys.stdin); c['Enabled']=$([ "$enabled" = true ] && echo True || echo False); print(json.dumps(c))" > "$tmp"
aws cloudfront update-distribution --id "$DIST_ID" --if-match "$etag" --distribution-config "file://$tmp" >/dev/null
rm -f "$tmp"
echo "cloudfront: enabled=$enabled (takes 5-15 min to reach every edge)"

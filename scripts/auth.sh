#!/usr/bin/env bash
# Turns the Cognito JWT authorizer on or off for every /coffee route.
# usage: scripts/auth.sh on|off
set -euo pipefail
export AWS_REGION="${AWS_REGION:-ap-southeast-2}" AWS_PAGER=""
source "$(cd "$(dirname "$0")/.." && pwd)/infra/.state.env"

for id in $(aws apigatewayv2 get-routes --api-id "$API_ID" --query 'Items[].RouteId' --output text); do
  case "${1:-}" in
    on)  aws apigatewayv2 update-route --api-id "$API_ID" --route-id "$id" \
           --authorization-type JWT --authorizer-id "$AUTHORIZER_ID" >/dev/null ;;
    off) aws apigatewayv2 update-route --api-id "$API_ID" --route-id "$id" \
           --authorization-type NONE >/dev/null ;;
    *)   echo "usage: $0 on|off"; exit 1 ;;
  esac
done
echo "auth $1"

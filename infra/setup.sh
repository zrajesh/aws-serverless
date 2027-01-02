#!/usr/bin/env bash
# Creates the AWS side of the app with the CLI. Safe to rerun: existing
# resources are reused and function code is redeployed.
# Writes IDs to infra/.state.env (gitignored), used by teardown.sh.
set -euo pipefail

export AWS_REGION="${AWS_REGION:-ap-southeast-2}" AWS_PAGER=""
root="$(cd "$(dirname "$0")/.." && pwd)"
state="$root/infra/.state.env"
touch "$state"
# shellcheck disable=SC1090
source "$state"

save() { grep -v "^$1=" "$state" > "$state.tmp" || true; echo "$1=$2" >> "$state.tmp"; mv "$state.tmp" "$state"; eval "$1=$2"; }

ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
APP=coffeeshop
TABLE=coffeeshop
ROLE_ARN="arn:aws:iam::$ACCOUNT:role/CoffeeShopRole"
RUNTIME=nodejs24.x
FUNCTIONS="get create update delete"

echo "== package"
"$root/scripts/package.sh" >/dev/null
dist="$root/dist"

echo "== layer"
LAYER_ARN=$(aws lambda publish-layer-version --layer-name "$APP-shared" \
  --zip-file "fileb://$dist/layer.zip" --compatible-runtimes $RUNTIME \
  --query LayerVersionArn --output text)
save LAYER_ARN "$LAYER_ARN"

echo "== functions"
for fn in $FUNCTIONS; do
  name="$APP-$fn"
  if aws lambda get-function --function-name "$name" >/dev/null 2>&1; then
    aws lambda update-function-code --function-name "$name" --zip-file "fileb://$dist/$fn.zip" >/dev/null
    aws lambda wait function-updated-v2 --function-name "$name"
    aws lambda update-function-configuration --function-name "$name" --layers "$LAYER_ARN" >/dev/null
  else
    aws lambda create-function --function-name "$name" --runtime $RUNTIME \
      --role "$ROLE_ARN" --handler index.handler --timeout 10 --memory-size 256 \
      --zip-file "fileb://$dist/$fn.zip" --layers "$LAYER_ARN" \
      --environment "Variables={tableName=$TABLE}" >/dev/null
  fi
  aws lambda wait function-active-v2 --function-name "$name"
  echo "   $name"
done

echo "== http api"
if [ -z "${API_ID:-}" ]; then
  API_ID=$(aws apigatewayv2 create-api --name "$APP-api" --protocol-type HTTP \
    --cors-configuration 'AllowOrigins=http://localhost:5173,AllowMethods=GET,POST,PUT,DELETE,OPTIONS,AllowHeaders=content-type,authorization,MaxAge=300' \
    --query ApiId --output text)
  save API_ID "$API_ID"
  aws apigatewayv2 create-stage --api-id "$API_ID" --stage-name '$default' --auto-deploy >/dev/null
fi
API_URL="https://$API_ID.execute-api.$AWS_REGION.amazonaws.com"
save API_URL "$API_URL"

route() { # method path function
  local fn_arn="arn:aws:lambda:$AWS_REGION:$ACCOUNT:function:$APP-$3"
  local key="$1 $2"
  local existing
  existing=$(aws apigatewayv2 get-routes --api-id "$API_ID" --query "Items[?RouteKey=='$key'].RouteId" --output text)
  [ -n "$existing" ] && { echo "   $key (exists)"; return; }
  local integ
  integ=$(aws apigatewayv2 create-integration --api-id "$API_ID" --integration-type AWS_PROXY \
    --integration-uri "$fn_arn" --payload-format-version 2.0 --query IntegrationId --output text)
  aws apigatewayv2 create-route --api-id "$API_ID" --route-key "$key" --target "integrations/$integ" >/dev/null
  echo "   $key -> $APP-$3"
}
route GET /coffee get
route "GET" "/coffee/{id}" get
route POST /coffee create
route PUT "/coffee/{id}" update
route DELETE "/coffee/{id}" delete

for fn in $FUNCTIONS; do
  aws lambda add-permission --function-name "$APP-$fn" --statement-id apigw-invoke \
    --action lambda:InvokeFunction --principal apigateway.amazonaws.com \
    --source-arn "arn:aws:execute-api:$AWS_REGION:$ACCOUNT:$API_ID/*/*" >/dev/null 2>&1 || true
done

echo "== s3 bucket"
BUCKET="${BUCKET:-$APP-frontend-$ACCOUNT}"
if ! aws s3api head-bucket --bucket "$BUCKET" >/dev/null 2>&1; then
  aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration "LocationConstraint=$AWS_REGION" >/dev/null
  aws s3api put-public-access-block --bucket "$BUCKET" \
    --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
fi
save BUCKET "$BUCKET"

echo "== cloudfront"
if [ -z "${FN_ARN:-}" ]; then
  etag=$(aws cloudfront create-function --name "$APP-spa-rewrite" \
    --function-config Comment=spa-rewrite,Runtime=cloudfront-js-2.0 \
    --function-code "fileb://$root/infra/cloudfront/spa-rewrite.js" --query ETag --output text)
  FN_ARN=$(aws cloudfront publish-function --name "$APP-spa-rewrite" --if-match "$etag" \
    --query FunctionSummary.FunctionMetadata.FunctionARN --output text)
  save FN_ARN "$FN_ARN"
fi
if [ -z "${DIST_ID:-}" ]; then
  OAC_ID=$(aws cloudfront create-origin-access-control --origin-access-control-config \
    "Name=$APP-oac,SigningProtocol=sigv4,SigningBehavior=always,OriginAccessControlOriginType=s3" \
    --query OriginAccessControl.Id --output text)
  save OAC_ID "$OAC_ID"
  # Managed policies: CachingOptimized, CachingDisabled, AllViewerExceptHostHeader
  cat > "$dist/cf.json" <<EOF
{
  "CallerReference": "$APP-$(date +%s)",
  "Comment": "$APP",
  "Enabled": true,
  "DefaultRootObject": "index.html",
  "PriceClass": "PriceClass_200",
  "Origins": { "Quantity": 2, "Items": [
    { "Id": "s3", "DomainName": "$BUCKET.s3.$AWS_REGION.amazonaws.com",
      "OriginAccessControlId": "$OAC_ID", "S3OriginConfig": { "OriginAccessIdentity": "" } },
    { "Id": "api", "DomainName": "$API_ID.execute-api.$AWS_REGION.amazonaws.com",
      "CustomOriginConfig": { "HTTPPort": 80, "HTTPSPort": 443, "OriginProtocolPolicy": "https-only",
        "OriginSslProtocols": { "Quantity": 1, "Items": ["TLSv1.2"] } } }
  ]},
  "DefaultCacheBehavior": {
    "TargetOriginId": "s3", "ViewerProtocolPolicy": "redirect-to-https", "Compress": true,
    "CachePolicyId": "658327ea-f89d-4fab-a63d-7e88639e58f6",
    "FunctionAssociations": { "Quantity": 1, "Items": [
      { "FunctionARN": "$FN_ARN", "EventType": "viewer-request" } ] }
  },
  "CacheBehaviors": { "Quantity": 1, "Items": [
    { "PathPattern": "/coffee*", "TargetOriginId": "api", "ViewerProtocolPolicy": "https-only",
      "AllowedMethods": { "Quantity": 7, "Items": ["GET","HEAD","OPTIONS","PUT","POST","PATCH","DELETE"],
        "CachedMethods": { "Quantity": 2, "Items": ["GET","HEAD"] } },
      "CachePolicyId": "4135ea2d-6df8-44a3-9df3-4b5a84be39ad",
      "OriginRequestPolicyId": "b689b0a8-53d0-40ab-baf2-68738e2966ac" }
  ]},
  "CustomErrorResponses": { "Quantity": 0 }
}
EOF
  read -r DIST_ID CF_DOMAIN < <(aws cloudfront create-distribution --distribution-config "file://$dist/cf.json" \
    --query 'Distribution.[Id,DomainName]' --output text)
  save DIST_ID "$DIST_ID"
  save CF_DOMAIN "$CF_DOMAIN"
fi

cat > "$dist/bucket-policy.json" <<EOF
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "AllowCloudFrontRead",
    "Effect": "Allow",
    "Principal": { "Service": "cloudfront.amazonaws.com" },
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::$BUCKET/*",
    "Condition": { "StringEquals": { "AWS:SourceArn": "arn:aws:cloudfront::$ACCOUNT:distribution/$DIST_ID" } }
  }]
}
EOF
aws s3api put-bucket-policy --bucket "$BUCKET" --policy "file://$dist/bucket-policy.json"

echo "== cognito"
if [ -z "${POOL_ID:-}" ]; then
  POOL_ID=$(aws cognito-idp create-user-pool --pool-name "$APP-users" \
    --username-attributes email --auto-verified-attributes email \
    --admin-create-user-config AllowAdminCreateUserOnly=true \
    --policies 'PasswordPolicy={MinimumLength=12,RequireUppercase=true,RequireLowercase=true,RequireNumbers=true,RequireSymbols=false}' \
    --query UserPool.Id --output text)
  save POOL_ID "$POOL_ID"
fi
if [ -z "${CLIENT_ID:-}" ]; then
  CLIENT_ID=$(aws cognito-idp create-user-pool-client --user-pool-id "$POOL_ID" --client-name "$APP-web" \
    --no-generate-secret --supported-identity-providers COGNITO \
    --allowed-o-auth-flows code --allowed-o-auth-scopes openid email phone --allowed-o-auth-flows-user-pool-client \
    --callback-urls "http://localhost:5173" "https://$CF_DOMAIN" \
    --logout-urls "http://localhost:5173" "https://$CF_DOMAIN" \
    --explicit-auth-flows ALLOW_REFRESH_TOKEN_AUTH ALLOW_USER_SRP_AUTH ALLOW_ADMIN_USER_PASSWORD_AUTH \
    --query UserPoolClient.ClientId --output text)
  save CLIENT_ID "$CLIENT_ID"
fi
if [ -z "${COGNITO_DOMAIN:-}" ]; then
  prefix="$APP-$ACCOUNT"
  aws cognito-idp create-user-pool-domain --user-pool-id "$POOL_ID" --domain "$prefix" --managed-login-version 1 >/dev/null
  save COGNITO_DOMAIN "https://$prefix.auth.$AWS_REGION.amazoncognito.com"
fi

if [ -z "${AUTHORIZER_ID:-}" ]; then
  AUTHORIZER_ID=$(aws apigatewayv2 create-authorizer --api-id "$API_ID" --name cognito-jwt \
    --authorizer-type JWT --identity-source '$request.header.Authorization' \
    --jwt-configuration "Audience=$CLIENT_ID,Issuer=https://cognito-idp.$AWS_REGION.amazonaws.com/$POOL_ID" \
    --query AuthorizerId --output text)
  save AUTHORIZER_ID "$AUTHORIZER_ID"
fi

# CORS for the CloudFront origin too, now that the domain is known
aws apigatewayv2 update-api --api-id "$API_ID" --cors-configuration \
  "AllowOrigins=http://localhost:5173,https://$CF_DOMAIN,AllowMethods=GET,POST,PUT,DELETE,OPTIONS,AllowHeaders=content-type,authorization,MaxAge=300" >/dev/null

echo "== frontend env"
cognito_env="VITE_COGNITO_AUTHORITY=https://cognito-idp.$AWS_REGION.amazonaws.com/$POOL_ID
VITE_COGNITO_CLIENT_ID=$CLIENT_ID
VITE_COGNITO_DOMAIN=$COGNITO_DOMAIN"
# local dev calls API Gateway directly; the deployed build calls /coffee on its own origin
printf 'VITE_API_URL=%s\n%s\n' "$API_URL" "$cognito_env" > "$root/frontend/.env"
printf 'VITE_API_URL=\n%s\n' "$cognito_env" > "$root/frontend/.env.production"

echo
echo "API:        $API_URL"
echo "CloudFront: https://$CF_DOMAIN"
echo "Login page: $COGNITO_DOMAIN"
echo "Deploy the frontend with scripts/deploy-frontend.sh"

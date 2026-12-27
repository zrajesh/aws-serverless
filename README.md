# aws-serverless

A serverless coffee CRUD app on AWS, built while following TrickSumo's
[AWS Serverless Crash Course](https://www.youtube.com/watch?v=KoY6fS77pDc)
([reference repo](https://github.com/TrickSumo/AWS-CRUD-Serverless), [blog post](https://tricksumo.com/aws-serverless-crud-app-lambda-dynamodb-apigateway-cognito-cloudfront-cloudflare/)).

The code here is my own; the reference repo is only for comparing against.

## Architecture

```
browser -> CloudFront -> S3 (private, React build)
                      -> API Gateway /coffee* -> Lambda get|create|update|delete -> DynamoDB
                              |
                              +-- Cognito JWT authorizer
```

## Layout

```
backend/
  functions/{get,create,update,delete}/index.mjs   one Lambda per route (stubs)
  layer/nodejs/                                    shared code + SDK, deployed as a layer
frontend/                                          Vite + React
infra/policies/                                    IAM and bucket policy templates
docs/api-contract.md                               table design and routes
scripts/package.sh                                 zips the layer and functions into dist/
```

## Prerequisites

- Node 24 (`nvm use`), Lambda runtime `nodejs24.x`
- Region `ap-southeast-2` for everything (the table lives there)
- AWS CLI v2 with a profile for a non-root IAM user
- A billing alarm on the account before creating anything

## Plan

Follows the video's chapters.

- [x] DynamoDB table (`docs/api-contract.md`)
- [x] IAM role for Lambda: `AWSLambdaBasicExecutionRole` + `infra/policies/lambda-dynamodb.json`
- [x] Lambda functions, layer and HTTP API routes (infra, code still to write)
- [ ] Write the handlers and the layer's `utils.mjs`, test each route with curl
- [ ] React frontend calling the API
- [x] Cognito user pool, app client, hosted login, JWT authorizer (created, not attached yet)
- [ ] Turn auth on (`scripts/auth.sh on`) and add login to the frontend
- [x] S3 + CloudFront with OAC, `/coffee*` routed to the API
- [ ] Custom domain
- [ ] Clean up every resource

## AWS resources

Everything except the table and `CoffeeShopRole` is created by `infra/setup.sh` (AWS CLI, ap-southeast-2).
It writes the IDs to `infra/.state.env` and fills `frontend/.env`, both gitignored.

| Script | What it does |
|---|---|
| `infra/setup.sh` | create or update everything; rerun after changing handler code to redeploy it |
| `scripts/deploy-frontend.sh` | build the frontend, upload to S3, invalidate CloudFront |
| `scripts/auth.sh on\|off` | attach or detach the Cognito authorizer on all routes |
| `infra/teardown.sh` | delete everything `setup.sh` made |

Handlers are `index.handler`, the table name comes in as `process.env.tableName`, and the
layer is mounted at `/opt/nodejs/`. Make a test user in Cognito → User pools → coffeeshop-users.

## Things to do better than the tutorial

- Scope the IAM policy to the one table ARN, not `*`.
- Validate request bodies, and return 400 for bad input, not 409.
- Paginate the Scan (`LastEvaluatedKey`) instead of returning the whole table.
- The video keeps the Cognito token in sessionStorage. Look at what that exposes to XSS and what the alternatives cost.
- Later: move the console clicks into SAM or CDK.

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
  functions/{get,create,update,delete}/index.mjs   one thin Lambda per route
  layer/nodejs/                                    http.mjs, coffee.mjs (validation), repo.mjs (DynamoDB)
  test/                                            unit tests, `npm test`
frontend/                                          Vite + React, src/auth and src/features/coffee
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
- [x] Lambda functions, layer and HTTP API routes
- [x] Handlers: validation, pagination, structured logs (`backend/`, `npm test`)
- [x] React frontend calling the API
- [x] Cognito user pool, hosted login, JWT authorizer on every route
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
| `scripts/smoke.sh [url]` | end-to-end test of every route against the real table (`TOKEN=...` when auth is on) |
| `scripts/pause.sh on\|off` | stop all traffic (CloudFront off, API endpoint off, Lambdas blocked) or resume; nothing is deleted |
| `infra/teardown.sh` | delete everything `setup.sh` made |

Handlers are `index.handler`, the table name comes in as `process.env.tableName`, and the
layer is mounted at `/opt/nodejs/`. A CloudFront Function (`infra/cloudfront/spa-rewrite.js`)
sends app routes to `index.html`, so API 404s aren't swallowed.

Self sign-up is off. Add a user in Cognito → User pools → coffeeshop-users → Create user,
or `aws cognito-idp admin-create-user --user-pool-id <id> --username you@example.com`.

Run locally with `cd frontend && npm run dev` (uses `frontend/.env`, calls API Gateway directly).

## Things to do better than the tutorial

Done:
- IAM policy scoped to the one table ARN.
- Request bodies validated, 400 for bad input, 409 only for a duplicate id.
- Scan is paginated with an opaque cursor instead of returning the whole table.
- Tokens are kept in memory, not sessionStorage like the video.

Still open:
- httpOnly cookie sessions need a small token-exchange backend in front of Cognito.
- Move the CLI scripts into SAM or CDK.
- Custom domain.

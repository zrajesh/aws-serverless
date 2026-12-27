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
- [ ] Lambda functions and HTTP API routes, test each with curl
- [ ] Move shared code into the layer (`scripts/package.sh`)
- [ ] React frontend calling the API (`frontend/.env.example`)
- [ ] Cognito user pool + JWT authorizer on the routes
- [ ] S3 + CloudFront with OAC (`infra/policies/s3-cloudfront-oac.json`), route `/coffee*` to the API
- [ ] Custom domain
- [ ] Clean up every resource

## Things to do better than the tutorial

- Scope the IAM policy to the one table ARN, not `*`.
- Validate request bodies, and return 400 for bad input, not 409.
- Paginate the Scan (`LastEvaluatedKey`) instead of returning the whole table.
- The video keeps the Cognito token in sessionStorage. Look at what that exposes to XSS and what the alternatives cost.
- Later: move the console clicks into SAM or CDK.

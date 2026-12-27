# API contract

Table `coffeeshop` in ap-southeast-2, partition key `coffeeid` (String), on-demand.

## Item

| Field | Type | Notes |
|---|---|---|
| coffeeid | string | partition key, set by the client on create |
| name | string | `name` is a DynamoDB reserved word, alias it in expressions |
| price | number | |
| available | boolean | |

## Routes (API Gateway HTTP API)

| Method | Path | Function | Success | Errors |
|---|---|---|---|---|
| GET | /coffee | get | 200, list of items | 500 |
| GET | /coffee/{id} | get | 200, one item | 404, 500 |
| POST | /coffee | create | 201 | 400 missing fields, 409 already exists, 500 |
| PUT | /coffee/{id} | update | 200, updated item | 400 nothing to update, 404, 500 |
| DELETE | /coffee/{id} | delete | 200 | 404, 500 |

Every route sits behind the Cognito JWT authorizer once that step is done.
Responses are JSON with `Content-Type: application/json`. Errors use `{ "error": "..." }`.

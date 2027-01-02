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
| GET | /coffee?limit=&cursor= | get | 200, `{ items, nextCursor }` | 400 bad limit/cursor, 500 |
| GET | /coffee/{id} | get | 200, one item | 404, 500 |
| POST | /coffee | create | 201, the item | 400 invalid body, 409 already exists, 500 |
| PUT | /coffee/{id} | update | 200, updated item | 400 nothing to update, 404, 500 |
| DELETE | /coffee/{id} | delete | 200, `{ deleted }` | 404, 500 |

Every route needs `Authorization: Bearer <Cognito access token>`, otherwise 401.

`limit` is 1-100 (default 50). `nextCursor` is opaque; pass it back as `cursor` for the next page, it's `null` on the last page.
`coffeeid` is 1-64 of `A-Z a-z 0-9 - _`. `name` up to 100 chars, `price` 0-100000, `available` boolean. Unknown fields are rejected.
Responses are JSON with `Content-Type: application/json`. Errors use `{ "error": "..." }`.

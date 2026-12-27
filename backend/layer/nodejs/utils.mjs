// Shared code for every function. Deployed as a Lambda layer, so functions
// import it from /opt/nodejs/utils.mjs.

// TODO: create the DynamoDB document client once, outside any handler.
// TODO: add a helper that builds an API Gateway response (statusCode, headers, body).

export {};

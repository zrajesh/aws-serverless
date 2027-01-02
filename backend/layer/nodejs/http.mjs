export const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const parseBody = (event) => {
  const { body = "", isBase64Encoded = false } = event;
  const raw = isBase64Encoded ? Buffer.from(body, "base64").toString("utf8") : body;
  if (!raw) throw new HttpError(400, "request body is required");
  try {
    const parsed = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch {
    throw new HttpError(400, "request body must be a JSON object");
  }
};

const log = (level, event, fields) => {
  const { requestContext = {} } = event;
  const { requestId, routeKey } = requestContext;
  console[level](JSON.stringify({ level, requestId, routeKey, ...fields }));
};

// Wraps a handler so every response is logged and unexpected errors become a 500
// without leaking internals to the client.
export const withHttp = (fn) => async (event) => {
  const started = Date.now();
  try {
    const res = await fn(event);
    log("info", event, { status: res.statusCode, ms: Date.now() - started });
    return res;
  } catch (err) {
    if (err instanceof HttpError) {
      log("info", event, { status: err.statusCode, ms: Date.now() - started, error: err.message });
      return json(err.statusCode, { error: err.message });
    }
    log("error", event, { status: 500, ms: Date.now() - started, error: err.name, message: err.message });
    return json(500, { error: "internal server error" });
  }
};

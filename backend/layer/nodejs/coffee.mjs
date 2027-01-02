import { HttpError } from "./http.mjs";

const FIELDS = ["name", "price", "available"];
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export const validateId = (id) => {
  if (typeof id !== "string" || !ID_PATTERN.test(id))
    throw new HttpError(400, "coffeeid must be 1-64 letters, digits, - or _");
  return id;
};

const checkField = (field, value) => {
  if (field === "name" && (typeof value !== "string" || !value.trim() || value.length > 100))
    throw new HttpError(400, "name must be a non-empty string up to 100 characters");
  if (field === "price" && (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100000))
    throw new HttpError(400, "price must be a number between 0 and 100000");
  if (field === "available" && typeof value !== "boolean")
    throw new HttpError(400, "available must be true or false");
};

const rejectUnknown = (input, allowed) => {
  const unknown = Object.keys(input).filter((k) => !allowed.includes(k));
  if (unknown.length) throw new HttpError(400, `unknown fields: ${unknown.join(", ")}`);
};

export const validateNew = (input) => {
  rejectUnknown(input, ["coffeeid", ...FIELDS]);
  const { coffeeid, name, price, available } = input;
  validateId(coffeeid);
  FIELDS.forEach((f) => checkField(f, input[f]));
  return { coffeeid, name: name.trim(), price, available };
};

export const validatePatch = (input) => {
  rejectUnknown(input, FIELDS);
  const present = FIELDS.filter((f) => input[f] !== undefined);
  if (!present.length) throw new HttpError(400, "nothing to update");
  present.forEach((f) => checkField(f, input[f]));
  return Object.fromEntries(present.map((f) => [f, f === "name" ? input[f].trim() : input[f]]));
};

// Opaque pagination cursor: base64url of the DynamoDB LastEvaluatedKey.
export const encodeCursor = (key) => (key ? Buffer.from(JSON.stringify(key)).toString("base64url") : null);

export const decodeCursor = (cursor) => {
  if (!cursor) return undefined;
  try {
    const key = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    const { coffeeid } = key;
    if (Object.keys(key).length !== 1) throw new Error();
    return { coffeeid: validateId(coffeeid) };
  } catch {
    throw new HttpError(400, "invalid cursor");
  }
};

export const parseLimit = (raw) => {
  if (raw === undefined) return 50;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 100) throw new HttpError(400, "limit must be 1-100");
  return n;
};

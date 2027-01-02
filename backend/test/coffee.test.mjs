import { test } from "node:test";
import assert from "node:assert/strict";
import { validateNew, validatePatch, validateId, decodeCursor, encodeCursor, parseLimit } from "../layer/nodejs/coffee.mjs";
import { parseBody, withHttp, json } from "../layer/nodejs/http.mjs";

const status = (fn) => {
  try { fn(); } catch (err) { return err.statusCode; }
  return "no error";
};

test("validateNew accepts a full item and trims the name", () => {
  assert.deepEqual(validateNew({ coffeeid: "c1", name: " Latte ", price: 4.5, available: true }),
    { coffeeid: "c1", name: "Latte", price: 4.5, available: true });
});

test("validateNew rejects missing, wrong-type and unknown fields", () => {
  assert.equal(status(() => validateNew({ name: "x", price: 1, available: true })), 400);
  assert.equal(status(() => validateNew({ coffeeid: "c1", name: "x", price: "1", available: true })), 400);
  assert.equal(status(() => validateNew({ coffeeid: "c1", name: "x", price: -1, available: true })), 400);
  assert.equal(status(() => validateNew({ coffeeid: "c1", name: "x", price: 1, available: "yes" })), 400);
  assert.equal(status(() => validateNew({ coffeeid: "c1", name: "", price: 1, available: true })), 400);
  assert.equal(status(() => validateNew({ coffeeid: "c1", name: "x", price: 1, available: true, admin: true })), 400);
});

test("validateNew accepts price 0 and available false", () => {
  assert.equal(validateNew({ coffeeid: "c1", name: "x", price: 0, available: false }).price, 0);
});

test("validateId rejects unsafe ids", () => {
  for (const bad of ["", "a b", "../x", "x".repeat(65), 5, undefined]) assert.equal(status(() => validateId(bad)), 400);
  assert.equal(validateId("abc-1_2"), "abc-1_2");
});

test("validatePatch needs at least one known field", () => {
  assert.equal(status(() => validatePatch({})), 400);
  assert.equal(status(() => validatePatch({ coffeeid: "other" })), 400);
  assert.deepEqual(validatePatch({ available: false }), { available: false });
  assert.deepEqual(validatePatch({ price: 0, name: " Mocha " }), { price: 0, name: "Mocha" });
});

test("cursor round-trips and rejects tampering", () => {
  const c = encodeCursor({ coffeeid: "c9" });
  assert.deepEqual(decodeCursor(c), { coffeeid: "c9" });
  assert.equal(encodeCursor(undefined), null);
  assert.equal(decodeCursor(undefined), undefined);
  assert.equal(status(() => decodeCursor("not-json")), 400);
  assert.equal(status(() => decodeCursor(encodeCursor({ coffeeid: "c9", extra: 1 }))), 400);
});

test("parseLimit bounds", () => {
  assert.equal(parseLimit(undefined), 50);
  assert.equal(parseLimit("100"), 100);
  for (const bad of ["0", "101", "abc", "1.5"]) assert.equal(status(() => parseLimit(bad)), 400);
});

test("parseBody handles base64, empty and non-object bodies", () => {
  const b64 = Buffer.from('{"a":1}').toString("base64");
  assert.deepEqual(parseBody({ body: b64, isBase64Encoded: true }), { a: 1 });
  assert.equal(status(() => parseBody({})), 400);
  assert.equal(status(() => parseBody({ body: "[1]" })), 400);
  assert.equal(status(() => parseBody({ body: "{bad" })), 400);
});

test("withHttp hides unexpected errors behind a 500", async () => {
  const orig = console.error; console.error = () => {};
  const res = await withHttp(async () => { throw new Error("secret detail"); })({});
  console.error = orig;
  assert.equal(res.statusCode, 500);
  assert.doesNotMatch(res.body, /secret/);
  const ok = await withHttp(async () => json(200, { ok: true }))({});
  assert.equal(ok.statusCode, 200);
});

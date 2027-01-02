import { json, withHttp, parseBody, HttpError } from "/opt/nodejs/http.mjs";
import { validateNew } from "/opt/nodejs/coffee.mjs";
import { createCoffee } from "/opt/nodejs/repo.mjs";

export const handler = withHttp(async (event) => {
  const item = validateNew(parseBody(event));
  const created = await createCoffee(item);
  if (!created) throw new HttpError(409, "coffee already exists");
  return json(201, item);
});

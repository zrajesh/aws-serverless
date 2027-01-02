import { json, withHttp, parseBody, HttpError } from "/opt/nodejs/http.mjs";
import { validateId, validatePatch } from "/opt/nodejs/coffee.mjs";
import { updateCoffee } from "/opt/nodejs/repo.mjs";

export const handler = withHttp(async (event) => {
  const { pathParameters = {} } = event;
  const { id } = pathParameters ?? {};
  const updated = await updateCoffee(validateId(id), validatePatch(parseBody(event)));
  if (!updated) throw new HttpError(404, "coffee not found");
  return json(200, updated);
});

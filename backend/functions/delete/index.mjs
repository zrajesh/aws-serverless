import { json, withHttp, HttpError } from "/opt/nodejs/http.mjs";
import { validateId } from "/opt/nodejs/coffee.mjs";
import { deleteCoffee } from "/opt/nodejs/repo.mjs";

export const handler = withHttp(async (event) => {
  const { pathParameters = {} } = event;
  const { id } = pathParameters ?? {};
  const deleted = await deleteCoffee(validateId(id));
  if (!deleted) throw new HttpError(404, "coffee not found");
  return json(200, { deleted: id });
});

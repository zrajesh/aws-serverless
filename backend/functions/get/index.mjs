import { json, withHttp, HttpError } from "/opt/nodejs/http.mjs";
import { validateId, encodeCursor, decodeCursor, parseLimit } from "/opt/nodejs/coffee.mjs";
import { getCoffee, listCoffees } from "/opt/nodejs/repo.mjs";

export const handler = withHttp(async (event) => {
  const { pathParameters = {}, queryStringParameters = {} } = event;
  const { id } = pathParameters ?? {};

  if (id !== undefined) {
    const item = await getCoffee(validateId(id));
    if (!item) throw new HttpError(404, "coffee not found");
    return json(200, item);
  }

  const { limit, cursor } = queryStringParameters ?? {};
  const { items, lastKey } = await listCoffees({ limit: parseLimit(limit), startKey: decodeCursor(cursor) });
  return json(200, { items, nextCursor: encodeCursor(lastKey) });
});

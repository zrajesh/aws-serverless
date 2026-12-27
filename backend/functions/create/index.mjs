// CREATE handler. See docs/api-contract.md for the route and shape.

export const handler = async (event) => {
  // TODO
  return {
    statusCode: 501,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ error: "not implemented" }),
  };
};
